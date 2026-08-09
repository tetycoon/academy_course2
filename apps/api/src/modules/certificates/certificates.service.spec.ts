import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { CertificateStatus } from '@prisma/client';
import { CertificatesService } from './certificates.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

const mockPrismaService = {
  customer: {
    findFirst: jest.fn(),
  },
  course: {
    findFirst: jest.fn(),
  },
  certificate: {
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    count: jest.fn(),
  },
  enrollment: {
    findFirst: jest.fn(),
  },
};

const mockNotificationsService = {
  sendCertificate: jest.fn(() => Promise.resolve()),
};

const mockCustomer = { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: null };
const mockCourse = { id: 'course-1', title: 'Web Dev' };

const mockGenerateDto = {
  customerId: 'customer-1',
  courseId: 'course-1',
  certificateUrl: 'https://files.example.com/cert.pdf',
};

describe('CertificatesService', () => {
  let service: CertificatesService;
  let prisma: typeof mockPrismaService;
  let notifications: typeof mockNotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CertificatesService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
      ],
    }).compile();

    service = module.get<CertificatesService>(CertificatesService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generate', () => {
    it('should create a certificate with a generated id and dispatch notification', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.certificate.create.mockResolvedValue({
        id: 'cert-1',
        customerId: 'customer-1',
        courseId: 'course-1',
        enrollmentId: null,
        certificateId: 'CERT-ABCD-EFGH-IJKL',
        certificateUrl: 'https://files.example.com/cert.pdf',
        status: CertificateStatus.GENERATED,
        customer: mockCustomer,
        course: mockCourse,
      });

      const result = await service.generate(mockGenerateDto);

      expect(prisma.certificate.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerId: 'customer-1',
            courseId: 'course-1',
            enrollmentId: null,
            certificateUrl: 'https://files.example.com/cert.pdf',
          }),
        }),
      );
      expect(result.certificateId).toMatch(/^CERT-/);
      expect(notifications.sendCertificate).toHaveBeenCalledWith(
        expect.objectContaining({ certificateId: result.certificateId }),
      );
    });

    it('should throw NotFoundException when the customer does not exist', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);

      await expect(service.generate(mockGenerateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw NotFoundException when the course does not exist', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(null);

      await expect(service.generate(mockGenerateDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ConflictException when an enrollment already has a certificate', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.certificate.findUnique.mockResolvedValue({ id: 'cert-1' });

      await expect(
        service.generate({ ...mockGenerateDto, enrollmentId: 'enrollment-1' }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw BadRequestException when the enrollment does not match customer and course', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.certificate.findUnique.mockResolvedValue(null);
      prisma.enrollment.findFirst.mockResolvedValue(null);

      await expect(
        service.generate({ ...mockGenerateDto, enrollmentId: 'enrollment-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when the enrollment is not completed', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.certificate.findUnique.mockResolvedValue(null);
      prisma.enrollment.findFirst.mockResolvedValue({
        id: 'enrollment-1',
        status: 'ACTIVE',
      });

      await expect(
        service.generate({ ...mockGenerateDto, enrollmentId: 'enrollment-1' }),
      ).rejects.toThrow('Certificate can only be generated for a completed enrollment');
    });

    it('should not fail when the notification dispatch rejects', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.certificate.create.mockResolvedValue({
        id: 'cert-1',
        customerId: 'customer-1',
        courseId: 'course-1',
        certificateId: 'CERT-XXXX-XXXX-XXXX',
        certificateUrl: null,
        status: CertificateStatus.GENERATED,
        customer: mockCustomer,
        course: mockCourse,
      });
      notifications.sendCertificate.mockRejectedValue(
        new Error('queue down'),
      );

      const result = await service.generate(mockGenerateDto);

      expect(result.certificateId).toBe('CERT-XXXX-XXXX-XXXX');
    });
  });

  describe('findAll', () => {
    it('should return paginated certificates with meta', async () => {
      prisma.certificate.findMany.mockResolvedValue([{ id: 'cert-1' }]);
      prisma.certificate.count.mockResolvedValue(1);

      const result = await service.findAll({ page: 2, pageSize: 5 });

      expect(prisma.certificate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 5, take: 5 }),
      );
      expect(result.meta).toEqual({
        total: 1,
        page: 2,
        pageSize: 5,
        pageCount: 1,
      });
    });

    it('should apply customer, status and search filters', async () => {
      prisma.certificate.findMany.mockResolvedValue([]);
      prisma.certificate.count.mockResolvedValue(0);

      await service.findAll({ status: CertificateStatus.SENT, search: 'CERT' }, 'customer-1');

      expect(prisma.certificate.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            customerId: 'customer-1',
            status: CertificateStatus.SENT,
            OR: expect.any(Array),
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a certificate scoped to the customer', async () => {
      prisma.certificate.findFirst.mockResolvedValue({
        id: 'cert-1',
        customerId: 'customer-1',
      });

      const result = await service.findOne('cert-1', 'customer-1');

      expect(prisma.certificate.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cert-1', customerId: 'customer-1' },
        }),
      );
      expect(result.id).toBe('cert-1');
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.certificate.findFirst.mockResolvedValue(null);

      await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('getDownload', () => {
    it('should return download details when a url exists', async () => {
      prisma.certificate.findFirst.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        certificateUrl: 'https://files.example.com/cert.pdf',
        course: { title: 'Web Dev' },
        customer: { name: 'John' },
      });

      const result = await service.getDownload('cert-1');

      expect(result).toEqual({
        fileUrl: 'https://files.example.com/cert.pdf',
        certificateId: 'CERT-1',
        courseTitle: 'Web Dev',
        customerName: 'John',
      });
    });

    it('should throw BadRequestException when no url is available', async () => {
      prisma.certificate.findFirst.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        certificateUrl: null,
        course: { title: 'Web Dev' },
        customer: { name: 'John' },
      });

      await expect(service.getDownload('cert-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('send', () => {
    it('should mark the certificate as sent and dispatch a notification', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        course: { title: 'Web Dev' },
      });
      prisma.certificate.update.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        status: CertificateStatus.SENT,
        customer: mockCustomer,
        course: mockCourse,
      });

      const result = await service.send('cert-1');

      expect(prisma.certificate.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'cert-1' },
          data: { status: CertificateStatus.SENT },
        }),
      );
      expect(notifications.sendCertificate).toHaveBeenCalled();
      expect(result.status).toBe(CertificateStatus.SENT);
    });

    it('should throw NotFoundException when the certificate does not exist', async () => {
      prisma.certificate.findUnique.mockResolvedValue(null);

      await expect(service.send('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('revoke', () => {
    it('should revoke an existing certificate', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        status: CertificateStatus.GENERATED,
      });
      prisma.certificate.update.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        status: CertificateStatus.REVOKED,
      });

      const result = await service.revoke('cert-1');

      expect(prisma.certificate.update).toHaveBeenCalledWith({
        where: { id: 'cert-1' },
        data: { status: CertificateStatus.REVOKED },
      });
      expect(result.status).toBe(CertificateStatus.REVOKED);
    });

    it('should throw BadRequestException when already revoked', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        status: CertificateStatus.REVOKED,
      });

      await expect(service.revoke('cert-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.certificate.update).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when not found', async () => {
      prisma.certificate.findUnique.mockResolvedValue(null);

      await expect(service.revoke('missing')).rejects.toThrow(NotFoundException);
    });
  });
});
