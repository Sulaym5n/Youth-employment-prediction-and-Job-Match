import { Body, Controller, HttpCode, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { DeactivateAccountDto, UpdateAccountDto } from './dto/user.dto';
import { UsersService } from './users.service';

@ApiTags('Account')
@ApiBearerAuth()
@Controller('users/me')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Patch()
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateAccountDto) {
    return this.service.updateAccount(u.id, dto);
  }

  @Post('deactivate')
  @HttpCode(200)
  deactivate(@CurrentUser() u: AuthUser, @Body() dto: DeactivateAccountDto) {
    return this.service.deactivate(u.id, dto.password);
  }
}
