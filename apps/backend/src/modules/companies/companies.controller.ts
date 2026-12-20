import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { uploadOptions } from '../../common/utils/upload';
import { CompaniesService } from './companies.service';
import { UpdateCompanyDto } from './dto/company.dto';

@ApiTags('Companies')
@Controller()
export class CompaniesController {
  constructor(private readonly service: CompaniesService) {}

  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @Get('employer/company')
  getMine(@CurrentUser() u: AuthUser) {
    return this.service.getMine(u.id);
  }

  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @Put('employer/company')
  updateMine(@CurrentUser() u: AuthUser, @Body() dto: UpdateCompanyDto) {
    return this.service.updateMine(u.id, dto);
  }

  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @Post('employer/company/logo')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', uploadOptions(2 * 1024 * 1024)))
  uploadLogo(@CurrentUser() u: AuthUser, @UploadedFile() file: Express.Multer.File) {
    return this.service.uploadLogo(u.id, file);
  }

  @ApiBearerAuth()
  @Roles(Role.EMPLOYER)
  @Delete('employer/company/logo')
  removeLogo(@CurrentUser() u: AuthUser) {
    return this.service.removeLogo(u.id);
  }

  @Public()
  @Get('companies/:id')
  getPublic(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getPublic(id);
  }

  @Public()
  @Get('companies/:id/logo')
  async logo(@Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const { file, stream } = await this.service.openLogo(id);
    res.set({ 'Content-Type': file.mimeType, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    return new StreamableFile(stream);
  }
}
