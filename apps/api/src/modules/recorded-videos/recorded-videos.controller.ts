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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { RecordedVideosService } from './recorded-videos.service';
import { CreateRecordedVideoDto } from './dto/create-recorded-video.dto';
import { UpdateRecordedVideoDto } from './dto/update-recorded-video.dto';
import { SaveWatchProgressDto } from './dto/save-watch-progress.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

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
