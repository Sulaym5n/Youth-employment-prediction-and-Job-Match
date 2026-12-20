import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { EmploymentType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateExperienceDto {
  @ApiProperty({ example: 'Tailor' }) @Transform(trim) @IsString() @MinLength(2) @MaxLength(120)
  jobTitle: string;

  @ApiPropertyOptional({ description: 'Leave empty for self-employment' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(160)
  employerName?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  location?: string;

  @ApiPropertyOptional({ enum: EmploymentType }) @IsOptional() @IsEnum(EmploymentType)
  employmentType?: EmploymentType;

  @ApiPropertyOptional({ description: 'Informal work (market trading, farming, family business...)' })
  @IsOptional() @IsBoolean()
  isInformal?: boolean;

  @ApiProperty({ example: '2020-01-01' }) @IsDateString()
  startDate: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  endDate?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isCurrent?: boolean;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(2000)
  description?: string;
}
export class UpdateExperienceDto extends PartialType(CreateExperienceDto) {}
