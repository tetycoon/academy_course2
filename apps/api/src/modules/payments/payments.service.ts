import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PaymentStatus, EnrollmentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private prismaService: PrismaService) {}

  async create(dto: CreatePaymentDto, userId: string) {
    const enrollment = await this.prismaService.enrollment.findUnique({
      where: { id: dto.enrollmentId },
      include: { course: true },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    if (enrollment.userId !== userId) {
      throw new BadRequestException('Enrollment does not belong to user');
    }

    if (enrollment.paymentId) {
      throw new BadRequestException('Payment already exists for this enrollment');
    }

    const payment = await this.prismaService.payment.create({
      data: {
        userId,
        courseId: enrollment.courseId,
        enrollmentId: dto.enrollmentId,
        amount: dto.amount,
        currency: dto.currency || 'INR',
        paymentMethod: dto.paymentMethod || null,
        status: PaymentStatus.SUCCESS,
      },
    });

    await this.prismaService.enrollment.update({
      where: { id: dto.enrollmentId },
      data: { paymentId: payment.id },
    });

    this.logger.log(`Payment ${payment.id} completed for user ${userId}`);
    return payment;
  }

  async findAll(skip = 0, take = 10) {
    const [payments, total] = await Promise.all([
      this.prismaService.payment.findMany({
        skip,
        take,
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          course: {
            select: { id: true, title: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.payment.count(),
    ]);

    return {
      data: payments,
      meta: {
        total,
        skip,
        take,
        page: Math.floor(skip / take) + 1,
        pageCount: Math.ceil(total / take),
      },
    };
  }

  async findByUser(userId: string, skip = 0, take = 10) {
    const [payments, total] = await Promise.all([
      this.prismaService.payment.findMany({
        where: { userId },
        skip,
        take,
        include: {
          course: {
            select: { id: true, title: true, thumbnail: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.payment.count({ where: { userId } }),
    ]);

    return {
      data: payments,
      meta: {
        total,
        skip,
        take,
        page: Math.floor(skip / take) + 1,
        pageCount: Math.ceil(total / take),
      },
    };
  }

  async findOne(id: string) {
    const payment = await this.prismaService.payment.findUnique({
      where: { id },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        course: {
          select: { id: true, title: true },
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
      throw new BadRequestException('Payment already refunded');
    }

    const updated = await this.prismaService.payment.update({
      where: { id },
      data: {
        status: PaymentStatus.REFUNDED,
        refundedAt: new Date(),
      },
    });

    if (payment.enrollmentId) {
      await this.prismaService.enrollment.update({
        where: { id: payment.enrollmentId },
        data: { status: EnrollmentStatus.CANCELLED },
      });
    }

    this.logger.log(`Payment ${id} refunded`);
    return updated;
  }
}
