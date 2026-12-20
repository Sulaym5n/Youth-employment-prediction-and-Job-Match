import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DocumentType, Prisma, VacancyStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { StorageService, UploadedBinary } from '../../integrations/storage/storage.service';
import { NotificationPreferencesDto, UpdateProfileDto } from './dto/profile.dto';
import { computeCompletion } from './profile-completion';
import { PUBLIC_VACANCY_INCLUDE, toVacancySummary } from '../vacancies/vacancy.mapper';

const MAX_CVS = 5;

export const PROFILE_INCLUDE = {
  user: { select: { firstName: true, lastName: true, email: true, phone: true, emailVerifiedAt: true } },
  educations: { orderBy: [{ isCurrent: 'desc' }, { endYear: 'desc' }] },
  skills: { include: { skill: true }, orderBy: { createdAt: 'asc' } },
  experiences: { orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }] },
  certifications: { orderBy: { issueDate: 'desc' } },
  preferredCategories: { include: { category: { select: { id: true, name: true, slug: true } } } },
} satisfies Prisma.JobSeekerProfileInclude;

export type FullProfile = Prisma.JobSeekerProfileGetPayload<{ include: typeof PROFILE_INCLUDE }>;

@Injectable()
export class JobSeekersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async getProfileId(userId: string): Promise<string> {
    const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Job seeker profile not found');
    return profile.id;
  }

  async getFullProfile(userId: string): Promise<FullProfile> {
    const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId }, include: PROFILE_INCLUDE });
    if (!profile) throw new NotFoundException('Job seeker profile not found');
    return profile;
  }

  async getMyProfile(userId: string) {
    const profile = await this.getFullProfile(userId);
    const cvs = await this.listCvs(userId);
    return this.present(profile, cvs.length > 0, cvs);
  }

  async updateMyProfile(userId: string, dto: UpdateProfileDto) {
    const { firstName, lastName, phone, preferredCategoryIds, dateOfBirth, ...profileFields } = dto;
    const profileId = await this.getProfileId(userId);

    if (dateOfBirth) {
      const dob = new Date(dateOfBirth);
      const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
      if (age < 14 || age > 100) throw new BadRequestException('Date of birth must give an age between 14 and 100');
    }
    if (preferredCategoryIds?.length) {
      const count = await this.prisma.jobCategory.count({ where: { id: { in: preferredCategoryIds }, isActive: true } });
      if (count !== new Set(preferredCategoryIds).size) throw new BadRequestException('One or more categories are invalid');
    }

    await this.prisma.$transaction(async (tx) => {
      if (firstName !== undefined || lastName !== undefined || phone !== undefined) {
        await tx.user.update({ where: { id: userId }, data: { firstName, lastName, phone } });
      }
      await tx.jobSeekerProfile.update({
        where: { id: profileId },
        data: { ...profileFields, ...(dateOfBirth !== undefined ? { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null } : {}) },
      });
      if (preferredCategoryIds) {
        await tx.jobSeekerPreferredCategory.deleteMany({ where: { profileId } });
        await tx.jobSeekerPreferredCategory.createMany({
          data: [...new Set(preferredCategoryIds)].map((categoryId) => ({ profileId, categoryId })),
        });
      }
    });
    return this.getMyProfile(userId);
  }

  async updateNotificationPreferences(userId: string, dto: NotificationPreferencesDto) {
    const profile = await this.prisma.jobSeekerProfile.update({
      where: { userId },
      data: dto,
      select: { notifyNewVacancies: true, notifyApplicationUpdates: true, emailNotifications: true },
    });
    return profile;
  }

  /** Bumps updatedAt so cached match results are recalculated. */
  async touch(profileId: string): Promise<void> {
    await this.prisma.jobSeekerProfile.update({ where: { id: profileId }, data: { updatedAt: new Date() } });
  }

  // ---------------------------------------------------------------- CVs

  async listCvs(userId: string) {
    const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId }, select: { defaultCvId: true } });
    const files = await this.prisma.storedFile.findMany({
      where: { ownerId: userId, type: DocumentType.CV, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { id: true, originalName: true, mimeType: true, sizeBytes: true, createdAt: true },
    });
    return files.map((f) => ({ ...f, isDefault: f.id === profile?.defaultCvId }));
  }

  async uploadCv(userId: string, file: UploadedBinary | undefined) {
    const count = await this.prisma.storedFile.count({ where: { ownerId: userId, type: DocumentType.CV, deletedAt: null } });
    if (count >= MAX_CVS) throw new BadRequestException(`You can keep at most ${MAX_CVS} CVs. Delete one first.`);
    const stored = await this.storage.save(userId, DocumentType.CV, file);
    const profile = await this.prisma.jobSeekerProfile.findUniqueOrThrow({ where: { userId } });
    if (!profile.defaultCvId) {
      await this.prisma.jobSeekerProfile.update({ where: { id: profile.id }, data: { defaultCvId: stored.id } });
    }
    return this.listCvs(userId);
  }

  async setDefaultCv(userId: string, fileId: string) {
    await this.getOwnedCv(userId, fileId);
    await this.prisma.jobSeekerProfile.update({ where: { userId }, data: { defaultCvId: fileId } });
    return this.listCvs(userId);
  }

  /**
   * Soft delete: the CV disappears from the job seeker's list, but copies
   * already attached to submitted applications remain available to employers.
   */
  async deleteCv(userId: string, fileId: string) {
    await this.getOwnedCv(userId, fileId);
    await this.prisma.$transaction([
      this.prisma.storedFile.update({ where: { id: fileId }, data: { deletedAt: new Date() } }),
      this.prisma.jobSeekerProfile.updateMany({ where: { userId, defaultCvId: fileId }, data: { defaultCvId: null } }),
    ]);
    return this.listCvs(userId);
  }

  async openCv(userId: string, fileId: string) {
    const file = await this.getOwnedCv(userId, fileId);
    return { file, stream: this.storage.open(file) };
  }

  async getOwnedCv(userId: string, fileId: string) {
    const file = await this.prisma.storedFile.findUnique({ where: { id: fileId } });
    // someone else's file is reported as missing, so ids cannot be probed
    if (!file || file.deletedAt || file.type !== DocumentType.CV || file.ownerId !== userId) throw new NotFoundException('CV not found');
    return file;
  }

  // ---------------------------------------------------------- saved jobs

  async listSaved(userId: string) {
    const profileId = await this.getProfileId(userId);
    const saved = await this.prisma.savedVacancy.findMany({
      where: { profileId },
      orderBy: { createdAt: 'desc' },
      include: { vacancy: { include: PUBLIC_VACANCY_INCLUDE } },
    });
    return saved.map((s) => ({ savedAt: s.createdAt, vacancy: toVacancySummary(s.vacancy) }));
  }

  async saveVacancy(userId: string, vacancyId: string) {
    const profileId = await this.getProfileId(userId);
    const vacancy = await this.prisma.vacancy.findUnique({ where: { id: vacancyId }, select: { status: true } });
    if (!vacancy || vacancy.status !== VacancyStatus.PUBLISHED) throw new NotFoundException('Job not found');
    await this.prisma.savedVacancy.upsert({
      where: { profileId_vacancyId: { profileId, vacancyId } },
      create: { profileId, vacancyId },
      update: {},
    });
    return { saved: true };
  }

  async unsaveVacancy(userId: string, vacancyId: string) {
    const profileId = await this.getProfileId(userId);
    await this.prisma.savedVacancy.deleteMany({ where: { profileId, vacancyId } });
    return { saved: false };
  }

  // ------------------------------------------------------------ helpers

  present(profile: FullProfile, hasCv: boolean, cvs?: unknown[]) {
    const completion = computeCompletion({
      dateOfBirth: profile.dateOfBirth,
      gender: profile.gender,
      region: profile.region,
      phone: profile.user.phone,
      headline: profile.headline,
      summary: profile.summary,
      highestEducationLevel: profile.highestEducationLevel,
      educationCount: profile.educations.length,
      skillCount: profile.skills.length,
      experienceCount: profile.experiences.length,
      certificationCount: profile.certifications.length,
      yearsOfExperience: profile.yearsOfExperience,
      hasCv,
      preferredCategoryCount: profile.preferredCategories.length,
      preferredRegionCount: profile.preferredRegions.length,
    });
    const { user, skills, preferredCategories, userId: _userId, ...rest } = profile;
    return {
      ...rest,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      emailVerified: !!user.emailVerifiedAt,
      skills: skills.map((s) => ({
        id: s.id,
        skillId: s.skillId,
        name: s.skill.name,
        type: s.skill.type,
        proficiency: s.proficiency,
        yearsOfExperience: s.yearsOfExperience,
      })),
      preferredCategories: preferredCategories.map((p) => p.category),
      ...(cvs ? { cvs } : {}),
      completion,
    };
  }
}
