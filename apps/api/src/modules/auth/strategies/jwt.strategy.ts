import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { AuthSessionRevocationReason, Role } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  sid: string;
  role: Role;
}

/** A session ends after this long with no activity at all. */
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * How stale `lastUsedAt` may get before it is written again.
 *
 * Recording activity on every single request would mean a database write per
 * request — including the progress ping a video player sends every few seconds.
 * Writing at most once a minute keeps the idle check accurate to well within
 * the 30-minute window while leaving request handling read-only almost always.
 */
const ACTIVITY_WRITE_INTERVAL_MS = 60 * 1000;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private configService: ConfigService,
    private prismaService: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload) {
    const authSession = await this.prismaService.authSession.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        role: payload.role,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: { id: true, lastUsedAt: true },
    });

    if (!authSession) {
      throw new UnauthorizedException('Invalid or expired token');
    }

    await this.enforceIdleTimeout(authSession);

    return this.resolveUser(payload);
  }

  /**
   * Ends a session that has gone quiet for 30 minutes, and otherwise records
   * that it is still in use.
   *
   * Enforced here, on every authenticated request, rather than in the browser:
   * a student who leaves the tab open, reopens it, or calls the API directly is
   * subject to the same rule. "Activity" means any authenticated request — which
   * is why watching a long video keeps the session alive on its own, since the
   * player saves progress as it plays.
   */
  private async enforceIdleTimeout(session: { id: string; lastUsedAt: Date }) {
    const idleFor = Date.now() - session.lastUsedAt.getTime();

    if (idleFor > IDLE_TIMEOUT_MS) {
      await this.prismaService.authSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: {
          revokedAt: new Date(),
          revocationReason: AuthSessionRevocationReason.EXPIRED,
        },
      });

      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    if (idleFor >= ACTIVITY_WRITE_INTERVAL_MS) {
      await this.prismaService.authSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { lastUsedAt: new Date() },
      });
    }
  }

  private async resolveUser(payload: JwtPayload) {
    if (payload.role === Role.CUSTOMER) {
      const customer = await this.prismaService.customer.findFirst({
        where: { id: payload.sub, deletedAt: null },
        select: {
          id: true,
          name: true,
          email: true,
          mobile: true,
          city: true,
          state: true,
          lastLoginAt: true,
        },
      });

      if (!customer) {
        throw new UnauthorizedException('Customer not found');
      }

      return { ...customer, role: Role.CUSTOMER, sessionId: payload.sid };
    }

    const admin = await this.prismaService.admin.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    if (!admin) {
      throw new UnauthorizedException('Admin not found');
    }

    return { ...admin, sessionId: payload.sid };
  }
}
