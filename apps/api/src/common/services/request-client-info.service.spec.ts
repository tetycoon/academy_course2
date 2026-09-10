import { ConfigService } from '@nestjs/config';
import {
  RequestClientInfoService,
  isTrustProxyEnabled,
} from './request-client-info.service';

function buildService(env: Record<string, string | undefined>) {
  const configService = {
    get: (key: string) => env[key],
  } as unknown as ConfigService;
  return new RequestClientInfoService(configService);
}

/**
 * Mirrors what Express produces behind one Nginx hop when the CLIENT supplies a
 * forged `X-Forwarded-For: 1.2.3.4` and Nginx appends the real peer address:
 *
 *   header  -> "1.2.3.4, 203.0.113.9"
 *   req.ip  -> "203.0.113.9"            (first address the hop count vouches for)
 *   req.ips -> ["1.2.3.4", "203.0.113.9"]  <- ips[0] is the FORGED value
 *
 * `req.ips` is populated only when `trust proxy` is enabled; with it disabled
 * Express leaves the array empty regardless of what headers arrive.
 */
const trustedProxyRequest = {
  ips: ['1.2.3.4', '203.0.113.9'],
  ip: '203.0.113.9',
  socket: { remoteAddress: '172.18.0.5' },
  headers: { 'user-agent': 'Mozilla/5.0', 'x-forwarded-for': '1.2.3.4, 203.0.113.9' },
};

const untrustedRequest = {
  ips: [] as string[],
  ip: '172.18.0.5',
  socket: { remoteAddress: '172.18.0.5' },
  headers: {
    'user-agent': 'Mozilla/5.0',
    'x-forwarded-for': '1.2.3.4',
  },
};

describe('isTrustProxyEnabled', () => {
  it('accepts only explicit opt-in values', () => {
    expect(isTrustProxyEnabled('1')).toBe(true);
    expect(isTrustProxyEnabled('true')).toBe(true);
    expect(isTrustProxyEnabled('yes')).toBe(false);
    expect(isTrustProxyEnabled('0')).toBe(false);
    expect(isTrustProxyEnabled(undefined)).toBe(false);
  });
});

describe('RequestClientInfoService', () => {
  describe('with TRUST_PROXY enabled', () => {
    it('uses the first address the trusted hop count vouches for', () => {
      const service = buildService({ TRUST_PROXY: '1' });
      expect(service.ipAddress(trustedProxyRequest)).toBe('203.0.113.9');
    });

    it('cannot be spoofed by a client-supplied X-Forwarded-For entry', () => {
      const service = buildService({ TRUST_PROXY: '1' });
      // The forged value sits at req.ips[0]; keying rate limits on it would let
      // an attacker pick a fresh bucket per request.
      expect(service.ipAddress(trustedProxyRequest)).not.toBe('1.2.3.4');
      expect(service.ipAddress(trustedProxyRequest)).not.toBe(trustedProxyRequest.ips[0]);
    });

    it('falls back to the transport address when no forwarded chain is present', () => {
      const service = buildService({ TRUST_PROXY: 'true' });
      expect(
        service.ipAddress({ ips: [], ip: '198.51.100.7', socket: { remoteAddress: '198.51.100.7' } }),
      ).toBe('198.51.100.7');
    });
  });

  describe('with TRUST_PROXY disabled', () => {
    it('ignores X-Forwarded-For so a client cannot spoof its rate-limit identity', () => {
      const service = buildService({ TRUST_PROXY: undefined });
      expect(service.ipAddress(untrustedRequest)).toBe('172.18.0.5');
      expect(service.ipAddress(untrustedRequest)).not.toBe('1.2.3.4');
    });

    it('ignores a forwarded chain even if one was somehow populated', () => {
      const service = buildService({ TRUST_PROXY: '0' });
      expect(service.ipAddress(trustedProxyRequest)).toBe('172.18.0.5');
    });

    it('reads the transport address rather than req.ip', () => {
      const service = buildService({ TRUST_PROXY: undefined });
      // If `trust proxy` were ever enabled elsewhere, req.ip would start
      // honouring headers; the transport address never does.
      expect(
        service.ipAddress({ ip: '1.2.3.4', socket: { remoteAddress: '172.18.0.5' }, ips: [] }),
      ).toBe('172.18.0.5');
    });
  });

  it('normalises IPv4-mapped IPv6 addresses to a single bucket', () => {
    const service = buildService({ TRUST_PROXY: '1' });
    expect(
      service.ipAddress({ ips: ['::ffff:203.0.113.9'], socket: { remoteAddress: '::ffff:203.0.113.9' } }),
    ).toBe('203.0.113.9');
  });

  it('never returns an empty identity', () => {
    const service = buildService({});
    expect(service.ipAddress({})).toBe('unknown');
  });

  it('trims and bounds the stored user agent', () => {
    const service = buildService({});
    const long = 'a'.repeat(400);
    expect(service.userAgent({ headers: { 'user-agent': long } })).toHaveLength(255);
    expect(service.userAgent({ headers: {} })).toBeUndefined();
    expect(service.userAgent({ headers: { 'user-agent': '   ' } })).toBeUndefined();
  });
});
