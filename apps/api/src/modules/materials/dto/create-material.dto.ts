import {
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsEnum,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MaterialType } from '@prisma/client';
import { IsMediaUrl } from '../../../common/decorators/is-media-url.decorator';

export class CreateMaterialDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;

  @ApiProperty({ example: 'Course Notes PDF' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'https://example.com/notes.pdf' })
  @IsMediaUrl('/uploads/files/')
  fileUrl: string;

  @ApiPropertyOptional({ enum: MaterialType })
  @IsOptional()
  @IsEnum(MaterialType)
  type?: MaterialType;

  @ApiPropertyOptional({ example: 204800 })
  @IsOptional()
  @IsInt()
  fileSize?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  order?: number;

  @ApiPropertyOptional({ example: 'Module 1 – Claude Fundamentals' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  moduleName?: string;
}
