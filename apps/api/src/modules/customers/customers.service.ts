import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  EnrollmentStatus,
  CourseAccessType,
  CourseAccessInvitationStatus,
  Prisma,
  Role,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreateInviteCustomerDto } from './dto/create-invite-customer.dto';
import { ImportCustomersDto, ImportCustomerRowDto } from './dto/import-customers.dto';

export type UpdateCustomerInput = {
  name?: string;
  mobile?: string;
  country?: string;
  city?: string;
  state?: string;
};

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
    private contactDetailsService: ContactDetailsService,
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

  async update(id: string, dto: UpdateCustomerInput) {
    const customer = await this.prismaService.customer.findUnique({
      where: { id },
    });

    if (!customer || customer.deletedAt) {
      throw new NotFoundException('Customer not found');
    }

    // A number is only meaningful alongside the country whose rules it must
    // satisfy, so the two are resolved together — falling back to what is
    // already stored when only one of them is being changed.
    const contact =
      dto.mobile !== undefined || dto.country !== undefined
        ? this.contactDetailsService.normalise(
            dto.mobile ?? customer.mobile ?? '',
            dto.country ?? customer.country,
          )
        : null;

    const updated = await this.prismaService.customer.update({
      where: { id },
      data: {
        name: dto.name,
        city: dto.city,
        state: dto.state,
        ...(contact
          ? {
              mobile: contact.nationalNumber,
              countryCode: contact.countryCode,
              country: contact.country,
            }
          : {}),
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
        countryCode: true,
        country: true,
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

  /**
   * A student editing their own profile.
   *
   * Same rules as the admin path — including that renaming the profile has no
   * effect on any certificate already issued, whose printed name was frozen at
   * the moment it was awarded.
   */
  async updateMe(id: string, dto: UpdateCustomerInput) {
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

    const normalPrice = course.isFree
      ? 0
      : course.plans.length > 0
        ? Math.min(...course.plans.map((p) => Number(p.price)))
        : 0;

    let effectiveAccessType: CourseAccessType;
    let effectivePrice = 0;

    if (dto.accessType === 'FREE') {
      effectiveAccessType = CourseAccessType.FREE;
      effectivePrice = 0;
    } else if (dto.accessType === 'ADMIN_ACCESS') {
      effectiveAccessType = CourseAccessType.ADMIN_ACCESS;
      if (dto.price !== undefined && dto.price !== null) {
        const numPrice = Number(dto.price);
        if (numPrice < 0) {
          throw new BadRequestException('Price cannot be negative');
        }
        if (normalPrice > 0 && numPrice > normalPrice) {
          throw new BadRequestException(
            `Admin access price (₹${numPrice}) cannot exceed the standard course price of ₹${normalPrice}`,
          );
        }
        effectivePrice = numPrice;
      } else {
        effectivePrice = 0;
      }
    } else if (dto.accessType === 'PAID_COURSE_INVITATION') {
      effectiveAccessType = CourseAccessType.PAID_COURSE_INVITATION;
      effectivePrice =
        dto.price !== undefined && dto.price !== null
          ? Number(dto.price)
          : normalPrice;
    } else {
      // Legacy 'PAID'
      effectiveAccessType = CourseAccessType.ADMIN_ACCESS;
      effectivePrice =
        dto.price !== undefined && dto.price !== null ? Number(dto.price) : 0;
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

    // Create CourseAccessInvitation record
    const invitationToken = randomUUID();
    const invitation = await this.prismaService.courseAccessInvitation.create({
      data: {
        token: invitationToken,
        customerId: customer.id,
        email,
        customerName: dto.name.trim(),
        phone: dto.phone?.trim() || null,
        location: dto.location?.trim() || null,
        courseId: course.id,
        accessType: effectiveAccessType,
        price: effectivePrice,
        status:
          effectivePrice === 0
            ? CourseAccessInvitationStatus.USED
            : CourseAccessInvitationStatus.PENDING,
        usedAt: effectivePrice === 0 ? new Date() : null,
      },
    });

    // Check or create enrollment ONLY if effectivePrice === 0
    // If price > 0 (Paid Course Invitation or paid Admin Access), active enrollment is ONLY created after verified payment
    let enrollment = null;
    let isNewEnrollment = false;

    if (effectivePrice === 0) {
      const existingEnrollment = await this.prismaService.enrollment.findUnique({
        where: {
          customerId_courseId: {
            customerId: customer.id,
            courseId: course.id,
          },
        },
      });

      const planId = course.plans.length > 0 ? course.plans[0].id : null;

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
          `Created active enrollment for invited customer ${customer.email} in course ${course.title} (Price: ₹0)`,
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
    } else {
      this.logger.log(
        `Created pending invitation for ${customer.email} in course ${course.title} at ₹${effectivePrice}. No active enrollment until payment.`,
      );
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
        accessType: effectiveAccessType,
        price: effectivePrice,
        isNewCustomer,
        isNewEnrollment,
        sendInvitation: dto.sendInvitation ?? true,
      },
    });

    const shouldSendInvitation = dto.sendInvitation !== false;
    let invitationSent = false;

    let accessTypeLabel: string;
    if (effectiveAccessType === CourseAccessType.FREE) {
      accessTypeLabel = 'Free Access';
    } else if (effectiveAccessType === CourseAccessType.ADMIN_ACCESS) {
      accessTypeLabel =
        effectivePrice === 0
          ? 'Admin Access (Complimentary)'
          : `Admin Access (Special Offer: ₹${effectivePrice})`;
    } else {
      accessTypeLabel = `Course Invitation (₹${effectivePrice})`;
    }

    if (shouldSendInvitation) {
      try {
        await this.notificationsService.sendCustomerInvitation({
          customerId: customer.id,
          email: customer.email,
          mobile: customer.mobile,
          customerName: customer.name,
          courseTitle: course.title,
          accessType: accessTypeLabel,
          invitationToken: invitation.token,
          price: effectivePrice,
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
      invitation: {
        id: invitation.id,
        token: invitation.token,
        accessType: invitation.accessType,
        price: Number(invitation.price),
        status: invitation.status,
      },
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

    const normalPrice = course.isFree
      ? 0
      : course.plans.length > 0
        ? Math.min(...course.plans.map((p) => Number(p.price)))
        : 0;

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

        // Determine effective price and access type for this row
        let rowAccessType: CourseAccessType;
        let rowPrice = 0;

        if (dto.accessType === 'FREE') {
          rowAccessType = CourseAccessType.FREE;
          rowPrice = 0;
        } else if (dto.accessType === 'ADMIN_ACCESS') {
          rowAccessType = CourseAccessType.ADMIN_ACCESS;
          const candidatePrice = row.price ?? dto.price;
          if (candidatePrice !== undefined && candidatePrice !== null) {
            const numPrice = Number(candidatePrice);
            if (numPrice < 0) throw new BadRequestException('Price cannot be negative');
            if (normalPrice > 0 && numPrice > normalPrice) {
              throw new BadRequestException(`Price (₹${numPrice}) exceeds course standard price of ₹${normalPrice}`);
            }
            rowPrice = numPrice;
          } else {
            rowPrice = 0;
          }
        } else if (dto.accessType === 'PAID_COURSE_INVITATION') {
          rowAccessType = CourseAccessType.PAID_COURSE_INVITATION;
          rowPrice = row.price ?? dto.price ?? normalPrice;
        } else {
          rowAccessType = CourseAccessType.ADMIN_ACCESS;
          rowPrice = row.price ?? dto.price ?? 0;
        }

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

        // Create CourseAccessInvitation record
        const invitationToken = randomUUID();
        const invitation = await this.prismaService.courseAccessInvitation.create({
          data: {
            token: invitationToken,
            customerId: customer.id,
            email,
            customerName: row.name.trim(),
            phone: row.phone?.trim() || null,
            location: row.location?.trim() || null,
            courseId: course.id,
            accessType: rowAccessType,
            price: rowPrice,
            status:
              rowPrice === 0
                ? CourseAccessInvitationStatus.USED
                : CourseAccessInvitationStatus.PENDING,
            usedAt: rowPrice === 0 ? new Date() : null,
          },
        });

        // If price is 0, activate enrollment immediately
        if (rowPrice === 0) {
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
        }

        if (shouldSendInvitation) {
          try {
            let rowAccessLabel: string;
            if (rowAccessType === CourseAccessType.FREE) {
              rowAccessLabel = 'Free Access';
            } else if (rowAccessType === CourseAccessType.ADMIN_ACCESS) {
              rowAccessLabel =
                rowPrice === 0
                  ? 'Admin Access (Complimentary)'
                  : `Admin Access (Special Offer: ₹${rowPrice})`;
            } else {
              rowAccessLabel = `Course Invitation (₹${rowPrice})`;
            }

            await this.notificationsService.sendCustomerInvitation({
              customerId: customer.id,
              email: customer.email,
              mobile: customer.mobile,
              customerName: customer.name,
              courseTitle: course.title,
              accessType: rowAccessLabel,
              invitationToken: invitation.token,
              price: rowPrice,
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
