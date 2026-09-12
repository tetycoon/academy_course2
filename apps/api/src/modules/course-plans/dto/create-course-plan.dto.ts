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
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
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

  @ApiPropertyOptional({ example: 5999, description: 'Course price — the same worldwide' })
  @IsOptional()
  @ValidateIf((o) => o.coursePrice === undefined || o.price !== undefined)
  @Transform(({ value }) => {
    if (value === '' || value === null || value === undefined) return undefined;
    const num = Number(value);
    return isNaN(num) ? value : num;
  })
  @IsNumber()
  @Min(0)
  price?: number;

  @ApiPropertyOptional({ example: 5999, description: 'Course price alias' })
  @IsOptional()
  @ValidateIf((o) => o.price === undefined || o.coursePrice !== undefined)
  @Transform(({ value }) => {
    if (value === '' || value === null || value === undefined) return undefined;
    const num = Number(value);
    return isNaN(num) ? value : num;
  })
  @IsNumber()
  @Min(0)
  coursePrice?: number;

  /**
   * Flat surcharge added for customers outside India. Optional, and zero means
   * no surcharge at all — an Indian customer is never charged it.
   */
  @ApiPropertyOptional({ example: 1000, description: 'Convenience fee for customers outside India' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined && v !== '')
  @Transform(({ value }) => {
    if (value === '' || value === null || value === undefined) return 0;
    const num = Number(value);
    return isNaN(num) ? value : num;
  })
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
