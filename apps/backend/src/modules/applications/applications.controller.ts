import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AuthUser } from '../../common/types/auth-user';
import { contentDisposition } from '../../common/utils/upload';
import { ApplicationsService } from './applications.service';
import {
  ApplyDto,
  EmployerApplicationsQueryDto,
  ScheduleInterviewDto,
  SeekerApplicationsQueryDto,
  UpdateApplicationStatusDto,
  UpdateEmployerNotesDto,
  UpdateInterviewDto,
} from './dto/application.dto';

type UploadMap = { cv?: Express.Multer.File[]; coverLetter?: Express.Multer.File[] };

function sendFile(res: Response, file: { mimeType: string; originalName: string }, stream: NodeJS.ReadableStream) {
  res.set({
    'Content-Type': file.mimeType,
    'Content-Disposition': contentDisposition(file.originalName),
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return new StreamableFile(stream as never);
}

@ApiTags('Applications (job seeker)')
@ApiBearerAuth()
@Roles(Role.JOB_SEEKER)
@Controller()
export class SeekerApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Post('jobs/:id/applications')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        cv: { type: 'string', format: 'binary' },
        coverLetter: { type: 'string', format: 'binary' },
        coverLetterText: { type: 'string' },
        cvId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'cv', maxCount: 1 },
        { name: 'coverLetter', maxCount: 1 },
      ],
      { storage: memoryStorage(), limits: { fileSize: parseInt(process.env.MAX_UPLOAD_MB ?? '5', 10) * 1024 * 1024, files: 2, fields: 10 } },
    ),
  )
  apply(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApplyDto,
    @UploadedFiles() files: UploadMap = {},
  ) {
    return this.service.apply(u.id, id, dto, { cv: files.cv?.[0], coverLetter: files.coverLetter?.[0] });
  }

  @Get('job-seekers/me/applications')
  list(@CurrentUser() u: AuthUser, @Query() q: SeekerApplicationsQueryDto) {
    return this.service.listForSeeker(u.id, q);
  }

  @Get('job-seekers/me/applications/:id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getForSeeker(u.id, id);
  }

  @Post('job-seekers/me/applications/:id/withdraw')
  @HttpCode(200)
  withdraw(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.withdraw(u.id, id);
  }

  @Get('job-seekers/me/applications/:id/documents/:documentId/download')
  async download(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, stream } = await this.service.openSeekerDocument(u.id, id, documentId);
    return sendFile(res, file, stream);
  }
}

@ApiTags('Applications (employer)')
@ApiBearerAuth()
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Get('applications')
  list(@CurrentUser() u: AuthUser, @Query() q: EmployerApplicationsQueryDto) {
    return this.service.listForEmployer(u.id, q);
  }

  @Get('applications/:id')
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getForEmployer(u.id, id);
  }

  @Patch('applications/:id/status')
  updateStatus(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateApplicationStatusDto) {
    return this.service.updateStatus(u.id, id, dto);
  }

  @Patch('applications/:id/notes')
  updateNotes(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEmployerNotesDto) {
    return this.service.updateNotes(u.id, id, dto.employerNotes);
  }

  @Post('applications/:id/interviews')
  schedule(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ScheduleInterviewDto) {
    return this.service.scheduleInterview(u.id, id, dto);
  }

  @Patch('interviews/:id')
  updateInterview(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateInterviewDto) {
    return this.service.updateInterview(u.id, id, dto);
  }

  @Get('applications/:id/documents/:documentId/download')
  async download(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, stream } = await this.service.openEmployerDocument(u.id, id, documentId);
    return sendFile(res, file, stream);
  }
}
