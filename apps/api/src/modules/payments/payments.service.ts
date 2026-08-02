import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export type PaymentListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: PaymentStatus;
  courseId?: string;
  from?: string;
  to?: string;
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private prismaService: PrismaService) {}

  async findAll(query: PaymentListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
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
      throw new BadRequestException(
        'Only captured payments can be refunded',
      );
    }

    const updated = await this.prismaService.payment.update({
      where: { id },
      data: {
        status: PaymentStatus.REFUNDED,
        refundedAt: new Date(),
      },
    });

    this.logger.log(`Payment refunded: ${id}`);
    return updated;
  }
}
