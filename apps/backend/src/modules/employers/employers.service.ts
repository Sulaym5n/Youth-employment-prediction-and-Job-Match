import { Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationStatus, VacancyStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class EmployersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Recruitment overview and analytics for the employer dashboard. */
  async dashboard(userId: string) {
    const company = await this.prisma.company.findUnique({ where: { ownerId: userId } });
    if (!company) throw new NotFoundException('No company is registered for this account');

    const since = new Date(Date.now() - 29 * 24 * 3600 * 1000);
    since.setUTCHours(0, 0, 0, 0);

    const [vacancyGroups, applicationGroups, recentApplications, topVacancies, recentApplicationDates, upcomingInterviews] =
      await Promise.all([
        this.prisma.vacancy.groupBy({ by: ['status'], where: { companyId: company.id }, _count: { _all: true } }),
        this.prisma.application.groupBy({ by: ['status'], where: { vacancy: { companyId: company.id } }, _count: { _all: true } }),
        this.prisma.application.findMany({
          where: { vacancy: { companyId: company.id } },
          orderBy: { submittedAt: 'desc' },
          take: 6,
          select: {
            id: true,
            status: true,
            submittedAt: true,
            matchScore: true,
            vacancy: { select: { id: true, title: true } },
            profile: { select: { user: { select: { firstName: true, lastName: true } } } },
          },
        }),
        this.prisma.vacancy.findMany({
          where: { companyId: company.id, status: VacancyStatus.PUBLISHED },
          orderBy: { applications: { _count: 'desc' } },
          take: 5,
          select: { id: true, title: true, viewCount: true, applicationDeadline: true, _count: { select: { applications: true } } },
        }),
        this.prisma.application.findMany({
          where: { vacancy: { companyId: company.id }, submittedAt: { gte: since } },
          select: { submittedAt: true },
        }),
        this.prisma.interview.findMany({
          where: { application: { vacancy: { companyId: company.id } }, status: 'SCHEDULED', scheduledAt: { gte: new Date() } },
          orderBy: { scheduledAt: 'asc' },
          take: 5,
          select: {
            id: true,
            scheduledAt: true,
            mode: true,
            application: { select: { id: true, vacancy: { select: { title: true } }, profile: { select: { user: { select: { firstName: true, lastName: true } } } } } },
          },
        }),
      ]);

    const vacancyCounts = Object.fromEntries(Object.values(VacancyStatus).map((s) => [s, 0])) as Record<VacancyStatus, number>;
    vacancyGroups.forEach((g) => (vacancyCounts[g.status] = g._count._all));
    const applicationCounts = Object.fromEntries(Object.values(ApplicationStatus).map((s) => [s, 0])) as Record<ApplicationStatus, number>;
    applicationGroups.forEach((g) => (applicationCounts[g.status] = g._count._all));

    const daily = new Map<string, number>();
    for (let i = 0; i < 30; i++) daily.set(new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10), 0);
    for (const a of recentApplicationDates) {
      const key = a.submittedAt.toISOString().slice(0, 10);
      if (daily.has(key)) daily.set(key, (daily.get(key) ?? 0) + 1);
    }

    return {
      company: { id: company.id, name: company.name, status: company.status, statusReason: company.statusReason, hasLogo: !!company.logoFileId },
      vacancyCounts,
      applicationCounts,
      totalApplications: Object.values(applicationCounts).reduce((a, b) => a + b, 0),
      recentApplications: recentApplications.map((a) => ({
        id: a.id,
        status: a.status,
        submittedAt: a.submittedAt,
        matchScore: a.matchScore,
        vacancy: a.vacancy,
        applicantName: `${a.profile.user.firstName} ${a.profile.user.lastName}`,
      })),
      topVacancies: topVacancies.map((v) => ({ id: v.id, title: v.title, views: v.viewCount, deadline: v.applicationDeadline, applications: v._count.applications })),
      applicationsLast30Days: [...daily.entries()].map(([date, count]) => ({ date, count })),
      upcomingInterviews: upcomingInterviews.map((i) => ({
        id: i.id,
        scheduledAt: i.scheduledAt,
        mode: i.mode,
        applicationId: i.application.id,
        vacancyTitle: i.application.vacancy.title,
        applicantName: `${i.application.profile.user.firstName} ${i.application.profile.user.lastName}`,
      })),
    };
  }
}
