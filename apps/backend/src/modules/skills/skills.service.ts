import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Skill, SkillType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { normalizeSkillName, titleCaseSkill } from '../../common/utils/text';
import { JobSeekersService } from '../job-seekers/job-seekers.service';
import { AddUserSkillDto, SkillSearchDto, UpdateUserSkillDto } from './dto/skill.dto';

const MAX_SKILLS = 50;

@Injectable()
export class SkillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobSeekers: JobSeekersService,
  ) {}

  search(dto: SkillSearchDto) {
    const where: Prisma.SkillWhereInput = {};
    if (dto.q) where.normalizedName = { contains: normalizeSkillName(dto.q) };
    if (dto.type) where.type = dto.type;
    return this.prisma.skill.findMany({ where, orderBy: { name: 'asc' }, take: 25, select: { id: true, name: true, type: true } });
  }

  /** Finds skills by name, creating any that do not exist yet (case-insensitive). */
  async findOrCreateMany(names: string[], type: SkillType = SkillType.TECHNICAL, tx: Prisma.TransactionClient = this.prisma): Promise<Skill[]> {
    const unique = new Map<string, string>();
    for (const raw of names) {
      const normalized = normalizeSkillName(raw);
      if (normalized && normalized.length <= 60) unique.set(normalized, titleCaseSkill(raw));
    }
    const result: Skill[] = [];
    for (const [normalizedName, name] of unique) {
      result.push(
        await tx.skill.upsert({ where: { normalizedName }, create: { name, normalizedName, type }, update: {} }),
      );
    }
    return result;
  }

  async addToProfile(userId: string, dto: AddUserSkillDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const count = await this.prisma.userSkill.count({ where: { profileId } });
    if (count >= MAX_SKILLS) throw new BadRequestException(`You can add at most ${MAX_SKILLS} skills`);
    const [skill] = await this.findOrCreateMany([dto.name], dto.type);
    if (!skill) throw new BadRequestException('Skill name is not valid');
    await this.prisma.userSkill.upsert({
      where: { profileId_skillId: { profileId, skillId: skill.id } },
      create: { profileId, skillId: skill.id, proficiency: dto.proficiency, yearsOfExperience: dto.yearsOfExperience },
      update: { proficiency: dto.proficiency, yearsOfExperience: dto.yearsOfExperience },
    });
    await this.jobSeekers.touch(profileId);
    return this.listForProfile(profileId);
  }

  async updateOnProfile(userId: string, userSkillId: string, dto: UpdateUserSkillDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const res = await this.prisma.userSkill.updateMany({ where: { id: userSkillId, profileId }, data: dto });
    if (res.count === 0) throw new NotFoundException('Skill not found on your profile');
    await this.jobSeekers.touch(profileId);
    return this.listForProfile(profileId);
  }

  async removeFromProfile(userId: string, userSkillId: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const res = await this.prisma.userSkill.deleteMany({ where: { id: userSkillId, profileId } });
    if (res.count === 0) throw new NotFoundException('Skill not found on your profile');
    await this.jobSeekers.touch(profileId);
    return this.listForProfile(profileId);
  }

  async listMine(userId: string) {
    return this.listForProfile(await this.jobSeekers.getProfileId(userId));
  }

  private async listForProfile(profileId: string) {
    const rows = await this.prisma.userSkill.findMany({ where: { profileId }, include: { skill: true }, orderBy: { createdAt: 'asc' } });
    return rows.map((r) => ({
      id: r.id,
      skillId: r.skillId,
      name: r.skill.name,
      type: r.skill.type,
      proficiency: r.proficiency,
      yearsOfExperience: r.yearsOfExperience,
    }));
  }
}
