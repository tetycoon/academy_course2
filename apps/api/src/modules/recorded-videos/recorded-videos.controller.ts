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
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RecordedVideosService } from './recorded-videos.service';
import { CreateRecordedVideoDto } from './dto/create-recorded-video.dto';
import { UpdateRecordedVideoDto } from './dto/update-recorded-video.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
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
