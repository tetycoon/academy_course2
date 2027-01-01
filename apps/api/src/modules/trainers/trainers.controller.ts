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
import { TrainersService } from './trainers.service';
import { CreateTrainerDto } from './dto/create-trainer.dto';
import { UpdateTrainerDto } from './dto/update-trainer.dto';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Trainers')
@Controller('trainers')
export class TrainersController {
  constructor(private readonly trainersService: TrainersService) {}

  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List all trainers' })
  findAll() {
    return this.trainersService.findAll();
  }

  @Public()
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get trainer by ID' })
  @ApiResponse({ status: 200, description: 'Trainer found' })
  @ApiResponse({ status: 404, description: 'Trainer not found' })
  findOne(@Param('id') id: string) {
    return this.trainersService.findOne(id);
  }

  @Roles(Role.ADMIN)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Create a trainer' })
  @ApiResponse({ status: 201, description: 'Trainer created' })
  create(@Body() dto: CreateTrainerDto) {
    return this.trainersService.create(dto);
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Update a trainer' })
  @ApiResponse({ status: 200, description: 'Trainer updated' })
  @ApiResponse({ status: 404, description: 'Trainer not found' })
  update(@Param('id') id: string, @Body() dto: UpdateTrainerDto) {
    return this.trainersService.update(id, dto);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Soft-delete a trainer' })
  @ApiResponse({ status: 200, description: 'Trainer deleted' })
  @ApiResponse({ status: 404, description: 'Trainer not found' })
  remove(@Param('id') id: string) {
    return this.trainersService.remove(id);
  }
}
