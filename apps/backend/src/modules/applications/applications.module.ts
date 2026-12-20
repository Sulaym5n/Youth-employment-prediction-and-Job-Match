import { Module } from '@nestjs/common';
import { JobSeekersModule } from '../job-seekers/job-seekers.module';
import { MatchingModule } from '../matching/matching.module';
import { EmployerApplicationsController, SeekerApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  imports: [JobSeekersModule, MatchingModule],
  controllers: [SeekerApplicationsController, EmployerApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
