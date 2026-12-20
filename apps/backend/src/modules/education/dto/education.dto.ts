import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { CredentialType, EducationLevel } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateEducationDto {
  @ApiProperty({ enum: EducationLevel }) @IsEnum(EducationLevel)
  level: EducationLevel;

  @ApiProperty({ example: 'Gambia Technical Training Institute' })
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(160)
  institution: string;

  @ApiPropertyOptional({ example: 'Certificate in Electrical Installation' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(160)
  qualification?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  fieldOfStudy?: string;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1950) @Max(2100)
  startYear?: number;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1950) @Max(2100)
  endYear?: number;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isCurrent?: boolean;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(60)
  grade?: string;
}
export class UpdateEducationDto extends PartialType(CreateEducationDto) {}

export class CreateCertificationDto {
  @ApiProperty({ enum: CredentialType }) @IsEnum(CredentialType)
  type: CredentialType;

  @ApiProperty({ example: 'Solar PV Installation' })
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(160)
  name: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(160)
  issuingOrganization?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  issueDate?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  expiryDate?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  credentialId?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(1000)
  description?: string;
}
export class UpdateCertificationDto extends PartialType(CreateCertificationDto) {}
