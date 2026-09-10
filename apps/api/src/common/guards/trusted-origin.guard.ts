import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

/**
 * Origin allow-listing for the cookie-authenticated refresh endpoint.
 *
 * `POST /api/auth/refresh` is the only route in the API that authenticates from
 * a cookie rather than a bearer token, so it is the only route with any CSRF
 * surface at all. It is already protected by `SameSite=Strict` (the browser will
 * not attach the cookie to a cross-site request), by the cookie's `/api/auth/refresh`
 * path scope, and by CORS preventing an attacker from reading the response.
 *
 * This guard is the cheap second layer rather than a parallel CSRF-token system:
 * a token scheme would duplicate protection that already works, and add state to
 * an otherwise stateless flow. Requests with no Origin/Referer (same-origin
 * navigations, native clients, server-to-server) are allowed through — the
 * cookie rules still govern them.
 */
@Injectable()
export class TrustedOriginGuard implements CanActivate {
  private readonly logger = new Logger(TrustedOriginGuard.name);
  private readonly allowedOrigins: string[];

  constructor(configService: ConfigService) {
    const configured =
      configService.get<string>('CORS_ORIGIN') ??
      (configService.get<string>('NODE_ENV') === 'production' ? '' : 'http://localhost:3000');

    this.allowedOrigins = configured
      .split(',')
      .map((origin) => origin.trim().replace(/\/$/, '').toLowerCase())
      .filter(Boolean);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const origin = this.resolveOrigin(request);

    if (!origin) {
      return true;
    }

    if (this.allowedOrigins.includes(origin)) {
      return true;
    }

    this.logger.warn(`Rejected cookie-authenticated request from untrusted origin: ${origin}`);
    throw new ForbiddenException('Request origin is not allowed');
  }

  private resolveOrigin(request: Request): string | null {
    const origin = request.headers.origin;
    if (typeof origin === 'string' && origin.length > 0 && origin !== 'null') {
      return origin.replace(/\/$/, '').toLowerCase();
    }

    const referer = request.headers.referer;
    if (typeof referer === 'string' && referer.length > 0) {
      try {
        return new URL(referer).origin.toLowerCase();
      } catch {
        return null;
      }
    }

    return null;
  }
}
