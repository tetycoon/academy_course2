import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { EnrollmentStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateInviteCustomerDto } from './dto/create-invite-customer.dto';
import { ImportCustomersDto, ImportCustomerRowDto } from './dto/import-customers.dto';

export type CustomerListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
};

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    private prismaService: PrismaService,
    private notificationsService: NotificationsService,
    private auditLogService: AuditLogService,
  ) {}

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

  async inviteCustomer(
    dto: CreateInviteCustomerDto,
    admin?: { id?: string; email?: string; name?: string },
  ) {
    const email = dto.email.toLowerCase().trim();
    const courseId = dto.courseId;

    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, deletedAt: null },
      include: { plans: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    // Parse location if provided
    let city: string | undefined;
    let state: string | undefined;
    if (dto.location && dto.location.trim()) {
      const parts = dto.location
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length >= 2) {
        city = parts[0];
        state = parts.slice(1).join(', ');
      } else if (parts.length === 1) {
        city = parts[0];
      }
    }

    // Check or create customer
    let customer = await this.prismaService.customer.findUnique({
      where: { email },
    });
    let isNewCustomer = false;

    if (!customer) {
      customer = await this.prismaService.customer.create({
        data: {
          name: dto.name.trim(),
          email,
          mobile: dto.phone?.trim() || null,
          city: city || null,
          state: state || null,
        },
      });
      isNewCustomer = true;
      this.logger.log(
        `Created new customer via invite: ${customer.email} (${customer.id})`,
      );
    } else {
      // Update missing fields or restore soft-deleted
      const updates: Prisma.CustomerUpdateInput = {};
      if (customer.deletedAt) {
        updates.deletedAt = null;
      }
      if (!customer.mobile && dto.phone?.trim()) {
        updates.mobile = dto.phone.trim();
      }
      if (!customer.city && city) {
        updates.city = city;
      }
      if (!customer.state && state) {
        updates.state = state;
      }
      if (Object.keys(updates).length > 0) {
        customer = await this.prismaService.customer.update({
          where: { id: customer.id },
          data: updates,
        });
      }
    }

    // Check or create enrollment
    const existingEnrollment = await this.prismaService.enrollment.findUnique({
      where: {
        customerId_courseId: {
          customerId: customer.id,
          courseId: course.id,
        },
      },
    });

    // Select suitable plan (if course has plans)
    const planId = course.plans.length > 0 ? course.plans[0].id : null;

    let enrollment;
    let isNewEnrollment = false;

    if (!existingEnrollment) {
      enrollment = await this.prismaService.enrollment.create({
        data: {
          customerId: customer.id,
          courseId: course.id,
          planId,
          status: EnrollmentStatus.ACTIVE,
        },
        include: {
          course: { select: { id: true, title: true, slug: true } },
        },
      });
      isNewEnrollment = true;
      this.logger.log(
        `Created active enrollment for invited customer ${customer.email} in course ${course.title}`,
      );
    } else if (existingEnrollment.status !== EnrollmentStatus.ACTIVE) {
      enrollment = await this.prismaService.enrollment.update({
        where: { id: existingEnrollment.id },
        data: { status: EnrollmentStatus.ACTIVE },
        include: {
          course: { select: { id: true, title: true, slug: true } },
        },
      });
      this.logger.log(
        `Re-activated enrollment for customer ${customer.email} in course ${course.title}`,
      );
    } else {
      enrollment = existingEnrollment;
    }

    // Audit log
    void this.auditLogService.record({
      actorId: admin?.id,
      actorRole: Role.ADMIN,
      actorEmail: admin?.email,
      actorName: admin?.name,
      action: 'CUSTOMER_INVITE',
      resourceType: 'Customer',
      resourceId: customer.id,
      metadata: {
        customerEmail: customer.email,
        courseId: course.id,
        courseTitle: course.title,
        accessType: dto.accessType,
        isNewCustomer,
        isNewEnrollment,
        sendInvitation: dto.sendInvitation ?? true,
      },
    });

    const shouldSendInvitation = dto.sendInvitation !== false;
    let invitationSent = false;

    if (shouldSendInvitation) {
      try {
        await this.notificationsService.sendCustomerInvitation({
          customerId: customer.id,
          email: customer.email,
          mobile: customer.mobile,
          customerName: customer.name,
          courseTitle: course.title,
          accessType: dto.accessType === 'PAID' ? 'Paid / Sponsored' : 'Free',
        });
        invitationSent = true;
      } catch (err) {
        this.logger.error(
          `Failed to send invitation email to ${customer.email}:`,
          err,
        );
      }
    }

    return {
      customer,
      enrollment,
      isNewCustomer,
      isNewEnrollment,
      invitationSent,
    };
  }

  async importCustomers(
    dto: ImportCustomersDto,
    admin?: { id?: string; email?: string; name?: string },
  ) {
    const courseId = dto.courseId;
    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, deletedAt: null },
      include: { plans: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    const planId = course.plans.length > 0 ? course.plans[0].id : null;
    const shouldSendInvitation = dto.sendInvitation !== false;

    // Deduplicate incoming list by email
    const seenEmails = new Set<string>();
    const uniqueRows: ImportCustomerRowDto[] = [];
    for (const row of dto.customers) {
      const email = row.email.toLowerCase().trim();
      if (!seenEmails.has(email)) {
        seenEmails.add(email);
        uniqueRows.push({ ...row, email });
      }
    }

    let createdCustomers = 0;
    let existingCustomers = 0;
    let createdEnrollments = 0;
    let skippedEnrollments = 0;
    let invitationsSent = 0;
    const errors: Array<{ email: string; error: string }> = [];

    for (const row of uniqueRows) {
      try {
        const email = row.email.toLowerCase().trim();
        let city: string | undefined;
        let state: string | undefined;
        if (row.location && row.location.trim()) {
          const parts = row.location
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean);
          if (parts.length >= 2) {
            city = parts[0];
            state = parts.slice(1).join(', ');
          } else if (parts.length === 1) {
            city = parts[0];
          }
        }

        let customer = await this.prismaService.customer.findUnique({
          where: { email },
        });

        if (!customer) {
          customer = await this.prismaService.customer.create({
            data: {
              name: row.name.trim(),
              email,
              mobile: row.phone?.trim() || null,
              city: city || null,
              state: state || null,
            },
          });
          createdCustomers += 1;
        } else {
          existingCustomers += 1;
          const updates: Prisma.CustomerUpdateInput = {};
          if (customer.deletedAt) updates.deletedAt = null;
          if (!customer.mobile && row.phone?.trim()) {
            updates.mobile = row.phone.trim();
          }
          if (!customer.city && city) updates.city = city;
          if (!customer.state && state) updates.state = state;
          if (Object.keys(updates).length > 0) {
            customer = await this.prismaService.customer.update({
              where: { id: customer.id },
              data: updates,
            });
          }
        }

        const existingEnrollment =
          await this.prismaService.enrollment.findUnique({
            where: {
              customerId_courseId: {
                customerId: customer.id,
                courseId: course.id,
              },
            },
          });

        if (!existingEnrollment) {
          await this.prismaService.enrollment.create({
            data: {
              customerId: customer.id,
              courseId: course.id,
              planId,
              status: EnrollmentStatus.ACTIVE,
            },
          });
          createdEnrollments += 1;
        } else if (existingEnrollment.status !== EnrollmentStatus.ACTIVE) {
          await this.prismaService.enrollment.update({
            where: { id: existingEnrollment.id },
            data: { status: EnrollmentStatus.ACTIVE },
          });
          createdEnrollments += 1;
        } else {
          skippedEnrollments += 1;
        }

        if (shouldSendInvitation) {
          try {
            await this.notificationsService.sendCustomerInvitation({
              customerId: customer.id,
              email: customer.email,
              mobile: customer.mobile,
              customerName: customer.name,
              courseTitle: course.title,
              accessType:
                dto.accessType === 'PAID' ? 'Paid / Sponsored' : 'Free',
            });
            invitationsSent += 1;
          } catch (mailErr) {
            this.logger.error(
              `Error sending invite email to ${customer.email}:`,
              mailErr,
            );
          }
        }
      } catch (rowErr) {
        errors.push({
          email: row.email,
          error: (rowErr as Error).message || 'Unknown error',
        });
      }
    }

    // Audit log
    void this.auditLogService.record({
      actorId: admin?.id,
      actorRole: Role.ADMIN,
      actorEmail: admin?.email,
      actorName: admin?.name,
      action: 'CUSTOMER_IMPORT',
      resourceType: 'Customer',
      metadata: {
        courseId: course.id,
        courseTitle: course.title,
        accessType: dto.accessType,
        totalSubmitted: dto.customers.length,
        uniqueSubmitted: uniqueRows.length,
        createdCustomers,
        existingCustomers,
        createdEnrollments,
        skippedEnrollments,
        invitationsSent,
        errorsCount: errors.length,
      },
    });

    return {
      total: uniqueRows.length,
      createdCustomers,
      existingCustomers,
      createdEnrollments,
      skippedEnrollments,
      invitationsSent,
      errors,
    };
  }
}
