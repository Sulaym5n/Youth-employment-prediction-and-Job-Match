import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AccountStatus,
  CompanyStatus,
  DeliveryStatus,
  NotificationChannel,
  NotificationType,
  Prisma,
  Role,
  SkillImportance,
  VacancyStatus,
} from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { Paginated, skipTake } from '../../common/utils/paginated';
import { slugify } from '../../common/utils/text';
import { AuditService } from '../audit/audit.service';
import { hashPassword } from '../auth/auth.service';
import { TokensService } from '../auth/tokens.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  AdminApplicationsQueryDto,
  AdminCompaniesQueryDto,
  AdminDeliveriesQueryDto,
  AdminUsersQueryDto,
  AdminVacanciesQueryDto,
  AuditQueryDto,
  CategoryDto,
  CreateAdminDto,
  ModerateVacancyDto,
  ReportQueryDto,
  UpdateCategoryDto,
  UpdateCompanyStatusDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

const USER_SELECT = {
  id: true,
  email: true,
  role: true,
  status: true,
  firstName: true,
  lastName: true,
  phone: true,
  emailVerifiedAt: true,
  lastLoginAt: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly tokens: TokensService,
    private readonly notifications: NotificationsService,
  ) {}

  // =============================================================== dashboard

  async dashboard() {
    const now = new Date();
    const since = new Date(now.getTime() - 29 * 86400000);
    since.setUTCHours(0, 0, 0, 0);

    const [jobSeekers, employers, pendingCompanies, activeVacancies, applications, applicationGroups, failedDeliveries, recentUsers, recentActivity] =
      await Promise.all([
        this.prisma.user.count({ where: { role: Role.JOB_SEEKER } }),
        this.prisma.user.count({ where: { role: Role.EMPLOYER } }),
        this.prisma.company.count({ where: { status: CompanyStatus.PENDING } }),
        this.prisma.vacancy.count({
          where: { status: VacancyStatus.PUBLISHED, OR: [{ applicationDeadline: null }, { applicationDeadline: { gte: now } }] },
        }),
        this.prisma.application.count(),
        this.prisma.application.groupBy({ by: ['status'], _count: { _all: true } }),
        this.prisma.notificationDelivery.count({ where: { status: DeliveryStatus.FAILED } }),
        this.prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, role: true } }),
        this.prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { actor: { select: { email: true, role: true } } },
        }),
      ]);

    const days = new Map<string, { date: string; jobSeekers: number; employers: number }>();
    for (let i = 0; i < 30; i++) {
      const d = new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10);
      days.set(d, { date: d, jobSeekers: 0, employers: 0 });
    }
    for (const u of recentUsers) {
      const row = days.get(u.createdAt.toISOString().slice(0, 10));
      if (!row) continue;
      if (u.role === Role.JOB_SEEKER) row.jobSeekers++;
      if (u.role === Role.EMPLOYER) row.employers++;
    }

    return {
      totals: { jobSeekers, employers, pendingCompanies, activeVacancies, applications, failedDeliveries },
      applicationsByStatus: Object.fromEntries(applicationGroups.map((g) => [g.status, g._count._all])),
      registrationsLast30Days: [...days.values()],
      recentActivity: recentActivity.map(presentAudit),
    };
  }

  // =================================================================== users

  async listUsers(q: AdminUsersQueryDto) {
    const where: Prisma.UserWhereInput = {
      ...(q.role ? { role: q.role } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? {
            OR: [
              { email: { contains: q.q, mode: 'insensitive' } },
              { firstName: { contains: q.q, mode: 'insensitive' } },
              { lastName: { contains: q.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(q.page, q.pageSize),
        select: { ...USER_SELECT, company: { select: { id: true, name: true, status: true } }, jobSeekerProfile: { select: { region: true, highestEducationLevel: true } } },
      }),
      this.prisma.user.count({ where }),
    ]);
    return new Paginated(items, total, q.page, q.pageSize);
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...USER_SELECT,
        company: { select: { id: true, name: true, status: true } },
        jobSeekerProfile: {
          select: {
            id: true,
            headline: true,
            region: true,
            highestEducationLevel: true,
            yearsOfExperience: true,
            _count: { select: { applications: true, skills: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateUserStatus(adminId: string, id: string, dto: UpdateUserStatusDto, ip?: string) {
    if (id === adminId) throw new BadRequestException('You cannot change the status of your own account');
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.user.update({ where: { id }, data: { status: dto.status } });
    if (dto.status !== AccountStatus.ACTIVE) await this.tokens.revokeAllForUser(id);
    await this.audit.record({ actorId: adminId, action: 'admin.user_status', entityType: 'User', entityId: id, ipAddress: ip, metadata: { from: user.status, to: dto.status, reason: dto.reason ?? null } });
    return this.getUser(id);
  }

  /** Administrators are only ever created by another administrator or the CLI. */
  async createAdmin(adminId: string, dto: CreateAdminDto, ip?: string) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw new ConflictException('An account with this email already exists');
    const user = await this.prisma.user.create({
      data: { email: dto.email, firstName: dto.firstName, lastName: dto.lastName, role: Role.ADMIN, passwordHash: await hashPassword(dto.password), emailVerifiedAt: new Date() },
      select: USER_SELECT,
    });
    await this.audit.record({ actorId: adminId, action: 'admin.create_admin', entityType: 'User', entityId: user.id, ipAddress: ip });
    return user;
  }

  // =============================================================== companies

  async listCompanies(q: AdminCompaniesQueryDto) {
    const where: Prisma.CompanyWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ name: { contains: q.q, mode: 'insensitive' } }, { owner: { email: { contains: q.q, mode: 'insensitive' } } }] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.company.findMany({
        where,
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        ...skipTake(q.page, q.pageSize),
        include: { owner: { select: { id: true, email: true, firstName: true, lastName: true, status: true } }, _count: { select: { vacancies: true } } },
      }),
      this.prisma.company.count({ where }),
    ]);
    return new Paginated(items.map(({ logoFileId, ...c }) => ({ ...c, hasLogo: !!logoFileId })), total, q.page, q.pageSize);
  }

  async getCompany(id: string) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        owner: { select: USER_SELECT },
        reviewedBy: { select: { email: true } },
        vacancies: { orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, title: true, status: true, createdAt: true } },
      },
    });
    if (!company) throw new NotFoundException('Company not found');
    const { logoFileId, ...rest } = company;
    return { ...rest, hasLogo: !!logoFileId };
  }

  async updateCompanyStatus(adminId: string, id: string, dto: UpdateCompanyStatusDto, ip?: string) {
    const company = await this.prisma.company.findUnique({ where: { id } });
    if (!company) throw new NotFoundException('Company not found');
    if ((dto.status === CompanyStatus.REJECTED || dto.status === CompanyStatus.SUSPENDED) && !dto.reason) {
      throw new BadRequestException('Please give a reason so the employer knows what to fix');
    }
    await this.prisma.company.update({
      where: { id },
      data: { status: dto.status, statusReason: dto.reason ?? null, reviewedAt: new Date(), reviewedById: adminId },
    });
    await this.audit.record({ actorId: adminId, action: 'admin.company_status', entityType: 'Company', entityId: id, ipAddress: ip, metadata: { from: company.status, to: dto.status, reason: dto.reason ?? null } });

    const messages: Record<string, string> = {
      APPROVED: 'Your company has been approved. You can now publish vacancies.',
      REJECTED: `Your company registration was not approved. Reason: ${dto.reason}. Update your company details to resubmit.`,
      SUSPENDED: `Your company account has been suspended. Reason: ${dto.reason}. Your vacancies are hidden until the suspension is lifted.`,
    };
    await this.notifications.notify({
      userId: company.ownerId,
      type: NotificationType.COMPANY_STATUS_CHANGED,
      title: `Company ${dto.status.toLowerCase()}`,
      body: messages[dto.status],
      link: '/employer/company',
      email: true,
    });
    return this.getCompany(id);
  }

  // =============================================================== vacancies

  async listVacancies(q: AdminVacanciesQueryDto) {
    const where: Prisma.VacancyWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { company: { name: { contains: q.q, mode: 'insensitive' } } }] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.vacancy.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        ...skipTake(q.page, q.pageSize),
        select: {
          id: true,
          title: true,
          status: true,
          region: true,
          employmentType: true,
          applicationDeadline: true,
          publishedAt: true,
          moderationNote: true,
          createdAt: true,
          company: { select: { id: true, name: true, status: true } },
          category: { select: { name: true } },
          _count: { select: { applications: true } },
        },
      }),
      this.prisma.vacancy.count({ where }),
    ]);
    return new Paginated(items, total, q.page, q.pageSize);
  }

  async moderateVacancy(adminId: string, id: string, dto: ModerateVacancyDto, ip?: string) {
    const vacancy = await this.prisma.vacancy.findUnique({ where: { id }, include: { company: { select: { ownerId: true } } } });
    if (!vacancy) throw new NotFoundException('Vacancy not found');
    if (dto.action === 'REMOVE') {
      if (!dto.note) throw new BadRequestException('A moderation note is required when removing a vacancy');
      await this.prisma.vacancy.update({ where: { id }, data: { status: VacancyStatus.REMOVED, moderationNote: dto.note } });
    } else {
      if (vacancy.status !== VacancyStatus.REMOVED) throw new BadRequestException('Only removed vacancies can be restored');
      // restored vacancies go back to draft so the employer can review and republish
      await this.prisma.vacancy.update({ where: { id }, data: { status: VacancyStatus.DRAFT, moderationNote: dto.note ?? null } });
    }
    await this.audit.record({ actorId: adminId, action: `admin.vacancy_${dto.action.toLowerCase()}`, entityType: 'Vacancy', entityId: id, ipAddress: ip, metadata: { note: dto.note ?? null } });
    await this.notifications.notify({
      userId: vacancy.company.ownerId,
      type: NotificationType.VACANCY_MODERATED,
      title: dto.action === 'REMOVE' ? `Vacancy removed: ${vacancy.title}` : `Vacancy restored: ${vacancy.title}`,
      body: dto.action === 'REMOVE' ? `A moderator removed this vacancy. Reason: ${dto.note}` : 'A moderator restored this vacancy as a draft. Review it and publish again.',
      link: `/employer/jobs/${id}`,
      email: true,
    });
    return { id, status: dto.action === 'REMOVE' ? VacancyStatus.REMOVED : VacancyStatus.DRAFT };
  }

  // ============================================================== categories

  listCategories() {
    return this.prisma.jobCategory.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { vacancies: true } } } });
  }

  async createCategory(adminId: string, dto: CategoryDto) {
    const category = await this.prisma.jobCategory.create({ data: { name: dto.name, slug: slugify(dto.name), description: dto.description, isActive: dto.isActive ?? true } });
    await this.audit.record({ actorId: adminId, action: 'admin.category_create', entityType: 'JobCategory', entityId: category.id });
    return category;
  }

  async updateCategory(adminId: string, id: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.jobCategory.update({
      where: { id },
      data: { ...dto, ...(dto.name ? { slug: slugify(dto.name) } : {}) },
    });
    await this.audit.record({ actorId: adminId, action: 'admin.category_update', entityType: 'JobCategory', entityId: id, metadata: { ...dto } });
    return category;
  }

  // ============================================================ applications

  async listApplications(q: AdminApplicationsQueryDto) {
    const where: Prisma.ApplicationWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? {
            OR: [
              { vacancy: { title: { contains: q.q, mode: 'insensitive' } } },
              { vacancy: { company: { name: { contains: q.q, mode: 'insensitive' } } } },
              { profile: { user: { email: { contains: q.q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        ...skipTake(q.page, q.pageSize),
        select: {
          id: true,
          status: true,
          submittedAt: true,
          updatedAt: true,
          matchScore: true,
          vacancy: { select: { id: true, title: true, company: { select: { name: true } } } },
          profile: { select: { user: { select: { firstName: true, lastName: true, email: true } } } },
        },
      }),
      this.prisma.application.count({ where }),
    ]);
    return new Paginated(items, total, q.page, q.pageSize);
  }

  // =========================================================== notifications

  async listDeliveries(q: AdminDeliveriesQueryDto) {
    const where: Prisma.NotificationDeliveryWhereInput = {
      ...(q.status ? { status: q.status } : {}),
      ...(q.channel ? { channel: q.channel } : {}),
    };
    const [items, total, groups] = await this.prisma.$transaction([
      this.prisma.notificationDelivery.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        ...skipTake(q.page, q.pageSize),
        include: { notification: { select: { type: true, title: true, createdAt: true, user: { select: { email: true } } } } },
      }),
      this.prisma.notificationDelivery.count({ where }),
      this.prisma.notificationDelivery.groupBy({ by: ['channel', 'status'], orderBy: { channel: 'asc' }, _count: { _all: true } }),
    ]);
    const summary = groups.map((g) => ({ channel: g.channel, status: g.status, count: (g._count as { _all: number })._all }));
    const page = new Paginated(items, total, q.page, q.pageSize);
    return Object.assign(page, { meta: { ...page.meta, summary } });
  }

  async retryDelivery(adminId: string, id: string) {
    const d = await this.prisma.notificationDelivery.findUnique({ where: { id } });
    if (!d || d.channel !== NotificationChannel.EMAIL) throw new NotFoundException('Email delivery not found');
    if (d.status === DeliveryStatus.SENT) throw new BadRequestException('This email was already delivered');
    await this.notifications.retryDelivery(id);
    await this.audit.record({ actorId: adminId, action: 'admin.delivery_retry', entityType: 'NotificationDelivery', entityId: id });
    return { queued: true };
  }

  // =================================================================== audit

  async listAudit(q: AuditQueryDto) {
    const where: Prisma.AuditLogWhereInput = {
      ...(q.action ? { action: { contains: q.action } } : {}),
      ...(q.entityType ? { entityType: q.entityType } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...skipTake(q.page, q.pageSize), include: { actor: { select: { email: true, role: true } } } }),
      this.prisma.auditLog.count({ where }),
    ]);
    return new Paginated(items.map(presentAudit), total, q.page, q.pageSize);
  }

  // ================================================================= reports

  /** Labour-market report: supply (seekers) vs demand (vacancies) for a period. */
  async report(q: ReportQueryDto) {
    const to = q.to ? new Date(q.to) : new Date();
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - 90 * 86400000);
    if (from > to) throw new BadRequestException('"from" must be before "to"');
    const range = { gte: from, lte: to };

    const [usersByRole, vacanciesByCategory, vacanciesByRegion, vacanciesByJobType, applicationsByStatus, seekersByRegion, seekersByEducation, demandedSkills, suppliedSkills, categories] =
      await Promise.all([
        this.prisma.user.groupBy({ by: ['role'], where: { createdAt: range }, _count: { _all: true } }),
        this.prisma.vacancy.groupBy({ by: ['categoryId'], where: { publishedAt: range }, _count: { _all: true } }),
        this.prisma.vacancy.groupBy({ by: ['region'], where: { publishedAt: range }, _count: { _all: true } }),
        this.prisma.vacancy.groupBy({ by: ['jobType'], where: { publishedAt: range }, _count: { _all: true } }),
        this.prisma.application.groupBy({ by: ['status'], where: { submittedAt: range }, _count: { _all: true } }),
        this.prisma.jobSeekerProfile.groupBy({ by: ['region'], _count: { _all: true } }),
        this.prisma.jobSeekerProfile.groupBy({ by: ['highestEducationLevel'], _count: { _all: true } }),
        this.prisma.vacancySkill.groupBy({
          by: ['skillId'],
          where: { importance: SkillImportance.REQUIRED, vacancy: { publishedAt: range } },
          _count: { _all: true },
          orderBy: { _count: { skillId: 'desc' } },
          take: 15,
        }),
        this.prisma.userSkill.groupBy({ by: ['skillId'], _count: { _all: true }, orderBy: { _count: { skillId: 'desc' } }, take: 200 }),
        this.prisma.jobCategory.findMany({ select: { id: true, name: true } }),
      ]);

    const skillIds = [...new Set([...demandedSkills.map((s) => s.skillId), ...suppliedSkills.map((s) => s.skillId)])];
    const skills = await this.prisma.skill.findMany({ where: { id: { in: skillIds } }, select: { id: true, name: true } });
    const skillName = new Map(skills.map((s) => [s.id, s.name]));
    const supplyById = new Map(suppliedSkills.map((s) => [s.skillId, s._count._all]));
    const catName = new Map(categories.map((c) => [c.id, c.name]));

    return {
      period: { from, to },
      registrationsByRole: usersByRole.map((g) => ({ role: g.role, count: g._count._all })),
      vacanciesByCategory: vacanciesByCategory.map((g) => ({ category: g.categoryId ? catName.get(g.categoryId) ?? 'Unknown' : 'Uncategorised', count: g._count._all })).sort((a, b) => b.count - a.count),
      vacanciesByRegion: vacanciesByRegion.map((g) => ({ region: g.region ?? 'Not specified', count: g._count._all })),
      vacanciesByJobType: vacanciesByJobType.map((g) => ({ jobType: g.jobType, count: g._count._all })),
      applicationsByStatus: applicationsByStatus.map((g) => ({ status: g.status, count: g._count._all })),
      jobSeekersByRegion: seekersByRegion.map((g) => ({ region: g.region ?? 'Not specified', count: g._count._all })),
      jobSeekersByEducation: seekersByEducation.map((g) => ({ level: g.highestEducationLevel ?? 'Not specified', count: g._count._all })),
      skillsGap: demandedSkills.map((d) => ({
        skill: skillName.get(d.skillId) ?? 'Unknown',
        vacanciesRequiring: d._count._all,
        jobSeekersWithSkill: supplyById.get(d.skillId) ?? 0,
      })),
    };
  }
}

function presentAudit(a: Prisma.AuditLogGetPayload<{ include: { actor: { select: { email: true; role: true } } } }>) {
  return {
    id: a.id,
    action: a.action,
    entityType: a.entityType,
    entityId: a.entityId,
    metadata: a.metadata,
    ipAddress: a.ipAddress,
    createdAt: a.createdAt,
    actor: a.actor ? { email: a.actor.email, role: a.actor.role } : null,
  };
}
