import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CourseStatus, Role } from '@prisma/client';
import { CourseBundlesService } from './course-bundles.service';
import { CreateCourseBundleDto } from './dto/create-course-bundle.dto';
import { UpdateCourseBundleDto } from './dto/update-course-bundle.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Course Bundles')
@Controller('bundles')
export class CourseBundlesController {
  constructor(private readonly courseBundlesService: CourseBundlesService) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List published course bundles (paginated)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
  ) {
    return this.courseBundlesService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      search,
    });
  }

  @Public()
  @Get(':slug')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get a published bundle by slug' })
  @ApiResponse({ status: 200, description: 'Bundle found' })
  @ApiResponse({ status: 404, description: 'Bundle not found' })
  findOne(@Param('slug') slug: string) {
    return this.courseBundlesService.findOne(slug);
  }

  @Roles(Role.ADMIN)
  @Get('admin')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List all bundles (any status)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: CourseStatus })
  adminFindAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: CourseStatus,
  ) {
    return this.courseBundlesService.adminFindAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      search,
      status,
    });
  }

  @Roles(Role.ADMIN)
  @Get('admin/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get a bundle by ID' })
  @ApiResponse({ status: 200, description: 'Bundle found' })
  @ApiResponse({ status: 404, description: 'Bundle not found' })
  adminFindOne(@Param('id') id: string) {
    return this.courseBundlesService.adminFindOne(id);
  }

  @Roles(Role.ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create a course bundle' })
  @ApiResponse({ status: 201, description: 'Bundle created' })
  @ApiResponse({ status: 409, description: 'Slug already exists' })
  create(@Body() dto: CreateCourseBundleDto) {
    return this.courseBundlesService.create(dto);
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a course bundle' })
  @ApiResponse({ status: 200, description: 'Bundle updated' })
  @ApiResponse({ status: 404, description: 'Bundle not found' })
  update(@Param('id') id: string, @Body() dto: UpdateCourseBundleDto) {
    return this.courseBundlesService.update(id, dto);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Publish a course bundle' })
  publish(@Param('id') id: string) {
    return this.courseBundlesService.publish(id);
  }

  @Roles(Role.ADMIN)
  @Patch(':id/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Archive a course bundle' })
  archive(@Param('id') id: string) {
    return this.courseBundlesService.archive(id);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Soft-delete a course bundle' })
  @ApiResponse({ status: 200, description: 'Bundle deleted' })
  @ApiResponse({ status: 404, description: 'Bundle not found' })
  remove(@Param('id') id: string) {
    return this.courseBundlesService.remove(id);
  }
}