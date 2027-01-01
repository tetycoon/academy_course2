import { Module } from '@nestjs/common';
import { CertificatesController } from './certificates.controller';
import { CertificatesVerifyController } from './certificates-verify.controller';
import { CertificatesService } from './certificates.service';
import { CertificateRenderService } from './certificate-render.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [NotificationsModule, AuditLogModule],
  controllers: [CertificatesController, CertificatesVerifyController],
  providers: [CertificatesService, CertificateRenderService],
  exports: [CertificatesService],
})
export class CertificatesModule {}
