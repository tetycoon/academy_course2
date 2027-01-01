import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateAnswerDto {
  @ApiProperty({ example: 'You should specify system prompts at the top-level parameters in the API payload.' })
  @IsString()
  @MinLength(2)
  @MaxLength(5000)
  body: string;
}
