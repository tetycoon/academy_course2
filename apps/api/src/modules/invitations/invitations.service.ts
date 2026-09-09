import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  CourseAccessInvitationStatus,
  EnrollmentStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';

@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(
    private readonly prismaService: PrismaService,
    private readonly paymentsService: PaymentsService,
  ) {}

  async getInvitationByToken(token: string) {
    const invitation = await this.prismaService.courseAccessInvitation.findUnique({
      where: { token },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            description: true,
            banner: true,
            isFree: true,
            plans: {
              select: {
                id: true,
                planName: true,
                price: true,
              },
            },
          },
        },
      },
    });

    if (!invitation || invitation.status === CourseAccessInvitationStatus.CANCELLED) {
      throw new NotFoundException('Invitation not found or no longer valid');
    }

    const isExpired = Boolean(
      invitation.expiresAt && invitation.expiresAt < new Date(),
    );

    return {
      id: invitation.id,
      token: invitation.token,
      email: invitation.email,
      customerName: invitation.customerName,
      phone: invitation.phone,
      location: invitation.location,
      accessType: invitation.accessType,
      price: Number(invitation.price),
      status: isExpired ? CourseAccessInvitationStatus.EXPIRED : invitation.status,
      isExpired,
      expiresAt: invitation.expiresAt,
      usedAt: invitation.usedAt,
      course: {
        id: invitation.course.id,
        title: invitation.course.title,
        slug: invitation.course.slug,
        description: invitation.course.description,
        banner: invitation.course.banner,
        isFree: invitation.course.isFree,
      },
    };
  }

  async acceptInvitation(
    token: string,
    currentUser: { id: string; email: string; name?: string },
  ) {
    const invitation = await this.prismaService.courseAccessInvitation.findUnique({
      where: { token },
      include: {
        course: {
          include: {
            plans: true,
          },
        },
      },
    });

    if (!invitation || invitation.status === CourseAccessInvitationStatus.CANCELLED) {
      throw new NotFoundException('Invitation not found or cancelled');
    }

    if (invitation.status === CourseAccessInvitationStatus.USED) {
      throw new BadRequestException('This invitation has already been claimed.');
    }

    if (invitation.expiresAt && invitation.expiresAt < new Date()) {
      throw new BadRequestException('This invitation has expired.');
    }

    // Strict Security Rule: Authenticated email must match invited email
    const userEmail = currentUser.email.toLowerCase().trim();
    const invitedEmail = invitation.email.toLowerCase().trim();

    if (userEmail !== invitedEmail) {
      this.logger.warn(
        `Email mismatch on invitation claim: authenticated as ${userEmail}, invitation was for ${invitedEmail}`,
      );
      throw new ForbiddenException(
        `This invitation was issued to ${invitation.email}. You are currently signed in as ${currentUser.email}.`,
      );
    }

    const price = Number(invitation.price);

    // Case 1: Free or Admin-decided ₹0 access
    if (price === 0) {
      let customer = await this.prismaService.customer.findUnique({
        where: { email: userEmail },
      });

      if (!customer) {
        customer = await this.prismaService.customer.create({
          data: {
            name: invitation.customerName || currentUser.name || userEmail.split('@')[0],
            email: userEmail,
            mobile: invitation.phone || null,
          },
        });
      }

      // Check or create enrollment
      const existingEnrollment = await this.prismaService.enrollment.findUnique({
        where: {
          customerId_courseId: {
            customerId: customer.id,
            courseId: invitation.courseId,
          },
        },
      });

      const planId =
        invitation.course.plans.length > 0
          ? invitation.course.plans[0].id
          : null;

      let enrollment;
      if (!existingEnrollment) {
        enrollment = await this.prismaService.enrollment.create({
          data: {
            customerId: customer.id,
            courseId: invitation.courseId,
            planId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
      } else if (existingEnrollment.status !== EnrollmentStatus.ACTIVE) {
        enrollment = await this.prismaService.enrollment.update({
          where: { id: existingEnrollment.id },
          data: { status: EnrollmentStatus.ACTIVE },
        });
      } else {
        enrollment = existingEnrollment;
      }

      // Mark invitation as USED
      await this.prismaService.courseAccessInvitation.update({
        where: { id: invitation.id },
        data: {
          status: CourseAccessInvitationStatus.USED,
          usedAt: new Date(),
          customerId: customer.id,
        },
      });

      this.logger.log(
        `Claimed free/zero-price invitation ${invitation.id} for ${userEmail}. Enrollment: ${enrollment.id}`,
      );

      return {
        success: true,
        requiresPayment: false,
        enrollmentId: enrollment.id,
        courseId: invitation.courseId,
        redirectUrl: `/portal/my-courses/${invitation.courseId}`,
      };
    }

    // Case 2: Price > 0 (Paid Course Invitation or Admin Access with custom price)
    // Server creates Razorpay order strictly using the database-stored invitation price
    let customer = await this.prismaService.customer.findUnique({
      where: { email: userEmail },
    });

    const paymentOrder = await this.paymentsService.createInvitationOrder({
      id: invitation.id,
      courseId: invitation.courseId,
      price: invitation.price,
      email: userEmail,
      customerName: invitation.customerName || currentUser.name || userEmail.split('@')[0],
      phone: invitation.phone,
      location: invitation.location,
      customerId: customer?.id ?? null,
    });

    return {
      success: true,
      requiresPayment: true,
      ...paymentOrder,
    };
  }
}
