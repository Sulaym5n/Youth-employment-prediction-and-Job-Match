import { Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { MatchingService } from './matching.service';

@ApiTags('Matching')
@ApiBearerAuth()
@Roles(Role.JOB_SEEKER)
@Controller('job-seekers/me')
export class MatchingController {
  constructor(private readonly service: MatchingService) {}

  @Get('matches')
  @ApiOperation({ summary: 'Recommended jobs ranked by profile-to-vacancy similarity' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'minScore', required: false })
  recommendations(
    @CurrentUser() u: AuthUser,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('minScore', new DefaultValuePipe(0), ParseIntPipe) minScore: number,
  ) {
    return this.service.recommendations(u.id, Math.min(Math.max(limit, 1), 50), Math.min(Math.max(minScore, 0), 100));
  }

  @Get('matches/:vacancyId')
  match(@CurrentUser() u: AuthUser, @Param('vacancyId', ParseUUIDPipe) vacancyId: string) {
    return this.service.matchForVacancy(u.id, vacancyId);
  }
}
