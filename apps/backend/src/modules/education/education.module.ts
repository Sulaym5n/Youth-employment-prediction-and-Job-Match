import { Module } from '@nestjs/common';
import { JobSeekersModule } from '../job-seekers/job-seekers.module';
import { EducationController } from './education.controller';
import { EducationService } from './education.service';

@Module({
  imports: [JobSeekersModule],
  controllers: [EducationController],
  providers: [EducationService],
})
export class EducationModule {}
