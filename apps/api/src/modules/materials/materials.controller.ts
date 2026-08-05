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
import { MaterialsService } from './materials.service';
import { CreateMaterialDto } from './dto/create-material.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@ApiTags('Materials')
@Roles(Role.ADMIN)
@Controller('materials')
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Add a material to a course' })
  @ApiResponse({ status: 201, description: 'Material created' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  create(@Body() dto: CreateMaterialDto) {
    return this.materialsService.create(dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List materials (filterable)' })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  findAll(
    @Query('courseId') courseId?: string,
    @Query('search') search?: string,
  ) {
    return this.materialsService.findAll({ courseId, search });
  }

  @Roles(Role.ADMIN, Role.CUSTOMER)
  @Get('course/:courseId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get materials of a course (admin: any, customer: enrolled)' })
  @ApiResponse({ status: 200, description: 'Materials found' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  findByCourse(
    @Param('courseId') courseId: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    const customerId = user.role === Role.CUSTOMER ? user.id : undefined;
    return this.materialsService.findByCourse(courseId, customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get(':id/download')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get a downloadable material file' })
  @ApiResponse({ status: 200, description: 'Download info found' })
  @ApiResponse({ status: 404, description: 'Material not found' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  download(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.materialsService.getDownload(id, customerId);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get material by ID' })
  @ApiResponse({ status: 200, description: 'Material found' })
  @ApiResponse({ status: 404, description: 'Material not found' })
  findOne(@Param('id') id: string) {
    return this.materialsService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a material' })
  @ApiResponse({ status: 200, description: 'Material updated' })
  @ApiResponse({ status: 404, description: 'Material not found' })
  update(@Param('id') id: string, @Body() dto: UpdateMaterialDto) {
    return this.materialsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Delete a material' })
  @ApiResponse({ status: 200, description: 'Material deleted' })
  @ApiResponse({ status: 404, description: 'Material not found' })
  remove(@Param('id') id: string) {
    return this.materialsService.remove(id);
  }
}
