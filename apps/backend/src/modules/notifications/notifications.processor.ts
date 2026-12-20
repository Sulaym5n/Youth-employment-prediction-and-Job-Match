import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { NOTIFICATIONS_QUEUE, NotificationJob } from './notification.jobs';
import { NotificationsService } from './notifications.service';

@Processor(NOTIFICATIONS_QUEUE, { concurrency: 5 })
export class NotificationsProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationsProcessor.name);

  constructor(private readonly notifications: NotificationsService) {
    super();
  }

  async process(job: Job<NotificationJob>): Promise<unknown> {
    const data = job.data;
    switch (data.kind) {
      case 'vacancy-published': {
        const n = await this.notifications.fanOutVacancy(data.vacancyId);
        this.logger.log(`Vacancy ${data.vacancyId}: notified ${n} job seekers`);
        return { notified: n };
      }
      case 'deliver-email':
        await this.notifications.deliverEmail(data.deliveryId, job.attemptsMade + 1);
        return { sent: true };
      case 'close-expired-vacancies':
        return { closed: await this.notifications.closeExpiredVacancies() };
      default:
        this.logger.warn(`Unknown job ${job.name}`);
        return null;
    }
  }
}
