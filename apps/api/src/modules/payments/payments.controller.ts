import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Req,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PaymentStatus } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { PricingService } from './pricing.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { QuoteOrderDto } from './dto/quote-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { CompleteTestPaymentDto } from './dto/complete-test-payment.dto';
import { Roles } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@ApiTags('Payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly pricingService: PricingService,
  ) {}

  /**
   * The price breakdown shown before payment: course fee, convenience fee and
   * total. Computed by the same service that prices the real order, so what the
   * customer is shown is exactly what they will be charged — the fee is never
   * hidden and never differs at the last step.
   */
  @Public()
  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Price breakdown for a course plan or bundle' })
  @ApiResponse({ status: 200, description: 'Quote returned' })
  @ApiResponse({ status: 404, description: 'Course/Bundle not found or not published' })
  async quote(@Body() dto: QuoteOrderDto) {
    const country = await this.pricingService.resolveCountry(dto.email, dto.country);

    return dto.bundleId
      ? this.pricingService.quoteBundle(dto.bundleId, country)
      : this.pricingService.quoteCoursePlan(
          dto.courseId as string,
          dto.planId as string,
          country,
        );
  }

  @Public()
  @Post('create-order')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Create a Razorpay order for a course plan OR a course bundle',
  })
  @ApiResponse({ status: 200, description: 'Order created' })
  @ApiResponse({ status: 404, description: 'Course/Bundle not found or not published' })
  @ApiResponse({ status: 400, description: 'Plan not found for this course' })
  createOrder(@Body() dto: CreateOrderDto) {
    return this.paymentsService.createOrder(dto);
  }

  @Public()
  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify a Razorpay payment signature' })
  @ApiResponse({ status: 200, description: 'Payment verified' })
  @ApiResponse({ status: 400, description: 'Invalid payment signature' })
  verifyPayment(@Body() dto: VerifyPaymentDto) {
    return this.paymentsService.verifyPayment(dto);
  }

  @Public()
  @Post('test-complete')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      '[DEV/TEST MODE ONLY] Complete a simulated payment (disabled with real Razorpay keys)',
  })
  @ApiResponse({ status: 200, description: 'Payment captured' })
  @ApiResponse({ status: 401, description: 'Disabled outside test mode' })
  completeTestPayment(@Body() dto: CompleteTestPaymentDto) {
    return this.paymentsService.completeTestPayment(dto);
  }

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Razorpay webhook handler' })
  @ApiResponse({ status: 200, description: 'Webhook accepted' })
  @ApiResponse({ status: 401, description: 'Invalid webhook signature' })
  webhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-razorpay-signature') signature?: string,
  ) {
    return this.paymentsService.handleWebhook(
      req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {})),
      signature ?? '',
    );
  }

  @Roles(Role.CUSTOMER)
  @Get('my')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get my payment history' })
  @ApiResponse({ status: 200, description: 'Payments retrieved' })
  findMy(@CurrentUser('id') customerId: string) {
    return this.paymentsService.findMy(customerId);
  }

  @Roles(Role.CUSTOMER)
  @Get('my/invoice/:id')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: '[Customer] Get invoice for my payment' })
  @ApiResponse({ status: 200, description: 'Invoice generated' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  findMyInvoice(
    @Param('id') id: string,
    @CurrentUser('id') customerId: string,
  ) {
    return this.paymentsService.generateInvoice(id, customerId);
  }

  @Roles(Role.ADMIN)
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] List payments (paginated, filterable)' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'status', required: false, enum: PaymentStatus })
  @ApiQuery({ name: 'courseId', required: false, type: String })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  findAll(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('search') search?: string,
    @Query('status') status?: PaymentStatus,
    @Query('courseId') courseId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.paymentsService.findAll({
      page: page ? parseInt(page, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize, 10) : undefined,
      search,
      status,
      courseId,
      from,
      to,
    });
  }

  @Roles(Role.ADMIN)
  @Get(':id/invoice')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get invoice for a payment' })
  @ApiResponse({ status: 200, description: 'Invoice generated' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  findInvoice(@Param('id') id: string) {
    return this.paymentsService.generateInvoice(id);
  }

  @Roles(Role.ADMIN)
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Get payment by ID' })
  @ApiResponse({ status: 200, description: 'Payment found' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }

  @Roles(Role.ADMIN)
  @Post(':id/refund')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '[Admin] Refund a captured payment' })
  @ApiResponse({ status: 200, description: 'Payment refunded' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  @ApiResponse({ status: 400, description: 'Payment not refundable' })
  refund(@Param('id') id: string) {
    return this.paymentsService.refund(id);
  }
}
