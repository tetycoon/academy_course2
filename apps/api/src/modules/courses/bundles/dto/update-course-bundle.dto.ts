import { PartialType } from '@nestjs/swagger';
import { IsArray, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { CreateCourseBundleDto, CreateCourseBundleItemDto } from './create-course-bundle.dto';

export class UpdateCourseBundleDto extends PartialType(CreateCourseBundleDto) {
  @ApiPropertyOptional({
    type: [CreateCourseBundleItemDto],
    description: 'Replace the courses/plans included in the bundle',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateCourseBundleItemDto)
  items?: CreateCourseBundleItemDto[];
}