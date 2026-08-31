import {
  IsString,
  IsOptional,
  IsUUID,
  IsUrl,
  IsDateString,
  IsInt,
  IsEnum,
  MinLength,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SessionStatus } from '@prisma/client';

export class CreateSessionDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;

  @ApiPropertyOptional({ example: 'uuid-of-trainer' })
  @IsOptional()
  @IsUUID()
  trainerId?: string;

  @ApiPropertyOptional({ example: 'uuid-of-batch' })
  @IsOptional()
  @IsUUID()
  batchId?: string;

  @ApiProperty({ example: 'Live Class: React Hooks Deep Dive' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'https://meet.example.com/live' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsUrl()
  meetingLink: string;

  @ApiProperty({ example: '2026-08-10T18:30:00.000Z' })
  @IsDateString()
  scheduledAt: string;

  @ApiPropertyOptional({ example: 90 })
  @IsOptional()
  @IsInt()
  duration?: number;

  @ApiPropertyOptional({ enum: SessionStatus, default: SessionStatus.SCHEDULED })
  @IsOptional()
  @IsEnum(SessionStatus)
  status?: SessionStatus;
}
