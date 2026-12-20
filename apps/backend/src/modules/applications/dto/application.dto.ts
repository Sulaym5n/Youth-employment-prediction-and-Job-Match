import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ApplicationStatus, InterviewMode, InterviewStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUrl, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const emptyToUndefined = ({ value }: { value: unknown }) => (value === '' || value === 'null' ? undefined : value);

/** Multipart body for POST /jobs/:id/applications (files: `cv`, `coverLetter`). */
export class ApplyDto {
  @ApiPropertyOptional({ description: 'Cover letter text (alternative or addition to a file)' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(5000)
  coverLetterText?: string;

  @ApiPropertyOptional({ description: 'Use one of your saved CVs. Defaults to your default CV.' })
  @IsOptional() @Transform(emptyToUndefined) @IsUUID()
  cvId?: string;
}

export class SeekerApplicationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ApplicationStatus }) @IsOptional() @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;
}

export class EmployerApplicationsQueryDto extends SeekerApplicationsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID()
  vacancyId?: string;

  @ApiPropertyOptional({ enum: ['newest', 'match'] })
  @IsOptional() @IsString()
  sort?: 'newest' | 'match';
}

export class UpdateApplicationStatusDto {
  @ApiProperty({ enum: [ApplicationStatus.UNDER_REVIEW, ApplicationStatus.SHORTLISTED, ApplicationStatus.ACCEPTED, ApplicationStatus.REJECTED] })
  @IsEnum(ApplicationStatus)
  status: ApplicationStatus;

  @ApiPropertyOptional({ description: 'Message shown to the applicant' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000)
  note?: string;
}

export class UpdateEmployerNotesDto {
  @ApiProperty() @Transform(trim) @IsString() @MaxLength(5000)
  employerNotes: string;
}

export class ScheduleInterviewDto {
  @ApiProperty({ example: '2027-01-15T10:00:00Z' }) @IsDateString()
  scheduledAt: string;

  @ApiPropertyOptional({ default: 30 }) @IsOptional() @Type(() => Number) @IsInt() @Min(10) @Max(480)
  durationMinutes?: number;

  @ApiPropertyOptional({ enum: InterviewMode }) @IsOptional() @IsEnum(InterviewMode)
  mode?: InterviewMode;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  location?: string;

  @ApiPropertyOptional() @IsOptional() @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  meetingLink?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000)
  notes?: string;
}

export class UpdateInterviewDto {
  @ApiProperty({ enum: InterviewStatus }) @IsEnum(InterviewStatus)
  status: InterviewStatus;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000)
  notes?: string;
}
