import { Type } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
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

  /**
   * ISO country for a buyer who has no account yet. Ignored for an existing
   * customer, whose registered country always wins — this cannot be used to
   * talk the server out of a convenience fee.
   */
  @ApiPropertyOptional({ example: 'IN', description: 'ISO 3166-1 alpha-2 country' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;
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