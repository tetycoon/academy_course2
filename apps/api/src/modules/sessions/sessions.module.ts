import { Module } from '@nestjs/common';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [SessionsController],
  providers: [SessionsService, EnrollmentAccessService],
  exports: [SessionsService],
})
export class SessionsModule {}
