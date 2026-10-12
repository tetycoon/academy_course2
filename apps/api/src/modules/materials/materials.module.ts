import { Module } from '@nestjs/common';
import { MaterialsController } from './materials.controller';
import { MaterialsService } from './materials.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { StorageModule } from '../storage/storage.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  controllers: [MaterialsController],
  imports: [StorageModule, NotificationsModule],
  providers: [MaterialsService, EnrollmentAccessService],
  exports: [MaterialsService],
})
export class MaterialsModule {}
