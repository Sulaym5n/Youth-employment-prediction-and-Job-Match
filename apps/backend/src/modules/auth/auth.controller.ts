import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AppConfig } from '../../config/configuration';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { AuthService, ClientMeta, SessionResult } from './auth.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RegisterEmployerDto,
  RegisterJobSeekerDto,
  ResetPasswordDto,
  TokenDto,
} from './dto/auth.dto';

export const REFRESH_COOKIE = 'ep_refresh';

/** Strict limit for credential endpoints: 10 attempts per minute per IP. */
const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  private readonly cookiePath: string;
  private readonly secureCookies: boolean;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<AppConfig, true>,
  ) {
    this.cookiePath = `/${config.get('apiPrefix', { infer: true })}/auth`;
    this.secureCookies = config.get('isProduction', { infer: true });
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('job-seeker/register')
  @ApiOperation({ summary: 'Register a job seeker account' })
  async registerJobSeeker(@Body() dto: RegisterJobSeekerDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respondWithSession(await this.auth.registerJobSeeker(dto, meta(req)), res);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('employer/register')
  @ApiOperation({ summary: 'Register an employer account and company (pending admin approval)' })
  async registerEmployer(@Body() dto: RegisterEmployerDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respondWithSession(await this.auth.registerEmployer(dto, meta(req)), res);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.respondWithSession(await this.auth.login(dto, meta(req)), res);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate the refresh-token cookie and obtain a new access token' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      return this.respondWithSession(await this.auth.refresh(req.cookies?.[REFRESH_COOKIE], meta(req)), res);
    } catch (err) {
      this.clearCookie(res);
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    this.clearCookie(res);
    return { loggedOut: true };
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
    return { message: 'If an account exists for that email, a reset link has been sent.' };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
    return { message: 'Password updated. Please log in with your new password.' };
  }

  @ApiBearerAuth()
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @Res({ passthrough: true }) res: Response) {
    await this.auth.changePassword(user.id, dto);
    this.clearCookie(res);
    return { message: 'Password changed. Please log in again.' };
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: TokenDto) {
    await this.auth.verifyEmail(dto.token);
    return { verified: true };
  }

  @ApiBearerAuth()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@CurrentUser() user: AuthUser) {
    await this.auth.resendVerification(user.id);
    return { sent: true };
  }

  private respondWithSession(session: SessionResult, res: Response) {
    res.cookie(REFRESH_COOKIE, session.refresh.token, {
      httpOnly: true,
      secure: this.secureCookies,
      sameSite: 'strict',
      path: this.cookiePath,
      expires: session.refresh.expiresAt,
    });
    return { accessToken: session.accessToken, user: session.user };
  }

  private clearCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE, { httpOnly: true, secure: this.secureCookies, sameSite: 'strict', path: this.cookiePath });
  }
}

function meta(req: Request): ClientMeta {
  return { userAgent: req.headers['user-agent'], ipAddress: req.ip };
}
