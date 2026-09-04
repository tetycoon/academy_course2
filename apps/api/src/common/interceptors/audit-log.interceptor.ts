import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { SKIP_AUDIT_KEY } from '../decorators/skip-audit.decorator';
import { AuditLogService } from '../../modules/audit-log/audit-log.service';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Automatically records every authenticated, state-changing request as an
 * audit-log entry — covering all admin and student "actions" without needing
 * to hand-instrument each of the 20+ feature modules individually. Requests
 * with no authenticated user (login, OTP, refresh, public endpoints) are left
 * to explicit calls in AuthService, since there's no actor to attribute them
 * to at the point this interceptor runs.
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogService: AuditLogService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_AUDIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const ctx = context.switchToHttp();
    const request = ctx.getRequest();
    const { method, user, params } = request;
    // Never record query strings: protected local-media links carry a
    // short-lived authorization token in their query parameter.
    const path: string = request.path ?? String(request.url ?? '').split('?')[0];

    if (skip || !user || !MUTATING_METHODS.has(method)) {
      return next.handle();
    }

    const segments = path.split('/').filter(Boolean);
    const resourceType = (segments[0] === 'api' ? segments[1] : segments[0]) ?? null;
    const resourceId = params?.id ?? null;
    const ipAddress = request.ip ?? request.socket?.remoteAddress ?? null;
    const userAgent = request.headers?.['user-agent'] ?? null;

    const recordEntry = (statusCode: number, success: boolean) =>
      this.auditLogService.record({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        actorName: user.name,
        action: `${method} ${resourceType ?? path}`,
        method,
        path,
        resourceType,
        resourceId,
        statusCode,
        success,
        ipAddress,
        userAgent,
      });

    return next.handle().pipe(
      tap(() => {
        const response = ctx.getResponse();
        recordEntry(response.statusCode, true);
      }),
      catchError((error) => {
        const statusCode =
          typeof error?.getStatus === 'function' ? error.getStatus() : (error?.status ?? 500);
        recordEntry(statusCode, false);
        return throwError(() => error);
      }),
    );
  }
}
