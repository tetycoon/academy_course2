import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  Query,
  Res,
  Req,
  Headers,
  RawBodyRequest,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { StreamWebhookPayload } from '../storage/cloudflare-stream.service';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RecordedVideosService } from './recorded-videos.service';
import { CreateRecordedVideoDto } from './dto/create-recorded-video.dto';
import { UpdateRecordedVideoDto } from './dto/update-recorded-video.dto';
import { SaveWatchProgressDto } from './dto/save-watch-progress.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipAudit } from '../../common/decorators/skip-audit.decorator';
import { Role } from '@prisma/client';
import { InitiateR2UploadDto } from './dto/initiate-r2-upload.dto';
import { SetStreamPlaybackDto } from './dto/set-stream-playback.dto';

@ApiTags('Recorded Videos')
@Controller()
export class RecordedVideosController {
  constructor(private readonly recordedVideosService: RecordedVideosService) {}

  @Public()
  @Get('courses/:courseId/videos')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get all recorded videos of a course' })
  @ApiResponse({ status: 200, description: 'Videos found' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findByCourse(@Param('courseId') courseId: string) {
    return this.recordedVideosService.findByCourse(courseId);
  }

  @Roles(Role.ADMIN)
  @Get('admin/courses/:courseId/videos')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get recorded videos of a course' })
  findForAdminCourse(@Param('courseId') courseId: string) {
    return this.recordedVideosService.findForAdminCourse(courseId);
  }

  @Public()
  @Get('recorded-videos/:id/stream')
  async stream(
    @Param('id') id: string,
    @Query('token') token: string,
    @Res() response: Response,
  ) {
    const path = await this.recordedVideosService.localStreamPath(id, token);
    return response.sendFile(path);
  }

  @Roles(Role.CUSTOMER)
  @Get('recorded-videos/course/:courseId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get recorded videos of an enrolled course' })
  @ApiResponse({ status: 200, description: 'Videos found' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  findForCustomer(
    @Param('courseId') courseId: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.recordedVideosService.findForCustomer(courseId, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get('recorded-videos/:id/playback')
  playback(@Param('id') id: string, @CurrentUser('id') customerId: string) {
    return this.recordedVideosService.playback(id, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get('recorded-videos/continue-watching')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get latest video per course to resume' })
  @ApiResponse({ status: 200, description: 'Resume data found' })
  continueWatching(@CurrentUser('id') customerId: string) {
    return this.recordedVideosService.getContinueWatching(customerId);
  }

  @Roles(Role.CUSTOMER, Role.ADMIN)
  @Get('recorded-videos/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get recorded video detail (enrolled customer or free preview)',
  })
  @ApiResponse({ status: 200, description: 'Video found' })
  @ApiResponse({ status: 404, description: 'Video not found' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.recordedVideosService.findOne(
      id,
      user.id,
      user.role === Role.ADMIN,
    );
  }

  @Roles(Role.CUSTOMER)
  @SkipAudit()
  @Post('recorded-videos/:id/progress')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Save watch progress for a video' })
  @ApiResponse({ status: 200, description: 'Progress saved' })
  @ApiResponse({ status: 404, description: 'Video not found' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  saveProgress(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
    @Body() dto: SaveWatchProgressDto,
  ) {
    return this.recordedVideosService.saveProgress(customerId, id, dto);
  }

  @Roles(Role.ADMIN)
  @Post('recorded-videos/upload/initiate')
  initiateR2Upload(@Body() dto: InitiateR2UploadDto) { return this.recordedVideosService.initiateR2Upload(dto); }

  @Roles(Role.ADMIN)
  @Post('recorded-videos/:id/upload/complete')
  completeR2Upload(@Param('id') id: string) { return this.recordedVideosService.completeR2Upload(id); }

  @Roles(Role.ADMIN)
  @Post('recorded-videos/:id/upload/retry')
  retryR2Upload(@Param('id') id: string) {
    return this.recordedVideosService.retryR2Upload(id);
  }

  @Roles(Role.ADMIN)
  @Post('recorded-videos/:id/stream/copy')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Copy an existing R2 video to Cloudflare Stream' })
  copyToStream(@Param('id') id: string) {
    return this.recordedVideosService.copyVideoToStream(id);
  }

  @Roles(Role.ADMIN)
  @Post('recorded-videos/:id/stream/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Sync Cloudflare Stream processing status' })
  syncStreamStatus(@Param('id') id: string) {
    return this.recordedVideosService.syncVideoStreamStatus(id);
  }

  @Roles(Role.ADMIN)
  @Patch('recorded-videos/:id/stream/playback')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Enable or disable Cloudflare Stream HLS playback for a video' })
  setStreamPlayback(
    @Param('id') id: string,
    @Body() body: SetStreamPlaybackDto,
  ) {
    return this.recordedVideosService.setStreamPlaybackEnabled(id, body.enabled);
  }

  @Public()
  @SkipAudit()
  @Post('webhooks/cloudflare-stream')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cloudflare Stream processing webhook' })
  handleStreamWebhook(
    @Headers('webhook-signature') signature: string | undefined,
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: StreamWebhookPayload,
  ) {
    return this.recordedVideosService.handleStreamWebhook(signature, req.rawBody, payload);
  }

  @Roles(Role.ADMIN)
  @Post('videos')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Add a recorded video to a course' })
  @ApiResponse({ status: 201, description: 'Video created' })
  create(@Body() dto: CreateRecordedVideoDto) {
    return this.recordedVideosService.create(dto);
  }

  @Roles(Role.ADMIN)
  @Patch('videos/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a recorded video' })
  @ApiResponse({ status: 200, description: 'Video updated' })
  @ApiResponse({ status: 404, description: 'Video not found' })
  update(@Param('id') id: string, @Body() dto: UpdateRecordedVideoDto) {
    return this.recordedVideosService.update(id, dto);
  }

  @Roles(Role.ADMIN)
  @Delete('videos/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Delete a recorded video' })
  @ApiResponse({ status: 200, description: 'Video deleted' })
  @ApiResponse({ status: 404, description: 'Video not found' })
  remove(@Param('id') id: string) {
    return this.recordedVideosService.remove(id);
  }
}
