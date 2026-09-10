import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ThrottlerGuard,
  ThrottlerModuleOptions,
  ThrottlerStorage,
  ThrottlerLimitDetail,
} from '@nestjs/throttler';
import {
  IpCarryingRequest,
  RequestClientInfoService,
} from '../services/request-client-info.service';

/**
 * Rate limiting keyed by the one authoritative client address.
 *
 * The stock guard reads `req.ips[0] ?? req.ip`, which silently collapses every
 * caller into a single bucket whenever `trust proxy` is not configured — behind
 * Nginx that means one global limit for the entire internet. Routing the key
 * through `RequestClientInfoService` keeps rate limiting, abuse detection and
 * audit logging on exactly the same identity, and keeps forwarded headers
 * untrusted unless a trusted proxy is actually configured.
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  constructor(
    options: ThrottlerModuleOptions,
    storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly requestClientInfoService: RequestClientInfoService,
  ) {
    super(options, storageService, reflector);
  }

  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    return this.requestClientInfoService.ipAddress(req as IpCarryingRequest);
  }

  /**
   * Rate-limit responses must not describe the protection that fired: no limit,
   * no window, no remaining-attempt count, no indication of which layer tripped.
   */
  protected async getErrorMessage(
    _context: ExecutionContext,
    _throttlerLimitDetail: ThrottlerLimitDetail,
  ): Promise<string> {
    return 'Too many requests. Please try again later.';
  }
}
