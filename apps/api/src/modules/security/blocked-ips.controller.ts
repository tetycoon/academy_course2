import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { BlockedIpsService } from './blocked-ips.service';
import { CreateBlockedIpDto } from './dto/create-blocked-ip.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { SkipAudit } from '../../common/decorators/skip-audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestClientInfoService } from '../../common/services/request-client-info.service';

/**
 * Admin management of authentication IP blocks.
 *
 * `@Roles(Role.ADMIN)` at class level means every route here is admin-only and
 * server-enforced by the global `RolesGuard` — the admin UI's own checks are
 * presentation only and are never trusted.
 *
 * Mutations carry `@SkipAudit()` because `BlockedIpsService` writes richer,
 * purpose-built audit entries (`ADMIN_IP_BLOCK_CREATED` / `_REMOVED`) than the
 * generic interceptor would, and one action should produce one audit row.
 */
@ApiTags('Security')
@ApiBearerAuth('JWT-auth')
@Roles(Role.ADMIN)
@Controller('security/blocked-ips')
export class BlockedIpsController {
  constructor(
    private readonly blockedIpsService: BlockedIpsService,
    private readonly requestClientInfoService: RequestClientInfoService,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List authentication IP blocks' })
  @ApiResponse({ status: 200, description: 'Blocked IPs returned' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'includeExpired', required: false, type: Boolean })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('includeExpired') includeExpired?: string,
  ) {
    return this.blockedIpsService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      includeExpired: includeExpired === 'true',
    });
  }

  @Post()
  @SkipAudit()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Block authentication from an IP address' })
  @ApiResponse({ status: 201, description: 'IP blocked' })
  @ApiResponse({ status: 400, description: 'Invalid address, or the caller\'s own address' })
  create(
    @Body() dto: CreateBlockedIpDto,
    @CurrentUser() admin: { id: string; email: string; name: string; role: Role },
    @Req() request: Request,
  ) {
    return this.blockedIpsService.createManual(dto, admin, this.requestClientInfoService.info(request));
  }

  @Delete(':id')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Remove an IP block' })
  @ApiResponse({ status: 200, description: 'IP unblocked' })
  @ApiResponse({ status: 404, description: 'Blocked IP not found' })
  remove(
    @Param('id') id: string,
    @CurrentUser() admin: { id: string; email: string; name: string; role: Role },
    @Req() request: Request,
  ) {
    return this.blockedIpsService.remove(id, admin, this.requestClientInfoService.info(request));
  }
}
