import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { AdminService } from './admin.service';
import {
  AdminApplicationsQueryDto,
  AdminCompaniesQueryDto,
  AdminDeliveriesQueryDto,
  AdminUsersQueryDto,
  AdminVacanciesQueryDto,
  AuditQueryDto,
  CategoryDto,
  CreateAdminDto,
  ModerateVacancyDto,
  ReportQueryDto,
  UpdateCategoryDto,
  UpdateCompanyStatusDto,
  UpdateUserStatusDto,
} from './dto/admin.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly service: AdminService) {}

  @Get('dashboard')
  dashboard() {
    return this.service.dashboard();
  }

  @Get('users')
  users(@Query() q: AdminUsersQueryDto) {
    return this.service.listUsers(q);
  }

  @Get('users/:id')
  user(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getUser(id);
  }

  @Patch('users/:id/status')
  userStatus(@CurrentUser() a: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserStatusDto, @Req() req: Request) {
    return this.service.updateUserStatus(a.id, id, dto, req.ip);
  }

  @Post('admins')
  createAdmin(@CurrentUser() a: AuthUser, @Body() dto: CreateAdminDto, @Req() req: Request) {
    return this.service.createAdmin(a.id, dto, req.ip);
  }

  @Get('companies')
  companies(@Query() q: AdminCompaniesQueryDto) {
    return this.service.listCompanies(q);
  }

  @Get('companies/:id')
  company(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getCompany(id);
  }

  @Patch('companies/:id/status')
  companyStatus(@CurrentUser() a: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCompanyStatusDto, @Req() req: Request) {
    return this.service.updateCompanyStatus(a.id, id, dto, req.ip);
  }

  @Get('vacancies')
  vacancies(@Query() q: AdminVacanciesQueryDto) {
    return this.service.listVacancies(q);
  }

  @Patch('vacancies/:id/moderate')
  moderate(@CurrentUser() a: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ModerateVacancyDto, @Req() req: Request) {
    return this.service.moderateVacancy(a.id, id, dto, req.ip);
  }

  @Get('categories')
  categories() {
    return this.service.listCategories();
  }

  @Post('categories')
  createCategory(@CurrentUser() a: AuthUser, @Body() dto: CategoryDto) {
    return this.service.createCategory(a.id, dto);
  }

  @Patch('categories/:id')
  updateCategory(@CurrentUser() a: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.service.updateCategory(a.id, id, dto);
  }

  @Get('applications')
  applications(@Query() q: AdminApplicationsQueryDto) {
    return this.service.listApplications(q);
  }

  @Get('notifications/deliveries')
  deliveries(@Query() q: AdminDeliveriesQueryDto) {
    return this.service.listDeliveries(q);
  }

  @Post('notifications/deliveries/:id/retry')
  @HttpCode(200)
  retry(@CurrentUser() a: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.retryDelivery(a.id, id);
  }

  @Get('audit-logs')
  audit(@Query() q: AuditQueryDto) {
    return this.service.listAudit(q);
  }

  @Get('reports')
  report(@Query() q: ReportQueryDto) {
    return this.service.report(q);
  }
}
