import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SkillProficiency, SkillType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class AddUserSkillDto {
  @ApiProperty({ example: 'Electrical installation' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @ApiPropertyOptional({ enum: SkillType, description: 'Used only when the skill does not exist yet' })
  @IsOptional()
  @IsEnum(SkillType)
  type?: SkillType;

  @ApiPropertyOptional({ enum: SkillProficiency })
  @IsOptional()
  @IsEnum(SkillProficiency)
  proficiency?: SkillProficiency;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(60)
  yearsOfExperience?: number;
}

export class UpdateUserSkillDto {
  @ApiPropertyOptional({ enum: SkillProficiency }) @IsOptional() @IsEnum(SkillProficiency)
  proficiency?: SkillProficiency;

  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(60)
  yearsOfExperience?: number;
}

export class SkillSearchDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(60)
  q?: string;

  @ApiPropertyOptional({ enum: SkillType }) @IsOptional() @IsEnum(SkillType)
  type?: SkillType;
}
