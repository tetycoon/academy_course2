import { Module } from '@nestjs/common';
import { CertificatesController } from './certificates.controller';
import { CertificatesVerifyController } from './certificates-verify.controller';
import { CertificatesService } from './certificates.service';
import { CertificateRenderService } from './certificate-render.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [CertificatesController, CertificatesVerifyController],
  providers: [CertificatesService, CertificateRenderService],
  exports: [CertificatesService],
})
export class CertificatesModule {}
