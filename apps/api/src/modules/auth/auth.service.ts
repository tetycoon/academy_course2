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
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SendOtpDto, VerifyOtpDto } from './dto/otp.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './strategies/jwt.strategy';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_VERIFY_ATTEMPTS = 3;
export const OTP_LOCK_MS = 5 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prismaService: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private notificationsService: NotificationsService,
  ) {}

  async sendOtp(dto: SendOtpDto) {
    const email = dto.email.toLowerCase().trim();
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

    if (this.configService.get<string>('NODE_ENV') !== 'production') {
      this.logger.log(`[DEV] OTP for ${email}: ${otp}`);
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

  async verifyOtpAndLogin(dto: VerifyOtpDto) {
    const email = dto.email.toLowerCase().trim();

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
  }

  async adminLogin(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();

    const admin = await this.prismaService.admin.findUnique({
      where: { email },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, admin.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.generateTokens(admin.id, admin.email, admin.role);

    await this.prismaService.admin.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    this.logger.log(`Admin logged in: ${admin.email}`);

    return {
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      },
      ...tokens,
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'refresh-secret-key',
        ),
      });

      if (payload.role === Role.CUSTOMER) {
        const customer = await this.prismaService.customer.findFirst({
          where: { id: payload.sub, deletedAt: null },
          select: { id: true, email: true },
        });

        if (!customer) {
          throw new UnauthorizedException('Customer not found');
        }

        return this.generateTokens(customer.id, customer.email, Role.CUSTOMER);
      }

      const admin = await this.prismaService.admin.findUnique({
        where: { id: payload.sub },
        select: { id: true, email: true, role: true },
      });

      if (!admin) {
        throw new UnauthorizedException('Admin not found');
      }

      return this.generateTokens(admin.id, admin.email, admin.role);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  logout() {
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

  private async generateTokens(adminId: string, email: string, role: Role) {
    const payload: JwtPayload = { sub: adminId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>('JWT_SECRET', 'super-secret-key'),
        expiresIn: this.configService.get<string>('JWT_EXPIRES_IN', '15m'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.get<string>(
          'JWT_REFRESH_SECRET',
          'refresh-secret-key',
        ),
        expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
      }),
    ]);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
    };
  }

  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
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
