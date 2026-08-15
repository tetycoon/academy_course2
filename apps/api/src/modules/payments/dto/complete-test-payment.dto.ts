import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CompleteTestPaymentDto {
  @ApiProperty({ example: 'order_test_123' })
  @IsString()
  razorpayOrderId: string;
}
