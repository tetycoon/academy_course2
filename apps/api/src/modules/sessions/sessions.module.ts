import { Module } from '@nestjs/common';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

@Module({
  controllers: [SessionsController],
  providers: [SessionsService, EnrollmentAccessService],
  exports: [SessionsService],
})
export class SessionsModule {}
