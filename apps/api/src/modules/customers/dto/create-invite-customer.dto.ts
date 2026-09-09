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
    enum: ['FREE', 'PAID'],
    example: 'PAID',
    description: 'Access type (FREE or PAID/Sponsored)',
  })
  @IsNotEmpty()
  @IsIn(['FREE', 'PAID'])
  accessType: 'FREE' | 'PAID';

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Whether to dispatch invitation email with login link',
  })
  @IsOptional()
  @IsBoolean()
  sendInvitation?: boolean;
}
