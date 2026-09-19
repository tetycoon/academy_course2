import {
  IsArray,
  ValidateNested,
  IsString,
  IsUUID,
  IsIn,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class QuestionAnswerDto {
  @ApiProperty({ example: 'uuid-of-question' })
  @IsUUID()
  questionId: string;

  @ApiProperty({ example: 'B', enum: ['A', 'B', 'C', 'D'] })
  @IsOptional()
  @IsString()
  @IsIn(['A', 'B', 'C', 'D'])
  selectedOption: string | null;
}

export class SubmitAttemptDto {
  @ApiProperty({ type: [QuestionAnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuestionAnswerDto)
  answers: QuestionAnswerDto[];
}
