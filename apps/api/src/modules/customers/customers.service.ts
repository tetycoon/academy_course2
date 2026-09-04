import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export type CustomerListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
};

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(private prismaService: PrismaService) {}

  async findAll(query: CustomerListQuery = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = query.pageSize && query.pageSize > 0 ? query.pageSize : 10;
    const skip = (page - 1) * pageSize;

    const where = {
      deletedAt: null,
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' as const } },
              { email: { contains: query.search, mode: 'insensitive' as const } },
              { mobile: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [customers, total] = await Promise.all([
      this.prismaService.customer.findMany({
        where,
        skip,
        take: pageSize,
        include: {
          _count: { select: { enrollments: true, payments: true } },
          registrationInterest: {
            include: {
              selectedCourse: { select: { id: true, title: true, slug: true } },
              selectedBundle: { select: { id: true, name: true, slug: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.customer.count({ where }),
    ]);

    return {
      data: customers,
      meta: {
        total,
        page,
        pageSize,
        pageCount: Math.ceil(total / pageSize),
      },
    };
  }

  async findOne(id: string) {
    const customer = await this.prismaService.customer.findUnique({
      where: { id },
      include: {
        enrollments: {
          include: {
            course: { select: { id: true, title: true, slug: true, banner: true } },
          },
          orderBy: { enrolledAt: 'desc' },
        },
        payments: { orderBy: { createdAt: 'desc' } },
        registrationInterest: {
          include: {
            selectedCourse: { select: { id: true, title: true, slug: true } },
            selectedBundle: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    if (!customer || customer.deletedAt) {
      throw new NotFoundException('Customer not found');
    }

    return customer;
  }

  async remove(id: string) {
    const customer = await this.prismaService.customer.findUnique({
      where: { id },
    });

    if (!customer || customer.deletedAt) {
      throw new NotFoundException('Customer not found');
    }

    await this.prismaService.customer.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.logger.log(`Customer soft-deleted: ${customer.email}`);
    return { message: 'Customer deleted successfully' };
  }

  async update(id: string, dto: { name?: string; mobile?: string; city?: string; state?: string }) {
    const customer = await this.prismaService.customer.findUnique({
      where: { id },
    });

    if (!customer || customer.deletedAt) {
      throw new NotFoundException('Customer not found');
    }

    const updated = await this.prismaService.customer.update({
      where: { id },
      data: {
        name: dto.name,
        mobile: dto.mobile,
        city: dto.city,
        state: dto.state,
      },
    });

    this.logger.log(`Customer updated: ${updated.email}`);
    return updated;
  }

  async getProfile(id: string) {
    const customer = await this.prismaService.customer.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        mobile: true,
        city: true,
        state: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    return customer;
  }

  async updateMe(
    id: string,
    dto: { name?: string; mobile?: string; city?: string; state?: string },
  ) {
    return this.update(id, dto);
  }
}
