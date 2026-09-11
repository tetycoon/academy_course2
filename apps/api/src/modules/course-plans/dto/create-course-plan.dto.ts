import {
  IsString,
  IsOptional,
  MinLength,
  MaxLength,
  IsNumber,
  IsInt,
  IsBoolean,
  IsArray,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCoursePlanDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;

  @ApiProperty({ example: 'Self-Paced' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  planName: string;

  @ApiProperty({ example: 5999, description: 'Course price — the same worldwide' })
  @IsNumber()
  @Min(0)
  price: number;

  /**
   * Flat surcharge added for customers outside India. Optional, and zero means
   * no surcharge at all — an Indian customer is never charged it.
   */
  @ApiPropertyOptional({ example: 1000, description: 'Convenience fee for customers outside India' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  conventionalFee?: number;

  @ApiPropertyOptional({ example: '6 months access' })
  @IsOptional()
  @IsString()
  duration?: string;

  @ApiPropertyOptional({ example: ['Recorded videos', 'Certificate'] })
  @IsOptional()
  @IsArray()
  features?: string[];

  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @IsInt()
  validity?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  certAvailable?: boolean;
}
