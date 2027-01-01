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
import { BatchesService } from './batches.service';
import { CreateBatchDto } from './dto/create-batch.dto';
import { UpdateBatchDto } from './dto/update-batch.dto';
import { AssignBatchCustomersDto } from './dto/assign-batch-customers.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@ApiTags('Batches')
@Roles(Role.ADMIN)
@Controller('batches')
export class BatchesController {
  constructor(private readonly batchesService: BatchesService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create a batch' })
  @ApiResponse({ status: 201, description: 'Batch created' })
  @ApiResponse({ status: 404, description: 'Course not found' })
  create(@Body() dto: CreateBatchDto) {
    return this.batchesService.create(dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List batches' })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  findAll(
    @Query('courseId') courseId?: string,
    @Query('search') search?: string,
  ) {
    return this.batchesService.findAll({ courseId, search });
  }

  @Roles(Role.CUSTOMER)
  @Get('my')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get my batches across enrollments' })
  @ApiResponse({ status: 200, description: 'Batches retrieved' })
  findMy(@CurrentUser('id') customerId: string) {
    return this.batchesService.findMy(customerId);
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get batch by ID' })
  @ApiResponse({ status: 200, description: 'Batch found' })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  findOne(@Param('id') id: string) {
    return this.batchesService.findOne(id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a batch' })
  @ApiResponse({ status: 200, description: 'Batch updated' })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  update(@Param('id') id: string, @Body() dto: UpdateBatchDto) {
    return this.batchesService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Delete a batch' })
  @ApiResponse({ status: 200, description: 'Batch deleted' })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  remove(@Param('id') id: string) {
    return this.batchesService.remove(id);
  }

  @Post(':id/assign')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Assign customers to a batch' })
  @ApiResponse({ status: 200, description: 'Customers assigned' })
  @ApiResponse({ status: 404, description: 'Batch not found' })
  assign(
    @Param('id') id: string,
    @Body() dto: AssignBatchCustomersDto,
  ) {
    return this.batchesService.assignCustomers(id, dto.customerIds);
  }
}
