import {
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsNumber,
  IsBoolean,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateQuizDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  sessionNumber: number;

  @ApiProperty({ example: 'Introduction to Claude' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  sessionTitle: string;

  @ApiProperty({ example: 'Session 1 Quiz' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'Covers modules 1 to 5' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ example: 75.0, description: 'Percentage needed to pass (strict > rule)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  passingScore?: number;

  @ApiPropertyOptional({ example: 30, description: 'Optional time limit in minutes' })
  @IsOptional()
  @IsInt()
  @Min(1)
  timeLimitMinutes?: number;

  @ApiPropertyOptional({ example: true, description: 'Whether passing this quiz is required for course completion and certificate' })
  @IsOptional()
  @IsBoolean()
  isRequiredForCompletion?: boolean;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  order?: number;
}
