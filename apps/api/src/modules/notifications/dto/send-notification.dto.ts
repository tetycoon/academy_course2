import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  IsUUID,
  IsNotEmpty,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NotificationChannel, NotificationType } from '@prisma/client';

export class SendNotificationDto {
  @ApiPropertyOptional({
    description: 'Specific customer IDs to notify. Omit to notify all customers.',
    example: ['uuid-of-customer'],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  customerIds?: string[];

  @ApiPropertyOptional({
    description: 'If provided, only notify customers enrolled in this course.',
  })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiProperty({ enum: NotificationType, example: NotificationType.NEW_COURSE })
  @IsEnum(NotificationType)
  type: NotificationType;

  @ApiProperty({ enum: NotificationChannel, example: NotificationChannel.EMAIL })
  @IsEnum(NotificationChannel)
  channel: NotificationChannel;

  @ApiProperty({ example: 'New course launched' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'Check out our latest course offering.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}
