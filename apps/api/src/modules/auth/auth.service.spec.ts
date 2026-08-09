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
  },
  customer: {
    findFirst: jest.fn(),
  },
  admin: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
};

const mockJwtService = {
  signAsync: jest.fn(),
  verify: jest.fn(),
};

const mockConfigService = {
  get: jest.fn().mockImplementation(
    (_key: string, defaultValue?: unknown) => defaultValue,
  ),
};

const mockNotificationsService = {
  sendOtpEmail: jest.fn(() => Promise.resolve()),
};

const mockAdmin = {
  id: 'admin-1',
  email: 'admin@antonycourses.com',
  name: 'Antony Admin',
  role: Role.ADMIN,
  passwordHash: 'hashed-password',
  lastLoginAt: null,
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
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    notifications = module.get<NotificationsService>(
      NotificationsService,
    ) as unknown as typeof mockNotificationsService;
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

      const result = await service.sendOtp({ email: ' Student@Example.COM ' });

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
        message: 'Too many invalid attempts. Please request a new OTP and try again later.',
      });

      jest.useRealTimers();
    });
  });

  describe('adminLogin', () => {
    it('should return admin and tokens when credentials are valid', async () => {
      mockPrismaService.admin.findUnique.mockResolvedValue(mockAdmin);
      bcryptMock.compare.mockResolvedValue(true as never);
      mockJwtService.signAsync.mockResolvedValue('signed-token');
      mockPrismaService.admin.update.mockResolvedValue(mockAdmin);

      const result = await service.adminLogin({
        email: 'ADMIN@AntonyCourses.com',
        password: 'admin123',
      });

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

    it('should throw UnauthorizedException when admin does not exist', async () => {
      mockPrismaService.admin.findUnique.mockResolvedValue(null);

      await expect(
        service.adminLogin({ email: 'nobody@example.com', password: 'admin123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when password is incorrect', async () => {
      mockPrismaService.admin.findUnique.mockResolvedValue(mockAdmin);
      bcryptMock.compare.mockResolvedValue(false as never);

      await expect(
        service.adminLogin({
          email: 'admin@antonycourses.com',
          password: 'wrong-password',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('should issue new tokens for a valid refresh token', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'admin-1',
        email: 'admin@antonycourses.com',
        role: Role.ADMIN,
      });
      mockPrismaService.admin.findUnique.mockResolvedValue(mockAdmin);
      mockJwtService.signAsync.mockResolvedValue('signed-token');

      const result = await service.refresh('valid-refresh-token');

      expect(result.accessToken).toBe('signed-token');
      expect(result.refreshToken).toBe('signed-token');
    });

    it('should throw UnauthorizedException when refresh token is invalid', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('invalid token');
      });

      await expect(service.refresh('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when admin no longer exists', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'admin-1',
        email: 'admin@antonycourses.com',
        role: Role.ADMIN,
      });
      mockPrismaService.admin.findUnique.mockResolvedValue(null);

      await expect(service.refresh('valid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout', () => {
    it('should return a success message', () => {
      expect(service.logout()).toEqual({
        message: 'Logged out successfully',
      });
    });
  });
});
