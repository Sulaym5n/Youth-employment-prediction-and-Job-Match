import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { AddUserSkillDto, SkillSearchDto, UpdateUserSkillDto } from './dto/skill.dto';
import { SkillsService } from './skills.service';

@ApiTags('Skills')
@Controller()
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Public()
  @Get('skills')
  search(@Query() dto: SkillSearchDto) {
    return this.skills.search(dto);
  }

  @ApiBearerAuth()
  @Roles(Role.JOB_SEEKER)
  @Get('job-seekers/me/skills')
  listMine(@CurrentUser() user: AuthUser) {
    return this.skills.listMine(user.id);
  }

  @ApiBearerAuth()
  @Roles(Role.JOB_SEEKER)
  @Post('job-seekers/me/skills')
  add(@CurrentUser() user: AuthUser, @Body() dto: AddUserSkillDto) {
    return this.skills.addToProfile(user.id, dto);
  }

  @ApiBearerAuth()
  @Roles(Role.JOB_SEEKER)
  @Patch('job-seekers/me/skills/:id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserSkillDto) {
    return this.skills.updateOnProfile(user.id, id, dto);
  }

  @ApiBearerAuth()
  @Roles(Role.JOB_SEEKER)
  @Delete('job-seekers/me/skills/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.skills.removeFromProfile(user.id, id);
  }
}
