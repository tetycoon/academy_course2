import { ProductInterestType } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CompleteRegistrationDto {
  @ApiProperty({ example: 'Arun Kumar' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @ApiProperty({ example: 'arun@example.com' })
  @IsEmail({}, { message: 'Enter a valid email address' })
  email: string;

  /**
   * The WhatsApp number, as typed. Shape is only checked for length here —
   * whether it is a real number for the selected country is decided by
   * ContactDetailsService, because a per-country rule cannot be expressed as a
   * single regular expression. The previous India-only pattern made
   * registration from any other country impossible.
   */
  @ApiProperty({ example: '9876543210', description: 'WhatsApp number' })
  @IsString()
  @Length(4, 20)
  mobile: string;

  /** ISO 3166-1 alpha-2. Defaults to India when omitted, matching every
   *  account created before international sign-up existed. */
  @ApiPropertyOptional({ example: 'IN', description: 'ISO country code' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp: string;

  @ApiProperty({ enum: ProductInterestType })
  @IsEnum(ProductInterestType)
  productType: ProductInterestType;

  @ValidateIf((dto: CompleteRegistrationDto) => dto.productType === ProductInterestType.COURSE)
  @IsUUID()
  selectedCourseId?: string;

  @ValidateIf((dto: CompleteRegistrationDto) => dto.productType === ProductInterestType.BUNDLE)
  @IsUUID()
  selectedBundleId?: string;
}
