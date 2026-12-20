import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { CreateVacancyDto, EmployerVacancyQueryDto, SearchVacanciesDto, UpdateVacancyDto } from './dto/vacancy.dto';
import { VacanciesService } from './vacancies.service';

@ApiTags('Jobs (public)')
@Controller()
export class PublicVacanciesController {
  constructor(private readonly service: VacanciesService) {}

  @Public()
  @Get('jobs')
  @ApiOperation({ summary: 'Search and filter published vacancies' })
  search(@Query() dto: SearchVacanciesDto) {
    return this.service.search(dto);
  }

  @Public()
  @Get('jobs/:id')
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user?: AuthUser) {
    return this.service.getPublic(id, user);
  }

  @Public()
  @Get('job-categories')
  categories() {
    return this.service.listCategories();
  }
}

@ApiTags('Employer vacancies')
@ApiBearerAuth()
@Roles(Role.EMPLOYER)
@Controller('employer/jobs')
export class EmployerVacanciesController {
  constructor(private readonly service: VacanciesService) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() dto: EmployerVacancyQueryDto) {
    return this.service.listForEmployer(u.id, dto);
  }

  @Post()
  @ApiOperation({ summary: 'Create a vacancy (saved as a draft)' })
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateVacancyDto) {
    return this.service.create(u.id, dto);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getForEmployer(u.id, id);
  }

  @Put(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateVacancyDto) {
    return this.service.update(u.id, id, dto);
  }

  @Post(':id/publish')
  publish(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.publish(u.id, id);
  }

  @Post(':id/close')
  close(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.close(u.id, id);
  }

  @Delete(':id')
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteDraft(u.id, id);
  }
}
