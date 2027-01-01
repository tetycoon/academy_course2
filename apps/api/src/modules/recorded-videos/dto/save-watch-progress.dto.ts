import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SaveWatchProgressDto {
  @ApiProperty({ example: 120 })
  @IsInt()
  @Min(0)
  secondsWatched: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;

  @ApiPropertyOptional({ example: 2700, description: 'Actual media duration reported by the player in seconds' })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationSeconds?: number;
}
