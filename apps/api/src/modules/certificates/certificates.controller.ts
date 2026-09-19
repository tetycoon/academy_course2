import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  HttpCode,
  HttpStatus,
  Res,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBearerAuth } from '@nestjs/swagger';
import { CertificateStatus } from '@prisma/client';
import { Request, Response } from 'express';
import { CertificatesService } from './certificates.service';
import { GenerateCertificateDto } from './dto/generate-certificate.dto';
import { CorrectCertificateNameDto } from './dto/correct-certificate-name.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { SkipAudit } from '../../common/decorators/skip-audit.decorator';
import { RequestClientInfoService } from '../../common/services/request-client-info.service';
import { Role } from '@prisma/client';

@ApiTags('Certificates')
@Roles(Role.ADMIN)
@Controller('certificates')
export class CertificatesController {
  constructor(
    private readonly certificatesService: CertificatesService,
    private readonly requestClientInfoService: RequestClientInfoService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '[Admin] Generate a certificate' })
  @ApiResponse({ status: 201, description: 'Certificate generated' })
  @ApiResponse({ status: 404, description: 'Customer or course not found' })
  @ApiResponse({ status: 409, description: 'Certificate already exists' })
  generate(@Body() dto: GenerateCertificateDto) {
    return this.certificatesService.generate(dto);
  }

  @Roles(Role.CUSTOMER)
  @Get('course/:courseId/eligibility')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Check certificate eligibility for an enrolled course' })
  @ApiResponse({ status: 200, description: 'Eligibility status returned' })
  @ApiResponse({ status: 403, description: 'Not enrolled in this course' })
  checkEligibility(
    @Param('courseId') courseId: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.certificatesService.checkEligibility(courseId, customerId);
  }

  @Roles(Role.ADMIN, Role.CUSTOMER)
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List certificates (admin: all, customer: own)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: CertificateStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  findAll(
    @CurrentUser() user: { id: string; role: Role },
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('status') status?: CertificateStatus,
    @Query('search') search?: string,
    @Query('courseId') courseId?: string,
  ) {
    return this.certificatesService.findAll(
      {
        page: page ? parseInt(page, 10) : undefined,
        pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
        status,
        search,
        courseId,
      },
      user.role === Role.CUSTOMER ? user.id : undefined,
    );
  }

  @Roles(Role.ADMIN, Role.CUSTOMER)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get certificate by ID (admin: any, customer: own)' })
  @ApiResponse({ status: 200, description: 'Certificate found' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.certificatesService.findOne(
      id,
      user.role === Role.CUSTOMER ? user.id : undefined,
    );
  }

  @Roles(Role.ADMIN, Role.CUSTOMER)
  @Get(':id/preview')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary:
      'Get certificate PDF preview rendered from the certificate template (admin: any, customer: own)',
  })
  @ApiResponse({ status: 200, description: 'Certificate PDF returned' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  @ApiQuery({ name: 'download', required: false, type: String })
  async preview(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
    @Res() res: Response,
    @Query('download') download?: string,
  ) {
    const { buffer, filename } = await this.certificatesService.renderPdf(
      id,
      user.role === Role.CUSTOMER ? user.id : undefined,
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download === '1' ? 'attachment' : 'inline'}; filename="${filename}"`,
      'Content-Length': String(buffer.length),
    });
    res.send(buffer);
  }

  @Roles(Role.ADMIN, Role.CUSTOMER)
  @Get(':id/download')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get certificate download info (admin: any, customer: own)' })
  @ApiResponse({ status: 200, description: 'Download info found' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  download(
    @Param('id') id: string,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.certificatesService.getDownload(
      id,
      user.role === Role.CUSTOMER ? user.id : undefined,
    );
  }

  @Post(':id/send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Send a certificate to the customer' })
  @ApiResponse({ status: 200, description: 'Certificate sent' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  send(@Param('id') id: string) {
    return this.certificatesService.send(id);
  }

  @Patch(':id/name')
  @SkipAudit()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: '[Admin] Correct the name printed on an issued certificate',
  })
  @ApiResponse({ status: 200, description: 'Certificate name corrected' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  correctName(
    @Param('id') id: string,
    @Body() dto: CorrectCertificateNameDto,
    @CurrentUser() admin: { id: string; email: string; name: string; role: Role },
    @Req() request: Request,
  ) {
    // Skipping the generic audit interceptor: the service writes a richer
    // CERTIFICATE_NAME_CORRECTED entry carrying the previous and new name.
    return this.certificatesService.correctStudentName(id, dto.studentName, admin, {
      ...this.requestClientInfoService.info(request),
      reason: dto.reason,
    });
  }

  @Patch(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Revoke a certificate' })
  @ApiResponse({ status: 200, description: 'Certificate revoked' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  revoke(@Param('id') id: string) {
    return this.certificatesService.revoke(id);
  }
}
