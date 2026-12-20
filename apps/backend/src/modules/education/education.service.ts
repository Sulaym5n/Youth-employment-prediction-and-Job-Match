import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { JobSeekersService } from '../job-seekers/job-seekers.service';
import { CreateCertificationDto, CreateEducationDto, UpdateCertificationDto, UpdateEducationDto } from './dto/education.dto';

const MAX_ITEMS = 20;

@Injectable()
export class EducationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobSeekers: JobSeekersService,
  ) {}

  // ------------------------------------------------------------ education
  async listEducation(userId: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    return this.prisma.education.findMany({ where: { profileId }, orderBy: [{ isCurrent: 'desc' }, { endYear: 'desc' }] });
  }

  async createEducation(userId: string, dto: CreateEducationDto) {
    validateYears(dto.startYear, dto.endYear);
    const profileId = await this.jobSeekers.getProfileId(userId);
    if ((await this.prisma.education.count({ where: { profileId } })) >= MAX_ITEMS) {
      throw new BadRequestException('Too many education entries');
    }
    const created = await this.prisma.education.create({ data: { ...dto, profileId } });
    await this.jobSeekers.touch(profileId);
    return created;
  }

  async updateEducation(userId: string, id: string, dto: UpdateEducationDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const existing = await this.prisma.education.findFirst({ where: { id, profileId } });
    if (!existing) throw new NotFoundException('Education entry not found');
    const endYear = dto.isCurrent ? null : dto.endYear !== undefined ? dto.endYear : existing.endYear;
    validateYears(dto.startYear !== undefined ? dto.startYear ?? undefined : existing.startYear ?? undefined, endYear ?? undefined);
    // "currently studying" has no end year
    const updated = await this.prisma.education.update({ where: { id }, data: { ...dto, ...(dto.isCurrent ? { endYear: null } : {}) } });
    await this.jobSeekers.touch(profileId);
    return updated;
  }

  async deleteEducation(userId: string, id: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const res = await this.prisma.education.deleteMany({ where: { id, profileId } });
    if (res.count === 0) throw new NotFoundException('Education entry not found');
    await this.jobSeekers.touch(profileId);
    return { deleted: true };
  }

  // ------------------------------------------------------- certifications
  async listCertifications(userId: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    return this.prisma.certification.findMany({ where: { profileId }, orderBy: { issueDate: 'desc' } });
  }

  async createCertification(userId: string, dto: CreateCertificationDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    if ((await this.prisma.certification.count({ where: { profileId } })) >= MAX_ITEMS) {
      throw new BadRequestException('Too many certifications');
    }
    const created = await this.prisma.certification.create({ data: { ...toCertData(dto), profileId, type: dto.type, name: dto.name } });
    await this.jobSeekers.touch(profileId);
    return created;
  }

  async updateCertification(userId: string, id: string, dto: UpdateCertificationDto) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const res = await this.prisma.certification.updateMany({ where: { id, profileId }, data: toCertData(dto) });
    if (res.count === 0) throw new NotFoundException('Certification not found');
    await this.jobSeekers.touch(profileId);
    return this.prisma.certification.findUniqueOrThrow({ where: { id } });
  }

  async deleteCertification(userId: string, id: string) {
    const profileId = await this.jobSeekers.getProfileId(userId);
    const res = await this.prisma.certification.deleteMany({ where: { id, profileId } });
    if (res.count === 0) throw new NotFoundException('Certification not found');
    await this.jobSeekers.touch(profileId);
    return { deleted: true };
  }
}

function validateYears(start?: number, end?: number) {
  if (start && end && end < start) throw new BadRequestException('End year cannot be before start year');
}

function toCertData(dto: UpdateCertificationDto) {
  const { issueDate, expiryDate, ...rest } = dto;
  if (issueDate && expiryDate && new Date(expiryDate) < new Date(issueDate)) {
    throw new BadRequestException('Expiry date cannot be before issue date');
  }
  return {
    ...rest,
    ...(issueDate !== undefined ? { issueDate: issueDate ? new Date(issueDate) : null } : {}),
    ...(expiryDate !== undefined ? { expiryDate: expiryDate ? new Date(expiryDate) : null } : {}),
  };
}
