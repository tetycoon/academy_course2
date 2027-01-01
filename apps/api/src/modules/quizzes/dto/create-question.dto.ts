import {
  IsString,
  IsOptional,
  IsUUID,
  IsInt,
  IsIn,
  Min,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateQuestionDto {
  @ApiPropertyOptional({ example: 'uuid-of-quiz' })
  @IsOptional()
  @IsUUID()
  quizId?: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  sessionNumber: number;

  @ApiPropertyOptional({ example: 'Introduction to Claude' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  sessionTitle?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  moduleNumber?: number;

  @ApiPropertyOptional({ example: 'What is Claude AI and why use it?' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  moduleTitle?: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  questionNumber: number;

  @ApiProperty({ example: 'How is Claude introduced in this module?' })
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  questionText: string;

  @ApiProperty({ example: 'A programming language for building websites' })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionA: string;

  @ApiProperty({ example: 'An AI assistant you can interact with through messages' })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionB: string;

  @ApiProperty({ example: 'A tool used only to store documents' })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionC: string;

  @ApiProperty({ example: 'A search engine that only returns website links' })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  optionD: string;

  @ApiProperty({ example: 'B', enum: ['A', 'B', 'C', 'D'] })
  @IsString()
  @IsIn(['A', 'B', 'C', 'D'])
  correctOption: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  points?: number;

  @ApiPropertyOptional({ example: 'The lesson introduces Claude as a conversational assistant.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  explanation?: string;

  @ApiPropertyOptional({ example: '01:58' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  referenceTime?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  order?: number;
}
