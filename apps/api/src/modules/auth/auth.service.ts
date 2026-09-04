import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { CourseStatus, ProductInterestType, Role } from '@prisma/client';
import { AuthSessionRevocationReason } from '@prisma/client';
import { randomInt, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SendOtpDto, VerifyOtpDto } from './dto/otp.dto';
import { CompleteRegistrationDto } from './dto/complete-registration.dto';
import { JwtPayload } from './strategies/jwt.strategy';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_VERIFY_ATTEMPTS = 3;
export const OTP_LOCK_MS = 5 * 60 * 1000;

export interface RequestContext {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prismaService: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private notificationsService: NotificationsService,
    private auditLogService: AuditLogService,
  ) {}

  async sendOtp(dto: SendOtpDto) {
    const email = dto.email.toLowerCase().trim();
    const previous = await this.prismaService.oTPSession.findFirst({
      where: { email },
      orderBy: { createdAt: 'desc' },
    });
    if (previous?.lockedUntil && previous.lockedUntil > new Date()) {
      throw new HttpException('Please wait before requesting another OTP', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (previous && Date.now() - previous.createdAt.getTime() < 60_000) {
      throw new HttpException('Please wait before requesting another OTP', HttpStatus.TOO_MANY_REQUESTS);
    }
    const otp = this.generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);

    await this.prismaService.oTPSession.deleteMany({ where: { email } });

    await this.prismaService.oTPSession.create({
      data: {
        email,
        otpHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    this.notificationsService
      .sendOtpEmail(email, otp)
      .catch((error) => {
        this.logger.warn(
          `Failed to queue OTP email for ${email}: ${(error as Error).message}`,
        );
      });

    return {
      message: 'OTP sent successfully',
      expiresIn: OTP_TTL_MS / 1000,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const email = dto.email.toLowerCase().trim();

    const session = await this.findValidSession(email);

    await this.markAttemptOrLock(session, dto.otp);

    const customer = await this.prismaService.customer.findFirst({
      where: { email, deletedAt: null },
      select: { id: true },
    });

    return {
      message: 'OTP verified successfully',
      customerExists: Boolean(customer),
    };
  }

  async verifyOtpAndLogin(dto: VerifyOtpDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();

    try {
      const session = await this.findValidSession(email);

      await this.markAttemptOrLock(session, dto.otp);

      let customer = await this.prismaService.customer.findFirst({
        where: { email, deletedAt: null },
      });

      if (!customer) {
        customer = await this.prismaService.customer.create({
          data: {
            name: this.displayNameFromEmail(email),
            email,
          },
        });
        this.logger.log(
          `Auto-created customer account for verified email: ${email}`,
        );
      }

      const tokens = await this.generateTokens(
        customer.id,
        customer.email,
        Role.CUSTOMER,
      );

      await this.prismaService.customer.update({
        where: { id: customer.id },
        data: { lastLoginAt: new Date() },
      });

      this.logger.log(`Customer logged in: ${customer.email}`);

      void this.auditLogService.record({
        actorId: customer.id,
        actorRole: Role.CUSTOMER,
        actorEmail: customer.email,
        actorName: customer.name,
        action: 'LOGIN_SUCCESS',
        success: true,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      return {
        customer: {
          id: customer.id,
          name: customer.name,
          email: customer.email,
          mobile: customer.mobile,
          city: customer.city,
          state: customer.state,
        },
        ...tokens,
      };
    } catch (error) {
      void this.auditLogService.record({
        actorEmail: email,
        actorRole: Role.CUSTOMER,
        action: 'LOGIN_FAILED',
        success: false,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { reason: (error as Error).message },
      });
      throw error;
    }
  }

  async completeRegistration(dto: CompleteRegistrationDto) {
    const email = dto.email.toLowerCase().trim();
    const mobile = dto.mobile.replace(/[\s-]/g, '');
    const session = await this.findValidSession(email);
    await this.markAttemptOrLock(session, dto.otp);

    if (dto.productType === ProductInterestType.COURSE) {
      if (!dto.selectedCourseId || dto.selectedBundleId) throw new BadRequestException('Select one valid course');
      const course = await this.prismaService.course.findFirst({ where: { id: dto.selectedCourseId, status: CourseStatus.PUBLISHED, deletedAt: null }, select: { id: true } });
      if (!course) throw new BadRequestException('Selected course is unavailable');
    } else {
      if (!dto.selectedBundleId || dto.selectedCourseId) throw new BadRequestException('Select one valid bundle');
      const bundle = await this.prismaService.courseBundle.findFirst({ where: { id: dto.selectedBundleId, status: CourseStatus.PUBLISHED, deletedAt: null }, select: { id: true } });
      if (!bundle) throw new BadRequestException('Selected bundle is unavailable');
    }

    const customer = await this.prismaService.$transaction(async (tx) => {
      const current = await tx.customer.findUnique({ where: { email } });
      const saved = current
        ? await tx.customer.update({ where: { id: current.id }, data: { name: dto.name.trim(), mobile, lastLoginAt: new Date(), deletedAt: null } })
        : await tx.customer.create({ data: { name: dto.name.trim(), email, mobile, lastLoginAt: new Date() } });
      await tx.customerRegistrationInterest.upsert({
        where: { customerId: saved.id },
        create: { customerId: saved.id, productType: dto.productType, selectedCourseId: dto.productType === ProductInterestType.COURSE ? dto.selectedCourseId : null, selectedBundleId: dto.productType === ProductInterestType.BUNDLE ? dto.selectedBundleId : null },
        update: { productType: dto.productType, selectedCourseId: dto.productType === ProductInterestType.COURSE ? dto.selectedCourseId : null, selectedBundleId: dto.productType === ProductInterestType.BUNDLE ? dto.selectedBundleId : null },
      });
      return saved;
    });
    const tokens = await this.generateTokens(customer.id, customer.email, Role.CUSTOMER);
    return {
      customer: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        mobile: customer.mobile,
        city: customer.city,
        state: customer.state,
        lastLoginAt: customer.lastLoginAt,
        createdAt: customer.createdAt,
      },
      ...tokens,
    };
  }

  async adminLoginWithOtp(dto: VerifyOtpDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();

    try {
      const session = await this.findValidSession(email);
      await this.markAttemptOrLock(session, dto.otp);

      const admin = await this.prismaService.admin.findUnique({
        where: { email },
      });

      if (!admin) {
        throw new UnauthorizedException('This email is not registered as an admin');
      }

      const tokens = await this.generateTokens(admin.id, admin.email, admin.role);

      await this.prismaService.admin.update({
        where: { id: admin.id },
        data: { lastLoginAt: new Date() },
      });

      this.logger.log(`Admin logged in: ${admin.email}`);

      void this.auditLogService.record({
        actorId: admin.id,
        actorRole: Role.ADMIN,
        actorEmail: admin.email,
        actorName: admin.name,
        action: 'LOGIN_SUCCESS',
        success: true,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      });

      return {
        admin: {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          role: admin.role,
        },
        ...tokens,
      };
    } catch (error) {
      void this.auditLogService.record({
        actorEmail: email,
        actorRole: Role.ADMIN,
        action: 'LOGIN_FAILED',
        success: false,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { reason: (error as Error).message },
      });
      throw error;
    }
  }

  async refresh(refreshToken: string) {
    try {
      const [sessionId, secret] = refreshToken.split('.');
      if (!sessionId || !secret) throw new UnauthorizedException();

      const session = await this.prismaService.authSession.findUnique({
        where: { id: sessionId },
      });
      if (!session || session.revokedAt || session.expiresAt <= new Date() || session.absoluteExpiresAt <= new Date()) {
        throw new UnauthorizedException();
      }

      const currentMatch = await bcrypt.compare(secret, session.refreshTokenHash);
      if (!currentMatch) {
        if (session.previousRefreshTokenHash && await bcrypt.compare(secret, session.previousRefreshTokenHash)) {
          await this.revokeSession(session.id, AuthSessionRevocationReason.REFRESH_REUSE);
        }
        throw new UnauthorizedException();
      }

      const nextSecret = randomBytes(48).toString('base64url');
      const nextExpiry = new Date(Math.min(
        Date.now() + this.refreshTtlMs(),
        session.absoluteExpiresAt.getTime(),
      ));
      await this.prismaService.authSession.update({
        where: { id: session.id },
        data: {
          previousRefreshTokenHash: session.refreshTokenHash,
          refreshTokenHash: await bcrypt.hash(nextSecret, 12),
          expiresAt: nextExpiry,
          lastUsedAt: new Date(),
        },
      });

      if (session.role === Role.CUSTOMER) {
        const customer = await this.prismaService.customer.findFirst({
          where: { id: session.userId, deletedAt: null },
          select: { id: true, email: true },
        });

        if (!customer) {
          throw new UnauthorizedException('Customer not found');
        }

        return this.issueTokens(customer.id, Role.CUSTOMER, session.id, nextSecret, nextExpiry);
      }

      const admin = await this.prismaService.admin.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true, role: true },
      });

      if (!admin) {
        throw new UnauthorizedException('Admin not found');
      }

      return this.issueTokens(admin.id, admin.role, session.id, nextSecret, nextExpiry);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async logout(
    sessionId?: string,
    user?: { id: string; email: string; name: string; role: Role },
  ) {
    if (sessionId) await this.revokeSession(sessionId, AuthSessionRevocationReason.LOGOUT);

    if (user) {
      void this.auditLogService.record({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        actorName: user.name,
        action: 'LOGOUT',
        success: true,
      });
    }

    return { message: 'Logged out successfully' };
  }

  private async findValidSession(email: string) {
    const session = await this.prismaService.oTPSession.findFirst({
      where: { email },
      orderBy: { createdAt: 'desc' },
    });

    if (!session) {
      throw new UnauthorizedException('No OTP was requested for this email');
    }

    if (session.lockedUntil && session.lockedUntil > new Date()) {
      throw new HttpException(
        'Too many invalid attempts. Please request a new OTP and try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (session.verifiedAt) {
      throw new BadRequestException('OTP has already been used');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('OTP has expired. Please request a new one');
    }

    return session;
  }

  private async markAttemptOrLock(
    session: { id: string; otpHash: string; verifyAttempts: number },
    otp: string,
  ) {
    const isValid = await bcrypt.compare(otp, session.otpHash);

    if (!isValid) {
      const nextAttempts = session.verifyAttempts + 1;
      const locked =
        nextAttempts >= OTP_MAX_VERIFY_ATTEMPTS
          ? new Date(Date.now() + OTP_LOCK_MS)
          : null;

      await this.prismaService.oTPSession.update({
        where: { id: session.id },
        data: { verifyAttempts: nextAttempts, lockedUntil: locked },
      });

      throw new UnauthorizedException('Invalid OTP');
    }

    await this.prismaService.oTPSession.update({
      where: { id: session.id },
      data: { verifiedAt: new Date() },
    });
  }

  private async generateTokens(userId: string, _email: string, role: Role) {
    await this.prismaService.authSession.updateMany({
      where: { userId, role, revokedAt: null },
      data: { revokedAt: new Date(), revocationReason: AuthSessionRevocationReason.NEW_LOGIN },
    });
    const secret = randomBytes(48).toString('base64url');
    const absoluteExpiresAt = new Date(Date.now() + this.absoluteSessionTtlMs());
    const expiresAt = new Date(Math.min(Date.now() + this.refreshTtlMs(), absoluteExpiresAt.getTime()));
    const session = await this.prismaService.authSession.create({
      data: { userId, role, refreshTokenHash: await bcrypt.hash(secret, 12), expiresAt, absoluteExpiresAt },
    });
    return this.issueTokens(userId, role, session.id, secret, expiresAt);
  }

  private async issueTokens(userId: string, role: Role, sessionId: string, secret: string, refreshExpiry: Date) {
    const accessToken = await this.jwtService.signAsync({ sub: userId, sid: sessionId, role } satisfies JwtPayload, {
      secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '15m'),
    });
    return { accessToken, refreshToken: `${sessionId}.${secret}`, tokenType: 'Bearer', expiresIn: 900, refreshExpiresAt: refreshExpiry };
  }

  private async revokeSession(id: string, reason: AuthSessionRevocationReason) {
    await this.prismaService.authSession.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date(), revocationReason: reason } });
  }

  private refreshTtlMs() {
    return 7 * 24 * 60 * 60 * 1000;
  }

  private absoluteSessionTtlMs() {
    return 30 * 24 * 60 * 60 * 1000;
  }

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private displayNameFromEmail(email: string): string {
    const local = (email.split('@')[0] ?? '')
      .replace(/[._-]+/g, ' ')
      .trim();
    if (!local) {
      return 'Student';
    }
    return local
      .split(' ')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }
}
