import { Injectable, NotFoundException } from '@nestjs/common';
import { Company, CompanyStatus, DocumentType, NotificationType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { StorageService, UploadedBinary } from '../../integrations/storage/storage.service';
import { AuditService } from '../audit/audit.service';
import { NotificationsService } from '../notifications/notifications.service';
import { publiclyVisibleWhere } from '../vacancies/vacancies.service';
import { UpdateCompanyDto } from './dto/company.dto';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async getMine(userId: string) {
    return present(await this.findByOwner(userId));
  }

  async updateMine(userId: string, dto: UpdateCompanyDto) {
    const company = await this.findByOwner(userId);
    // A rejected company that edits its details is resubmitted for review.
    const resubmit = company.status === CompanyStatus.REJECTED;
    const updated = await this.prisma.company.update({
      where: { id: company.id },
      data: { ...dto, ...(resubmit ? { status: CompanyStatus.PENDING, statusReason: null } : {}) },
    });
    await this.audit.record({ actorId: userId, action: 'company.update', entityType: 'Company', entityId: company.id, metadata: { resubmitted: resubmit } });
    if (resubmit) {
      await this.notifications.notifyAdmins({
        type: NotificationType.COMPANY_STATUS_CHANGED,
        title: 'Company resubmitted for approval',
        body: `${updated.name} updated its details and is awaiting review.`,
        link: '/admin/employers?status=PENDING',
      });
    }
    return present(updated);
  }

  async uploadLogo(userId: string, file: UploadedBinary | undefined) {
    const company = await this.findByOwner(userId);
    const stored = await this.storage.save(userId, DocumentType.COMPANY_LOGO, file);
    const updated = await this.prisma.company.update({ where: { id: company.id }, data: { logoFileId: stored.id } });
    if (company.logoFileId) {
      await this.prisma.storedFile.update({ where: { id: company.logoFileId }, data: { deletedAt: new Date() } });
    }
    return present(updated);
  }

  async removeLogo(userId: string) {
    const company = await this.findByOwner(userId);
    if (company.logoFileId) {
      await this.prisma.$transaction([
        this.prisma.company.update({ where: { id: company.id }, data: { logoFileId: null } }),
        this.prisma.storedFile.update({ where: { id: company.logoFileId }, data: { deletedAt: new Date() } }),
      ]);
    }
    return present({ ...company, logoFileId: null });
  }

  async getPublic(id: string) {
    const company = await this.prisma.company.findFirst({ where: { id, status: CompanyStatus.APPROVED } });
    if (!company) throw new NotFoundException('Company not found');
    const openVacancies = await this.prisma.vacancy.count({ where: { companyId: id, ...publiclyVisibleWhere() } });
    return {
      id: company.id,
      name: company.name,
      industry: company.industry,
      size: company.size,
      description: company.description,
      website: company.website,
      region: company.region,
      hasLogo: !!company.logoFileId,
      openVacancies,
    };
  }

  /** Logos are public brand assets (unlike CVs), but only for non-suspended companies. */
  async openLogo(companyId: string) {
    const company = await this.prisma.company.findUnique({ where: { id: companyId }, include: { logo: true } });
    if (!company?.logo || company.logo.deletedAt || company.status === CompanyStatus.SUSPENDED) {
      throw new NotFoundException('Logo not found');
    }
    return { file: company.logo, stream: this.storage.open(company.logo) };
  }

  private async findByOwner(userId: string): Promise<Company> {
    const company = await this.prisma.company.findUnique({ where: { ownerId: userId } });
    if (!company) throw new NotFoundException('No company is registered for this account');
    return company;
  }
}

function present(c: Company) {
  const { logoFileId, ownerId: _o, reviewedById: _r, ...rest } = c;
  return { ...rest, hasLogo: !!logoFileId };
}
