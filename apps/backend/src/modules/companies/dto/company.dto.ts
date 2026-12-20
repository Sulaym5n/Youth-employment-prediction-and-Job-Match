import { ApiPropertyOptional } from '@nestjs/swagger';
import { CompanySize, Region } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateCompanyDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(2) @MaxLength(160)
  name?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  registrationNumber?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(120)
  industry?: string;

  @ApiPropertyOptional({ enum: CompanySize }) @IsOptional() @IsEnum(CompanySize)
  size?: CompanySize;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  website?: string;

  @ApiPropertyOptional() @IsOptional() @IsEmail()
  email?: string;

  @ApiPropertyOptional() @IsOptional() @Matches(/^\+?[0-9 ]{7,20}$/, { message: 'Phone number is not valid' })
  phone?: string;

  @ApiPropertyOptional({ enum: Region }) @IsOptional() @IsEnum(Region)
  region?: Region;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  address?: string;
}
