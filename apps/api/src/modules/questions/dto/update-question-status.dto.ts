import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { QuestionStatus } from '@prisma/client';

export class UpdateQuestionStatusDto {
  @ApiProperty({ enum: QuestionStatus })
  @IsEnum(QuestionStatus)
  status: QuestionStatus;
}
