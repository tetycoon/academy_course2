import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { EnrollmentStatus } from '@prisma/client';
import { EnrollmentsService } from './enrollments.service';
import { UpdateEnrollmentTrainerDto } from './dto/update-enrollment-trainer.dto';
import { UpdateEnrollmentBatchDto } from './dto/update-enrollment-batch.dto';
import { UpdateEnrollmentProgressDto } from './dto/update-enrollment-progress.dto';
import { EnrollFreeDto } from './dto/enroll-free.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@ApiTags('Enrollments')
@Roles(Role.ADMIN)
@Controller('enrollments')
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List enrollments (paginated, filterable)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: EnrollmentStatus })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  @ApiQuery({ name: 'trainerId', required: false, type: String })
  @ApiQuery({ name: 'batchId', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: EnrollmentStatus,
    @Query('courseId') courseId?: string,
    @Query('trainerId') trainerId?: string,
    @Query('batchId') batchId?: string,
  ) {
    return this.enrollmentsService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      search,
      status,
      courseId,
      trainerId,
      batchId,
    });
  }

  @Roles(Role.CUSTOMER)
  @Get('my')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get my enrollments' })
  @ApiResponse({ status: 200, description: 'Enrollments retrieved' })
  findMy(@CurrentUser('id') customerId: string) {
    return this.enrollmentsService.findMy(customerId);
  }

  @Roles(Role.CUSTOMER)
  @Post('free')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Enroll in a free course' })
  @ApiResponse({ status: 201, description: 'Enrolled' })
  enrollFree(
    @CurrentUser('id') customerId: string,
    @Body() dto: EnrollFreeDto,
  ) {
    return this.enrollmentsService.enrollFree(customerId, dto.courseId);
  }

  @Roles(Role.ADMIN, Role.CUSTOMER)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get enrollment by ID (admin: any, customer: own)' })
  @ApiResponse({ status: 200, description: 'Enrollment found' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    const customerId =
      user.role === Role.CUSTOMER ? user.id : undefined;
    return this.enrollmentsService.findOne(id, customerId);
  }

  @Patch(':id/trainer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Assign a trainer to an enrollment' })
  @ApiResponse({ status: 200, description: 'Trainer assigned' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  assignTrainer(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentTrainerDto,
  ) {
    return this.enrollmentsService.assignTrainer(id, dto.trainerId);
  }

  @Patch(':id/batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Assign a batch to an enrollment' })
  @ApiResponse({ status: 200, description: 'Batch assigned' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  assignBatch(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentBatchDto,
  ) {
    return this.enrollmentsService.assignBatch(id, dto.batchId);
  }

  @Patch(':id/progress')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update enrollment progress (0-100)' })
  @ApiResponse({ status: 200, description: 'Progress updated' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  updateProgress(
    @Param('id') id: string,
    @Body() dto: UpdateEnrollmentProgressDto,
  ) {
    return this.enrollmentsService.updateProgress(id, dto.progress);
  }

  @Patch(':id/complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Mark an enrollment as completed' })
  @ApiResponse({ status: 200, description: 'Enrollment completed' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  complete(@Param('id') id: string) {
    return this.enrollmentsService.complete(id);
  }
}
