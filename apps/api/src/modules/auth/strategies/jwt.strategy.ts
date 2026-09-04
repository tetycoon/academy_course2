import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  sid: string;
  role: Role;
}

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
      select: { id: true },
    });

    if (!authSession) {
      throw new UnauthorizedException('Invalid or expired token');
    }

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
