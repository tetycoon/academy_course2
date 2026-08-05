import { Type } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerDataDto {
  @ApiProperty({ example: 'Rahul Sharma' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'student@example.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  mobile?: string;

  @ApiPropertyOptional({ example: 'Mumbai' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Maharashtra' })
  @IsOptional()
  @IsString()
  state?: string;
}

export class CreateOrderDto {
  @ApiProperty({ example: 'a1b2c3d4-...' })
  @IsUUID()
  courseId: string;

  @ApiProperty({ example: 'e5f6a7b8-...' })
  @IsUUID()
  planId: string;

  @ApiProperty({
    description: 'Buyer details captured at checkout (name + email required)',
    type: CustomerDataDto,
  })
  @ValidateNested()
  @Type(() => CustomerDataDto)
  customerData: CustomerDataDto;
}
