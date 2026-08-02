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

  @ApiProperty({ example: 5999 })
  @IsNumber()
  price: number;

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
