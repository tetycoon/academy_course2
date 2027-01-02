import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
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
import { AuthAbuseService } from '../security/auth-abuse.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';
import { OtpPurpose, SendOtpDto, VerifyOtpDto } from './dto/otp.dto';
import { CompleteRegistrationDto } from './dto/complete-registration.dto';
import { JwtPayload } from './strategies/jwt.strategy';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_VERIFY_ATTEMPTS = 3;
export const OTP_LOCK_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;

export interface RequestContext {
  ipAddress?: string;
  userAgent?: string;
}

export interface SessionActor {
  id: string;
  email: string;
  name: string;
  role: Role;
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
    private authAbuseService: AuthAbuseService,
    private contactDetailsService: ContactDetailsService,
  ) {}

  async sendOtp(dto: SendOtpDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();

    // A blocked address or a protected account must not be able to keep
    // generating OTP mail — that is both an abuse channel and a mail-bombing
    // vector against the recipient.
    await this.authAbuseService.assertAllowed(this.ip(context), email);

    // Sign-in codes are only ever generated for an address that can actually
    // sign in. Checking here rather than at verification means an unregistered
    // address never receives mail at all, instead of being told "invalid user"
    // after a code was already sent to it.
    await this.assertEligibleForOtp(email, dto.purpose, context);

    const previous = await this.prismaService.oTPSession.findFirst({
      where: { email },
      orderBy: { createdAt: 'desc' },
    });
    if (previous?.lockedUntil && previous.lockedUntil > new Date()) {
      throw this.otpCooldown(previous.lockedUntil);
    }
    if (previous && Date.now() - previous.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      throw this.otpCooldown(new Date(previous.createdAt.getTime() + OTP_RESEND_COOLDOWN_MS));
    }
    const otp = this.generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);

    await this.prismaService.oTPSession.deleteMany({ where: { email } });

    const session = await this.prismaService.oTPSession.create({
      data: {
        email,
        otpHash,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    // Admin sign-in waits for the mail server, so the panel never says "OTP sent"
    // for a code that did not go out. On failure the unusable session is removed,
    // which also lifts the resend cooldown so the admin can retry at once.
    if (dto.purpose === OtpPurpose.ADMIN_LOGIN) {
      try {
        await this.notificationsService.sendOtpEmailNow(email, otp);
      } catch (error) {
        this.logger.error(`Admin OTP email to ${email} failed: ${(error as Error).message}`);
        await this.prismaService.oTPSession
          .delete({ where: { id: session.id } })
          .catch(() => undefined);
        throw new ServiceUnavailableException('Unable to send OTP. Please try again later.');
      }
      return {
        message: 'OTP sent successfully',
        expiresIn: OTP_TTL_MS / 1000,
      };
    }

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

  async verifyOtp(dto: VerifyOtpDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();
    await this.authAbuseService.assertAllowed(this.ip(context), email);

    try {
      const session = await this.findValidSession(email);

      await this.markAttemptOrLock(session, dto.otp);

      const customer = await this.prismaService.customer.findFirst({
        where: { email, deletedAt: null },
        select: { id: true },
      });

      await this.authAbuseService.recordSuccess(this.ip(context), email);

      return {
        message: 'OTP verified successfully',
        customerExists: Boolean(customer),
      };
    } catch (error) {
      await this.onAuthFailure(email, context, 'OTP_VERIFY_FAILED', Role.CUSTOMER, error);
      throw error;
    }
  }

  async verifyOtpAndLogin(dto: VerifyOtpDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();
    await this.authAbuseService.assertAllowed(this.ip(context), email);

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
        customer.name,
        context,
      );

      await this.prismaService.customer.update({
        where: { id: customer.id },
        data: { lastLoginAt: new Date() },
      });

      this.logger.log(`Customer logged in: ${customer.email}`);

      await this.authAbuseService.recordSuccess(this.ip(context), email);

      void this.auditLogService.record({
        actorId: customer.id,
        actorRole: Role.CUSTOMER,
        actorEmail: customer.email,
        actorName: customer.name,
        action: 'LOGIN_SUCCESS',
        success: true,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { sessionId: tokens.sessionId },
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
        ...this.stripSessionId(tokens),
      };
    } catch (error) {
      await this.onAuthFailure(email, context, 'LOGIN_FAILED', Role.CUSTOMER, error);
      throw error;
    }
  }

  async completeRegistration(dto: CompleteRegistrationDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();
    await this.authAbuseService.assertAllowed(this.ip(context), email);

    try {
      // Validated against the rules of the selected country, not a single
      // hard-coded Indian pattern, and stored in a canonical shape.
      const contact = this.contactDetailsService.normalise(dto.mobile, dto.country);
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
          ? await tx.customer.update({
              where: { id: current.id },
              data: {
                name: dto.name.trim(),
                mobile: contact.nationalNumber,
                countryCode: contact.countryCode,
                country: contact.country,
                lastLoginAt: new Date(),
                deletedAt: null,
              },
            })
          : await tx.customer.create({
              data: {
                name: dto.name.trim(),
                email,
                mobile: contact.nationalNumber,
                countryCode: contact.countryCode,
                country: contact.country,
                lastLoginAt: new Date(),
              },
            });
        await tx.customerRegistrationInterest.upsert({
          where: { customerId: saved.id },
          create: { customerId: saved.id, productType: dto.productType, selectedCourseId: dto.productType === ProductInterestType.COURSE ? dto.selectedCourseId : null, selectedBundleId: dto.productType === ProductInterestType.BUNDLE ? dto.selectedBundleId : null },
          update: { productType: dto.productType, selectedCourseId: dto.productType === ProductInterestType.COURSE ? dto.selectedCourseId : null, selectedBundleId: dto.productType === ProductInterestType.BUNDLE ? dto.selectedBundleId : null },
        });
        return saved;
      });

      const tokens = await this.generateTokens(
        customer.id,
        customer.email,
        Role.CUSTOMER,
        customer.name,
        context,
      );

      await this.authAbuseService.recordSuccess(this.ip(context), email);

      void this.auditLogService.record({
        actorId: customer.id,
        actorRole: Role.CUSTOMER,
        actorEmail: customer.email,
        actorName: customer.name,
        action: 'REGISTRATION_COMPLETED',
        success: true,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { sessionId: tokens.sessionId, productType: dto.productType },
      });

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
        ...this.stripSessionId(tokens),
      };
    } catch (error) {
      await this.onAuthFailure(email, context, 'REGISTRATION_FAILED', Role.CUSTOMER, error);
      throw error;
    }
  }

  async adminLoginWithOtp(dto: VerifyOtpDto, context: RequestContext = {}) {
    const email = dto.email.toLowerCase().trim();
    await this.authAbuseService.assertAllowed(this.ip(context), email);

    try {
      const session = await this.findValidSession(email);
      await this.markAttemptOrLock(session, dto.otp);

      const admin = await this.prismaService.admin.findUnique({
        where: { email },
      });

      // Checked again at sign-in, not only when the code was requested: the
      // allowlist could have changed in between, and this is the point where
      // access is actually granted.
      if (!admin || !this.isAdminEmailAllowed(email)) {
        throw new UnauthorizedException(
          'This email is not authorized for admin access.',
        );
      }

      const tokens = await this.generateTokens(
        admin.id,
        admin.email,
        admin.role,
        admin.name,
        context,
      );

      await this.prismaService.admin.update({
        where: { id: admin.id },
        data: { lastLoginAt: new Date() },
      });

      this.logger.log(`Admin logged in: ${admin.email}`);

      await this.authAbuseService.recordSuccess(this.ip(context), email);

      void this.auditLogService.record({
        actorId: admin.id,
        actorRole: Role.ADMIN,
        actorEmail: admin.email,
        actorName: admin.name,
        action: 'LOGIN_SUCCESS',
        success: true,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { sessionId: tokens.sessionId },
      });

      return {
        admin: {
          id: admin.id,
          email: admin.email,
          name: admin.name,
          role: admin.role,
        },
        ...this.stripSessionId(tokens),
      };
    } catch (error) {
      await this.onAuthFailure(email, context, 'LOGIN_FAILED', Role.ADMIN, error);
      throw error;
    }
  }

  async refresh(refreshToken: string, context: RequestContext = {}) {
    // Outside the try/catch below so a 429 is never rewritten into a 401.
    await this.authAbuseService.assertAllowed(this.ip(context));

    try {
      const [sessionId, secret] = refreshToken?.split('.') ?? [];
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
          // A rotated token being replayed means the token leaked: the whole
          // session family dies immediately, and this is one of the highest
          // value signals the platform can emit.
          await this.revokeSession(session.id, AuthSessionRevocationReason.REFRESH_REUSE);
          this.logger.error(
            `Refresh-token reuse detected for ${session.role} ${session.userId} — session ${session.id} revoked`,
          );
          void this.auditLogService.record({
            actorId: session.userId,
            actorRole: session.role,
            action: 'REFRESH_REUSE_DETECTED',
            success: false,
            ipAddress: context.ipAddress,
            userAgent: context.userAgent,
            metadata: {
              sessionId: session.id,
              sessionCreatedAt: session.createdAt.toISOString(),
              sessionIpAddress: session.ipAddress,
              revocationReason: AuthSessionRevocationReason.REFRESH_REUSE,
            },
          });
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
          // Refreshing from a new address is normal (mobile roaming); the
          // latest address is kept so admin session review stays useful.
          ipAddress: context.ipAddress ?? session.ipAddress,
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

        return this.stripSessionId(
          this.issueTokens(customer.id, Role.CUSTOMER, session.id, nextSecret, nextExpiry),
        );
      }

      const admin = await this.prismaService.admin.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true, role: true },
      });

      if (!admin) {
        throw new UnauthorizedException('Admin not found');
      }

      return this.stripSessionId(
        this.issueTokens(admin.id, admin.role, session.id, nextSecret, nextExpiry),
      );
    } catch (error) {
      // Successful refreshes are deliberately NOT audited: at a 15-minute
      // access-token lifetime that would add ~100 rows per active user per day
      // and bury real security signals. `AuthSession.lastUsedAt` already records
      // continued use of a session.
      void this.auditLogService.record({
        action: 'REFRESH_FAILED',
        success: false,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { reason: (error as Error).message || 'Invalid refresh token' },
      });
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async logout(sessionId?: string, user?: SessionActor, context: RequestContext = {}) {
    if (sessionId) await this.revokeSession(sessionId, AuthSessionRevocationReason.LOGOUT);

    if (user) {
      void this.auditLogService.record({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        actorName: user.name,
        action: 'LOGOUT',
        success: true,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: { sessionId: sessionId ?? null },
      });
    }

    return { message: 'Logged out successfully' };
  }

  /**
   * Admin view of authentication sessions. Only non-secret fields are selected —
   * refresh-token hashes never leave the database layer.
   */
  async listSessions(query: { includeRevoked?: boolean; page?: number; pageSize?: number } = {}) {
    const page = query.page && query.page > 0 ? query.page : 1;
    const pageSize = Math.min(query.pageSize && query.pageSize > 0 ? query.pageSize : 25, 100);
    const where = query.includeRevoked ? {} : { revokedAt: null, expiresAt: { gt: new Date() } };

    const [sessions, total] = await Promise.all([
      this.prismaService.authSession.findMany({
        where,
        select: {
          id: true,
          userId: true,
          role: true,
          ipAddress: true,
          userAgent: true,
          lastUsedAt: true,
          expiresAt: true,
          absoluteExpiresAt: true,
          revokedAt: true,
          revocationReason: true,
          createdAt: true,
        },
        orderBy: { lastUsedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prismaService.authSession.count({ where }),
    ]);

    const customerIds = sessions.filter((s) => s.role === Role.CUSTOMER).map((s) => s.userId);
    const adminIds = sessions.filter((s) => s.role !== Role.CUSTOMER).map((s) => s.userId);

    const [customers, admins] = await Promise.all([
      customerIds.length
        ? this.prismaService.customer.findMany({
            where: { id: { in: customerIds } },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve([]),
      adminIds.length
        ? this.prismaService.admin.findMany({
            where: { id: { in: adminIds } },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve([]),
    ]);

    const owners = new Map([...customers, ...admins].map((owner) => [owner.id, owner]));

    return {
      data: sessions.map((session) => ({
        ...session,
        user: owners.get(session.userId) ?? null,
        active: !session.revokedAt && session.expiresAt > new Date(),
      })),
      meta: { total, page, pageSize, pageCount: Math.ceil(total / pageSize) },
    };
  }

  async revokeSessionAsAdmin(sessionId: string, actor: SessionActor, context: RequestContext = {}) {
    const session = await this.prismaService.authSession.findUnique({
      where: { id: sessionId },
      select: { id: true, userId: true, role: true, revokedAt: true },
    });

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.userId === actor.id) {
      throw new ForbiddenException('Use logout to end your own session');
    }

    if (session.revokedAt) {
      return { message: 'Session was already revoked' };
    }

    await this.revokeSession(sessionId, AuthSessionRevocationReason.ADMIN_ACTION);

    void this.auditLogService.record({
      actorId: actor.id,
      actorRole: actor.role,
      actorEmail: actor.email,
      actorName: actor.name,
      action: 'ADMIN_SESSION_REVOKED',
      resourceType: 'auth-session',
      resourceId: sessionId,
      success: true,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { targetUserId: session.userId, targetRole: session.role },
    });

    return { message: 'Session revoked successfully' };
  }

  /**
   * Whether an address is permitted to reach the admin panel.
   *
   * The `Admin` table stays the source of truth for *who* an admin is, so
   * adding or removing one never needs a deployment. `ADMIN_ALLOWLIST` is an
   * optional second gate on top: when set, only the addresses it names may sign
   * in as admin, regardless of what rows exist. That guards against a stale or
   * mistakenly re-added admin row granting access.
   *
   * Unset means "trust the table", which is the behaviour that existed before
   * and keeps a misconfigured deployment from locking every admin out.
   */
  private isAdminEmailAllowed(email: string): boolean {
    const configured = this.configService.get<string>('ADMIN_ALLOWLIST');

    if (!configured?.trim()) {
      return true;
    }

    return configured
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean)
      .includes(email.toLowerCase());
  }

  /**
   * Rejects a sign-in OTP request for an address that has no account able to
   * use it. Registration and checkout deliberately skip this — onboarding a
   * brand-new address is the entire point of those flows.
   */
  private async assertEligibleForOtp(
    email: string,
    purpose: OtpPurpose,
    context: RequestContext,
  ): Promise<void> {
    // Registration onboarding always skips existence checks.
    if (purpose === OtpPurpose.REGISTRATION) {
      return;
    }

    // Administrative access remains strictly gated by allowlist AND Admin database row.
    if (purpose === OtpPurpose.ADMIN_LOGIN) {
      const allowed =
        this.isAdminEmailAllowed(email) &&
        Boolean(await this.prismaService.admin.findUnique({ where: { email }, select: { id: true } }));

      if (allowed) {
        return;
      }
    }

    // Student login: If an account was previously soft-deleted, it cannot sign in.
    // Otherwise, new students are permitted to receive an OTP and will be auto-provisioned
    // upon verifying their OTP in verifyOtpAndLogin().
    if (purpose === OtpPurpose.STUDENT_LOGIN) {
      const customer = await this.prismaService.customer.findFirst({
        where: { email },
        select: { id: true, deletedAt: true },
      });

      if (!customer?.deletedAt) {
        return;
      }
    }

    // Recorded so repeated probing of unknown addresses is visible in the audit
    // trail and counts toward the layered abuse thresholds — the response below
    // confirms whether an address is registered, so enumeration attempts need to
    // be both rate-limited and reviewable.
    void this.auditLogService.record({
      actorEmail: email,
      actorRole: purpose === OtpPurpose.ADMIN_LOGIN ? Role.ADMIN : Role.CUSTOMER,
      action: 'OTP_REQUEST_UNKNOWN_ACCOUNT',
      success: false,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { purpose },
    });

    await this.authAbuseService.recordFailure(this.ip(context), email, {
      userAgent: context.userAgent,
      reason: 'OTP requested for an address with no eligible account',
    });

    if (purpose === OtpPurpose.ADMIN_LOGIN) {
      throw new UnauthorizedException('This email is not authorized for admin access.');
    }

    throw new NotFoundException('No account found with this email address.');
  }

  /**
   * A cooldown response the sign-in screen can render truthfully: the client
   * cannot be trusted to remember a countdown across a refresh, so the server
   * states how long is left. Only elapsed time is disclosed — never the limit,
   * the attempt count, or which protection fired.
   */
  private otpCooldown(until: Date): HttpException {
    return this.retryAfter(until, 'Please wait before requesting another OTP');
  }

  private otpLockout(until: Date): HttpException {
    return this.retryAfter(
      until,
      'Too many invalid attempts. Please wait before trying again.',
    );
  }

  private retryAfter(until: Date, message: string): HttpException {
    const retryAfterSeconds = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000));

    return new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message,
        error: 'Too Many Requests',
        retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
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
      throw this.otpLockout(session.lockedUntil);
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

  /**
   * Exactly one active session per user: every successful sign-in revokes the
   * previous one. Not configurable by design — the limit is a security property
   * of the product, not a tunable.
   */
  private async generateTokens(
    userId: string,
    email: string,
    role: Role,
    name?: string,
    context: RequestContext = {},
  ) {
    const superseded = await this.prismaService.authSession.findMany({
      where: { userId, role, revokedAt: null },
      select: { id: true, ipAddress: true, userAgent: true, createdAt: true },
    });

    if (superseded.length > 0) {
      await this.prismaService.authSession.updateMany({
        where: { userId, role, revokedAt: null },
        data: { revokedAt: new Date(), revocationReason: AuthSessionRevocationReason.NEW_LOGIN },
      });

      for (const previous of superseded) {
        void this.auditLogService.record({
          actorId: userId,
          actorRole: role,
          actorEmail: email,
          actorName: name,
          action: 'SESSION_REVOKED_NEW_LOGIN',
          resourceType: 'auth-session',
          resourceId: previous.id,
          success: true,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: {
            revocationReason: AuthSessionRevocationReason.NEW_LOGIN,
            previousSessionIpAddress: previous.ipAddress,
            previousSessionUserAgent: previous.userAgent,
            previousSessionCreatedAt: previous.createdAt.toISOString(),
          },
        });
      }
    }

    const secret = randomBytes(48).toString('base64url');
    const absoluteExpiresAt = new Date(Date.now() + this.absoluteSessionTtlMs());
    const expiresAt = new Date(Math.min(Date.now() + this.refreshTtlMs(), absoluteExpiresAt.getTime()));
    const session = await this.prismaService.authSession.create({
      data: {
        userId,
        role,
        refreshTokenHash: await bcrypt.hash(secret, 12),
        expiresAt,
        absoluteExpiresAt,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
    });

    void this.auditLogService.record({
      actorId: userId,
      actorRole: role,
      actorEmail: email,
      actorName: name,
      action: 'SESSION_CREATED',
      resourceType: 'auth-session',
      resourceId: session.id,
      success: true,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: {
        expiresAt: expiresAt.toISOString(),
        absoluteExpiresAt: absoluteExpiresAt.toISOString(),
        supersededSessions: superseded.length,
      },
    });

    return this.issueTokens(userId, role, session.id, secret, expiresAt);
  }

  private issueTokens(userId: string, role: Role, sessionId: string, secret: string, refreshExpiry: Date) {
    const accessToken = this.jwtService.sign({ sub: userId, sid: sessionId, role } satisfies JwtPayload, {
      secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '15m'),
    });
    return {
      accessToken,
      refreshToken: `${sessionId}.${secret}`,
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshExpiresAt: refreshExpiry,
      sessionId,
    };
  }

  /** `sessionId` is for audit metadata only — it never goes out over the wire. */
  private stripSessionId<T extends { sessionId: string }>(tokens: T): Omit<T, 'sessionId'> {
    const rest = { ...tokens };
    delete (rest as { sessionId?: string }).sessionId;
    return rest;
  }

  private async onAuthFailure(
    email: string,
    context: RequestContext,
    action: string,
    role: Role,
    error: unknown,
  ) {
    // A 429 is the protection working as designed, not a new failed credential —
    // counting it would let a blocked caller inflate their own lockout.
    const status = error instanceof HttpException ? error.getStatus() : undefined;
    if (status !== HttpStatus.TOO_MANY_REQUESTS) {
      await this.authAbuseService.recordFailure(this.ip(context), email, {
        userAgent: context.userAgent,
        reason: (error as Error).message,
      });
    }

    void this.auditLogService.record({
      actorEmail: email,
      actorRole: role,
      action,
      success: false,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      metadata: { reason: (error as Error).message },
    });
  }

  private ip(context: RequestContext): string {
    return context.ipAddress ?? 'unknown';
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
