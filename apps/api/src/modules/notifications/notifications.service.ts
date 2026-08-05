import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import {
  NotificationChannel,
  NotificationStatus,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SendNotificationDto } from './dto/send-notification.dto';

export type NotificationListQuery = {
  page?: number;
  pageSize?: number;
  type?: NotificationType;
  channel?: NotificationChannel;
  status?: NotificationStatus;
  search?: string;
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private prismaService: PrismaService) {}

  async send(dto: SendNotificationDto) {
    let customerIds: string[] | null = null;

    if (dto.courseId) {
      const enrollments = await this.prismaService.enrollment.findMany({
        where: { courseId: dto.courseId },
        select: { customerId: true },
      });

      customerIds = enrollments.map((enrollment) => enrollment.customerId);

      if (customerIds.length === 0) {
        throw new BadRequestException(
          'No customers are enrolled in this course',
        );
      }
    } else if (dto.customerIds) {
      const customers = await this.prismaService.customer.findMany({
        where: { id: { in: dto.customerIds }, deletedAt: null },
        select: { id: true },
      });

      if (customers.length === 0) {
        throw new BadRequestException('No valid customers selected');
      }

      customerIds = customers.map((customer) => customer.id);
    } else {
      const customers = await this.prismaService.customer.findMany({
        where: { deletedAt: null },
        select: { id: true },
      });

      customerIds = customers.map((customer) => customer.id);
    }

    if (customerIds.length === 0) {
      throw new BadRequestException('No customers to notify');
    }

    const result = await this.prismaService.notification.createMany({
      data: customerIds.map((customerId) => ({
        customerId,
        type: dto.type,
        channel: dto.channel,
        title: dto.title,
        message: dto.message,
        status: NotificationStatus.PENDING,
      })),
    });

    this.logger.log(
      `Notification queued: ${result.count} customer(s) for "${dto.title}"`,
    );

    return {
      message: `Notification queued for ${result.count} customer(s)`,
      count: result.count,
    };
  }

  async findAll(query: NotificationListQuery = {}, customerId?: string) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where: Prisma.NotificationWhereInput = {};

    if (customerId) {
      where.customerId = customerId;
    }

    if (query.type) {
      where.type = query.type;
    }

    if (query.channel) {
      where.channel = query.channel;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.customer = {
        OR: [
          { name: { contains: query.search, mode: 'insensitive' } },
          { email: { contains: query.search, mode: 'insensitive' } },
        ],
      };
    }

    const [data, total] = await Promise.all([
      this.prismaService.notification.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          customer: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.notification.count({ where }),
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

  async markRead(id: string, customerId: string) {
    const notification = await this.prismaService.notification.findFirst({
      where: { id, customerId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.readAt) {
      return notification;
    }

    const updated = await this.prismaService.notification.update({
      where: { id },
      data: { readAt: new Date() },
    });

    this.logger.log(`Notification marked as read: ${id}`);
    return updated;
  }
}
