import { Module, forwardRef } from '@nestjs/common';
import { QuizzesController } from './quizzes.controller';
import { QuizzesService } from './quizzes.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';
import { EnrollmentsModule } from '../enrollments/enrollments.module';

@Module({
  imports: [forwardRef(() => EnrollmentsModule)],
  controllers: [QuizzesController],
  providers: [QuizzesService, EnrollmentAccessService],
  exports: [QuizzesService],
})
export class QuizzesModule {}
