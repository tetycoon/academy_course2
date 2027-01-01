import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface RequestClientInfo {
  ipAddress: string;
  userAgent?: string;
}

/**
 * `TRUST_PROXY` must be enabled only when the API genuinely sits behind a
 * reverse proxy we control (the single Nginx hop in
 * `infrastructure/nginx/nginx.conf`). Parsed here and in `main.ts` through the
 * same helper so the Express `trust proxy` setting and this extractor can never
 * disagree — a mismatch is what makes forwarded headers spoofable.
 */
export function isTrustProxyEnabled(value?: string): boolean {
  return value === '1' || value === 'true';
}

const MAX_STORED_LENGTH = 255;

export interface IpCarryingRequest {
  ip?: string;
  ips?: string[];
  socket?: { remoteAddress?: string };
  headers?: Record<string, unknown>;
}

/**
 * The single authoritative client-IP extractor for the whole API.
 *
 * Nothing else may read `X-Forwarded-For`, `req.ip` or `socket.remoteAddress`
 * directly: rate limiting, abuse detection, audit logging and session records
 * all have to agree on who the caller is, or an attacker can be throttled under
 * one identity while being audited under another.
 */
@Injectable()
export class RequestClientInfoService {
  private readonly logger = new Logger(RequestClientInfoService.name);
  private readonly trustProxy: boolean;

  constructor(configService: ConfigService) {
    this.trustProxy = isTrustProxyEnabled(configService.get<string>('TRUST_PROXY'));

    if (!this.trustProxy && configService.get<string>('NODE_ENV') === 'production') {
      this.logger.warn(
        'TRUST_PROXY is not enabled in production. If this API is served through Nginx, ' +
          'every request will be attributed to the proxy address — rate limiting and audit ' +
          'IPs will be wrong. Set TRUST_PROXY=1 when (and only when) a trusted proxy fronts the API.',
      );
    }
  }

  ipAddress(request: IpCarryingRequest): string {
    // With `trust proxy` enabled, Express (via proxy-addr) walks the chain
    // [socket, ...X-Forwarded-For reversed] from the transport inwards and stops
    // at the first address the configured hop count does not vouch for. That
    // value is `req.ip`, and it is the only one an attacker cannot choose.
    //
    // `req.ips[0]` is deliberately NOT used: it is the LEFT-most entry of the
    // header, so a client that sends its own `X-Forwarded-For: 1.2.3.4` lands
    // there verbatim once Nginx appends the real address behind it. The stock
    // ThrottlerGuard keys on `req.ips[0]`, which is exactly how IP-based limits
    // get bypassed behind a proxy.
    if (this.trustProxy) {
      return this.normalize(request.ip ?? request.socket?.remoteAddress);
    }

    // No trusted proxy: `X-Forwarded-For` is attacker-controlled and is ignored
    // outright, so a client cannot spoof its way into a different rate-limit
    // bucket. Read the transport address directly rather than `req.ip`, which
    // would silently start honouring headers if `trust proxy` were ever set
    // somewhere else.
    return this.normalize(request.socket?.remoteAddress ?? request.ip);
  }

  userAgent(request: IpCarryingRequest): string | undefined {
    const raw = request.headers?.['user-agent'];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return undefined;
    }
    return raw.trim().slice(0, MAX_STORED_LENGTH);
  }

  info(request: IpCarryingRequest): RequestClientInfo {
    return {
      ipAddress: this.ipAddress(request),
      userAgent: this.userAgent(request),
    };
  }

  private normalize(value?: string): string {
    if (!value) {
      return 'unknown';
    }

    let ip = value.trim().toLowerCase();

    // Node reports IPv4 clients on a dual-stack socket as `::ffff:203.0.113.4`.
    // Normalising keeps one bucket per client instead of two.
    if (ip.startsWith('::ffff:')) {
      ip = ip.slice('::ffff:'.length);
    }

    return ip.slice(0, 45) || 'unknown';
  }
}
