import { BadRequestException, Injectable } from '@nestjs/common';
import { AccountStatus, Role } from '@prisma/client';
import { compare } from 'bcryptjs';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { TokensService } from '../auth/tokens.service';
import { UpdateAccountDto } from './dto/user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly tokens: TokensService,
    private readonly audit: AuditService,
  ) {}

  async updateAccount(userId: string, dto: UpdateAccountDto) {
    const user = await this.prisma.user.update({ where: { id: userId }, data: dto });
    return this.auth.toPublicUser(user);
  }

  async deactivate(userId: string, password: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.role === Role.ADMIN) throw new BadRequestException('Administrator accounts must be deactivated by another administrator');
    if (!(await compare(password, user.passwordHash))) throw new BadRequestException('Password is incorrect');
    await this.prisma.user.update({ where: { id: userId }, data: { status: AccountStatus.DEACTIVATED } });
    await this.tokens.revokeAllForUser(userId);
    await this.audit.record({ actorId: userId, action: 'user.deactivate', entityType: 'User', entityId: userId });
    return { deactivated: true };
  }
}
