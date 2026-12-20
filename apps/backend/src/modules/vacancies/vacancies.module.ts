import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { SkillsModule } from '../skills/skills.module';
import { NOTIFICATIONS_QUEUE } from '../notifications/notification.jobs';
import { EmployerVacanciesController, PublicVacanciesController } from './vacancies.controller';
import { VacanciesService } from './vacancies.service';

@Module({
  imports: [SkillsModule, BullModule.registerQueue({ name: NOTIFICATIONS_QUEUE })],
  controllers: [PublicVacanciesController, EmployerVacanciesController],
  providers: [VacanciesService],
  exports: [VacanciesService],
})
export class VacanciesModule {}
