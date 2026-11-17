import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import {
  CourseAccessInvitationStatus,
  CourseStatus,
  EnrollmentStatus,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PricingService } from './pricing.service';
import { RazorpayService, TEST_KEY_SECRET } from './razorpay.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { InvoiceOutboxService } from './invoice-outbox.service';

export type PaymentListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: PaymentStatus;
  courseId?: string;
  from?: string;
  to?: string;
};

type Tx = Prisma.TransactionClient;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private prismaService: PrismaService,
    private razorpayService: RazorpayService,
    private configService: ConfigService,
    private notificationsService: NotificationsService,
    private pricingService: PricingService,
    private contactDetailsService: ContactDetailsService,
    private invoiceOutboxService: InvoiceOutboxService,
  ) {}

  async createOrder(dto: CreateOrderDto) {
    const rawCountry = dto.customerData?.country?.trim();
    if (!rawCountry) {
      throw new BadRequestException('Select a valid country');
    }
    const rawMobile = dto.customerData?.mobile?.trim();
    if (!rawMobile) {
      throw new BadRequestException('WhatsApp number is required');
    }

    const contact = this.contactDetailsService.normalise(
      rawMobile,
      rawCountry,
    );

    let courseId: string | null = null;
    let planId: string | null = null;
    let bundleId: string | null = null;

    // Which country's pricing applies is decided from the registered customer
    // record where one exists, never from anything the page can set.
    const country = await this.pricingService.resolveCountry(
      dto.customerData?.email,
      contact.country,
    );

    // The total is always recomputed here. Whatever the browser believes the
    // price to be is irrelevant — Razorpay is only ever asked for this figure.
    const quote = dto.bundleId
      ? await this.pricingService.quoteBundle(dto.bundleId, country)
      : await this.pricingService.quoteCoursePlan(
          dto.courseId as string,
          dto.planId as string,
          country,
        );

    if (dto.bundleId) {
      bundleId = dto.bundleId;
    } else {
      courseId = dto.courseId ?? null;
      planId = dto.planId ?? null;
    }

    const amount = new Prisma.Decimal(quote.total);
    const amountInPaise = Math.round(quote.total * 100);

    let razorpayOrder: { id: string };
    try {
      razorpayOrder = await this.razorpayService.createOrder({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `rcpt_${Date.now()}`,
      });
    } catch (error) {
      this.logger.error(
        `Failed to create Razorpay order: ${(error as Error).message}`,
      );
      throw new BadRequestException('Could not create the order. Please try again.');
    }

    await this.prismaService.payment.create({
      data: {
        razorpayOrderId: razorpayOrder.id,
        amount,
        currency: 'INR',
        status: PaymentStatus.CREATED,
        courseId,
        planId,
        bundleId,
        customerName: dto.customerData.name.trim(),
        customerEmail: dto.customerData.email.toLowerCase().trim(),
        customerMobile: contact.nationalNumber,
        customerCity: dto.customerData.city?.trim() || null,
        customerState: dto.customerData.state?.trim() || null,
        customerGstin: dto.customerData.gstin?.trim() || null,
      },
    });

    this.logger.log(`Razorpay order created: ${razorpayOrder.id}`);

    return {
      orderId: razorpayOrder.id,
      amount: amountInPaise,
      currency: 'INR',
      keyId: this.razorpayService.getKeyId(),
      customerEmail: dto.customerData.email.toLowerCase().trim(),
      customerName: dto.customerData.name,
    };
  }

  async createInvitationOrder(invitation: {
    id: string;
    courseId: string;
    price: Prisma.Decimal | number;
    email: string;
    customerName: string;
    phone?: string | null;
    location?: string | null;
    customerId?: string | null;
  }) {
    const course = await this.prismaService.course.findFirst({
      where: { id: invitation.courseId, deletedAt: null },
      include: { plans: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const planId = course.plans.length > 0 ? course.plans[0].id : null;
    const amount = Number(invitation.price);
    const amountInPaise = Math.round(amount * 100);

    if (amountInPaise <= 0) {
      throw new BadRequestException('Invitation has zero price and does not require payment');
    }

    let razorpayOrder: { id: string };
    try {
      razorpayOrder = await this.razorpayService.createOrder({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `inv_${invitation.id.substring(0, 8)}_${Date.now()}`,
      });
    } catch (error) {
      this.logger.error(
        `Failed to create Razorpay order for invitation: ${(error as Error).message}`,
      );
      throw new BadRequestException('Could not create the order. Please try again.');
    }

    let city: string | undefined;
    let state: string | undefined;
    if (invitation.location) {
      const parts = invitation.location.split(',').map((p) => p.trim());
      if (parts.length >= 2) {
        city = parts[0];
        state = parts.slice(1).join(', ');
      } else if (parts.length === 1) {
        city = parts[0];
      }
    }

    await this.prismaService.payment.create({
      data: {
        razorpayOrderId: razorpayOrder.id,
        amount,
        currency: 'INR',
        status: PaymentStatus.CREATED,
        courseId: invitation.courseId,
        planId,
        invitationId: invitation.id,
        customerId: invitation.customerId ?? null,
        customerName: invitation.customerName,
        customerEmail: invitation.email.toLowerCase().trim(),
        customerMobile: invitation.phone ?? null,
        customerCity: city ?? null,
        customerState: state ?? null,
      },
    });

    this.logger.log(`Razorpay order created for invitation ${invitation.id}: ${razorpayOrder.id}`);

    return {
      orderId: razorpayOrder.id,
      amount: amountInPaise,
      currency: 'INR',
      keyId: this.razorpayService.getKeyId(),
      customerEmail: invitation.email.toLowerCase().trim(),
      customerName: invitation.customerName,
    };
  }

  async verifyPayment(dto: VerifyPaymentDto) {
    const payment = await this.prismaService.payment.findUnique({
      where: { razorpayOrderId: dto.razorpayOrderId },
    });

    if (!payment) {
      throw new NotFoundException('Order not found');
    }

    const expectedSignature = this.buildSignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
    );

    if (!this.signaturesMatch(expectedSignature, dto.razorpaySignature)) {
      if (payment.status === PaymentStatus.CREATED) {
        await this.prismaService.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        });
      }
      throw new BadRequestException('Invalid payment signature');
    }

    const result = await this.capturePayment(payment, dto.razorpayPaymentId);

    return result;
  }

  async completeTestPayment(dto: { razorpayOrderId: string }) {
    if (!this.razorpayService.isTestMode()) {
      throw new UnauthorizedException('Test payment endpoint is disabled');
    }

    const payment = await this.prismaService.payment.findUnique({
      where: { razorpayOrderId: dto.razorpayOrderId },
    });

    if (!payment) {
      throw new NotFoundException('Order not found');
    }

    this.logger.log(
      `[TEST MODE] Completing simulated payment for order ${dto.razorpayOrderId}`,
    );

    return this.capturePayment(payment, `pay_test_${Date.now()}`);
  }

  private async capturePayment(
    payment: {
      id: string;
      status: PaymentStatus;
      customerName: string;
      customerEmail: string;
      customerMobile?: string | null;
    },
    razorpayPaymentId: string,
  ) {
    const result = await this.prismaService.$transaction(async (tx) => {
      const fresh = await tx.payment.findUnique({ where: { id: payment.id } });

      if (!fresh) {
        throw new NotFoundException('Order not found');
      }

      if (fresh.status === PaymentStatus.CAPTURED) {
        return this.buildCapturedResult(tx, fresh);
      }

      if (fresh.status === PaymentStatus.FAILED) {
        throw new BadRequestException('Payment was already marked as failed');
      }

      return this.captureAndEnroll(tx, fresh, razorpayPaymentId);
    });

    if (result.customer) {
      if (result.bundleId) {
        this.notifyBundlePurchaseSuccess(result.customer.id, result.bundleId);
      } else if (result.enrollmentId) {
        this.notifyPurchaseSuccess(
          result.customer.id,
          result.enrollmentId,
          payment,
        );
      }
    }

    return result;
  }

  async handleWebhook(rawBody: Buffer, signature: string) {
    const secret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET');

    if (!secret) {
      this.logger.warn(
        'RAZORPAY_WEBHOOK_SECRET not configured — skipping webhook signature verification',
      );
      throw new UnauthorizedException('Webhook verification is unavailable');
    } else if (
      !this.razorpayService.validateWebhookSignature(
        rawBody.toString(),
        signature,
        secret,
      )
    ) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    let payload: {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string } };
        refund?: { entity?: { id?: string; payment_id?: string } };
      };
    };

    try {
      payload = JSON.parse(rawBody.toString());
    } catch {
      throw new BadRequestException('Invalid webhook payload');
    }

    const event = payload.event;
    const paymentEntity = payload.payload?.payment?.entity;
    const refundEntity = payload.payload?.refund?.entity;

    if (!event) {
      throw new BadRequestException('Unsupported webhook payload');
    }

    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id ?? refundEntity?.payment_id;

    const payment = razorpayOrderId
      ? await this.prismaService.payment.findUnique({
          where: { razorpayOrderId },
        })
      : razorpayPaymentId
        ? await this.prismaService.payment.findFirst({
            where: { razorpayPaymentId },
          })
        : null;

    if (!payment) {
      this.logger.warn(`Webhook received for unknown payment: ${event}`);
      return { success: true };
    }

    switch (event) {
      case 'payment.captured':
        await this.handleCapturedEvent(payment.id, razorpayPaymentId);
        break;
      case 'payment.failed':
        await this.handleFailedEvent(payment.id, razorpayPaymentId);
        break;
      case 'refund.processed':
        await this.handleRefundedEvent(payment.id);
        break;
      default:
        this.logger.log(`Ignoring webhook event: ${event}`);
    }

    return { success: true };
  }

  async findAll(query: PaymentListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(query.pageSize && query.pageSize > 0 ? query.pageSize : 10, 100);
    const skip = (page - 1) * pageSize;

    const where: Prisma.PaymentWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.courseId) {
      where.enrollment = { courseId: query.courseId };
    }

    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }

    if (query.search) {
      where.OR = [
        { razorpayOrderId: { contains: query.search, mode: 'insensitive' } },
        {
          razorpayPaymentId: {
            contains: query.search,
            mode: 'insensitive',
          },
        },
        { customerName: { contains: query.search, mode: 'insensitive' } },
        { customerEmail: { contains: query.search, mode: 'insensitive' } },
        {
          customer: {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [data, total] = await Promise.all([
      this.prismaService.payment.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, email: true } },
          course: { select: { id: true, title: true, slug: true } },
          plan: { select: { id: true, planName: true } },
          bundle: { select: { id: true, name: true, slug: true } },
          enrollment: {
            select: {
              id: true,
              course: { select: { id: true, title: true } },
              plan: { select: { id: true, planName: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.payment.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string) {
    const payment = await this.prismaService.payment.findFirst({
      where: { id },
      include: {
        customer: true,
        course: { select: { id: true, title: true, slug: true } },
        plan: true,
        bundle: {
          select: {
            id: true,
            name: true,
            slug: true,
            offerPrice: true,
            items: {
              orderBy: { order: 'asc' },
              select: {
                course: { select: { id: true, title: true, slug: true } },
                plan: { select: { id: true, planName: true } },
              },
            },
          },
        },
        bundleEnrollments: { select: { enrollmentId: true } },
        enrollment: {
          include: {
            course: { select: { id: true, title: true, slug: true } },
            plan: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return payment;
  }

  async findMy(customerId: string) {
    const data = await this.prismaService.payment.findMany({
      where: { customerId },
      include: {
        course: { select: { id: true, title: true, slug: true } },
        plan: { select: { id: true, planName: true } },
        bundle: { select: { id: true, name: true, slug: true } },
        enrollment: {
          select: { id: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return { data, meta: { total: data.length } };
  }

  async generateInvoice(id: string, customerId?: string) {
    const payment = await this.prismaService.payment.findFirst({
      where: { id, ...(customerId ? { customerId } : {}) },
      include: {
        customer: true,
        course: { select: { id: true, title: true, slug: true } },
        plan: { select: { id: true, planName: true, price: true } },
        bundle: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return {
      invoiceNumber: `INV-${payment.id.replace(/-/g, '').slice(0, 10).toUpperCase()}`,
      paymentId: payment.id,
      razorpayOrderId: payment.razorpayOrderId,
      razorpayPaymentId: payment.razorpayPaymentId,
      status: payment.status,
      currency: payment.currency,
      amount: Number(payment.amount),
      customer: {
        name: payment.customer?.name ?? payment.customerName,
        email: payment.customer?.email ?? payment.customerEmail,
        mobile: payment.customer?.mobile ?? payment.customerMobile,
        city: payment.customer?.city ?? payment.customerCity,
        state: payment.customer?.state ?? payment.customerState,
      },
      course: payment.course
        ? { id: payment.course.id, title: payment.course.title }
        : null,
      plan: payment.plan
        ? { id: payment.plan.id, planName: payment.plan.planName }
        : null,
      bundle: payment.bundle
        ? {
            id: payment.bundle.id,
            name: payment.bundle.name,
            bundleType: 'BUNDLE',
          }
        : null,
      paidAt: payment.paidAt,
      refundedAt: payment.refundedAt,
      issuedAt: new Date().toISOString(),
    };
  }

  async refund(id: string) {
    const payment = await this.prismaService.payment.findUnique({
      where: { id },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (payment.status === PaymentStatus.REFUNDED) {
      throw new BadRequestException('Payment has already been refunded');
    }

    if (payment.status !== PaymentStatus.CAPTURED) {
      throw new BadRequestException('Only captured payments can be refunded');
    }

    if (!payment.razorpayPaymentId) {
      throw new BadRequestException('No Razorpay payment linked to this order');
    }

    const amountInPaise = Math.round(Number(payment.amount) * 100);

    try {
      await this.razorpayService.createRefund(
        payment.razorpayPaymentId,
        amountInPaise,
      );
    } catch (error) {
      throw new BadRequestException(
        'Refund could not be completed. Please try again later.',
      );
    }

    const updated = await this.prismaService.$transaction(async (tx) => {
      const paymentUpdate = await tx.payment.update({
        where: { id },
        data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
      });

      if (payment.bundleId) {
        const bundleEnrollments = await tx.bundlePaymentEnrollment.findMany({
          where: { paymentId: id },
        });

        await tx.enrollment.updateMany({
          where: {
            id: { in: bundleEnrollments.map((item) => item.enrollmentId) },
            status: EnrollmentStatus.ACTIVE,
          },
          data: { status: EnrollmentStatus.CANCELLED },
        });
      } else if (payment.enrollmentId) {
        await tx.enrollment.update({
          where: { id: payment.enrollmentId },
          data: { status: EnrollmentStatus.CANCELLED },
        });
      }

      return paymentUpdate;
    });

    if (payment.customerId) {
      const customerId = payment.customerId;

      this.safeDispatch(
        () =>
          this.notificationsService.sendRefundConfirmation({
            customerId,
            amount: Number(payment.amount),
            currency: payment.currency,
          }),
        customerId,
      );
    }

    this.logger.log(`Payment refunded: ${id}`);
    return updated;
  }

  private async handleCapturedEvent(paymentId: string, razorpayPaymentId?: string) {
    await this.prismaService.$transaction(async (tx) => {
      const fresh = await tx.payment.findUnique({ where: { id: paymentId } });

      if (!fresh) {
        return;
      }

      if (fresh.status === PaymentStatus.CAPTURED) {
        return;
      }

      if (fresh.status === PaymentStatus.FAILED) {
        return;
      }

      await this.captureAndEnroll(tx, fresh, razorpayPaymentId);
    });
  }

  private async handleFailedEvent(paymentId: string, razorpayPaymentId?: string) {
    const payment = await this.prismaService.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment || payment.status !== PaymentStatus.CREATED) {
      return;
    }

    await this.prismaService.payment.update({
      where: { id: paymentId },
      data: { status: PaymentStatus.FAILED, razorpayPaymentId },
    });
  }

  private async handleRefundedEvent(paymentId: string) {
    const payment = await this.prismaService.payment.findUnique({
      where: { id: paymentId },
    });

    if (!payment || payment.status === PaymentStatus.REFUNDED) {
      return;
    }

    await this.prismaService.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: paymentId },
        data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
      });

      if (payment.bundleId) {
        const bundleEnrollments = await tx.bundlePaymentEnrollment.findMany({
          where: { paymentId },
        });

        await tx.enrollment.updateMany({
          where: {
            id: { in: bundleEnrollments.map((item) => item.enrollmentId) },
            status: EnrollmentStatus.ACTIVE,
          },
          data: { status: EnrollmentStatus.CANCELLED },
        });
      } else if (payment.enrollmentId) {
        await tx.enrollment.update({
          where: { id: payment.enrollmentId },
          data: { status: EnrollmentStatus.CANCELLED },
        });
      }
    });
  }

  private async captureAndEnroll(
    tx: Tx,
    payment: {
      id: string;
      courseId?: string | null;
      planId?: string | null;
      bundleId?: string | null;
      invitationId?: string | null;
      customerName: string;
      customerEmail: string;
      customerMobile?: string | null;
      customerCity?: string | null;
      customerState?: string | null;
    },
    razorpayPaymentId?: string,
  ) {
    if (payment.bundleId) {
      return this.captureAndEnrollBundle(
        tx,
        { ...payment, bundleId: payment.bundleId },
        razorpayPaymentId,
      );
    }

    if (!payment.courseId) {
      throw new BadRequestException('Order is missing course details');
    }

    const email = payment.customerEmail.toLowerCase().trim();

    let customer = await tx.customer.findFirst({
      where: { email, deletedAt: null },
    });

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          name: payment.customerName,
          email,
          mobile: payment.customerMobile,
          city: payment.customerCity,
          state: payment.customerState,
        },
      });
    }

    let enrollment = await tx.enrollment.findFirst({
      where: { customerId: customer.id, courseId: payment.courseId },
    });

    if (!enrollment) {
      enrollment = await tx.enrollment.create({
        data: {
          customerId: customer.id,
          courseId: payment.courseId,
          planId: payment.planId ?? null,
          status: EnrollmentStatus.ACTIVE,
        },
      });
    } else if (enrollment.status !== EnrollmentStatus.ACTIVE) {
      enrollment = await tx.enrollment.update({
        where: { id: enrollment.id },
        data: { status: EnrollmentStatus.ACTIVE },
      });
    }

    const updatedPayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId,
        customerId: customer.id,
        enrollmentId: enrollment.id,
        status: PaymentStatus.CAPTURED,
        paidAt: new Date(),
      },
    });

    if (payment.invitationId) {
      await tx.courseAccessInvitation.update({
        where: { id: payment.invitationId },
        data: {
          status: CourseAccessInvitationStatus.USED,
          usedAt: new Date(),
          customerId: customer.id,
        },
      });
      this.logger.log(`Invitation ${payment.invitationId} marked as USED`);
    }

        const payRec = updatedPayment as any;
    await this.invoiceOutboxService.enqueueTask(tx, {
      paymentId: payment.id,
      razorpayPayId: razorpayPaymentId || payRec.razorpayPaymentId || '',
      razorpayOrdId: payRec.razorpayOrderId,
      customerName: payment.customerName,
      customerEmail: payment.customerEmail,
      customerMobile: payment.customerMobile,
      billingState: payment.customerState,
      customerGstin: payRec.customerGstin || null,
      courseTitle: 'Tech Tycoon Academy',
      amount: payRec.amount,
    });

    this.logger.log(`Payment captured: ${payment.id} (enrollment ${enrollment.id})`);

    return {
      success: true,
      enrollmentId: enrollment.id,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
      },
      bundleId: null,
    };
  }

  private async captureAndEnrollBundle(
    tx: Tx,
    payment: {
      id: string;
      bundleId: string;
      customerName: string;
      customerEmail: string;
      customerMobile?: string | null;
      customerCity?: string | null;
      customerState?: string | null;
    },
    razorpayPaymentId?: string,
  ) {
    const email = payment.customerEmail.toLowerCase().trim();

    let customer = await tx.customer.findFirst({
      where: { email, deletedAt: null },
    });

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          name: payment.customerName,
          email,
          mobile: payment.customerMobile,
          city: payment.customerCity,
          state: payment.customerState,
        },
      });
    }

    const items = await tx.courseBundleItem.findMany({
      where: {
        bundleId: payment.bundleId,
        course: { deletedAt: null, status: CourseStatus.PUBLISHED },
      },
      orderBy: { order: 'asc' },
    });

    if (!items.length) {
      throw new BadRequestException('Bundle has no enrollable courses');
    }

    let firstEnrollmentId: string | null = null;

    for (const item of items) {
      let enrollment = await tx.enrollment.findFirst({
        where: { customerId: customer.id, courseId: item.courseId },
      });

      if (!enrollment) {
        enrollment = await tx.enrollment.create({
          data: {
            customerId: customer.id,
            courseId: item.courseId,
            planId: item.planId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
      }

      firstEnrollmentId = firstEnrollmentId ?? enrollment.id;

      const linked = await tx.bundlePaymentEnrollment.findUnique({
        where: {
          paymentId_courseId: {
            paymentId: payment.id,
            courseId: item.courseId,
          },
        },
      });

      if (!linked) {
        await tx.bundlePaymentEnrollment.create({
          data: {
            bundleId: payment.bundleId,
            paymentId: payment.id,
            customerId: customer.id,
            courseId: item.courseId,
            enrollmentId: enrollment.id,
          },
        });
      }
    }

        const updatedBundlePayment = await tx.payment.update({
      where: { id: payment.id },
      data: {
        razorpayPaymentId,
        customerId: customer.id,
        status: PaymentStatus.CAPTURED,
        paidAt: new Date(),
      },
    });

    const bundlePayRec = updatedBundlePayment as any;
    await this.invoiceOutboxService.enqueueTask(tx, {
      paymentId: payment.id,
      razorpayPayId: razorpayPaymentId || bundlePayRec.razorpayPaymentId || '',
      razorpayOrdId: bundlePayRec.razorpayOrderId,
      customerName: payment.customerName,
      customerEmail: payment.customerEmail,
      customerMobile: payment.customerMobile,
      billingState: payment.customerState,
      customerGstin: bundlePayRec.customerGstin || null,
      courseTitle: 'Course Bundle',
      amount: bundlePayRec.amount,
    });

    this.logger.log(
      `Payment captured: ${payment.id} (bundle ${payment.bundleId}, ${items.length} courses)`,
    );

    return {
      success: true,
      enrollmentId: firstEnrollmentId,
      bundleId: payment.bundleId,
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
      },
    };
  }

  private async buildCapturedResult(
    tx: Tx,
    payment: { id: string; enrollmentId?: string | null; bundleId?: string | null },
  ) {
    if (payment.bundleId) {
      const enrollments = await tx.bundlePaymentEnrollment.findMany({
        where: { paymentId: payment.id },
        include: { customer: true },
      });

      return {
        success: true,
        enrollmentId: enrollments[0]?.enrollmentId ?? null,
        bundleId: payment.bundleId,
        customer: enrollments[0]?.customer
          ? {
              id: enrollments[0].customer.id,
              name: enrollments[0].customer.name,
              email: enrollments[0].customer.email,
            }
          : null,
      };
    }
    const enrollment = payment.enrollmentId
      ? await tx.enrollment.findUnique({
          where: { id: payment.enrollmentId },
          include: { customer: true },
        })
      : null;

    return {
      success: true,
      enrollmentId: enrollment?.id ?? null,
      bundleId: null,
      customer: enrollment?.customer
        ? {
            id: enrollment.customer.id,
            name: enrollment.customer.name,
            email: enrollment.customer.email,
          }
        : null,
    };
  }

  /**
   * Constant-time comparison — a plain `!==` leaks how much of the HMAC matched
   * through response timing. The webhook path already compares safely inside the
   * Razorpay SDK; this brings the checkout verification path in line.
   */
  private signaturesMatch(expected: string, provided: string): boolean {
    const expectedBuffer = Buffer.from(expected ?? '', 'utf8');
    const providedBuffer = Buffer.from(provided ?? '', 'utf8');

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return timingSafeEqual(expectedBuffer, providedBuffer);
  }

  private buildSignature(orderId: string, paymentId: string): string {
    const secret = this.razorpayService.isTestMode()
      ? TEST_KEY_SECRET
      : this.configService.get<string>('RAZORPAY_KEY_SECRET');
    if (!secret) {
      throw new UnauthorizedException('Payment verification is unavailable');
    }

    return createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
  }

  private safeDispatch(task: () => Promise<unknown>, customerId: string) {
    task().catch((error) => {
      this.logger.warn(
        `Failed to queue notification for ${customerId}: ${(error as Error).message}`,
      );
    });
  }

  private notifyPurchaseSuccess(
    customerId: string,
    enrollmentId: string,
    payment: {
      customerName: string;
      customerEmail: string;
      customerMobile?: string | null;
    },
  ) {
    this.prismaService.enrollment
      .findUnique({
        where: { id: enrollmentId },
        include: {
          course: { select: { id: true, title: true } },
          plan: { select: { id: true, planName: true, price: true } },
        },
      })
      .then((enrollment) => {
        if (!enrollment) {
          return;
        }

        const email = payment.customerEmail.toLowerCase().trim();
        const planName = enrollment.plan?.planName ?? 'selected plan';

        return Promise.all([
          this.notificationsService.sendPaymentConfirmation({
            customerId,
            email,
            mobile: payment.customerMobile,
            customerName: payment.customerName,
            courseTitle: enrollment.course.title,
            planName,
            amount: Number(enrollment.plan?.price ?? 0),
          }),
          this.notificationsService.sendEnrollmentConfirmation({
            customerId,
            email,
            mobile: payment.customerMobile,
            customerName: payment.customerName,
            courseTitle: enrollment.course.title,
            planName,
          }),
        ]);
      })
      .catch((error) => {
        this.logger.warn(
          `Failed to queue purchase notifications for ${customerId}: ${(error as Error).message}`,
        );
      });
  }

  private notifyBundlePurchaseSuccess(customerId: string, bundleId: string) {
    this.prismaService.courseBundle
      .findUnique({
        where: { id: bundleId },
        include: { items: { select: { course: { select: { title: true } } } } },
      })
      .then((bundle) => {
        if (!bundle) {
          return;
        }

        const planName = `${bundle.items.length} course${
          bundle.items.length === 1 ? '' : 's'
        }`;
        const amount = Number(bundle.offerPrice);

        return this.prismaService.payment
          .findFirst({
            where: { customerId, bundleId },
            orderBy: { createdAt: 'desc' },
          })
          .then((payment) => {
            if (!payment) {
              return;
            }

            return Promise.all([
              this.notificationsService.sendPaymentConfirmation({
                customerId,
                email: payment.customerEmail,
                mobile: payment.customerMobile,
                customerName: payment.customerName,
                courseTitle: bundle.name,
                planName,
                amount,
              }),
              this.notificationsService.sendEnrollmentConfirmation({
                customerId,
                email: payment.customerEmail,
                mobile: payment.customerMobile,
                customerName: payment.customerName,
                courseTitle: bundle.name,
                planName,
              }),
            ]);
          });
      })
      .catch((error) => {
        this.logger.warn(
          `Failed to queue bundle purchase notifications for ${customerId}: ${(error as Error).message}`,
        );
      });
  }
}
