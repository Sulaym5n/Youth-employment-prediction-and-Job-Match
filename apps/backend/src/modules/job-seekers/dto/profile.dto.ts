import { ApiPropertyOptional } from '@nestjs/swagger';
import { EducationLevel, EmploymentType, Gender, Region } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateProfileDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @Matches(/^\+?[0-9 ]{7,20}$/, { message: 'Phone number is not valid' })
  phone?: string;

  @ApiPropertyOptional({ example: 'Experienced electrician and solar installer' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(160)
  headline?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(3000)
  summary?: string;

  @ApiPropertyOptional({ example: '1998-04-12' }) @IsOptional() @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ enum: Gender }) @IsOptional() @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ enum: Region }) @IsOptional() @IsEnum(Region)
  region?: Region;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  town?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  nationality?: string;

  @ApiPropertyOptional({ enum: EducationLevel, description: 'NONE is a valid answer' })
  @IsOptional() @IsEnum(EducationLevel)
  highestEducationLevel?: EducationLevel;

  @ApiPropertyOptional({ minimum: 0, maximum: 60 }) @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(60)
  yearsOfExperience?: number;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isCurrentlyWorking?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  hasDisability?: boolean;

  @ApiPropertyOptional({ enum: Region, isArray: true })
  @IsOptional() @IsArray() @ArrayMaxSize(8) @IsEnum(Region, { each: true })
  preferredRegions?: Region[];

  @ApiPropertyOptional({ enum: EmploymentType, isArray: true })
  @IsOptional() @IsArray() @ArrayMaxSize(9) @IsEnum(EmploymentType, { each: true })
  preferredEmploymentTypes?: EmploymentType[];

  @ApiPropertyOptional({ type: [String], description: 'Job category ids' })
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsUUID('4', { each: true })
  preferredCategoryIds?: string[];

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  willingToRelocate?: boolean;

  @ApiPropertyOptional({ description: 'Expected monthly salary in GMD' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000_000)
  expectedSalaryMin?: number;
}

export class NotificationPreferencesDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  notifyNewVacancies?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  notifyApplicationUpdates?: boolean;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  emailNotifications?: boolean;
}
