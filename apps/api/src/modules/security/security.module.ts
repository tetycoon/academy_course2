import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthAbuseService } from './auth-abuse.service';
import { BlockedIpsController } from './blocked-ips.controller';
import { BlockedIpsService } from './blocked-ips.service';
import { DeviceAccessController } from './device-access.controller';
import { DeviceAccessService } from './device-access.service';

@Module({
  imports: [PrismaModule, AuditLogModule],
  controllers: [BlockedIpsController, DeviceAccessController],
  providers: [AuthAbuseService, BlockedIpsService, DeviceAccessService],
  exports: [AuthAbuseService, BlockedIpsService, DeviceAccessService],
})
export class SecurityModule {}
