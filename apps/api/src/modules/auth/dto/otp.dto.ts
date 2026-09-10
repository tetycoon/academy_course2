import { IsEmail, IsEnum, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Why an OTP is being requested.
 *
 * Login flows must never mail a code to an address that cannot sign in, while
 * checkout and registration exist precisely to onboard addresses that do not
 * have an account yet. One endpoint serves both, so the caller has to declare
 * which it is — there is no default, so a request that omits it is rejected
 * rather than silently taking the permissive path.
 */
export enum OtpPurpose {
  STUDENT_LOGIN = 'STUDENT_LOGIN',
  ADMIN_LOGIN = 'ADMIN_LOGIN',
  REGISTRATION = 'REGISTRATION',
}

export class SendOtpDto {
  @ApiProperty({ example: 'student@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ enum: OtpPurpose, example: OtpPurpose.STUDENT_LOGIN })
  @IsEnum(OtpPurpose)
  purpose: OtpPurpose;
}

export class VerifyOtpDto {
  @ApiProperty({ example: 'student@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp: string;
}
