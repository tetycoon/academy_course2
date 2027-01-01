import { Type } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  IsUUID,
  ValidateIf,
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

  @ApiProperty({ example: '9876543210', description: 'WhatsApp number' })
  @IsString()
  @IsNotEmpty()
  @Length(4, 20)
  mobile: string;

  /**
   * ISO country code. Mandatory at checkout to determine pricing and
   * validate the WhatsApp phone number.
   */
  @ApiProperty({ example: 'IN', description: 'ISO 3166-1 alpha-2 country' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  country: string;

  @ApiPropertyOptional({ example: 'Mumbai' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ example: 'Maharashtra' })
  @IsOptional()
  @IsString()
  state?: string;
  @ApiPropertyOptional({ example: '33AAZFT9667P1ZP', description: 'Customer GSTIN for B2B invoice' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, {
    message: 'Invalid GSTIN format',
  })
  gstin?: string;
}

export class CreateOrderDto {
  @ApiPropertyOptional({
    example: 'a1b2c3d4-...',
    description: 'Required when buying a single course (with planId).',
  })
  @ValidateIf((dto: CreateOrderDto) => !dto.bundleId)
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({
    example: 'e5f6a7b8-...',
    description: 'Required when buying a single course (with courseId).',
  })
  @ValidateIf((dto: CreateOrderDto) => !dto.bundleId)
  @IsUUID()
  planId?: string;

  @ApiPropertyOptional({
    example: 'c0d1e2f3-...',
    description: 'Required when buying a course bundle.',
  })
  @ValidateIf((dto: CreateOrderDto) => !dto.courseId && !dto.planId)
  @IsUUID()
  bundleId?: string;

  @ApiProperty({
    description: 'Buyer details captured at checkout (name + email required)',
    type: CustomerDataDto,
  })
  @ValidateNested()
  @Type(() => CustomerDataDto)
  customerData: CustomerDataDto;
}