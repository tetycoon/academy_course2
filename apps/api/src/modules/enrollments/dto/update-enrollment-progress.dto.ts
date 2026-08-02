import { IsInt, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateEnrollmentProgressDto {
  @ApiProperty({ example: 45, description: 'Progress percentage 0-100' })
  @IsInt()
  @Min(0)
  @Max(100)
  progress: number;
}
