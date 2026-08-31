import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EnrollFreeDto {
  @ApiProperty({ example: 'uuid-of-course' })
  @IsUUID()
  courseId: string;
}
