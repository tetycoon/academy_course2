import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InvitationsService } from './invitations.service';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { CourseAccessInvitationStatus, CourseAccessType, EnrollmentStatus } from '@prisma/client';

const mockPrismaService = {
  courseAccessInvitation: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  customer: {
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  enrollment: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
};

const mockPaymentsService = {
  createInvitationOrder: jest.fn(),
};

describe('InvitationsService', () => {
  let service: InvitationsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvitationsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: PaymentsService, useValue: mockPaymentsService },
      ],
    }).compile();

    service = module.get<InvitationsService>(InvitationsService);
  });

  describe('getInvitationByToken', () => {
    it('should return sanitized invitation details for valid token', async () => {
      const mockInvitation = {
        id: 'inv-1',
        token: 'token-123',
        email: 'student@example.com',
        customerName: 'Student One',
        phone: '9876543210',
        location: 'Chennai',
        accessType: CourseAccessType.FREE,
        price: '0.00',
        status: CourseAccessInvitationStatus.PENDING,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
        usedAt: null,
        course: {
          id: 'course-1',
          title: 'Claude AI Masterclass',
          slug: 'claude-ai',
          description: 'Master Claude',
          banner: 'https://example.com/banner.jpg',
          isFree: false,
          plans: [{ id: 'plan-1', planName: 'Standard', price: 1999 }],
        },
      };

      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue(mockInvitation);

      const result = await service.getInvitationByToken('token-123');

      expect(result).toBeDefined();
      expect(result.token).toBe('token-123');
      expect(result.price).toBe(0);
      expect(result.isExpired).toBe(false);
      expect(result.status).toBe(CourseAccessInvitationStatus.PENDING);
      expect(result.course.title).toBe('Claude AI Masterclass');
    });

    it('should flag expired invitations', async () => {
      const pastDate = new Date(Date.now() - 1000 * 60 * 60);
      const mockInvitation = {
        id: 'inv-2',
        token: 'token-expired',
        email: 'student@example.com',
        customerName: 'Student Two',
        phone: null,
        location: null,
        accessType: CourseAccessType.ADMIN_ACCESS,
        price: '500.00',
        status: CourseAccessInvitationStatus.PENDING,
        expiresAt: pastDate,
        usedAt: null,
        course: {
          id: 'course-1',
          title: 'Claude AI Masterclass',
          slug: 'claude-ai',
          description: 'Master Claude',
          banner: null,
          isFree: false,
          plans: [],
        },
      };

      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue(mockInvitation);

      const result = await service.getInvitationByToken('token-expired');

      expect(result.isExpired).toBe(true);
      expect(result.status).toBe(CourseAccessInvitationStatus.EXPIRED);
    });

    it('should throw NotFoundException if invitation not found or cancelled', async () => {
      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue(null);
      await expect(service.getInvitationByToken('non-existent')).rejects.toThrow(
        NotFoundException,
      );

      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue({
        status: CourseAccessInvitationStatus.CANCELLED,
      });
      await expect(service.getInvitationByToken('cancelled-token')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('acceptInvitation', () => {
    const validInvitation = {
      id: 'inv-1',
      token: 'valid-token',
      email: 'student@example.com',
      customerName: 'Student One',
      phone: '9876543210',
      location: 'India',
      courseId: 'course-1',
      accessType: CourseAccessType.ADMIN_ACCESS,
      price: '0.00',
      status: CourseAccessInvitationStatus.PENDING,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      course: {
        id: 'course-1',
        title: 'Claude AI Masterclass',
        plans: [{ id: 'plan-1', planName: 'Standard', price: 1999 }],
      },
    };

    it('should throw ForbiddenException if authenticated email does not match invitation recipient', async () => {
      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue(validInvitation);

      await expect(
        service.acceptInvitation('valid-token', {
          id: 'user-2',
          email: 'wrong-email@example.com',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if invitation is already used', async () => {
      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue({
        ...validInvitation,
        status: CourseAccessInvitationStatus.USED,
      });

      await expect(
        service.acceptInvitation('valid-token', {
          id: 'user-1',
          email: 'student@example.com',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if invitation has expired', async () => {
      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue({
        ...validInvitation,
        expiresAt: new Date(Date.now() - 1000 * 60),
      });

      await expect(
        service.acceptInvitation('valid-token', {
          id: 'user-1',
          email: 'student@example.com',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should grant immediate ACTIVE enrollment and mark invitation USED when price is ₹0', async () => {
      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue(validInvitation);
      mockPrismaService.customer.findUnique.mockResolvedValue({
        id: 'cust-1',
        email: 'student@example.com',
        name: 'Student One',
      });
      mockPrismaService.enrollment.findUnique.mockResolvedValue(null);
      mockPrismaService.enrollment.create.mockResolvedValue({
        id: 'enrollment-1',
        customerId: 'cust-1',
        courseId: 'course-1',
        status: EnrollmentStatus.ACTIVE,
      });
      mockPrismaService.courseAccessInvitation.update.mockResolvedValue({});

      const result = await service.acceptInvitation('valid-token', {
        id: 'cust-1',
        email: 'student@example.com',
      });

      expect(result.success).toBe(true);
      expect(result.requiresPayment).toBe(false);
      expect((result as Record<string, unknown>).enrollmentId).toBe('enrollment-1');
      expect(mockPrismaService.enrollment.create).toHaveBeenCalledWith({
        data: {
          customerId: 'cust-1',
          courseId: 'course-1',
          planId: 'plan-1',
          status: EnrollmentStatus.ACTIVE,
        },
      });
      expect(mockPrismaService.courseAccessInvitation.update).toHaveBeenCalledWith({
        where: { id: 'inv-1' },
        data: expect.objectContaining({
          status: CourseAccessInvitationStatus.USED,
          customerId: 'cust-1',
        }),
      });
    });

    it('should generate Razorpay payment order strictly using server-side invitation price when price > 0', async () => {
      const paidInvitation = {
        ...validInvitation,
        id: 'inv-paid',
        price: '499.00',
        accessType: CourseAccessType.ADMIN_ACCESS,
      };

      mockPrismaService.courseAccessInvitation.findUnique.mockResolvedValue(paidInvitation);
      mockPrismaService.customer.findUnique.mockResolvedValue({
        id: 'cust-1',
        email: 'student@example.com',
      });
      mockPaymentsService.createInvitationOrder.mockResolvedValue({
        orderId: 'order_123',
        amount: 49900,
        currency: 'INR',
        keyId: 'rzp_test_key',
      });

      const result = await service.acceptInvitation('valid-token', {
        id: 'cust-1',
        email: 'student@example.com',
      });

      expect(result.success).toBe(true);
      expect(result.requiresPayment).toBe(true);
      expect((result as Record<string, unknown>).orderId).toBe('order_123');
      expect(mockPaymentsService.createInvitationOrder).toHaveBeenCalledWith({
        id: 'inv-paid',
        courseId: 'course-1',
        price: '499.00',
        email: 'student@example.com',
        customerName: 'Student One',
        phone: '9876543210',
        location: 'India',
        customerId: 'cust-1',
      });
      // Should NOT create enrollment directly
      expect(mockPrismaService.enrollment.create).not.toHaveBeenCalled();
      // Should NOT mark USED until payment is confirmed
      expect(mockPrismaService.courseAccessInvitation.update).not.toHaveBeenCalled();
    });
  });
});
