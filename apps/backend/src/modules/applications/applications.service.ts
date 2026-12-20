import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  ApplicationMethod,
  ApplicationStatus,
  DocumentType,
  InterviewStatus,
  NotificationType,
  Prisma,
  StoredFile,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { StorageService, UploadedBinary } from '../../integrations/storage/storage.service';
import { Paginated, skipTake } from '../../common/utils/paginated';
import { AuditService } from '../audit/audit.service';
import { JobSeekersService } from '../job-seekers/job-seekers.service';
import { MatchingService } from '../matching/matching.service';
import { NotificationsService } from '../notifications/notifications.service';
import { publiclyVisibleWhere } from '../vacancies/vacancies.service';
import { canEmployerTransition, EMPLOYER_TRANSITIONS, INTERVIEWABLE, STATUS_LABEL, WITHDRAWABLE } from './application-status';
import {
  ApplyDto,
  EmployerApplicationsQueryDto,
  ScheduleInterviewDto,
  SeekerApplicationsQueryDto,
  UpdateApplicationStatusDto,
  UpdateInterviewDto,
} from './dto/application.dto';

const DOCUMENT_SELECT = { id: true, type: true, createdAt: true, file: { select: { originalName: true, mimeType: true, sizeBytes: true } } } as const;

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly jobSeekers: JobSeekersService,
    private readonly matching: MatchingService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  // ================================================================ job seeker

  async apply(userId: string, vacancyId: string, dto: ApplyDto, files: { cv?: UploadedBinary; coverLetter?: UploadedBinary }) {
    const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId }, include: { user: { select: { firstName: true, lastName: true } } } });
    if (!profile) throw new NotFoundException('Job seeker profile not found');

    const vacancy = await this.prisma.vacancy.findFirst({
      where: { id: vacancyId, ...publiclyVisibleWhere() },
      include: { company: { select: { ownerId: true, name: true } } },
    });
    if (!vacancy) throw new NotFoundException('This job is no longer accepting applications');
    if (vacancy.applicationMethod === ApplicationMethod.EXTERNAL) {
      throw new BadRequestException('This employer accepts applications on their own website');
    }
    const existing = await this.prisma.application.findUnique({ where: { vacancyId_profileId: { vacancyId, profileId: profile.id } } });
    if (existing) throw new ConflictException('You have already applied for this job');

    // Resolve the CV: uploaded file > chosen saved CV > default CV.
    let cv: StoredFile | null = null;
    if (files.cv) {
      cv = await this.storage.save(userId, DocumentType.CV, files.cv);
    } else if (dto.cvId) {
      cv = await this.jobSeekers.getOwnedCv(userId, dto.cvId);
    } else if (profile.defaultCvId) {
      cv = await this.prisma.storedFile.findFirst({ where: { id: profile.defaultCvId, deletedAt: null } });
    }
    if (!cv) throw new BadRequestException('Please attach a CV or upload one to your profile first');
    const coverLetter = files.coverLetter ? await this.storage.save(userId, DocumentType.COVER_LETTER, files.coverLetter) : null;

    const matchScore = await this.matching.trySnapshotScore(profile.id, vacancyId);

    let application;
    try {
      application = await this.prisma.application.create({
        data: {
          vacancyId,
          profileId: profile.id,
          coverLetterText: dto.coverLetterText,
          matchScore,
          documents: {
            create: [
              { fileId: cv.id, type: DocumentType.CV },
              ...(coverLetter ? [{ fileId: coverLetter.id, type: DocumentType.COVER_LETTER }] : []),
            ],
          },
          statusHistory: { create: { toStatus: ApplicationStatus.SUBMITTED, changedById: userId } },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException('You have already applied for this job');
      }
      throw err;
    }

    await this.audit.record({ actorId: userId, action: 'application.submit', entityType: 'Application', entityId: application.id });
    await this.notifications.notify({
      userId,
      type: NotificationType.APPLICATION_SUBMITTED,
      title: `Application sent: ${vacancy.title}`,
      body: `Your application to ${vacancy.company.name} was submitted. We will notify you when its status changes.`,
      link: `/seeker/applications/${application.id}`,
      dedupeKey: `application-submitted:${application.id}`,
      email: true,
    });
    await this.notifications.notify({
      userId: vacancy.company.ownerId,
      type: NotificationType.APPLICATION_RECEIVED,
      title: `New applicant for ${vacancy.title}`,
      body: `${profile.user.firstName} ${profile.user.lastName} applied for ${vacancy.title}.`,
      link: `/employer/applications/${application.id}`,
      dedupeKey: `application-received:${application.id}`,
      email: true,
    });
    return this.getForSeeker(userId, application.id);
  }

  async listForSeeker(userId: string, q: SeekerApplicationsQueryDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const where: Prisma.ApplicationWhereInput = { profileId, ...(q.status ? { status: q.status } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        ...skipTake(q.page, q.pageSize),
        select: {
          id: true,
          status: true,
          submittedAt: true,
          updatedAt: true,
          matchScore: true,
          vacancy: { select: { id: true, title: true, status: true, region: true, employmentType: true, company: { select: { id: true, name: true, logoFileId: true } } } },
          interviews: { where: { status: InterviewStatus.SCHEDULED }, orderBy: { scheduledAt: 'asc' }, take: 1, select: { scheduledAt: true, mode: true } },
        },
      }),
      this.prisma.application.count({ where }),
    ]);
    return new Paginated(
      items.map(({ vacancy, interviews, ...a }) => ({
        ...a,
        statusLabel: STATUS_LABEL[a.status],
        nextInterview: interviews[0] ?? null,
        vacancy: { ...vacancy, company: { id: vacancy.company.id, name: vacancy.company.name, hasLogo: !!vacancy.company.logoFileId } },
      })),
      total,
      q.page,
      q.pageSize,
    );
  }

  async getForSeeker(userId: string, id: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const app = await this.prisma.application.findUnique({
      where: { id },
      include: {
        vacancy: { select: { id: true, title: true, status: true, region: true, location: true, employmentType: true, company: { select: { id: true, name: true } } } },
        documents: { select: DOCUMENT_SELECT },
        statusHistory: { orderBy: { createdAt: 'asc' }, select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true } },
        interviews: { orderBy: { scheduledAt: 'asc' }, select: { id: true, scheduledAt: true, durationMinutes: true, mode: true, location: true, meetingLink: true, status: true, notes: true } },
      },
    });
    // other people's applications are reported as missing, so ids cannot be probed
    if (!app || app.profileId !== profileId) throw new NotFoundException('Application not found');
    // employerNotes are internal to the employer and are never returned to the applicant
    const { employerNotes: _n, profileId: _p, ...rest } = app;
    return { ...rest, statusLabel: STATUS_LABEL[app.status] };
  }

  async withdraw(userId: string, id: string) {
    const app = await this.getForSeeker(userId, id);
    if (!WITHDRAWABLE.includes(app.status)) throw new BadRequestException('This application can no longer be withdrawn');
    await this.changeStatus(id, app.status, ApplicationStatus.WITHDRAWN, userId, 'Withdrawn by applicant');
    const vacancy = await this.prisma.vacancy.findUniqueOrThrow({ where: { id: app.vacancy.id }, select: { title: true, company: { select: { ownerId: true } } } });
    await this.notifications.notify({
      userId: vacancy.company.ownerId,
      type: NotificationType.APPLICATION_STATUS_CHANGED,
      title: `Application withdrawn: ${vacancy.title}`,
      body: 'An applicant withdrew their application.',
      link: `/employer/applications/${id}`,
    });
    return this.getForSeeker(userId, id);
  }

  async openSeekerDocument(userId: string, applicationId: string, documentId: string) {
    await this.getForSeeker(userId, applicationId);
    return this.openDocument(applicationId, documentId);
  }

  // ================================================================== employer

  async listForEmployer(userId: string, q: EmployerApplicationsQueryDto) {
    const where: Prisma.ApplicationWhereInput = {
      vacancy: { company: { ownerId: userId }, ...(q.vacancyId ? { id: q.vacancyId } : {}) },
      ...(q.status ? { status: q.status } : {}),
    };
    const orderBy: Prisma.ApplicationOrderByWithRelationInput[] =
      q.sort === 'match' ? [{ matchScore: { sort: 'desc', nulls: 'last' } }, { submittedAt: 'desc' }] : [{ submittedAt: 'desc' }];
    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy,
        ...skipTake(q.page, q.pageSize),
        select: {
          id: true,
          status: true,
          submittedAt: true,
          updatedAt: true,
          matchScore: true,
          vacancy: { select: { id: true, title: true } },
          profile: {
            select: {
              headline: true,
              region: true,
              yearsOfExperience: true,
              highestEducationLevel: true,
              user: { select: { firstName: true, lastName: true } },
              skills: { take: 6, select: { skill: { select: { name: true } } } },
            },
          },
        },
      }),
      this.prisma.application.count({ where }),
    ]);
    return new Paginated(
      items.map(({ profile, ...a }) => ({
        ...a,
        statusLabel: STATUS_LABEL[a.status],
        applicant: {
          name: `${profile.user.firstName} ${profile.user.lastName}`,
          headline: profile.headline,
          region: profile.region,
          yearsOfExperience: profile.yearsOfExperience,
          highestEducationLevel: profile.highestEducationLevel,
          topSkills: profile.skills.map((s) => s.skill.name),
        },
      })),
      total,
      q.page,
      q.pageSize,
    );
  }

  async getForEmployer(userId: string, id: string) {
    const app = await this.getOwnedApplication(userId, id);
    const full = await this.prisma.application.findUniqueOrThrow({
      where: { id: app.id },
      include: {
        vacancy: { select: { id: true, title: true, status: true } },
        documents: { select: DOCUMENT_SELECT },
        statusHistory: { orderBy: { createdAt: 'asc' }, select: { id: true, fromStatus: true, toStatus: true, note: true, createdAt: true } },
        interviews: { orderBy: { scheduledAt: 'asc' } },
        profile: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true, phone: true } },
            educations: { orderBy: { endYear: 'desc' } },
            skills: { include: { skill: true } },
            experiences: { orderBy: { startDate: 'desc' } },
            certifications: true,
          },
        },
      },
    });
    let match: unknown = null;
    try {
      match = await this.matching.matchForApplicant(full.profileId, full.vacancyId);
    } catch {
      match = null; // matching is informational; the page works without it
    }
    // Mark as under review the first time the employer opens a new application.
    if (full.status === ApplicationStatus.SUBMITTED) {
      await this.changeStatus(id, ApplicationStatus.SUBMITTED, ApplicationStatus.UNDER_REVIEW, userId, null);
      await this.notifyStatus(id, ApplicationStatus.UNDER_REVIEW, null);
      full.status = ApplicationStatus.UNDER_REVIEW;
    }
    const p = full.profile;
    return {
      id: full.id,
      status: full.status,
      statusLabel: STATUS_LABEL[full.status],
      submittedAt: full.submittedAt,
      coverLetterText: full.coverLetterText,
      employerNotes: full.employerNotes,
      matchScore: full.matchScore,
      vacancy: full.vacancy,
      documents: full.documents,
      statusHistory: full.statusHistory,
      interviews: full.interviews,
      match,
      allowedTransitions: EMPLOYER_TRANSITIONS[full.status],
      applicant: {
        // Only what is needed for recruitment. Sensitive fields such as
        // disability status and date of birth are deliberately not exposed.
        name: `${p.user.firstName} ${p.user.lastName}`,
        email: p.user.email,
        phone: p.user.phone,
        headline: p.headline,
        summary: p.summary,
        region: p.region,
        town: p.town,
        highestEducationLevel: p.highestEducationLevel,
        yearsOfExperience: p.yearsOfExperience,
        educations: p.educations,
        skills: p.skills.map((s) => ({ name: s.skill.name, type: s.skill.type, proficiency: s.proficiency })),
        experiences: p.experiences,
        certifications: p.certifications,
      },
    };
  }

  async updateStatus(userId: string, id: string, dto: UpdateApplicationStatusDto) {
    const app = await this.getOwnedApplication(userId, id);
    if (dto.status === ApplicationStatus.INTERVIEW_SCHEDULED) {
      throw new BadRequestException('Schedule an interview to move an application to "Interview scheduled"');
    }
    if (!canEmployerTransition(app.status, dto.status)) {
      throw new BadRequestException(`Cannot change status from ${STATUS_LABEL[app.status]} to ${STATUS_LABEL[dto.status]}`);
    }
    await this.changeStatus(id, app.status, dto.status, userId, dto.note ?? null);
    await this.notifyStatus(id, dto.status, dto.note ?? null);
    await this.audit.record({ actorId: userId, action: 'application.status', entityType: 'Application', entityId: id, metadata: { from: app.status, to: dto.status } });
    return this.getForEmployer(userId, id);
  }

  async updateNotes(userId: string, id: string, notes: string) {
    await this.getOwnedApplication(userId, id);
    await this.prisma.application.update({ where: { id }, data: { employerNotes: notes } });
    return { saved: true };
  }

  async scheduleInterview(userId: string, id: string, dto: ScheduleInterviewDto) {
    const app = await this.getOwnedApplication(userId, id);
    if (!INTERVIEWABLE.includes(app.status)) throw new BadRequestException('Interviews cannot be scheduled for this application');
    const when = new Date(dto.scheduledAt);
    if (when < new Date()) throw new BadRequestException('Interview time must be in the future');

    const interview = await this.prisma.interview.create({
      data: {
        applicationId: id,
        scheduledAt: when,
        durationMinutes: dto.durationMinutes ?? 30,
        mode: dto.mode,
        location: dto.location,
        meetingLink: dto.meetingLink,
        notes: dto.notes,
        createdById: userId,
      },
    });
    if (app.status !== ApplicationStatus.INTERVIEW_SCHEDULED) {
      await this.changeStatus(id, app.status, ApplicationStatus.INTERVIEW_SCHEDULED, userId, null);
    }
    const ctx = await this.notificationContext(id);
    const whenText = when.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Banjul' });
    await this.notifications.notify({
      userId: ctx.applicantUserId,
      type: NotificationType.INTERVIEW_SCHEDULED,
      title: `Interview scheduled: ${ctx.vacancyTitle}`,
      body: `${ctx.companyName} invited you to a ${dto.mode?.toLowerCase().replace('_', '-') ?? 'in-person'} interview on ${whenText} (Gambia time).${dto.location ? ` Location: ${dto.location}.` : ''}${dto.meetingLink ? ` Link: ${dto.meetingLink}` : ''}`,
      link: `/seeker/applications/${id}`,
      dedupeKey: `interview:${interview.id}`,
      email: true,
    });
    await this.audit.record({ actorId: userId, action: 'interview.schedule', entityType: 'Interview', entityId: interview.id });
    return this.getForEmployer(userId, id);
  }

  async updateInterview(userId: string, interviewId: string, dto: UpdateInterviewDto) {
    const interview = await this.prisma.interview.findUnique({
      where: { id: interviewId },
      include: { application: { select: { id: true, vacancy: { select: { company: { select: { ownerId: true } } } } } } },
    });
    if (!interview || interview.application.vacancy.company.ownerId !== userId) throw new NotFoundException('Interview not found');
    await this.prisma.interview.update({ where: { id: interviewId }, data: { status: dto.status, notes: dto.notes ?? interview.notes } });
    if (dto.status === InterviewStatus.CANCELLED) {
      const ctx = await this.notificationContext(interview.application.id);
      await this.notifications.notify({
        userId: ctx.applicantUserId,
        type: NotificationType.INTERVIEW_SCHEDULED,
        title: `Interview cancelled: ${ctx.vacancyTitle}`,
        body: `${ctx.companyName} cancelled the interview scheduled for ${interview.scheduledAt.toISOString().slice(0, 16).replace('T', ' ')} UTC.`,
        link: `/seeker/applications/${interview.application.id}`,
        email: true,
      });
    }
    return this.getForEmployer(userId, interview.application.id);
  }

  async openEmployerDocument(userId: string, applicationId: string, documentId: string) {
    await this.getOwnedApplication(userId, applicationId);
    await this.audit.record({ actorId: userId, action: 'application.document_download', entityType: 'ApplicationDocument', entityId: documentId });
    return this.openDocument(applicationId, documentId);
  }

  // =================================================================== helpers

  private async openDocument(applicationId: string, documentId: string) {
    const doc = await this.prisma.applicationDocument.findFirst({ where: { id: documentId, applicationId }, include: { file: true } });
    if (!doc) throw new NotFoundException('Document not found');
    // Soft-deleted CVs remain available on applications they were submitted with.
    return { file: doc.file, stream: this.storage.open(doc.file) };
  }

  private async getOwnedApplication(userId: string, id: string) {
    const app = await this.prisma.application.findUnique({
      where: { id },
      select: { id: true, status: true, vacancy: { select: { company: { select: { ownerId: true } } } } },
    });
    if (!app || app.vacancy.company.ownerId !== userId) throw new NotFoundException('Application not found');
    return app;
  }

  /** Atomic compare-and-set so concurrent updates cannot skip history entries. */
  private async changeStatus(id: string, from: ApplicationStatus, to: ApplicationStatus, actorId: string, note: string | null) {
    await this.prisma.$transaction(async (tx) => {
      const res = await tx.application.updateMany({ where: { id, status: from }, data: { status: to } });
      if (res.count !== 1) throw new ConflictException('The application was updated by someone else. Please refresh.');
      await tx.applicationStatusHistory.create({ data: { applicationId: id, fromStatus: from, toStatus: to, changedById: actorId, note } });
    });
  }

  private async notificationContext(applicationId: string) {
    const a = await this.prisma.application.findUniqueOrThrow({
      where: { id: applicationId },
      select: { profile: { select: { userId: true } }, vacancy: { select: { title: true, company: { select: { name: true } } } } },
    });
    return { applicantUserId: a.profile.userId, vacancyTitle: a.vacancy.title, companyName: a.vacancy.company.name };
  }

  private async notifyStatus(applicationId: string, status: ApplicationStatus, note: string | null) {
    const ctx = await this.notificationContext(applicationId);
    await this.notifications.notify({
      userId: ctx.applicantUserId,
      type: NotificationType.APPLICATION_STATUS_CHANGED,
      title: `${ctx.vacancyTitle}: ${STATUS_LABEL[status]}`,
      body: `Your application to ${ctx.companyName} is now "${STATUS_LABEL[status]}".${note ? `\n\nMessage from the employer: ${note}` : ''}`,
      link: `/seeker/applications/${applicationId}`,
      email: status !== ApplicationStatus.UNDER_REVIEW,
    });
  }
}
