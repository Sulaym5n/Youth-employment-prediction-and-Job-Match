import { BadRequestException, ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AccountStatus, CompanyStatus, NotificationType, Role, User, UserTokenType } from '@prisma/client';
import { compare, hash, hashSync } from 'bcryptjs';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../integrations/mail/mail.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ChangePasswordDto, LoginDto, RegisterEmployerDto, RegisterJobSeekerDto } from './dto/auth.dto';
import { IssuedRefreshToken, TokensService } from './tokens.service';

const BCRYPT_ROUNDS = 12;
// A real hash used to equalise timing when the e-mail is unknown.
const DUMMY_HASH = hashSync('timing-equaliser-not-a-real-password', BCRYPT_ROUNDS);

export interface ClientMeta {
  userAgent?: string;
  ipAddress?: string;
}

export interface SessionResult {
  accessToken: string;
  refresh: IssuedRefreshToken;
  user: PublicUser;
}

export interface PublicUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  phone: string | null;
  emailVerified: boolean;
  companyStatus?: CompanyStatus | null;
}

export async function hashPassword(password: string): Promise<string> {
  return hash(password, BCRYPT_ROUNDS);
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async registerJobSeeker(dto: RegisterJobSeekerDto, meta: ClientMeta): Promise<SessionResult> {
    await this.assertEmailAvailable(dto.email);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash: await hashPassword(dto.password),
        role: Role.JOB_SEEKER,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        jobSeekerProfile: { create: {} },
      },
    });
    await this.audit.record({ actorId: user.id, action: 'auth.register', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress, metadata: { role: user.role } });
    await this.sendVerificationEmail(user);
    return this.startSession(user, meta);
  }

  async registerEmployer(dto: RegisterEmployerDto, meta: ClientMeta): Promise<SessionResult> {
    await this.assertEmailAvailable(dto.email);
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash: await hashPassword(dto.password),
        role: Role.EMPLOYER,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        company: {
          create: {
            name: dto.companyName,
            industry: dto.industry,
            region: dto.region,
            registrationNumber: dto.registrationNumber,
            email: dto.email,
            phone: dto.phone,
            status: CompanyStatus.PENDING,
          },
        },
      },
    });
    await this.audit.record({ actorId: user.id, action: 'auth.register', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress, metadata: { role: user.role } });
    await this.notifications.notifyAdmins({
      type: NotificationType.COMPANY_STATUS_CHANGED,
      title: 'New employer awaiting approval',
      body: `${dto.companyName} registered and is waiting for review.`,
      link: '/admin/employers?status=PENDING',
      email: true,
    });
    await this.sendVerificationEmail(user);
    return this.startSession(user, meta);
  }

  async login(dto: LoginDto, meta: ClientMeta): Promise<SessionResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const valid = await compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      await this.audit.record({ action: 'auth.login_failed', entityType: 'User', entityId: user?.id, ipAddress: meta.ipAddress, metadata: { email: dto.email } });
      throw new UnauthorizedException('Incorrect email or password');
    }
    if (user.status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException(
        user.status === AccountStatus.SUSPENDED
          ? 'Your account has been suspended. Contact support for help.'
          : 'This account has been deactivated.',
      );
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.audit.record({ actorId: user.id, action: 'auth.login', entityType: 'User', entityId: user.id, ipAddress: meta.ipAddress });
    return this.startSession(user, meta);
  }

  async refresh(refreshToken: string | undefined, meta: ClientMeta): Promise<SessionResult> {
    if (!refreshToken) throw new UnauthorizedException('No active session');
    const { userId, refresh } = await this.tokens.rotateRefreshToken(refreshToken, meta);
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.status !== AccountStatus.ACTIVE) {
      await this.tokens.revokeAllForUser(userId);
      throw new UnauthorizedException('Account is not active');
    }
    return { accessToken: this.tokens.signAccessToken(user), refresh, user: await this.toPublicUser(user) };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.tokens.revokeRefreshToken(refreshToken);
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return this.toPublicUser(user);
  }

  /** Always succeeds from the caller's point of view to avoid account enumeration. */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.status !== AccountStatus.ACTIVE) return;
    const token = await this.tokens.createUserToken(user.id, UserTokenType.PASSWORD_RESET, 60);
    const link = `${this.mail.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.mail
      .send({
        to: user.email,
        subject: 'Reset your Gambia Jobs password',
        text: `Hello ${user.firstName},\n\nWe received a request to reset your password. Use the link below within 60 minutes:\n\n${link}\n\nIf you did not request this, you can ignore this e-mail.`,
      })
      .catch(() => undefined);
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const userId = await this.tokens.consumeUserToken(token, UserTokenType.PASSWORD_RESET);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
    await this.tokens.revokeAllForUser(userId);
    await this.audit.record({ actorId: userId, action: 'auth.password_reset', entityType: 'User', entityId: userId });
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(dto.newPassword) } });
    await this.tokens.revokeAllForUser(userId);
    await this.audit.record({ actorId: userId, action: 'auth.password_changed', entityType: 'User', entityId: userId });
  }

  async verifyEmail(token: string): Promise<void> {
    const userId = await this.tokens.consumeUserToken(token, UserTokenType.EMAIL_VERIFICATION);
    await this.prisma.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
  }

  async resendVerification(userId: string): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.emailVerifiedAt) throw new BadRequestException('Email is already verified');
    await this.sendVerificationEmail(user);
  }

  private async sendVerificationEmail(user: User): Promise<void> {
    const token = await this.tokens.createUserToken(user.id, UserTokenType.EMAIL_VERIFICATION, 60 * 48);
    const link = `${this.mail.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
    // Registration must not fail because the mail server is down.
    await this.mail
      .send({
        to: user.email,
        subject: 'Confirm your Gambia Jobs e-mail address',
        text: `Welcome ${user.firstName}!\n\nPlease confirm your e-mail address by opening this link (valid for 48 hours):\n\n${link}`,
      })
      .catch(() => undefined);
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    const exists = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (exists) throw new ConflictException('An account with this email already exists');
  }

  private async startSession(user: User, meta: ClientMeta): Promise<SessionResult> {
    const refresh = await this.tokens.issueRefreshToken(user.id, meta);
    return { accessToken: this.tokens.signAccessToken(user), refresh, user: await this.toPublicUser(user) };
  }

  async toPublicUser(user: User): Promise<PublicUser> {
    let companyStatus: CompanyStatus | null | undefined;
    if (user.role === Role.EMPLOYER) {
      const company = await this.prisma.company.findUnique({ where: { ownerId: user.id }, select: { status: true } });
      companyStatus = company?.status ?? null;
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      emailVerified: !!user.emailVerifiedAt,
      ...(companyStatus !== undefined ? { companyStatus } : {}),
    };
  }
}
