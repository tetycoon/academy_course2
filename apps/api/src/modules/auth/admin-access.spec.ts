import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { AuthService } from './auth.service';
import { OtpPurpose } from './dto/otp.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AuthAbuseService } from '../security/auth-abuse.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hash'),
  compare: jest.fn().mockResolvedValue(true),
}));

/**
 * Only an authorised address may reach the admin panel, checked on the server.
 *
 * The Admin table stays the source of truth for who an admin is; ADMIN_ALLOWLIST
 * is an optional gate on top so a stale or mistakenly re-added admin row cannot
 * grant access. Leaving it unset must keep the previous behaviour, so a
 * misconfigured deployment never locks every admin out.
 */
describe('Admin panel access', () => {
  const ALLOWED = 'support@techtycoon.in';
  const OTHER = 'someone-else@example.com';

  const build = (allowlist?: string) => {
    const prisma = {
      admin: { findUnique: jest.fn() },
      customer: { findFirst: jest.fn() },
      oTPSession: {
        findFirst: jest.fn(),
        deleteMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      authSession: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const config = {
      get: jest.fn((key: string, fallback?: unknown) =>
        key === 'ADMIN_ALLOWLIST' ? allowlist : fallback,
      ),
      getOrThrow: jest.fn(() => 'secret'),
    };

    const service = new AuthService(
      prisma as unknown as PrismaService,
      { sign: jest.fn(() => 'token') } as unknown as JwtService,
      config as unknown as ConfigService,
      { sendOtpEmail: jest.fn().mockResolvedValue(undefined), sendOtpEmailNow: jest.fn().mockResolvedValue(undefined) } as unknown as NotificationsService,
      { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditLogService,
      {
        assertAllowed: jest.fn().mockResolvedValue(undefined),
        recordFailure: jest.fn().mockResolvedValue(undefined),
        recordSuccess: jest.fn().mockResolvedValue(undefined),
      } as unknown as AuthAbuseService,
      new ContactDetailsService(),
    );

    return { service, prisma };
  };

  describe('with an allowlist configured', () => {
    it('refuses to send a code to an address outside it, even if it is an admin row', async () => {
      const { service, prisma } = build(ALLOWED);
      prisma.admin.findUnique.mockResolvedValue({ id: 'admin-2', email: OTHER });

      await expect(
        service.sendOtp({ email: OTHER, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).rejects.toThrow('This email is not authorized for admin access.');
    });

    it('still sends a code to the authorised address', async () => {
      const { service, prisma } = build(ALLOWED);
      prisma.admin.findUnique.mockResolvedValue({ id: 'admin-1', email: ALLOWED });
      prisma.oTPSession.findFirst.mockResolvedValue(null);
      prisma.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

      await expect(
        service.sendOtp({ email: ALLOWED, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toMatchObject({ message: 'OTP sent successfully' });
    });

    it('accepts a comma-separated list, ignoring spacing and case', async () => {
      const { service, prisma } = build(` ${OTHER} , ${ALLOWED.toUpperCase()} `);
      prisma.admin.findUnique.mockResolvedValue({ id: 'admin-1', email: ALLOWED });
      prisma.oTPSession.findFirst.mockResolvedValue(null);
      prisma.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

      await expect(
        service.sendOtp({ email: ALLOWED, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toMatchObject({ message: 'OTP sent successfully' });
    });

    it('does not restrict student sign-in', async () => {
      const { service, prisma } = build(ALLOWED);
      prisma.customer.findFirst.mockResolvedValue({ id: 'customer-1' });
      prisma.oTPSession.findFirst.mockResolvedValue(null);
      prisma.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

      await expect(
        service.sendOtp({ email: OTHER, purpose: OtpPurpose.STUDENT_LOGIN }),
      ).resolves.toMatchObject({ message: 'OTP sent successfully' });
    });
  });

  describe('with no allowlist configured', () => {
    it('falls back to trusting the Admin table', async () => {
      const { service, prisma } = build(undefined);
      prisma.admin.findUnique.mockResolvedValue({ id: 'admin-2', email: OTHER });
      prisma.oTPSession.findFirst.mockResolvedValue(null);
      prisma.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

      await expect(
        service.sendOtp({ email: OTHER, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toMatchObject({ message: 'OTP sent successfully' });
    });

    it('treats an empty value the same as unset', async () => {
      const { service, prisma } = build('   ');
      prisma.admin.findUnique.mockResolvedValue({ id: 'admin-2', email: OTHER });
      prisma.oTPSession.findFirst.mockResolvedValue(null);
      prisma.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

      await expect(
        service.sendOtp({ email: OTHER, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toMatchObject({ message: 'OTP sent successfully' });
    });
  });

  it('rejects a disallowed address at sign-in, not only when the code was requested', async () => {
    const { service, prisma } = build(ALLOWED);
    prisma.oTPSession.findFirst.mockResolvedValue({
      id: 'otp-1',
      otpHash: 'hash',
      verifyAttempts: 0,
      lockedUntil: null,
      verifiedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    prisma.admin.findUnique.mockResolvedValue({ id: 'admin-2', email: OTHER, role: Role.ADMIN });

    await expect(
      service.adminLoginWithOtp({ email: OTHER, otp: '123456' }),
    ).rejects.toThrow('This email is not authorized for admin access.');
  });
});
