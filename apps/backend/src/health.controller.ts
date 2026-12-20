import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from './common/decorators/public.decorator';
import { PrismaService } from './database/prisma.service';
import { MlClientService } from './integrations/ml/ml-client.service';

@ApiTags('Health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ml: MlClientService,
  ) {}

  @Public()
  @Get()
  async check() {
    let database = 'up';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'down';
    }
    const ml = await this.ml.health();
    return {
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      mlService: ml ? 'up' : 'down',
      predictionModelLoaded: ml?.prediction_model_loaded ?? false,
      time: new Date().toISOString(),
    };
  }
}
