import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UpdateAccountDto {
  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80)
  firstName?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @IsString() @MinLength(1) @MaxLength(80)
  lastName?: string;

  @ApiPropertyOptional() @IsOptional() @Transform(trim) @Matches(/^\+?[0-9 ]{7,20}$/, { message: 'Phone number is not valid' })
  phone?: string;
}

export class DeactivateAccountDto {
  @ApiPropertyOptional() @IsString() @MaxLength(128)
  password: string;
}
