import { IsString, IsOptional, IsUUID, MinLength, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateQuestionDto {
  @ApiProperty({ example: 'How do I pass system prompts in Claude API?' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title: string;

  @ApiProperty({ example: 'I am getting a 400 error when sending system parameter...' })
  @IsString()
  @MinLength(5)
  @MaxLength(5000)
  body: string;

  @ApiPropertyOptional({ example: 'uuid-of-lesson-video' })
  @IsOptional()
  @IsUUID()
  videoId?: string;
}
