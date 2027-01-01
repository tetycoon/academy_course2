import { Module } from '@nestjs/common';
import { RecordedVideosController } from './recorded-videos.controller';
import { RecordedVideosService } from './recorded-videos.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { StorageModule } from '../storage/storage.module';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  controllers: [RecordedVideosController],
  imports: [StorageModule, EnrollmentsModule, NotificationsModule],
  providers: [RecordedVideosService, EnrollmentAccessService],
  exports: [RecordedVideosService],
})
export class RecordedVideosModule {}
