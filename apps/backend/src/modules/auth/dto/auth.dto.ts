import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Region } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lowerTrim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;
export const PASSWORD_MESSAGE = 'Password must be 8-128 characters and contain at least one letter and one number';

export class PasswordField {
  @ApiProperty({ example: 'Str0ngPassw0rd', minLength: 8 })
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  password: string;
}

export class RegisterJobSeekerDto extends PasswordField {
  @ApiProperty({ example: 'Awa' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName: string;

  @ApiProperty({ example: 'Jallow' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName: string;

  @ApiProperty({ example: 'awa.jallow@example.com' })
  @Transform(lowerTrim)
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiPropertyOptional({ example: '+2207000000' })
  @IsOptional()
  @Transform(trim)
  @Matches(/^\+?[0-9 ]{7,20}$/, { message: 'Phone number is not valid' })
  phone?: string;
}

export class RegisterEmployerDto extends RegisterJobSeekerDto {
  @ApiProperty({ example: 'Kombo Builders Ltd' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  companyName: string;

  @ApiPropertyOptional({ example: 'Construction' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  industry?: string;

  @ApiPropertyOptional({ enum: Region })
  @IsOptional()
  @IsEnum(Region)
  region?: Region;

  @ApiPropertyOptional({ description: 'Business registration number, if registered' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(80)
  registrationNumber?: string;
}

export class LoginDto {
  @ApiProperty()
  @Transform(lowerTrim)
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

export class ForgotPasswordDto {
  @ApiProperty()
  @Transform(lowerTrim)
  @IsEmail()
  email: string;
}

export class TokenDto {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token: string;
}

export class ResetPasswordDto extends PasswordField {
  @ApiProperty()
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @ApiProperty()
  @IsString()
  @Matches(PASSWORD_RULE, { message: PASSWORD_MESSAGE })
  newPassword: string;
}
