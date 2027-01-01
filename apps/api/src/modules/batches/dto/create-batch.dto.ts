import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsUUID,
  IsDateString,
  IsUrl,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBatchDto {
  @ApiProperty({ example: 'Web Dev Batch 2' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @ApiPropertyOptional({ example: 'uuid-of-course' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ example: 'uuid-of-trainer' })
  @IsOptional()
  @IsUUID()
  trainerId?: string;

  @ApiPropertyOptional({ example: '7:00 PM IST (Mon/Wed/Fri)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  slotTime?: string;

  @ApiPropertyOptional({ example: 'https://meet.example.com/live' })
  @IsOptional()
  @IsUrl()
  meetingLink?: string;

  @ApiPropertyOptional({ example: '2026-08-10T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-11-10T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
