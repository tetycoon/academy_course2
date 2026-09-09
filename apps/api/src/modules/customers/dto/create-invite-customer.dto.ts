import {
  IsString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsIn,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateInviteCustomerDto {
  @ApiProperty({ example: 'Ravi Kumar', description: 'Customer full name' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  name: string;

  @ApiProperty({ example: 'ravi@gmail.com', description: 'Customer email address' })
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(200)
  email: string;

  @ApiPropertyOptional({ example: '9876543210', description: 'Contact phone number' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @ApiPropertyOptional({ example: 'Chennai, Tamil Nadu', description: 'Location / City, State' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiProperty({ example: 'uuid-of-course', description: 'Target course ID to enroll' })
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
    description: 'Customer-specific offer price (required/optional for ADMIN_ACCESS, must be between 0 and course price)',
  })
  @IsOptional()
  price?: number;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Whether to dispatch invitation email with login link',
  })
  @IsOptional()
  @IsBoolean()
  sendInvitation?: boolean;
}

