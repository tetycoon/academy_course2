import { Module } from '@nestjs/common';
import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

@Module({
  controllers: [QuestionsController],
  providers: [QuestionsService, EnrollmentAccessService],
  exports: [QuestionsService],
})
export class QuestionsModule {}
