import {
  IsString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsIn,
  IsBoolean,
  IsArray,
  ValidateNested,
  ArrayMinSize,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ImportCustomerRowDto {
  @ApiProperty({ example: 'Ravi Kumar' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  name: string;

  @ApiProperty({ example: 'ravi@gmail.com' })
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(200)
  email: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'Chennai, Tamil Nadu' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ example: 499, description: 'Row-specific price override for ADMIN_ACCESS' })
  @IsOptional()
  price?: number;
}

export class ImportCustomersDto {
  @ApiProperty({ example: 'uuid-of-course', description: 'Target course ID to enroll all imported users' })
  @IsNotEmpty()
  @IsUUID()
  courseId: string;

  @ApiProperty({
    enum: ['ADMIN_ACCESS', 'FREE', 'PAID_COURSE_INVITATION', 'PAID'],
    example: 'ADMIN_ACCESS',
    description: 'Access type (ADMIN_ACCESS, FREE, or PAID_COURSE_INVITATION)',
  })
  @IsNotEmpty()
  @IsIn(['ADMIN_ACCESS', 'FREE', 'PAID_COURSE_INVITATION', 'PAID'])
  accessType: 'ADMIN_ACCESS' | 'FREE' | 'PAID_COURSE_INVITATION' | 'PAID';

  @ApiPropertyOptional({
    example: 499,
    description: 'Default price for ADMIN_ACCESS imports (0 to course price)',
  })
  @IsOptional()
  price?: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Whether to dispatch invitation emails with login link',
  })
  @IsOptional()
  @IsBoolean()
  sendInvitation?: boolean;

  @ApiProperty({ type: [ImportCustomerRowDto], description: 'List of customers to import' })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ImportCustomerRowDto)
  customers: ImportCustomerRowDto[];
}

