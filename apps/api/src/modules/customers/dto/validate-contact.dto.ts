import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class ValidateContactDto {
  @ApiProperty({ example: '9876543210', description: 'WhatsApp mobile number' })
  @IsString()
  @IsNotEmpty()
  @Length(4, 20)
  mobile: string;

  @ApiProperty({ example: 'IN', description: 'ISO 3166-1 alpha-2 country code' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 2)
  country: string;
}
