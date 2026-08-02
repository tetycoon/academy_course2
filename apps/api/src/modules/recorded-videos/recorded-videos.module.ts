import { Module } from '@nestjs/common';
import { RecordedVideosController } from './recorded-videos.controller';
import { RecordedVideosService } from './recorded-videos.service';

@Module({
  controllers: [RecordedVideosController],
  providers: [RecordedVideosService],
  exports: [RecordedVideosService],
})
export class RecordedVideosModule {}
