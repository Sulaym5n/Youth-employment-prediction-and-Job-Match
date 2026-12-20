import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { JobSeekersService } from '../job-seekers/job-seekers.service';
import { CreateExperienceDto, UpdateExperienceDto } from './dto/experience.dto';

@Injectable()
export class ExperienceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobSeekers: JobSeekersService,
  ) {}

  async list(userId: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    return this.prisma.workExperience.findMany({ where: { profileId }, orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }] });
  }

  async create(userId: string, dto: CreateExperienceDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    if ((await this.prisma.workExperience.count({ where: { profileId } })) >= 30) {
      throw new BadRequestException('Too many experience entries');
    }
    const data = toData(dto);
    const created = await this.prisma.workExperience.create({
      data: { ...data, profileId, jobTitle: dto.jobTitle, startDate: new Date(dto.startDate) },
    });
    await this.recalculateYears(profileId);
    return created;
  }

  async update(userId: string, id: string, dto: UpdateExperienceDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const existing = await this.prisma.workExperience.findFirst({ where: { id, profileId } });
    if (!existing) throw new NotFoundException('Experience entry not found');
    const data = toData(dto, existing.startDate);
    const updated = await this.prisma.workExperience.update({ where: { id }, data });
    await this.recalculateYears(profileId);
    return updated;
  }

  async remove(userId: string, id: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const res = await this.prisma.workExperience.deleteMany({ where: { id, profileId } });
    if (res.count === 0) throw new NotFoundException('Experience entry not found');
    await this.recalculateYears(profileId);
    return { deleted: true };
  }

  /**
   * Keeps profile.yearsOfExperience in sync with the experience list
   * (overlapping periods are merged so they are not double counted).
   * If the user has no entries, their self-declared value is kept.
   */
  private async recalculateYears(profileId: string) {
    const items = await this.prisma.workExperience.findMany({ where: { profileId }, select: { startDate: true, endDate: true, isCurrent: true } });
    if (items.length === 0) return this.jobSeekers.touch(profileId);
    const ranges = items
      .map((i) => [i.startDate.getTime(), (i.isCurrent || !i.endDate ? new Date() : i.endDate).getTime()] as [number, number])
      .sort((a, b) => a[0] - b[0]);
    let total = 0;
    let [curStart, curEnd] = ranges[0];
    for (const [s, e] of ranges.slice(1)) {
      if (s <= curEnd) curEnd = Math.max(curEnd, e);
      else {
        total += curEnd - curStart;
        [curStart, curEnd] = [s, e];
      }
    }
    total += curEnd - curStart;
    const years = Math.floor(total / (365.25 * 24 * 3600 * 1000));
    await this.prisma.jobSeekerProfile.update({ where: { id: profileId }, data: { yearsOfExperience: years } });
  }
}

function toData(dto: UpdateExperienceDto, existingStart?: Date) {
  const { startDate, endDate, ...rest } = dto;
  const start = startDate ? new Date(startDate) : existingStart;
  const end = endDate ? new Date(endDate) : undefined;
  if (start && start > new Date()) throw new BadRequestException('Start date cannot be in the future');
  if (start && end && end < start) throw new BadRequestException('End date cannot be before start date');
  return {
    ...rest,
    ...(startDate ? { startDate: new Date(startDate) } : {}),
    ...(endDate !== undefined ? { endDate: end } : {}),
    ...(dto.isCurrent ? { endDate: null } : {}),
  };
}
