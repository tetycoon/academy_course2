import { IsString, IsOptional, Length, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateCustomerDto {
  @ApiPropertyOptional({ example: 'John Doe' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  /**
   * WhatsApp number. Only the length is checked here — whether it is a real
   * number for the chosen country is decided by ContactDetailsService, which is
   * the single authority on that and cannot be expressed as one regex.
   */
  @ApiPropertyOptional({ example: '9876543210', description: 'WhatsApp number' })
  @IsOptional()
  @IsString()
  @Length(4, 20)
  mobile?: string;

  @ApiPropertyOptional({ example: 'IN', description: 'ISO 3166-1 alpha-2 country' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @ApiPropertyOptional({ example: 'Chennai' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'Tamil Nadu' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  state?: string;
}
