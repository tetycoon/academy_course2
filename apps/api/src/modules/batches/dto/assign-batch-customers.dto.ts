import { IsArray, IsUUID, ArrayNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class AssignBatchCustomersDto {
  @ApiProperty({ type: [String], example: ['uuid-of-customer-1'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  customerIds: string[];
}
