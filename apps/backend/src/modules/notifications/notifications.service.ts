import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import {
  DeliveryStatus,
  NotificationChannel,
  NotificationType,
  Prisma,
  Role,
  SkillImportance,
  VacancyStatus,
} from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../integrations/mail/mail.service';
import { Paginated, skipTake } from '../../common/utils/paginated';
import { NOTIFICATIONS_QUEUE, NotificationJob, jobId } from './notification.jobs';

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  data?: Prisma.InputJsonValue;
  /** Same key for the same user is stored only once. */
  dedupeKey?: string;
  /** Whether an e-mail copy should be attempted (subject to user preferences). */
  email?: boolean;
}

const VACANCY_FANOUT_LIMIT = 2000;

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue<NotificationJob>,
  ) {}

  async onModuleInit() {
    // Hourly housekeeping; upsert is idempotent across restarts and replicas.
    try {
      await this.queue.upsertJobScheduler('close-expired-vacancies', { every: 60 * 60 * 1000 }, {
        name: 'close-expired-vacancies',
        data: { kind: 'close-expired-vacancies' },
      });
    } catch (err) {
      this.logger.error('Could not register scheduled jobs (is Redis running?)', (err as Error).message);
    }
  }

  // --------------------------------------------------------------- creation

  async notify(input: NotifyInput): Promise<void> {
    const wantsEmail = input.email ? await this.userAcceptsEmail(input.userId, input.type) : false;
    let notificationId: string;
    try {
      const created = await this.prisma.notification.create({
        data: {
          userId: input.userId,
          type: input.type,
          title: input.title,
          body: input.body,
          link: input.link,
          data: input.data,
          dedupeKey: input.dedupeKey,
          deliveries: {
            create: [
              { channel: NotificationChannel.IN_APP, status: DeliveryStatus.SENT, sentAt: new Date(), attempts: 1 },
              { channel: NotificationChannel.EMAIL, status: wantsEmail ? DeliveryStatus.PENDING : DeliveryStatus.SKIPPED },
            ],
          },
        },
        include: { deliveries: true },
      });
      notificationId = created.id;
      const email = created.deliveries.find((d) => d.channel === NotificationChannel.EMAIL);
      if (email && wantsEmail) await this.enqueueEmail(email.id);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return; // duplicate (same user + dedupeKey): intentionally ignored
      }
      throw err;
    }
    this.logger.debug(`Notification ${notificationId} -> user ${input.userId} (${input.type})`);
  }

  async notifyMany(inputs: NotifyInput[]): Promise<void> {
    for (const input of inputs) await this.notify(input);
  }

  /** Notifies the admins (e.g. a new employer awaits approval). */
  async notifyAdmins(input: Omit<NotifyInput, 'userId'>): Promise<void> {
    const admins = await this.prisma.user.findMany({ where: { role: Role.ADMIN, status: 'ACTIVE' }, select: { id: true } });
    await this.notifyMany(admins.map((a) => ({ ...input, userId: a.id })));
  }

  // ------------------------------------------------------------ worker logic

  /**
   * Finds job seekers who opted into vacancy alerts and whose preferences or
   * skills overlap the vacancy, and notifies each one at most once.
   */
  async fanOutVacancy(vacancyId: string): Promise<number> {
    const vacancy = await this.prisma.vacancy.findUnique({
      where: { id: vacancyId },
      include: { company: { select: { name: true } }, skills: { where: { importance: SkillImportance.REQUIRED }, select: { skillId: true } } },
    });
    if (!vacancy || vacancy.status !== VacancyStatus.PUBLISHED) return 0;

    const or: Prisma.JobSeekerProfileWhereInput[] = [];
    if (vacancy.categoryId) or.push({ preferredCategories: { some: { categoryId: vacancy.categoryId } } });
    if (vacancy.skills.length) or.push({ skills: { some: { skillId: { in: vacancy.skills.map((s) => s.skillId) } } } });
    if (or.length === 0) return 0;

    const and: Prisma.JobSeekerProfileWhereInput[] = [{ OR: or }];
    // Respect location preferences when the seeker set them (unless remote).
    if (vacancy.region && !vacancy.isRemote) {
      and.push({ OR: [{ preferredRegions: { isEmpty: true } }, { preferredRegions: { has: vacancy.region } }, { willingToRelocate: true }] });
    }

    const candidates = await this.prisma.jobSeekerProfile.findMany({
      where: { notifyNewVacancies: true, user: { status: 'ACTIVE' }, AND: and },
      select: { userId: true },
      take: VACANCY_FANOUT_LIMIT,
    });

    for (const c of candidates) {
      await this.notify({
        userId: c.userId,
        type: NotificationType.NEW_VACANCY_MATCH,
        title: `New job: ${vacancy.title}`,
        body: `${vacancy.company.name} posted a vacancy that matches your profile.`,
        link: `/jobs/${vacancy.id}`,
        data: { vacancyId: vacancy.id },
        dedupeKey: `vacancy:${vacancy.id}`,
        email: true,
      });
    }
    return candidates.length;
  }

  async deliverEmail(deliveryId: string, attempt: number): Promise<void> {
    const delivery = await this.prisma.notificationDelivery.findUnique({
      where: { id: deliveryId },
      include: { notification: { include: { user: { select: { email: true, firstName: true } } } } },
    });
    if (!delivery || delivery.status === DeliveryStatus.SENT || delivery.status === DeliveryStatus.SKIPPED) return;
    const n = delivery.notification;
    const link = n.link ? `${this.mail.appUrl}${n.link}` : this.mail.appUrl;
    try {
      await this.mail.send({
        to: n.user.email,
        subject: n.title,
        text: `Hello ${n.user.firstName},\n\n${n.body}\n\n${link}\n\nYou can change your notification preferences in your account settings.`,
      });
      await this.prisma.notificationDelivery.update({
        where: { id: deliveryId },
        data: { status: DeliveryStatus.SENT, sentAt: new Date(), attempts: attempt, lastError: null },
      });
    } catch (err) {
      await this.prisma.notificationDelivery.update({
        where: { id: deliveryId },
        data: { status: DeliveryStatus.FAILED, attempts: attempt, lastError: (err as Error).message.slice(0, 500) },
      });
      throw err; // let BullMQ retry with backoff
    }
  }

  async closeExpiredVacancies(): Promise<number> {
    const res = await this.prisma.vacancy.updateMany({
      where: { status: VacancyStatus.PUBLISHED, applicationDeadline: { lt: new Date() } },
      data: { status: VacancyStatus.CLOSED, closedAt: new Date() },
    });
    if (res.count) this.logger.log(`Closed ${res.count} expired vacancies`);
    return res.count;
  }

  async retryDelivery(deliveryId: string): Promise<void> {
    const d = await this.prisma.notificationDelivery.findUnique({ where: { id: deliveryId } });
    if (!d || d.channel !== NotificationChannel.EMAIL) throw new NotFoundException('Email delivery not found');
    await this.prisma.notificationDelivery.update({ where: { id: deliveryId }, data: { status: DeliveryStatus.PENDING } });
    await this.enqueueEmail(deliveryId, `retry-${Date.now()}`);
  }

  // ------------------------------------------------------------- user-facing

  async list(userId: string, page: number, pageSize: number, unreadOnly: boolean) {
    const where: Prisma.NotificationWhereInput = { userId, ...(unreadOnly ? { readAt: null } : {}) };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        ...skipTake(page, pageSize),
        select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
      }),
      this.prisma.notification.count({ where }),
    ]);
    return new Paginated(items, total, page, pageSize);
  }

  async unreadCount(userId: string) {
    return { count: await this.prisma.notification.count({ where: { userId, readAt: null } }) };
  }

  async markRead(userId: string, id: string) {
    const res = await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
    if (res.count === 0) {
      const exists = await this.prisma.notification.count({ where: { id, userId } });
      if (!exists) throw new NotFoundException('Notification not found');
    }
    return { read: true };
  }

  async markAllRead(userId: string) {
    const res = await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return { updated: res.count };
  }

  // ----------------------------------------------------------------- helpers

  private async enqueueEmail(deliveryId: string, suffix = 'initial') {
    try {
      await this.queue.add(
        'deliver-email',
        { kind: 'deliver-email', deliveryId },
        { jobId: jobId('email', deliveryId, suffix), attempts: 5, backoff: { type: 'exponential', delay: 10_000 }, removeOnComplete: 1000, removeOnFail: 5000 },
      );
    } catch (err) {
      // Redis outage: the delivery stays PENDING and can be retried by an admin.
      this.logger.error(`Failed to enqueue email delivery ${deliveryId}`, (err as Error).message);
    }
  }

  private async userAcceptsEmail(userId: string, type: NotificationType): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, role: true, jobSeekerProfile: { select: { emailNotifications: true, notifyApplicationUpdates: true } } },
    });
    if (!user || user.status !== 'ACTIVE') return false;
    if (user.role !== Role.JOB_SEEKER) return true;
    const prefs = user.jobSeekerProfile;
    if (!prefs?.emailNotifications) return false;
    if ((type === NotificationType.APPLICATION_STATUS_CHANGED || type === NotificationType.INTERVIEW_SCHEDULED) && !prefs.notifyApplicationUpdates) {
      return false;
    }
    return true;
  }
}
