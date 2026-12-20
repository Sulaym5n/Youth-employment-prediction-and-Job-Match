import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AccountStatus, ApplicationStatus, CompanyStatus, DeliveryStatus, NotificationChannel, Role, VacancyStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';
import { PASSWORD_MESSAGE, PASSWORD_RULE } from '../../auth/dto/auth.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class SearchQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(100)
  q?: string;
}

export class AdminUsersQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({ enum: Role }) @IsOptional() @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ enum: AccountStatus }) @IsOptional() @IsEnum(AccountStatus)
  status?: AccountStatus;
}

export class UpdateUserStatusDto {
  @ApiProperty({ enum: AccountStatus }) @IsEnum(AccountStatus)
  status: AccountStatus;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  reason?: string;
}

export class CreateAdminDto {
  @ApiProperty() @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value)) @IsEmail()
  email: string;

  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80)
  firstName: string;

  @ApiProperty() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80)
  lastName: string;

  @ApiProperty() @IsString() @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;
}

export class AdminCompaniesQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({ enum: CompanyStatus }) @IsOptional() @IsEnum(CompanyStatus)
  status?: CompanyStatus;
}

export class UpdateCompanyStatusDto {
  @ApiProperty({ enum: [CompanyStatus.APPROVED, CompanyStatus.REJECTED, CompanyStatus.SUSPENDED] })
  @IsIn([CompanyStatus.APPROVED, CompanyStatus.REJECTED, CompanyStatus.SUSPENDED])
  status: CompanyStatus;

  @ApiPropertyOptional({ description: 'Required when rejecting or suspending' })
  @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  reason?: string;
}

export class AdminVacanciesQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({ enum: VacancyStatus }) @IsOptional() @IsEnum(VacancyStatus)
  status?: VacancyStatus;
}

export class ModerateVacancyDto {
  @ApiProperty({ enum: ['REMOVE', 'RESTORE'] }) @IsIn(['REMOVE', 'RESTORE'])
  action: 'REMOVE' | 'RESTORE';

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(500)
  note?: string;
}

export class CategoryDto {
  @ApiProperty() @Transform(trim) @IsString() @MinLength(2) @MaxLength(80)
  name: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(2) @MaxLength(80)
  name?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(300)
  description?: string;

  @ApiPropertyOptional() @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class AdminApplicationsQueryDto extends SearchQueryDto {
  @ApiPropertyOptional({ enum: ApplicationStatus }) @IsOptional() @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;
}

export class AdminDeliveriesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: DeliveryStatus }) @IsOptional() @IsEnum(DeliveryStatus)
  status?: DeliveryStatus;

  @ApiPropertyOptional({ enum: NotificationChannel }) @IsOptional() @IsEnum(NotificationChannel)
  channel?: NotificationChannel;
}

export class AuditQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  action?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MaxLength(80)
  entityType?: string;
}

export class ReportQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsDateString()
  from?: string;

  @ApiPropertyOptional() @IsOptional() @IsDateString()
  to?: string;
}
