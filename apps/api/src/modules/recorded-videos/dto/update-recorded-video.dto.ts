import { PartialType } from '@nestjs/swagger';
import { CreateRecordedVideoDto } from './create-recorded-video.dto';

export class UpdateRecordedVideoDto extends PartialType(CreateRecordedVideoDto) {}
