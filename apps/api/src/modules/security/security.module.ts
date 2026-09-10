import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthAbuseService } from './auth-abuse.service';
import { BlockedIpsController } from './blocked-ips.controller';
import { BlockedIpsService } from './blocked-ips.service';

@Module({
  imports: [PrismaModule, AuditLogModule],
  controllers: [BlockedIpsController],
  providers: [AuthAbuseService, BlockedIpsService],
  exports: [AuthAbuseService, BlockedIpsService],
})
export class SecurityModule {}
