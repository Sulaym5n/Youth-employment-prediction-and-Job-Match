import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  ApplicationMethod,
  EducationLevel,
  EmploymentType,
  JobType,
  Region,
  SalaryPeriod,
  VacancyStatus,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimArray = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)).filter(Boolean) : value;
const toBool = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);

export class CreateVacancyDto {
  @ApiProperty({ example: 'Solar Panel Installer' })
  @Transform(trim) @IsString() @MinLength(3) @MaxLength(140)
  title: string;

  @ApiProperty() @Transform(trim) @IsString() @MinLength(30) @MaxLength(10000)
  description: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(5000)
  responsibilities?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ enum: Region }) @IsOptional() @IsEnum(Region)
  region?: Region;

  @ApiPropertyOptional({ example: 'Brikama' }) @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  location?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isRemote?: boolean;

  @ApiProperty({ enum: EmploymentType }) @IsEnum(EmploymentType)
  employmentType: EmploymentType;

  @ApiPropertyOptional({ enum: JobType }) @IsOptional() @IsEnum(JobType)
  jobType?: JobType;

  @ApiPropertyOptional({ type: [String], example: ['Valid driving licence'] })
  @IsOptional() @Transform(trimArray) @IsArray() @ArrayMaxSize(15) @IsString({ each: true }) @MaxLength(200, { each: true })
  mandatoryRequirements?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional() @Transform(trimArray) @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(60, { each: true })
  requiredSkills?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional() @Transform(trimArray) @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(60, { each: true })
  preferredSkills?: string[];

  @ApiPropertyOptional({ enum: EducationLevel, nullable: true, description: 'Omit or null when no formal education is required' })
  @IsOptional() @IsEnum(EducationLevel)
  educationRequirement?: EducationLevel | null;

  @ApiPropertyOptional({ description: 'If false the education level is treated as a preference only' })
  @IsOptional() @IsBoolean()
  educationRequirementMandatory?: boolean;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(40)
  minExperienceYears?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100_000_000)
  salaryMin?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100_000_000)
  salaryMax?: number;

  @ApiPropertyOptional({ enum: SalaryPeriod }) @IsOptional() @IsEnum(SalaryPeriod)
  salaryPeriod?: SalaryPeriod;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000)
  positions?: number;

  @ApiPropertyOptional({ example: '2027-01-31T23:59:59Z' }) @IsOptional() @IsDateString()
  applicationDeadline?: string;

  @ApiPropertyOptional({ enum: ApplicationMethod }) @IsOptional() @IsEnum(ApplicationMethod)
  applicationMethod?: ApplicationMethod;

  @ApiPropertyOptional() @IsOptional() @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  externalApplicationUrl?: string;
}

export class UpdateVacancyDto extends PartialType(CreateVacancyDto) {}

export const VACANCY_SORTS = ['newest', 'deadline', 'salary'] as const;

export class SearchVacanciesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Keyword search on title, description and company' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100)
  q?: string;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional({ enum: Region }) @IsOptional() @IsEnum(Region)
  region?: Region;

  @ApiPropertyOptional({ enum: EmploymentType }) @IsOptional() @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional({ enum: JobType }) @IsOptional() @IsEnum(JobType)
  jobType?: JobType;

  @ApiPropertyOptional({ description: 'Only jobs requiring at most this many years' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(40)
  maxExperience?: number;

  @ApiPropertyOptional({ description: 'Only jobs with no formal education requirement' })
  @IsOptional() @Transform(toBool) @IsBoolean()
  noEducationRequired?: boolean;

  @ApiPropertyOptional() @IsOptional() @Transform(toBool) @IsBoolean()
  remote?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsUUID()
  companyId?: string;

  @ApiPropertyOptional({ enum: VACANCY_SORTS }) @IsOptional() @IsIn(VACANCY_SORTS)
  sort?: (typeof VACANCY_SORTS)[number];
}

export class EmployerVacancyQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: VacancyStatus }) @IsOptional() @IsEnum(VacancyStatus)
  status?: VacancyStatus;
}
