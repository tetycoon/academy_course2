import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role, CourseStatus } from '@prisma/client';

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List published courses (search/filter/paginate)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'categoryId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({
    name: 'sort',
    required: false,
    enum: ['newest', 'popular', 'price-asc', 'price-desc'],
  })
  @ApiQuery({ name: 'isFree', required: false, type: Boolean })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('sort')
    sort?: 'newest' | 'popular' | 'price-asc' | 'price-desc',
    @Query('isFree') isFree?: string,
  ) {
    return this.coursesService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      categoryId,
      search,
      sort,
      isFree: isFree !== undefined ? isFree === 'true' : undefined,
    });
  }

  @Public()
  @Get('featured')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get featured courses for the homepage' })
  findFeatured() {
    return this.coursesService.findFeatured();
  }

  @Public()
  @Get('new')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get newly added courses for the homepage' })
  findNew() {
    return this.coursesService.findNew();
  }

  @Public()
  @Get('popular')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get popular courses for the homepage' })
  findPopular() {
    return this.coursesService.findPopular();
  }

  @Roles(Role.ADMIN)
  @Get('admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List all courses (any status)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'categoryId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: CourseStatus })
  adminFindAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('status') status?: CourseStatus,
  ) {
    return this.coursesService.adminFindAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      categoryId: categoryId && categoryId.trim() ? categoryId.trim() : undefined,
      search: search && search.trim() ? search.trim() : undefined,
      status: (status as string) && (status as string).trim() ? status : undefined,
    });
  }

  @Roles(Role.ADMIN)
  @Get('admin/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get course detail by ID' })
  @ApiResponse({ status: 200, description: 'Course found' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  adminFindOne(@Param('id') id: string) {
    return this.coursesService.adminFindOne(id);
  }

  @Public()
  @Get(':slug')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get course detail by slug' })
  @ApiResponse({ status: 200, description: 'Course found' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  findOne(@Param('slug') slug: string) {
    return this.coursesService.findOne(slug);
  }

  @Roles(Role.ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create a course' })
  @ApiResponse({ status: 201, description: 'Course created' })
  @ApiResponse({ status: 409, description: 'Slug already exists' })
  create(@Body() dto: CreateCourseDto) {
    return this.coursesService.create(dto);
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a course' })
  @ApiResponse({ status: 200, description: 'Course updated' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  update(@Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.coursesService.update(id, dto);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Publish a course' })
  publish(@Param('id') id: string) {
    return this.coursesService.publish(id);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Archive a course' })
  archive(@Param('id') id: string) {
    return this.coursesService.archive(id);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Soft-delete a course' })
  @ApiResponse({ status: 200, description: 'Course deleted' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  remove(@Param('id') id: string) {
    return this.coursesService.remove(id);
  }

  @Roles(Role.CUSTOMER)
  @Post(':id/notify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Student] Subscribe to course notification' })
  subscribeNotification(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.coursesService.subscribeNotification(id, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get(':id/notify-status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Student] Get course notification subscription status' })
  getNotificationSubscriptionStatus(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.coursesService.getNotificationSubscriptionStatus(id, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get('subscriptions/my')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Student] Get my subscribed course IDs' })
  getMySubscribedCourseIds(@CurrentUser('id') customerId: string) {
    return this.coursesService.getMySubscribedCourseIds(customerId);
  }

  @Roles(Role.ADMIN)
  @Get('admin/subscriptions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List course notification interest subscriptions' })
  adminFindNotificationSubscriptions(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('courseId') courseId?: string,
  ) {
    return this.coursesService.adminFindNotificationSubscriptions({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      search: search && search.trim() ? search.trim() : undefined,
      courseId: courseId && courseId.trim() ? courseId.trim() : undefined,
    });
  }
}
