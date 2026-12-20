import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import {
  ApplicationMethod,
  CompanyStatus,
  Prisma,
  SkillImportance,
  SkillType,
  Vacancy,
  VacancyStatus,
} from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../database/prisma.service';
import { Paginated, skipTake } from '../../common/utils/paginated';
import { AuditService } from '../audit/audit.service';
import { SkillsService } from '../skills/skills.service';
import { NOTIFICATIONS_QUEUE, NotificationJob, jobId } from '../notifications/notification.jobs';
import { CreateVacancyDto, EmployerVacancyQueryDto, SearchVacanciesDto, UpdateVacancyDto } from './dto/vacancy.dto';
import { PUBLIC_VACANCY_INCLUDE, toVacancySummary } from './vacancy.mapper';

/** Conditions that make a vacancy visible to the public. */
export function publiclyVisibleWhere(now = new Date()): Prisma.VacancyWhereInput {
  return {
    status: VacancyStatus.PUBLISHED,
    company: { status: CompanyStatus.APPROVED },
    OR: [{ applicationDeadline: null }, { applicationDeadline: { gte: now } }],
  };
}

@Injectable()
export class VacanciesService {
  private readonly logger = new Logger(VacanciesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly skills: SkillsService,
    private readonly audit: AuditService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue<NotificationJob>,
  ) {}

  // ------------------------------------------------------------------ public

  async search(dto: SearchVacanciesDto) {
    const and: Prisma.VacancyWhereInput[] = [publiclyVisibleWhere()];
    if (dto.q) {
      and.push({
        OR: [
          { title: { contains: dto.q, mode: 'insensitive' } },
          { description: { contains: dto.q, mode: 'insensitive' } },
          { company: { name: { contains: dto.q, mode: 'insensitive' } } },
          { skills: { some: { skill: { normalizedName: { contains: dto.q.toLowerCase() } } } } },
        ],
      });
    }
    if (dto.categoryId) and.push({ categoryId: dto.categoryId });
    if (dto.region) and.push({ region: dto.region });
    if (dto.employmentType) and.push({ employmentType: dto.employmentType });
    if (dto.jobType) and.push({ jobType: dto.jobType });
    if (dto.maxExperience !== undefined) and.push({ minExperienceYears: { lte: dto.maxExperience } });
    if (dto.noEducationRequired) {
      and.push({ OR: [{ educationRequirement: null }, { educationRequirementMandatory: false }] });
    }
    if (dto.remote) and.push({ isRemote: true });
    if (dto.companyId) and.push({ companyId: dto.companyId });

    const orderBy: Prisma.VacancyOrderByWithRelationInput[] =
      dto.sort === 'deadline'
        ? [{ applicationDeadline: { sort: 'asc', nulls: 'last' } }, { publishedAt: 'desc' }]
        : dto.sort === 'salary'
          ? [{ salaryMax: { sort: 'desc', nulls: 'last' } }, { publishedAt: 'desc' }]
          : [{ publishedAt: 'desc' }];

    const where = { AND: and };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.vacancy.findMany({ where, include: PUBLIC_VACANCY_INCLUDE, orderBy, ...skipTake(dto.page, dto.pageSize) }),
      this.prisma.vacancy.count({ where }),
    ]);
    return new Paginated(items.map(toVacancySummary), total, dto.page, dto.pageSize);
  }

  async getPublic(id: string, viewer?: { id: string; role: string }) {
    const vacancy = await this.prisma.vacancy.findFirst({
      where: { id, ...publiclyVisibleWhere() },
      include: PUBLIC_VACANCY_INCLUDE,
    });
    if (!vacancy) throw new NotFoundException('This job is no longer available');
    await this.prisma.vacancy.update({ where: { id }, data: { viewCount: { increment: 1 } } });

    let viewerState: { hasApplied: boolean; applicationId: string | null; isSaved: boolean } | undefined;
    if (viewer?.role === 'JOB_SEEKER') {
      const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId: viewer.id }, select: { id: true } });
      if (profile) {
        const [application, saved] = await Promise.all([
          this.prisma.application.findUnique({ where: { vacancyId_profileId: { vacancyId: id, profileId: profile.id } }, select: { id: true } }),
          this.prisma.savedVacancy.findUnique({ where: { profileId_vacancyId: { profileId: profile.id, vacancyId: id } } }),
        ]);
        viewerState = { hasApplied: !!application, applicationId: application?.id ?? null, isSaved: !!saved };
      }
    }
    return { ...toVacancySummary(vacancy), viewerState };
  }

  listCategories(includeInactive = false) {
    return this.prisma.jobCategory.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true, description: true, isActive: true },
    });
  }

  // ---------------------------------------------------------------- employer

  async listForEmployer(userId: string, dto: EmployerVacancyQueryDto) {
    const company = await this.getCompanyForUser(userId);
    const where: Prisma.VacancyWhereInput = { companyId: company.id, ...(dto.status ? { status: dto.status } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.vacancy.findMany({
        where,
        include: { ...PUBLIC_VACANCY_INCLUDE, _count: { select: { applications: true } } },
        orderBy: { updatedAt: 'desc' },
        ...skipTake(dto.page, dto.pageSize),
      }),
      this.prisma.vacancy.count({ where }),
    ]);
    return new Paginated(
      items.map((v) => ({ ...toVacancySummary(v), moderationNote: v.moderationNote, viewCount: v.viewCount, applicationCount: v._count.applications, closedAt: v.closedAt })),
      total,
      dto.page,
      dto.pageSize,
    );
  }

  async getForEmployer(userId: string, id: string) {
    const vacancy = await this.getOwnedVacancy(userId, id);
    const full = await this.prisma.vacancy.findUniqueOrThrow({
      where: { id: vacancy.id },
      include: { ...PUBLIC_VACANCY_INCLUDE, _count: { select: { applications: true } } },
    });
    return { ...toVacancySummary(full), moderationNote: full.moderationNote, viewCount: full.viewCount, applicationCount: full._count.applications, closedAt: full.closedAt, categoryId: full.categoryId };
  }

  async create(userId: string, dto: CreateVacancyDto) {
    const company = await this.getCompanyForUser(userId);
    if (company.status === CompanyStatus.SUSPENDED || company.status === CompanyStatus.REJECTED) {
      throw new ForbiddenException('Your company account cannot create vacancies');
    }
    await this.validateCategory(dto.categoryId);
    validateSalary(dto.salaryMin, dto.salaryMax);
    const { requiredSkills = [], preferredSkills = [], applicationDeadline, ...fields } = dto;

    const vacancy = await this.prisma.$transaction(async (tx) => {
      const created = await tx.vacancy.create({
        data: {
          ...fields,
          mandatoryRequirements: fields.mandatoryRequirements ?? [],
          applicationDeadline: applicationDeadline ? new Date(applicationDeadline) : null,
          companyId: company.id,
          createdById: userId,
          status: VacancyStatus.DRAFT,
        },
      });
      await this.replaceSkills(tx, created.id, requiredSkills, preferredSkills);
      return created;
    });
    await this.audit.record({ actorId: userId, action: 'vacancy.create', entityType: 'Vacancy', entityId: vacancy.id });
    return this.getForEmployer(userId, vacancy.id);
  }

  async update(userId: string, id: string, dto: UpdateVacancyDto) {
    const existing = await this.getOwnedVacancy(userId, id);
    if (existing.status === VacancyStatus.REMOVED) {
      throw new ForbiddenException('This vacancy was removed by a moderator and cannot be edited');
    }
    await this.validateCategory(dto.categoryId);
    // a field sent as null is being cleared; only an absent field keeps the stored value
    validateSalary(
      dto.salaryMin !== undefined ? dto.salaryMin : existing.salaryMin,
      dto.salaryMax !== undefined ? dto.salaryMax : existing.salaryMax,
    );
    const { requiredSkills, preferredSkills, applicationDeadline, ...fields } = dto;

    await this.prisma.$transaction(async (tx) => {
      await tx.vacancy.update({
        where: { id },
        data: {
          ...fields,
          ...(applicationDeadline !== undefined ? { applicationDeadline: applicationDeadline ? new Date(applicationDeadline) : null } : {}),
        },
      });
      if (requiredSkills !== undefined || preferredSkills !== undefined) {
        const current = await tx.vacancySkill.findMany({ where: { vacancyId: id }, include: { skill: true } });
        const req = requiredSkills ?? current.filter((s) => s.importance === SkillImportance.REQUIRED).map((s) => s.skill.name);
        const pref = preferredSkills ?? current.filter((s) => s.importance === SkillImportance.PREFERRED).map((s) => s.skill.name);
        await this.replaceSkills(tx, id, req, pref);
      }
    });
    const updated = await this.prisma.vacancy.findUniqueOrThrow({ where: { id } });
    if (updated.status === VacancyStatus.PUBLISHED) this.assertPublishable(updated);
    return this.getForEmployer(userId, id);
  }

  async publish(userId: string, id: string) {
    const vacancy = await this.getOwnedVacancy(userId, id);
    const company = await this.getCompanyForUser(userId);
    if (company.status !== CompanyStatus.APPROVED) {
      throw new ForbiddenException('Your company must be approved by an administrator before you can publish vacancies');
    }
    if (vacancy.status === VacancyStatus.REMOVED) throw new ForbiddenException('This vacancy was removed by a moderator');
    if (vacancy.status === VacancyStatus.PUBLISHED) return this.getForEmployer(userId, id);
    this.assertPublishable(vacancy);

    await this.prisma.vacancy.update({
      where: { id },
      data: { status: VacancyStatus.PUBLISHED, publishedAt: vacancy.publishedAt ?? new Date(), closedAt: null },
    });
    await this.audit.record({ actorId: userId, action: 'vacancy.publish', entityType: 'Vacancy', entityId: id });
    // Fan-out to matching job seekers happens in the background (deduplicated per user+vacancy).
    // The vacancy is already published; a queue failure must not turn that into an error response.
    try {
      await this.queue.add(
        'vacancy-published',
        { kind: 'vacancy-published', vacancyId: id },
        { jobId: jobId('vacancy-published', id), removeOnComplete: true, attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
      );
    } catch (err) {
      this.logger.error(`Could not queue job-alert fan-out for vacancy ${id}`, (err as Error).message);
    }
    return this.getForEmployer(userId, id);
  }

  async close(userId: string, id: string) {
    const vacancy = await this.getOwnedVacancy(userId, id);
    if (vacancy.status !== VacancyStatus.PUBLISHED) throw new BadRequestException('Only published vacancies can be closed');
    await this.prisma.vacancy.update({ where: { id }, data: { status: VacancyStatus.CLOSED, closedAt: new Date() } });
    await this.audit.record({ actorId: userId, action: 'vacancy.close', entityType: 'Vacancy', entityId: id });
    return this.getForEmployer(userId, id);
  }

  async deleteDraft(userId: string, id: string) {
    const vacancy = await this.getOwnedVacancy(userId, id);
    if (vacancy.status !== VacancyStatus.DRAFT) throw new BadRequestException('Only drafts can be deleted. Close published vacancies instead.');
    await this.prisma.vacancy.delete({ where: { id } });
    await this.audit.record({ actorId: userId, action: 'vacancy.delete', entityType: 'Vacancy', entityId: id });
    return { deleted: true };
  }

  /** Closes vacancies whose deadline has passed. Run periodically by the scheduler. */
  async closeExpired(): Promise<number> {
    const res = await this.prisma.vacancy.updateMany({
      where: { status: VacancyStatus.PUBLISHED, applicationDeadline: { lt: new Date() } },
      data: { status: VacancyStatus.CLOSED, closedAt: new Date() },
    });
    return res.count;
  }

  // ----------------------------------------------------------------- helpers

  async getCompanyForUser(userId: string) {
    const company = await this.prisma.company.findUnique({ where: { ownerId: userId } });
    if (!company) throw new NotFoundException('No company is registered for this account');
    return company;
  }

  async getOwnedVacancy(userId: string, id: string): Promise<Vacancy> {
    const vacancy = await this.prisma.vacancy.findUnique({ where: { id }, include: { company: { select: { ownerId: true } } } });
    if (!vacancy || vacancy.company.ownerId !== userId) throw new NotFoundException('Vacancy not found');
    const { company: _c, ...rest } = vacancy;
    return rest;
  }

  private assertPublishable(v: Vacancy) {
    const problems: string[] = [];
    if (v.description.length < 30) problems.push('description must be at least 30 characters');
    if (v.applicationDeadline && v.applicationDeadline < new Date()) problems.push('application deadline must be in the future');
    if (v.applicationMethod === ApplicationMethod.EXTERNAL && !v.externalApplicationUrl) {
      problems.push('an external application URL is required when applications are external');
    }
    if (!v.categoryId) problems.push('a job category is required');
    if (!v.region && !v.isRemote) problems.push('a region is required unless the job is remote');
    if (problems.length) throw new BadRequestException(`Cannot publish: ${problems.join('; ')}`);
  }

  private async validateCategory(categoryId?: string) {
    if (!categoryId) return;
    const cat = await this.prisma.jobCategory.findUnique({ where: { id: categoryId } });
    if (!cat || !cat.isActive) throw new BadRequestException('Job category is not valid');
  }

  private async replaceSkills(tx: Prisma.TransactionClient, vacancyId: string, required: string[], preferred: string[]) {
    await tx.vacancySkill.deleteMany({ where: { vacancyId } });
    const req = await this.skills.findOrCreateMany(required, SkillType.TECHNICAL, tx);
    const reqIds = new Set(req.map((s) => s.id));
    const pref = (await this.skills.findOrCreateMany(preferred, SkillType.TECHNICAL, tx)).filter((s) => !reqIds.has(s.id));
    await tx.vacancySkill.createMany({
      data: [
        ...req.map((s) => ({ vacancyId, skillId: s.id, importance: SkillImportance.REQUIRED })),
        ...pref.map((s) => ({ vacancyId, skillId: s.id, importance: SkillImportance.PREFERRED })),
      ],
    });
  }
}

function validateSalary(min?: number | null, max?: number | null) {
  if (min != null && max != null && max < min) {
    throw new BadRequestException('Maximum salary cannot be lower than minimum salary');
  }
}
