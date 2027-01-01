import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateEnrollmentTrainerDto {
  @ApiProperty({ example: 'uuid-of-trainer' })
  @IsUUID()
  trainerId: string;
}
