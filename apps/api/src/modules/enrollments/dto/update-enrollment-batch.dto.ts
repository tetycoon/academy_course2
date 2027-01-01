import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateEnrollmentBatchDto {
  @ApiProperty({ example: 'uuid-of-batch' })
  @IsUUID()
  batchId: string;
}
