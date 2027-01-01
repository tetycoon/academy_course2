import { IsBoolean } from 'class-validator';

export class SetStreamPlaybackDto {
  @IsBoolean()
  enabled!: boolean;
}
