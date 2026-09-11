import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

/**
 * Admin-only correction of the name printed on an issued certificate.
 *
 * Students cannot reach this: the printed name is frozen at issue, and a
 * mistyped name has to be corrected by someone who can verify the person's
 * identity first.
 */
export class CorrectCertificateNameDto {
  @ApiProperty({ example: 'Arun Kumar' })
  @IsString()
  @Length(2, 120)
  // Letters, spaces and the punctuation that legitimately appears in names.
  // Digits and symbols are rejected so a certificate cannot be re-purposed to
  // print arbitrary text.
  @Matches(/^[\p{L}][\p{L}\s.'-]*$/u, {
    message: 'Name may only contain letters, spaces, apostrophes, hyphens and full stops',
  })
  studentName: string;

  @ApiPropertyOptional({
    example: 'Student provided passport; spelling corrected from Arun Kumr.',
    description: 'Why the correction was made — stored in the audit trail.',
  })
  @IsOptional()
  @IsString()
  @Length(3, 500)
  reason?: string;
}
