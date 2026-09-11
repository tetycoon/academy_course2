import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CertificateStatus } from '@prisma/client';
import { CertificatesService } from './certificates.service';
import { CertificateRenderService } from './certificate-render.service';
import { AuditLogService } from '../audit-log/audit-log.service';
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

const mockRenderService = {
  renderPdf: jest.fn(),
  renderHtml: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string, fallback?: string) => {
    if (key === 'WEB_URL') return fallback ?? 'http://localhost:3000';
    if (key === 'CERTIFICATE_ISSUER_NAME') return fallback ?? 'Antony Courses';
    if (key === 'CERTIFICATE_ISSUER_TITLE') return fallback ?? 'Course Director';
    return fallback;
  }),
};

const mockAuditLogService = {
  record: jest.fn(() => Promise.resolve()),
};

const mockCustomer = { id: 'customer-1', name: 'John', email: 'john@x.com', mobile: null };
const mockCourse = { id: 'course-1', title: 'Web Dev' };

const mockGenerateDto = {
  customerId: 'customer-1',
  courseId: 'course-1',
  certificateUrl: 'https://files.example.com/cert.pdf',
};

const mockCertificate = {
  id: 'cert-1',
  customerId: 'customer-1',
  courseId: 'course-1',
  enrollmentId: null,
  certificateId: 'CERT-1',
  certificateUrl: 'https://files.example.com/cert.pdf',
  issuedAt: new Date('2026-01-15T00:00:00.000Z'),
  status: CertificateStatus.SENT,
  customer: { id: 'customer-1', name: 'John', email: 'john@x.com' },
  studentName: 'John',
  course: { id: 'course-1', title: 'Web Dev', slug: 'web-dev' },
  enrollment: null,
};

describe('CertificatesService', () => {
  let service: CertificatesService;
  let prisma: typeof mockPrismaService;
  let notifications: typeof mockNotificationsService;
  let render: typeof mockRenderService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CertificatesService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: CertificateRenderService, useValue: mockRenderService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: AuditLogService, useValue: mockAuditLogService },
      ],
    }).compile();

    service = module.get<CertificatesService>(CertificatesService);
    prisma = module.get<PrismaService>(
      PrismaService,
    ) as unknown as typeof mockPrismaService;
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;
    render = module.get<CertificateRenderService>(
      CertificateRenderService,
    ) as unknown as typeof mockRenderService;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generate', () => {
    it('should create a certificate with a generated id without dispatching a notification', async () => {
      prisma.customer.findFirst.mockResolvedValue(mockCustomer);
      prisma.course.findFirst.mockResolvedValue(mockCourse);
      prisma.certificate.create.mockResolvedValue({
        id: 'cert-1',
        customerId: 'customer-1',
        courseId: 'course-1',
        enrollmentId: null,
        certificateId: 'CERT-ABCD-EFGH-IJKL',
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
      expect(notifications.sendCertificate).not.toHaveBeenCalled();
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

  describe('verify', () => {
    it('should return public verification details for a valid certificate', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-ABC-123-XYZ',
        status: CertificateStatus.SENT,
        issuedAt: new Date('2026-01-01T00:00:00.000Z'),
        customer: { name: 'John Doe' },
        studentName: 'John Doe',
        course: { title: 'Web Dev' },
      });

      const result = await service.verify('CERT-ABC-123-XYZ');

      expect(prisma.certificate.findUnique).toHaveBeenCalledWith({
        where: { certificateId: 'CERT-ABC-123-XYZ' },
        include: {
          customer: { select: { name: true } },
          course: { select: { title: true } },
        },
      });
      expect(result).toEqual({
        valid: true,
        certificateId: 'CERT-ABC-123-XYZ',
        status: CertificateStatus.SENT,
        issuedAt: new Date('2026-01-01T00:00:00.000Z'),
        customerName: 'John Doe',
        courseTitle: 'Web Dev',
      });
    });

    it('should mark a revoked certificate as invalid', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-REVOKED-1',
        certificateUrl: null,
        status: CertificateStatus.REVOKED,
        issuedAt: new Date('2026-01-01T00:00:00.000Z'),
        customer: { name: 'John Doe' },
        studentName: 'John Doe',
        course: { title: 'Web Dev' },
      });

      const result = await service.verify('CERT-REVOKED-1');

      expect(result.valid).toBe(false);
      expect(result.status).toBe(CertificateStatus.REVOKED);
    });

    it('should throw NotFoundException when the certificate does not exist', async () => {
      prisma.certificate.findUnique.mockResolvedValue(null);

      await expect(service.verify('CERT-MISSING')).rejects.toThrow(
        NotFoundException,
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
        studentName: 'John',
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
        studentName: 'John',
      });

      await expect(service.getDownload('cert-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('renderPdf', () => {
    it('should render a pdf from the certificate template with certificate data', async () => {
      prisma.certificate.findFirst.mockResolvedValue(mockCertificate);
      render.renderPdf.mockResolvedValue(Buffer.from('%PDF-1.4'));

      const result = await service.renderPdf('cert-1');

      expect(render.renderPdf).toHaveBeenCalledWith(
        expect.objectContaining({
          studentName: 'John',
          courseTitle: 'Web Dev',
          certificateId: 'CERT-1',
          issuedAt: '15 January 2026',
          verifyUrl: 'http://localhost:3000/certificates/verify/CERT-1',
          revoked: false,
        }),
      );
      expect(result.filename).toBe('CERT-1.pdf');
      expect(result.contentType).toBe('application/pdf');
    });

    it('should mark the certificate as revoked in the rendered pdf', async () => {
      prisma.certificate.findFirst.mockResolvedValue({
        ...mockCertificate,
        status: CertificateStatus.REVOKED,
      });
      render.renderPdf.mockResolvedValue(Buffer.from('%PDF-1.4'));

      await service.renderPdf('cert-1');

      expect(render.renderPdf).toHaveBeenCalledWith(
        expect.objectContaining({ revoked: true }),
      );
    });

    it('should render html preview with customer data', async () => {
      prisma.certificate.findFirst.mockResolvedValue(mockCertificate);
      render.renderHtml.mockReturnValue('<html>preview</html>');

      const result = await service.renderHtml('cert-1');

      expect(result).toBe('<html>preview</html>');
      expect(render.renderHtml).toHaveBeenCalledWith(
        expect.objectContaining({ studentName: 'John' }),
      );
    });

    it('should throw NotFoundException when the certificate does not exist', async () => {
      prisma.certificate.findFirst.mockResolvedValue(null);

      await expect(service.renderPdf('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('send', () => {
    it('should mark the certificate as sent and dispatch a notification', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        status: CertificateStatus.GENERATED,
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

    it('should not dispatch a notification when the certificate was already sent', async () => {
      prisma.certificate.findUnique.mockResolvedValue({
        id: 'cert-1',
        certificateId: 'CERT-1',
        status: CertificateStatus.SENT,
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
      expect(notifications.sendCertificate).not.toHaveBeenCalled();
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
