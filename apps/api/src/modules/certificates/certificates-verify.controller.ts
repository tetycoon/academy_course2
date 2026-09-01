import {
  Controller,
  Get,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CertificatesService } from './certificates.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Certificates')
@Controller('certificates')
export class CertificatesVerifyController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Public()
  @Get('verify/:certificateId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publicly verify a certificate' })
  @ApiResponse({ status: 200, description: 'Certificate verification result' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  verify(@Param('certificateId') certificateId: string) {
    return this.certificatesService.verify(certificateId);
  }
}
