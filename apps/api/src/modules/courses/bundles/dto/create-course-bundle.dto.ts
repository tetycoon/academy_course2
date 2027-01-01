import { Type } from 'class-transformer';
import {
  IsArray,
  ArrayNotEmpty,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CourseStatus } from '@prisma/client';

export class CreateCourseBundleItemDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;

  @ApiProperty({ description: 'The plan the bundle grants for this course' })
  @IsUUID()
  planId: string;

  @ApiPropertyOptional({ example: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}

export class CreateCourseBundleDto {
  @ApiProperty({ example: 'Full-Stack Development Mastery' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'full-stack-development-mastery' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  slug?: string;

  @ApiPropertyOptional({ example: '4 courses. One discounted price.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ example: 'uploads/bundles/fullstack.png' })
  @IsOptional()
  @IsString()
  banner?: string;

  @ApiProperty({ example: 12999 })
  @IsNumber()
  @Min(0)
  offerPrice: number;

  @ApiPropertyOptional({ example: 180 })
  @IsOptional()
  @IsInt()
  @Min(1)
  validity?: number;

  @ApiPropertyOptional({ example: ['Lifetime lifetime access', 'Certificate'] })
  @IsOptional()
  @IsArray()
  features?: string[];

  @ApiPropertyOptional({ example: CourseStatus.PUBLISHED, enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiProperty({
    type: [CreateCourseBundleItemDto],
    description: 'Courses included in the bundle with the plan granted each',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateCourseBundleItemDto)
  items: CreateCourseBundleItemDto[];
}