import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DeviceAccessRequestStatus, Role } from '@prisma/client';
import { DeviceAccessService } from './device-access.service';
import { DecideDeviceAccessDto } from './dto/decide-device-access.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipAudit } from '../../common/decorators/skip-audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Device Access')
@ApiBearerAuth('JWT-auth')
@Controller()
export class DeviceAccessController {
  constructor(private readonly deviceAccessService: DeviceAccessService) {}

  // ---------------------------------------------------------------------------
  // Student
  // ---------------------------------------------------------------------------

  /**
   * "Request New Device Access" on the locked-course screen. The device being
   * requested is taken from the request itself, never from the body — a student
   * cannot nominate someone else's device.
   */
  @Roles(Role.CUSTOMER)
  @Post('enrollments/:enrollmentId/device-access-requests')
  @SkipAudit()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Student] Request access to a completed course from this device' })
  @ApiResponse({ status: 201, description: 'Request created (or the existing pending one returned)' })
  requestAccess(
    @Param('enrollmentId') enrollmentId: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.deviceAccessService.requestAccess(customerId, enrollmentId);
  }

  @Roles(Role.CUSTOMER)
  @Get('device-access-requests/my')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Student] My device access requests' })
  myRequests(@CurrentUser('id') customerId: string) {
    return this.deviceAccessService.myRequests(customerId);
  }

  // ---------------------------------------------------------------------------
  // Admin
  // ---------------------------------------------------------------------------

  @Roles(Role.ADMIN)
  @Get('admin/device-access-requests')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List new-device access requests' })
  @ApiQuery({ name: 'status', required: false, enum: DeviceAccessRequestStatus })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  findAll(
    @Query('status') status?: DeviceAccessRequestStatus,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.deviceAccessService.findAll({
      status,
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
    });
  }

  @Roles(Role.ADMIN)
  @Post('admin/device-access-requests/:id/approve')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Approve a new-device access request' })
  @ApiResponse({ status: 200, description: 'Access approved and the course rebound' })
  approve(
    @Param('id') id: string,
    @Body() dto: DecideDeviceAccessDto,
    @CurrentUser() admin: { id: string; email: string; name: string; role: Role },
  ) {
    return this.deviceAccessService.approve(id, admin, dto.note);
  }

  @Roles(Role.ADMIN)
  @Post('admin/device-access-requests/:id/reject')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Reject a new-device access request' })
  @ApiResponse({ status: 200, description: 'Request rejected' })
  reject(
    @Param('id') id: string,
    @Body() dto: DecideDeviceAccessDto,
    @CurrentUser() admin: { id: string; email: string; name: string; role: Role },
  ) {
    return this.deviceAccessService.reject(id, admin, dto.note);
  }
}
