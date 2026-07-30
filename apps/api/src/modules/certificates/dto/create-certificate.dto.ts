import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCertificateDto {
  @ApiProperty({ example: 'uuid-of-enrollment' })
  @IsUUID()
  enrollmentId: string;
}
