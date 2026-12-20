import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { PredictionsService } from './predictions.service';

@ApiTags('Employment prediction')
@ApiBearerAuth()
@Roles(Role.JOB_SEEKER)
@Controller('predictions')
export class PredictionsController {
  constructor(private readonly service: PredictionsService) {}

  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Estimate employment status from profile demographics (2018 LFS model)' })
  predict(@CurrentUser() u: AuthUser) {
    return this.service.predictForUser(u.id);
  }

  @Get('history')
  history(@CurrentUser() u: AuthUser) {
    return this.service.history(u.id);
  }

  @Get('status')
  status() {
    return this.service.status();
  }
}
