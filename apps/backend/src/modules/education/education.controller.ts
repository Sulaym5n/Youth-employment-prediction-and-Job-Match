import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { CreateCertificationDto, CreateEducationDto, UpdateCertificationDto, UpdateEducationDto } from './dto/education.dto';
import { EducationService } from './education.service';

@ApiTags('Education & training')
@ApiBearerAuth()
@Roles(Role.JOB_SEEKER)
@Controller('job-seekers/me')
export class EducationController {
  constructor(private readonly service: EducationService) {}

  @Get('educations')
  list(@CurrentUser() u: AuthUser) {
    return this.service.listEducation(u.id);
  }

  @Post('educations')
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateEducationDto) {
    return this.service.createEducation(u.id, dto);
  }

  @Patch('educations/:id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEducationDto) {
    return this.service.updateEducation(u.id, id, dto);
  }

  @Delete('educations/:id')
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteEducation(u.id, id);
  }

  @Get('certifications')
  listCerts(@CurrentUser() u: AuthUser) {
    return this.service.listCertifications(u.id);
  }

  @Post('certifications')
  createCert(@CurrentUser() u: AuthUser, @Body() dto: CreateCertificationDto) {
    return this.service.createCertification(u.id, dto);
  }

  @Patch('certifications/:id')
  updateCert(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCertificationDto) {
    return this.service.updateCertification(u.id, id, dto);
  }

  @Delete('certifications/:id')
  removeCert(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCertification(u.id, id);
  }
}
