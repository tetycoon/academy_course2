import { ConfigService } from '@nestjs/config';
import { CertificateStatus, Role } from '@prisma/client';
import { CertificatesService } from './certificates.service';
import { CertificateRenderService } from './certificate-render.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

/**
 * The name on a certificate used to be read live from the customer record, so a
 * student could rename their profile and re-download the same certificate under
 * a different name — and every certificate already issued to them changed too.
 *
 * These tests pin the fix: the name is captured at issue and only an admin can
 * change it afterwards.
 */
describe('Certificate name integrity', () => {
  const ADMIN = {
    id: 'admin-1',
    email: 'support@techtycoon.in',
    name: 'Support',
    role: Role.ADMIN,
  };

  let service: CertificatesService;
  let prisma: {
    customer: { findFirst: jest.Mock };
    course: { findFirst: jest.Mock };
    certificate: { create: jest.Mock; findFirst: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
  };
  let audit: { record: jest.Mock };

  beforeEach(() => {
    prisma = {
      customer: { findFirst: jest.fn() },
      course: { findFirst: jest.fn() },
      certificate: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };

    service = new CertificatesService(
      prisma as unknown as PrismaService,
      { sendCertificate: jest.fn() } as unknown as NotificationsService,
      { renderPdf: jest.fn(), renderHtml: jest.fn() } as unknown as CertificateRenderService,
      { get: jest.fn((_k: string, fallback?: string) => fallback) } as unknown as ConfigService,
      audit as unknown as AuditLogService,
    );
  });

  it('freezes the student name onto the certificate at issue', async () => {
    prisma.customer.findFirst.mockResolvedValue({ id: 'c1', name: 'Arun Kumar' });
    prisma.course.findFirst.mockResolvedValue({ id: 'course-1', title: 'Web Dev' });
    prisma.certificate.create.mockResolvedValue({ id: 'cert-1', certificateId: 'CERT-1' });

    await service.generate({ customerId: 'c1', courseId: 'course-1' });

    expect(prisma.certificate.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ studentName: 'Arun Kumar' }),
      }),
    );
  });

  it('keeps the issued name even after the student renames their profile', async () => {
    // The student has since changed their profile name to "Arun Raj"; the
    // certificate must still verify as the name it was issued in.
    prisma.certificate.findUnique.mockResolvedValue({
      certificateId: 'CERT-1',
      status: CertificateStatus.SENT,
      issuedAt: new Date('2026-01-01T00:00:00.000Z'),
      studentName: 'Arun Kumar',
      customer: { name: 'Arun Raj' },
      course: { title: 'Web Dev' },
    });

    const result = await service.verify('CERT-1');

    expect(result.customerName).toBe('Arun Kumar');
    expect(result.customerName).not.toBe('Arun Raj');
  });

  describe('admin correction', () => {
    const issued = {
      id: 'cert-1',
      certificateId: 'CERT-1',
      studentName: 'Arun Kumr',
    };

    beforeEach(() => {
      prisma.certificate.findFirst.mockResolvedValue(issued);
      prisma.certificate.findUnique.mockResolvedValue(issued);
      prisma.certificate.update.mockImplementation(({ data }) =>
        Promise.resolve({ ...issued, ...data }),
      );
    });

    it('lets an admin correct a mistyped name', async () => {
      const result = await service.correctStudentName('cert-1', 'Arun Kumar', ADMIN, {
        reason: 'Passport checked',
      });

      expect(result.studentName).toBe('Arun Kumar');
    });

    it('records the previous and new name in the audit trail', async () => {
      await service.correctStudentName('cert-1', 'Arun Kumar', ADMIN, {
        reason: 'Passport checked',
        ipAddress: '203.0.113.7',
      });

      const entry = audit.record.mock.calls.find(
        ([call]) => call.action === 'CERTIFICATE_NAME_CORRECTED',
      )?.[0];

      expect(entry).toMatchObject({
        actorEmail: ADMIN.email,
        resourceId: 'cert-1',
        metadata: expect.objectContaining({
          previousName: 'Arun Kumr',
          newName: 'Arun Kumar',
          reason: 'Passport checked',
        }),
      });
    });

    it('normalises surrounding and repeated whitespace', async () => {
      const result = await service.correctStudentName('cert-1', '  Arun   Kumar  ', ADMIN);
      expect(result.studentName).toBe('Arun Kumar');
    });

    it('does nothing when the name is unchanged', async () => {
      await service.correctStudentName('cert-1', 'Arun Kumr', ADMIN);

      expect(prisma.certificate.update).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });
  });
});
