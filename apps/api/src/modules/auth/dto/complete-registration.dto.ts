import { ProductInterestType } from '@prisma/client';
import { IsEmail, IsEnum, IsString, IsUUID, Length, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class CompleteRegistrationDto {
  @IsString() @MinLength(2) @MaxLength(200) name: string;
  @IsEmail() email: string;
  @IsString()
  @Matches(/^(?:\+91[\s-]?)?[6-9]\d{9}$/, { message: 'Please enter a valid Indian mobile number' })
  mobile: string;
  @IsString() @Length(6, 6) otp: string;
  @IsEnum(ProductInterestType) productType: ProductInterestType;
  @ValidateIf((dto: CompleteRegistrationDto) => dto.productType === ProductInterestType.COURSE)
  @IsUUID() selectedCourseId?: string;
  @ValidateIf((dto: CompleteRegistrationDto) => dto.productType === ProductInterestType.BUNDLE)
  @IsUUID() selectedBundleId?: string;
}
