import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  UnauthorizedException,
  HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { AuthService } from './auth.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AuthAbuseService } from '../security/auth-abuse.service';
import { OtpPurpose } from './dto/otp.dto';
import { ContactDetailsService } from '../../common/services/contact-details.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

const bcryptMock = jest.mocked(bcrypt);

const mockPrismaService = {
  oTPSession: {
    deleteMany: jest.fn(),
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  customer: {
    create: jest.fn(),
    update: jest.fn(),
    findFirst: jest.fn(),
  },
  admin: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  authSession: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    count: jest.fn(),
  },
};

const mockJwtService = {
  sign: jest.fn(),
  signAsync: jest.fn(),
  verify: jest.fn(),
};

const mockConfigService = {
  get: jest.fn().mockImplementation(
    (_key: string, defaultValue?: unknown) => defaultValue,
  ),
  getOrThrow: jest.fn(() => 'test-jwt-secret'),
};

const mockNotificationsService = {
  sendOtpEmail: jest.fn(() => Promise.resolve()),
  sendOtpEmailNow: jest.fn(() => Promise.resolve()),
};

const mockAuditLogService = {
  record: jest.fn(() => Promise.resolve()),
};

const mockAuthAbuseService = {
  assertAllowed: jest.fn(() => Promise.resolve()),
  recordFailure: jest.fn(() => Promise.resolve()),
  recordSuccess: jest.fn(() => Promise.resolve()),
  isAccountProtected: jest.fn(() => Promise.resolve(false)),
};

const mockAdmin = {
  id: 'admin-1',
  email: 'admin@antonycourses.com',
  name: 'Antony Admin',
  role: Role.ADMIN,
  passwordHash: 'hashed-password',
  lastLoginAt: null,
  failedAttempts: 0,
  lockedUntil: null,
};

const mockOtpSession = {
  id: 'otp-1',
  email: 'student@example.com',
  otpHash: 'hashed-otp',
  expiresAt: new Date('2026-08-01T10:05:00Z'),
  verifiedAt: null,
  verifyAttempts: 0,
  lockedUntil: null,
};

describe('AuthService', () => {
  let service: AuthService;
  let notifications: typeof mockNotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.useRealTimers();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: NotificationsService, useValue: mockNotificationsService },
        { provide: AuditLogService, useValue: mockAuditLogService },
        { provide: AuthAbuseService, useValue: mockAuthAbuseService },
        // The real validator: registration writes a phone number, and stubbing
        // the rule would let an invalid number pass these tests.
        { provide: ContactDetailsService, useClass: ContactDetailsService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;

    // Default: no prior session to supersede. Tests that assert the
    // one-session-per-user rule override this.
    mockPrismaService.authSession.findMany.mockResolvedValue([]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('sendOtp', () => {
    it('should normalize email, invalidate prior OTPs and send the OTP', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:00:00Z'));
      bcryptMock.hash.mockResolvedValue('hashed-otp' as never);
      mockPrismaService.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

      const result = await service.sendOtp({ email: ' Student@Example.COM ', purpose: OtpPurpose.REGISTRATION });

      expect(mockPrismaService.oTPSession.deleteMany).toHaveBeenCalledWith({
        where: { email: 'student@example.com' },
      });

      const createArgs = mockPrismaService.oTPSession.create.mock.calls[0][0];
      expect(createArgs.data.email).toBe('student@example.com');
      expect(createArgs.data.otpHash).toBe('hashed-otp');
      expect(createArgs.data.expiresAt).toEqual(
        new Date('2026-08-01T10:05:00Z'),
      );

      expect(notifications.sendOtpEmail).toHaveBeenCalledWith(
        'student@example.com',
        expect.any(String),
      );

      expect(result).toEqual({
        message: 'OTP sent successfully',
        expiresIn: 300,
      });

      jest.useRealTimers();
    });

    describe('account existence gate', () => {
      // A code must never be mailed to an address that cannot sign in. Checking
      // at send time replaces the old behaviour of sending first and only
      // saying "invalid user" after the student typed the code in.
      it('allows a new student sign-in code for an unknown address', async () => {
        bcryptMock.hash.mockResolvedValue('hashed-otp' as never);
        mockPrismaService.customer.findFirst.mockResolvedValue(null);
        mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
        mockPrismaService.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

        await expect(
          service.sendOtp({ email: 'newstudent@example.com', purpose: OtpPurpose.STUDENT_LOGIN }),
        ).resolves.toMatchObject({ message: 'OTP sent successfully' });

        expect(notifications.sendOtpEmail).toHaveBeenCalled();
        expect(mockPrismaService.oTPSession.create).toHaveBeenCalled();
      });

      it('refuses a student sign-in code for a soft-deleted student', async () => {
        mockPrismaService.customer.findFirst.mockResolvedValue({ id: 'removed-1', deletedAt: new Date() });

        await expect(
          service.sendOtp({ email: 'removed@example.com', purpose: OtpPurpose.STUDENT_LOGIN }),
        ).rejects.toThrow('No account found with this email address.');

        expect(mockPrismaService.customer.findFirst).toHaveBeenCalledWith({
          where: { email: 'removed@example.com' },
          select: { id: true, deletedAt: true },
        });
        expect(notifications.sendOtpEmail).not.toHaveBeenCalled();
      });

      it('refuses an admin sign-in code for an address that is not an admin', async () => {
        mockPrismaService.admin.findUnique.mockResolvedValue(null);

        await expect(
          service.sendOtp({ email: 'student@example.com', purpose: OtpPurpose.ADMIN_LOGIN }),
        ).rejects.toThrow('This email is not authorized for admin access.');

        expect(notifications.sendOtpEmail).not.toHaveBeenCalled();
      });

      it('sends a student sign-in code when the account exists', async () => {
        bcryptMock.hash.mockResolvedValue('hashed-otp' as never);
        mockPrismaService.customer.findFirst.mockResolvedValue({ id: 'customer-1' });
        mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
        mockPrismaService.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

        await expect(
          service.sendOtp({ email: 'student@example.com', purpose: OtpPurpose.STUDENT_LOGIN }),
        ).resolves.toMatchObject({ message: 'OTP sent successfully' });

        expect(notifications.sendOtpEmail).toHaveBeenCalled();
      });

      it('still onboards a brand-new address through registration', async () => {
        bcryptMock.hash.mockResolvedValue('hashed-otp' as never);
        mockPrismaService.customer.findFirst.mockResolvedValue(null);
        mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
        mockPrismaService.oTPSession.create.mockResolvedValue({ id: 'otp-1' });

        await expect(
          service.sendOtp({ email: 'brand-new@example.com', purpose: OtpPurpose.REGISTRATION }),
        ).resolves.toMatchObject({ message: 'OTP sent successfully' });

        expect(notifications.sendOtpEmail).toHaveBeenCalled();
      });
    });

    describe('resend cooldown', () => {
      it('reports how long is left so the UI can survive a refresh', async () => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-08-01T10:00:30Z'));
        mockPrismaService.customer.findFirst.mockResolvedValue({ id: 'customer-1' });
        mockPrismaService.oTPSession.findFirst.mockResolvedValue({
          ...mockOtpSession,
          createdAt: new Date('2026-08-01T10:00:00Z'),
        });

        const error = await service
          .sendOtp({ email: 'student@example.com', purpose: OtpPurpose.STUDENT_LOGIN })
          .catch((caught) => caught);

        expect(error.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
        expect(error.getResponse()).toMatchObject({ retryAfterSeconds: 30 });
        expect(notifications.sendOtpEmail).not.toHaveBeenCalled();

        jest.useRealTimers();
      });
    });
  });

  describe('verifyOtp', () => {
    it('should verify a valid, unexpired OTP and mark it as used', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:01:00Z'));
      mockPrismaService.oTPSession.findFirst.mockResolvedValue(mockOtpSession);
      bcryptMock.compare.mockResolvedValue(true as never);
      mockPrismaService.oTPSession.update.mockResolvedValue(mockOtpSession);
      mockPrismaService.customer.findFirst.mockResolvedValue({
        id: 'customer-1',
      });

      const result = await service.verifyOtp({
        email: 'student@example.com',
        otp: '123456',
      });

      jest.useRealTimers();

      expect(result).toEqual({
        message: 'OTP verified successfully',
        customerExists: true,
      });
      expect(mockPrismaService.customer.findFirst).toHaveBeenCalledWith({
        where: { email: 'student@example.com', deletedAt: null },
        select: { id: true },
      });
      expect(mockPrismaService.oTPSession.update).toHaveBeenCalledWith({
        where: { id: 'otp-1' },
        data: { verifiedAt: expect.any(Date) },
      });
    });

    it('should throw UnauthorizedException when no OTP was requested', async () => {
      mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '123456' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw BadRequestException when OTP has already been used', async () => {
      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockOtpSession,
        verifiedAt: new Date(),
      });

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '123456' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw UnauthorizedException when OTP has expired', async () => {
      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockOtpSession,
        expiresAt: new Date('2026-07-01T10:00:00Z'),
      });

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '123456' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when OTP is incorrect', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:00:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue(mockOtpSession);
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '999999' }),
      ).rejects.toThrow(UnauthorizedException);

      jest.useRealTimers();
    });

    it('should lock the session on the third failed attempt', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:00:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockOtpSession,
        verifyAttempts: 2,
      });
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '999999' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPrismaService.oTPSession.update).toHaveBeenCalledWith({
        where: { id: 'otp-1' },
        data: {
          verifyAttempts: 3,
          lockedUntil: new Date('2026-08-01T10:05:00Z'),
        },
      });

      jest.useRealTimers();
    });

    it('should lock verification after max attempts', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:00:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue(mockOtpSession);
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '999999' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPrismaService.oTPSession.update).toHaveBeenCalledWith({
        where: { id: 'otp-1' },
        data: { verifyAttempts: 1, lockedUntil: null },
      });

      jest.useRealTimers();
    });

    it('should throw TooManyRequestsException when session is locked', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:00:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockOtpSession,
        lockedUntil: new Date('2026-08-01T10:05:00Z'),
      });

      await expect(
        service.verifyOtp({ email: 'student@example.com', otp: '123456' }),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many invalid attempts. Please wait before trying again.',
      });

      jest.useRealTimers();
    });
  });

  describe('adminLoginWithOtp', () => {
    const mockAdminOtpSession = {
      ...mockOtpSession,
      id: 'otp-admin-1',
      email: 'admin@antonycourses.com',
    };

    it('should return admin and tokens for a valid OTP and registered admin email', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:01:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue(mockAdminOtpSession);
      bcryptMock.compare.mockResolvedValue(true as never);
      mockPrismaService.oTPSession.update.mockResolvedValue(mockAdminOtpSession);
      mockPrismaService.admin.findUnique.mockResolvedValue(mockAdmin);
      mockJwtService.sign.mockReturnValue('signed-token');
      mockPrismaService.admin.update.mockResolvedValue(mockAdmin);
      mockPrismaService.authSession.create.mockResolvedValue({ id: 'session-1' });

      const result = await service.adminLoginWithOtp({
        email: 'ADMIN@AntonyCourses.com',
        otp: '123456',
      });

      jest.useRealTimers();

      expect(mockPrismaService.admin.findUnique).toHaveBeenCalledWith({
        where: { email: 'admin@antonycourses.com' },
      });
      expect(result.admin).toEqual({
        id: 'admin-1',
        email: 'admin@antonycourses.com',
        name: 'Antony Admin',
        role: Role.ADMIN,
      });
      expect(result.accessToken).toBe('signed-token');
      expect(result.tokenType).toBe('Bearer');
      expect(mockPrismaService.admin.update).toHaveBeenCalledWith({
        where: { id: 'admin-1' },
        data: { lastLoginAt: expect.any(Date) },
      });
    });

    it('should throw UnauthorizedException when the OTP is invalid', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:01:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue(mockAdminOtpSession);
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.adminLoginWithOtp({ email: 'admin@antonycourses.com', otp: '999999' }),
      ).rejects.toThrow(UnauthorizedException);

      jest.useRealTimers();
      expect(mockPrismaService.admin.findUnique).not.toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when the email is not a registered admin', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-01T10:01:00Z'));

      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockAdminOtpSession,
        email: 'nobody@example.com',
      });
      bcryptMock.compare.mockResolvedValue(true as never);
      mockPrismaService.oTPSession.update.mockResolvedValue(mockAdminOtpSession);
      mockPrismaService.admin.findUnique.mockResolvedValue(null);

      await expect(
        service.adminLoginWithOtp({ email: 'nobody@example.com', otp: '123456' }),
      ).rejects.toThrow(UnauthorizedException);

      jest.useRealTimers();
    });
  });

  describe('refresh', () => {
    it('should issue new tokens for a valid refresh token', async () => {
      mockPrismaService.authSession.findUnique.mockResolvedValue({
        id: 'session-1', userId: 'admin-1', role: Role.ADMIN,
        refreshTokenHash: 'hash', previousRefreshTokenHash: null,
        revokedAt: null, expiresAt: new Date(Date.now() + 60_000), absoluteExpiresAt: new Date(Date.now() + 60_000),
      });
      mockPrismaService.admin.findUnique.mockResolvedValue(mockAdmin);
      mockJwtService.sign.mockReturnValue('signed-token');
      bcryptMock.compare.mockResolvedValue(true as never);

      const result = await service.refresh('session-1.valid-secret');

      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).toMatch(/^session-1\./);
    });

    it('should throw UnauthorizedException when refresh token is invalid', async () => {
      await expect(service.refresh('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when admin no longer exists', async () => {
      mockPrismaService.authSession.findUnique.mockResolvedValue({
        id: 'session-1', userId: 'admin-1', role: Role.ADMIN,
        refreshTokenHash: 'hash', previousRefreshTokenHash: null,
        revokedAt: null, expiresAt: new Date(Date.now() + 60_000), absoluteExpiresAt: new Date(Date.now() + 60_000),
      });
      bcryptMock.compare.mockResolvedValue(true as never);
      mockPrismaService.admin.findUnique.mockResolvedValue(null);

      await expect(service.refresh('session-1.valid-secret')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should return a success message', async () => {
      await expect(service.logout()).resolves.toEqual({
        message: 'Logged out successfully',
      });
    });
  });

  describe('ADMIN_ALLOWLIST and separate admin OTP provisioning', () => {
    const newAdminEmail = 'techtycoondigitalsolutions@gmail.com';
    const newAdmin = {
      id: 'admin-2',
      email: newAdminEmail,
      name: 'Tech Tycoon Admin',
      role: Role.ADMIN,
      lastLoginAt: null,
    };

    it('permits ADMIN_LOGIN OTP when ADMIN_ALLOWLIST is unset and Admin row exists', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'ADMIN_ALLOWLIST' ? undefined : 'test-secret',
      );
      mockPrismaService.admin.findUnique.mockResolvedValue(newAdmin);
      mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
      bcryptMock.hash.mockResolvedValue('hashed-otp' as never);

      await expect(
        service.sendOtp({ email: newAdminEmail, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toEqual({ message: 'OTP sent successfully', expiresIn: 300 });
    });

    it('blocks ADMIN_LOGIN OTP request and login when ADMIN_ALLOWLIST excludes the email', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'ADMIN_ALLOWLIST' ? 'admin@techtycoon.in' : 'test-secret',
      );
      mockPrismaService.admin.findUnique.mockResolvedValue(newAdmin);

      await expect(
        service.sendOtp({ email: newAdminEmail, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).rejects.toThrow(UnauthorizedException);

      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockOtpSession,
        email: newAdminEmail,
        expiresAt: new Date(Date.now() + 60_000),
      });
      bcryptMock.compare.mockResolvedValue(true as never);

      await expect(
        service.adminLoginWithOtp({ email: newAdminEmail, otp: '123456' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('allows ADMIN_LOGIN OTP request and login when ADMIN_ALLOWLIST includes the email', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'ADMIN_ALLOWLIST'
          ? 'admin@techtycoon.in, techtycoondigitalsolutions@gmail.com'
          : 'test-secret',
      );
      mockPrismaService.admin.findUnique.mockResolvedValue(newAdmin);
      mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
      bcryptMock.hash.mockResolvedValue('hashed-otp' as never);

      await expect(
        service.sendOtp({ email: newAdminEmail, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toEqual({ message: 'OTP sent successfully', expiresIn: 300 });

      mockPrismaService.oTPSession.findFirst.mockResolvedValue({
        ...mockOtpSession,
        email: newAdminEmail,
        expiresAt: new Date(Date.now() + 60_000),
      });
      bcryptMock.compare.mockResolvedValue(true as never);
      mockJwtService.sign.mockReturnValue('admin-jwt');

      const login = await service.adminLoginWithOtp({ email: newAdminEmail, otp: '123456' });
      expect(login.admin.email).toBe(newAdminEmail);
      expect(login.admin.role).toBe(Role.ADMIN);
      expect(login.accessToken).toBe('admin-jwt');
    });

    it('sends the admin OTP directly and confirms only after the mail server accepts it', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'ADMIN_ALLOWLIST' ? newAdminEmail : 'test-secret',
      );
      mockPrismaService.admin.findUnique.mockResolvedValue(newAdmin);
      mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
      mockPrismaService.oTPSession.create.mockResolvedValue({ id: 'otp-admin-1' });
      bcryptMock.hash.mockResolvedValue('hashed-otp' as never);
      mockNotificationsService.sendOtpEmail.mockClear();
      mockNotificationsService.sendOtpEmailNow.mockClear();

      await expect(
        service.sendOtp({ email: newAdminEmail, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).resolves.toEqual({ message: 'OTP sent successfully', expiresIn: 300 });

      expect(mockNotificationsService.sendOtpEmailNow).toHaveBeenCalledWith(
        newAdminEmail,
        expect.stringMatching(/^\d{6}$/),
      );
      expect(mockNotificationsService.sendOtpEmail).not.toHaveBeenCalled();
    });

    it('returns 503 and discards the OTP when the admin email cannot be sent', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'ADMIN_ALLOWLIST' ? newAdminEmail : 'test-secret',
      );
      mockPrismaService.admin.findUnique.mockResolvedValue(newAdmin);
      mockPrismaService.oTPSession.findFirst.mockResolvedValue(null);
      mockPrismaService.oTPSession.create.mockResolvedValue({ id: 'otp-admin-2' });
      mockPrismaService.oTPSession.delete.mockResolvedValue({});
      bcryptMock.hash.mockResolvedValue('hashed-otp' as never);
      mockNotificationsService.sendOtpEmailNow.mockRejectedValueOnce(
        new Error('Invalid login: 535 authentication failed') as never,
      );

      await expect(
        service.sendOtp({ email: newAdminEmail, purpose: OtpPurpose.ADMIN_LOGIN }),
      ).rejects.toMatchObject({
        status: 503,
        message: 'Unable to send OTP. Please try again later.',
      });
      expect(mockPrismaService.oTPSession.delete).toHaveBeenCalledWith({
        where: { id: 'otp-admin-2' },
      });
    });
  });
});
