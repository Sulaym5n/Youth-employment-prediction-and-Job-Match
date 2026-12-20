import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { EmployersService } from './employers.service';

@ApiTags('Employer')
@ApiBearerAuth()
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployersController {
  constructor(private readonly service: EmployersService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() u: AuthUser) {
    return this.service.dashboard(u.id);
  }
}
