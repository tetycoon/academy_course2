import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIP, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

/** 30 days — long enough for an incident response, short of a silent forever-ban. */
const MAX_MANUAL_BLOCK_MINUTES = 43_200;

export class CreateBlockedIpDto {
  @ApiProperty({ example: '203.0.113.42' })
  @IsIP()
  ipAddress: string;

  @ApiProperty({ example: 'Credential stuffing observed in audit log' })
  @IsString()
  @Length(3, 500)
  reason: string;

  @ApiPropertyOptional({
    description:
      'Block duration in minutes. Omit for a permanent block — permanent blocks are only ever created deliberately by an admin.',
    minimum: 1,
    maximum: MAX_MANUAL_BLOCK_MINUTES,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_MANUAL_BLOCK_MINUTES)
  expiresInMinutes?: number;
}
