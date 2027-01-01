import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Analytics')
@Roles(Role.ADMIN)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Dashboard stats + recent activity' })
  dashboard() {
    return this.analyticsService.dashboard();
  }

  @Get('revenue')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Revenue over a period' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  revenue(@Query('days') days?: string) {
    return this.analyticsService.revenue(days ? parseInt(days, 10) : 30);
  }

  @Get('enrollments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] New enrollments over a period' })
  @ApiQuery({ name: 'days', required: false, type: Number })
  enrollments(@Query('days') days?: string) {
    return this.analyticsService.enrollments(days ? parseInt(days, 10) : 30);
  }

  @Get('courses')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Top courses by enrollment' })
  courses() {
    return this.analyticsService.courses();
  }

  @Get('customers')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Customer stats' })
  customers() {
    return this.analyticsService.customers();
  }

  @Get('payments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Payment status breakdown' })
  payments() {
    return this.analyticsService.payments();
  }
}
