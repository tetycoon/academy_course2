import { Module, forwardRef } from '@nestjs/common';
import { QuizzesController } from './quizzes.controller';
import { QuizzesService } from './quizzes.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { EnrollmentsModule } from '../enrollments/enrollments.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [forwardRef(() => EnrollmentsModule), NotificationsModule],
  controllers: [QuizzesController],
  providers: [QuizzesService, EnrollmentAccessService],
  exports: [QuizzesService],
})
export class QuizzesModule {}
