import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class DecideDeviceAccessDto {
  @ApiPropertyOptional({
    example: 'Spoke to the student on the phone; old laptop was replaced.',
    description: 'Why the request was approved or rejected — kept in the audit trail.',
  })
  @IsOptional()
  @IsString()
  @Length(3, 500)
  note?: string;
}
