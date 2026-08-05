import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Delete,
  Query,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { SessionStatus } from '@prisma/client';
import { SessionsService } from './sessions.service';
import { CreateSessionDto } from './dto/create-session.dto';
import { UpdateSessionDto } from './dto/update-session.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@ApiTags('Sessions')
@Roles(Role.ADMIN)
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create a live session' })
  @ApiResponse({ status: 201, description: 'Session created' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  create(@Body() dto: CreateSessionDto) {
    return this.sessionsService.create(dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List sessions (paginated, filterable)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  @ApiQuery({ name: 'trainerId', required: false, type: String })
  @ApiQuery({ name: 'batchId', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: SessionStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('courseId') courseId?: string,
    @Query('trainerId') trainerId?: string,
    @Query('batchId') batchId?: string,
    @Query('status') status?: SessionStatus,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.sessionsService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      courseId,
      trainerId,
      batchId,
      status,
      search,
      from,
      to,
    });
  }

  @Roles(Role.CUSTOMER)
  @Get('upcoming')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get upcoming sessions for enrolled courses' })
  @ApiResponse({ status: 200, description: 'Sessions retrieved' })
  findUpcoming(@CurrentUser('id') customerId: string) {
    return this.sessionsService.findUpcomingForCustomer(customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get('course/:courseId')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get sessions for an enrolled course' })
  @ApiResponse({ status: 200, description: 'Sessions retrieved' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  findForCourse(
    @Param('courseId') courseId: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.sessionsService.findForCustomerCourse(customerId, courseId);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get session by ID' })
  @ApiResponse({ status: 200, description: 'Session found' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  findOne(@Param('id') id: string) {
    return this.sessionsService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a session' })
  @ApiResponse({ status: 200, description: 'Session updated' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  update(@Param('id') id: string, @Body() dto: UpdateSessionDto) {
    return this.sessionsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Delete a session' })
  @ApiResponse({ status: 200, description: 'Session deleted' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  remove(@Param('id') id: string) {
    return this.sessionsService.remove(id);
  }

  @Post(':id/remind')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Send a reminder for a session' })
  @ApiResponse({ status: 200, description: 'Reminder queued' })
  @ApiResponse({ status: 404, description: 'Session not found' })
  remind(@Param('id') id: string) {
    return this.sessionsService.remind(id);
  }
}
