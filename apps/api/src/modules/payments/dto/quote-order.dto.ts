import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, IsUUID, Length, ValidateIf } from 'class-validator';

/**
 * Asks what a purchase would cost, so checkout can show the breakdown before
 * payment. Read-only: it creates nothing and charges nothing.
 */
export class QuoteOrderDto {
  @ApiPropertyOptional({ description: 'Required with planId when pricing a course' })
  @ValidateIf((dto: QuoteOrderDto) => !dto.bundleId)
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Required with courseId when pricing a course' })
  @ValidateIf((dto: QuoteOrderDto) => !dto.bundleId)
  @IsUUID()
  planId?: string;

  @ApiPropertyOptional({ description: 'Required when pricing a bundle' })
  @ValidateIf((dto: QuoteOrderDto) => !dto.courseId && !dto.planId)
  @IsUUID()
  bundleId?: string;

  /** Used to look up a registered customer's country, which takes precedence. */
  @ApiPropertyOptional({ example: 'student@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  /** Fallback country for a buyer who has no account yet. */
  @ApiPropertyOptional({ example: 'IN' })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string;
}
