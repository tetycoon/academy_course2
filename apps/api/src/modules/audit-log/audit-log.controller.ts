import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { AuditLogService } from './audit-log.service';
import { Roles } from '../../common/decorators/roles.decorator';

@ApiTags('Audit Log')
@ApiBearerAuth('JWT-auth')
@Roles(Role.ADMIN)
@Controller('audit-log')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List audit log entries (search/filter/paginate)' })
  @ApiResponse({ status: 200, description: 'Audit log entries returned' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'actorRole', required: false, enum: Role })
  @ApiQuery({ name: 'action', required: false, type: String })
  @ApiQuery({ name: 'success', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('actorRole') actorRole?: Role,
    @Query('action') action?: string,
    @Query('success') success?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.auditLogService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      actorRole,
      action,
      success: success !== undefined ? success === 'true' : undefined,
      search,
      from,
      to,
    });
  }

  @Get('actions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List distinct action names seen in the audit log (for filter dropdowns)' })
  @ApiResponse({ status: 200, description: 'Distinct action names returned' })
  distinctActions() {
    return this.auditLogService.distinctActions();
  }
}
