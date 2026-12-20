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
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { contentDisposition, uploadOptions } from '../../common/utils/upload';
import { NotificationPreferencesDto, UpdateProfileDto } from './dto/profile.dto';
import { JobSeekersService } from './job-seekers.service';

@ApiTags('Job seekers')
@ApiBearerAuth()
@Roles(Role.JOB_SEEKER)
@Controller('job-seekers/me')
export class JobSeekersController {
  constructor(private readonly service: JobSeekersService) {}

  @Get()
  getMe(@CurrentUser() user: AuthUser) {
    return this.service.getMyProfile(user.id);
  }

  @Put()
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.service.updateMyProfile(user.id, dto);
  }

  @Put('notification-preferences')
  updatePreferences(@CurrentUser() user: AuthUser, @Body() dto: NotificationPreferencesDto) {
    return this.service.updateNotificationPreferences(user.id, dto);
  }

  @Get('cvs')
  listCvs(@CurrentUser() user: AuthUser) {
    return this.service.listCvs(user.id);
  }

  @Post('cvs')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', uploadOptions()))
  uploadCv(@CurrentUser() user: AuthUser, @UploadedFile() file: Express.Multer.File) {
    return this.service.uploadCv(user.id, file);
  }

  @Put('cvs/:id/default')
  setDefaultCv(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.setDefaultCv(user.id, id);
  }

  @Delete('cvs/:id')
  deleteCv(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCv(user.id, id);
  }

  @Get('cvs/:id/download')
  async downloadCv(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, stream } = await this.service.openCv(user.id, id);
    res.set({ 'Content-Type': file.mimeType, 'Content-Disposition': contentDisposition(file.originalName), 'Cache-Control': 'private, no-store' });
    return new StreamableFile(stream);
  }

  @Get('saved-jobs')
  listSaved(@CurrentUser() user: AuthUser) {
    return this.service.listSaved(user.id);
  }

  @Put('saved-jobs/:vacancyId')
  save(@CurrentUser() user: AuthUser, @Param('vacancyId', ParseUUIDPipe) vacancyId: string) {
    return this.service.saveVacancy(user.id, vacancyId);
  }

  @Delete('saved-jobs/:vacancyId')
  unsave(@CurrentUser() user: AuthUser, @Param('vacancyId', ParseUUIDPipe) vacancyId: string) {
    return this.service.unsaveVacancy(user.id, vacancyId);
  }
}
