import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role, UserTokenType } from '@prisma/client';
import { randomUUID } from 'crypto';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { randomToken, sha256 } from '../../common/utils/crypto';
import { JwtAccessPayload } from '../../common/types/auth-user';

export interface IssuedRefreshToken {
  token: string;
  expiresAt: Date;
}

interface ClientMeta {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class TokensService {
  private readonly logger = new Logger(TokensService.name);
  private readonly refreshTtlDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    config: ConfigService<AppConfig, true>,
  ) {
    this.refreshTtlDays = config.get('jwt', { infer: true }).refreshTtlDays;
  }

  signAccessToken(user: { id: string; email: string; role: Role }): string {
    const payload: JwtAccessPayload = { sub: user.id, email: user.email, role: user.role };
    return this.jwt.sign(payload);
  }

  async issueRefreshToken(userId: string, meta: ClientMeta, familyId: string = randomUUID()): Promise<IssuedRefreshToken> {
    const token = randomToken(48);
    const expiresAt = new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: sha256(token),
        expiresAt,
        userAgent: meta.userAgent?.slice(0, 255),
        ipAddress: meta.ipAddress,
      },
    });
    return { token, expiresAt };
  }

  /**
   * Single-use rotation. Presenting an already-revoked token indicates theft,
   * so the whole token family is revoked and the user must log in again.
   */
  async rotateRefreshToken(token: string, meta: ClientMeta): Promise<{ userId: string; refresh: IssuedRefreshToken }> {
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!existing) throw new UnauthorizedException('Invalid session');

    if (existing.revokedAt) {
      this.logger.warn(`Refresh token reuse detected for user ${existing.userId}; revoking family`);
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session expired, please log in again');
    }
    if (existing.expiresAt < new Date()) throw new UnauthorizedException('Session expired, please log in again');

    // Conditional update guards against two concurrent refreshes both succeeding.
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count !== 1) throw new UnauthorizedException('Session expired, please log in again');

    const refresh = await this.issueRefreshToken(existing.userId, meta, existing.familyId);
    return { userId: existing.userId, refresh };
  }

  async revokeRefreshToken(token: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: sha256(token), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  /** Creates a single-use e-mail token, invalidating older unused ones of the same type. */
  async createUserToken(userId: string, type: UserTokenType, ttlMinutes: number): Promise<string> {
    const token = randomToken(32);
    await this.prisma.$transaction([
      this.prisma.userToken.updateMany({ where: { userId, type, usedAt: null }, data: { usedAt: new Date() } }),
      this.prisma.userToken.create({
        data: { userId, type, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMinutes * 60_000) },
      }),
    ]);
    return token;
  }

  async consumeUserToken(token: string, type: UserTokenType): Promise<string> {
    const record = await this.prisma.userToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.type !== type || record.usedAt || record.expiresAt < new Date()) {
      throw new UnauthorizedException('This link is invalid or has expired');
    }
    const claimed = await this.prisma.userToken.updateMany({
      where: { id: record.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    if (claimed.count !== 1) throw new UnauthorizedException('This link is invalid or has expired');
    return record.userId;
  }
}
