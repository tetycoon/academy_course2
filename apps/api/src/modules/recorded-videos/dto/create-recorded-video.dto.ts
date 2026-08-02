import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsInt,
  IsBoolean,
  IsUrl,
  IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRecordedVideoDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;

  @ApiPropertyOptional({ example: 'Module 1' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  moduleName?: string;

  @ApiProperty({ example: 'HTML & CSS Crash Course' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'https://example.com/video.mp4' })
  @IsUrl()
  videoUrl: string;

  @ApiPropertyOptional({ example: '2:15:30' })
  @IsOptional()
  @IsString()
  duration?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  order?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isFree?: boolean;
}
