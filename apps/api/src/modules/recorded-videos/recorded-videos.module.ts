import { Module } from '@nestjs/common';
import { RecordedVideosController } from './recorded-videos.controller';
import { RecordedVideosService } from './recorded-videos.service';
import { EnrollmentAccessService } from '../../common/services/enrollment-access.service';

@Module({
  controllers: [RecordedVideosController],
  providers: [RecordedVideosService, EnrollmentAccessService],
  exports: [RecordedVideosService],
})
export class RecordedVideosModule {}
