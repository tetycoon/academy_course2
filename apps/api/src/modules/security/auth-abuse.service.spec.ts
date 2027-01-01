import { HttpException, HttpStatus } from '@nestjs/common';
import { RedisService } from '../../common/redis/redis.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { BlockedIpsService } from './blocked-ips.service';
import {
  ACCOUNT_FAILURE_THRESHOLD,
  AuthAbuseService,
  IP_ACCOUNT_FAILURE_THRESHOLD,
  IP_BLOCK_DURATIONS_MS,
  IP_DISTINCT_ACCOUNT_THRESHOLD,
  IP_TOTAL_FAILURE_THRESHOLD,
} from './auth-abuse.service';

/**
 * Minimal in-memory stand-in for the Redis commands AuthAbuseService uses, so
 * the layered thresholds are exercised for real rather than through mocked
 * return values that could drift from the implementation.
 */
class FakeRedis {
  private values = new Map<string, number>();
  private sets = new Map<string, Set<string>>();
  private expiries = new Map<string, number>();

  async incr(key: string) {
    const next = (this.values.get(key) ?? 0) + 1;
    this.values.set(key, next);
    return next;
  }

  async pexpire(key: string, ms: number) {
    this.expiries.set(key, Date.now() + ms);
    return 1;
  }

  async pttl(key: string) {
    const expiry = this.expiries.get(key);
    if (expiry === undefined) return this.values.has(key) || this.sets.has(key) ? -1 : -2;
    const remaining = expiry - Date.now();
    return remaining > 0 ? remaining : -2;
  }

  async sadd(key: string, member: string) {
    const set = this.sets.get(key) ?? new Set<string>();
    const existed = set.has(member);
    set.add(member);
    this.sets.set(key, set);
    return existed ? 0 : 1;
  }

  async scard(key: string) {
    return this.sets.get(key)?.size ?? 0;
  }

  async set(key: string, _value: string, _mode: string, ms: number) {
    this.values.set(key, 1);
    this.expiries.set(key, Date.now() + ms);
    return 'OK';
  }

  async del(...keys: string[]) {
    let removed = 0;
    for (const key of keys) {
      if (this.values.delete(key)) removed += 1;
      this.sets.delete(key);
      this.expiries.delete(key);
    }
    return removed;
  }

  multi() {
    const queued: Array<() => Promise<unknown>> = [];
    const chain = {
      incr: (key: string) => (queued.push(() => this.incr(key)), chain),
      pexpire: (key: string, ms: number) => (queued.push(() => this.pexpire(key, ms)), chain),
      sadd: (key: string, member: string) => (queued.push(() => this.sadd(key, member)), chain),
      scard: (key: string) => (queued.push(() => this.scard(key)), chain),
      exec: async () => {
        const results: Array<[null, unknown]> = [];
        for (const command of queued) {
          results.push([null, await command()]);
        }
        return results;
      },
    };
    return chain;
  }
}

describe('AuthAbuseService', () => {
  let service: AuthAbuseService;
  let fakeRedis: FakeRedis;
  let blockedIps: jest.Mocked<Pick<BlockedIpsService, 'findActive' | 'blockAutomatically'>>;
  let auditLog: { record: jest.Mock };
  let redisAvailable: boolean;

  beforeEach(() => {
    fakeRedis = new FakeRedis();
    redisAvailable = true;

    const redisService = {
      isAvailable: () => redisAvailable,
      client: fakeRedis,
      safe: async <T>(operation: (client: unknown) => Promise<T>, fallback: T) => {
        if (!redisAvailable) return fallback;
        return operation(fakeRedis);
      },
    } as unknown as RedisService;

    blockedIps = {
      findActive: jest.fn().mockResolvedValue(null),
      blockAutomatically: jest.fn().mockResolvedValue(undefined),
    };

    auditLog = { record: jest.fn().mockResolvedValue(undefined) };

    service = new AuthAbuseService(
      redisService,
      blockedIps as unknown as BlockedIpsService,
      auditLog as unknown as AuditLogService,
    );
  });

  const failTimes = async (times: number, ip: string, account: string) => {
    for (let i = 0; i < times; i += 1) {
      await service.recordFailure(ip, account);
    }
  };

  describe('shared public IP safety', () => {
    /**
     * The requirement this whole design exists to satisfy: an office, NAT or VPN
     * exit where hundreds of unrelated people share one public address, and one
     * of them keeps failing sign-in.
     */
    it('protects only the failing account and never blocks the shared address', async () => {
      const sharedIp = '203.0.113.10';

      // 99 colleagues sign in successfully from the same address.
      for (let i = 1; i <= 99; i += 1) {
        await service.recordSuccess(sharedIp, `colleague${i}@example.com`);
      }

      // One person fails far past every account threshold.
      await failTimes(40, sharedIp, 'forgetful@example.com');

      expect(blockedIps.blockAutomatically).not.toHaveBeenCalled();
      expect(await service.isAccountProtected('forgetful@example.com')).toBe(true);
      expect(await service.isAccountProtected('colleague1@example.com')).toBe(false);

      // Colleagues can still authenticate from that address.
      await expect(service.assertAllowed(sharedIp, 'colleague1@example.com')).resolves.toBeUndefined();
    });

    it('rejects the protected account with a 429 that does not name the protection', async () => {
      const sharedIp = '203.0.113.11';
      await failTimes(IP_ACCOUNT_FAILURE_THRESHOLD, sharedIp, 'target@example.com');

      await expect(service.assertAllowed(sharedIp, 'target@example.com')).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      const error = await service
        .assertAllowed(sharedIp, 'target@example.com')
        .catch((caught: HttpException) => caught);
      expect((error as HttpException).message).toBe('Too many attempts. Please try again later.');
    });
  });

  describe('layer A — IP + account', () => {
    it('protects the account once one address repeatedly fails against it', async () => {
      await failTimes(IP_ACCOUNT_FAILURE_THRESHOLD - 1, '198.51.100.1', 'user@example.com');
      expect(await service.isAccountProtected('user@example.com')).toBe(false);

      await service.recordFailure('198.51.100.1', 'user@example.com');
      expect(await service.isAccountProtected('user@example.com')).toBe(true);

      const event = auditLog.record.mock.calls.find(
        ([entry]) => entry.action === 'ACCOUNT_PROTECTION_ENGAGED',
      );
      expect(event?.[0].metadata.trigger).toBe('REPEATED_FAILURES_FROM_ONE_ADDRESS');
      expect(blockedIps.blockAutomatically).not.toHaveBeenCalled();
    });
  });

  describe('layer B — account across rotating addresses', () => {
    it('still protects the account when the attacker changes IP every attempt', async () => {
      for (let i = 0; i < ACCOUNT_FAILURE_THRESHOLD; i += 1) {
        await service.recordFailure(`198.51.100.${i + 1}`, 'victim@example.com');
      }

      expect(await service.isAccountProtected('victim@example.com')).toBe(true);
      // Each address only failed once, so no address is anywhere near suspicion.
      expect(blockedIps.blockAutomatically).not.toHaveBeenCalled();
    });
  });

  describe('layer C — IP behaviour across many accounts', () => {
    it('temporarily blocks an address spraying many distinct accounts', async () => {
      const attackerIp = '198.51.100.200';

      for (let account = 0; account < IP_DISTINCT_ACCOUNT_THRESHOLD; account += 1) {
        for (let attempt = 0; attempt < IP_TOTAL_FAILURE_THRESHOLD / IP_DISTINCT_ACCOUNT_THRESHOLD; attempt += 1) {
          await service.recordFailure(attackerIp, `victim${account}@example.com`);
        }
      }

      expect(blockedIps.blockAutomatically).toHaveBeenCalledWith(
        attackerIp,
        expect.stringContaining('Credential-stuffing pattern'),
        IP_BLOCK_DURATIONS_MS[0],
      );

      const event = auditLog.record.mock.calls.find(
        ([entry]) => entry.action === 'IP_AUTH_BLOCK_ENGAGED',
      );
      expect(event?.[0].metadata.permanent).toBe(false);
      expect(event?.[0].metadata.scope).toBe('AUTHENTICATION_ENDPOINTS_ONLY');
    });

    it('escalates repeat offenders through bounded durations and never to permanent', async () => {
      const attackerIp = '198.51.100.201';
      const spray = async (round: number) => {
        for (let account = 0; account < IP_DISTINCT_ACCOUNT_THRESHOLD; account += 1) {
          for (let attempt = 0; attempt < 3; attempt += 1) {
            await service.recordFailure(attackerIp, `r${round}-victim${account}@example.com`);
          }
        }
      };

      await spray(1);
      blockedIps.findActive.mockResolvedValue({
        reason: 'existing',
        automatic: true,
        expiresAt: new Date(Date.now() + 60_000),
      });
      await spray(2);

      const durations = blockedIps.blockAutomatically.mock.calls.map((call) => call[2]);
      expect(durations[0]).toBe(IP_BLOCK_DURATIONS_MS[0]);
      expect(durations[durations.length - 1]).toBeGreaterThanOrEqual(IP_BLOCK_DURATIONS_MS[0]);
      expect(Math.max(...durations)).toBeLessThanOrEqual(
        IP_BLOCK_DURATIONS_MS[IP_BLOCK_DURATIONS_MS.length - 1],
      );
      expect(durations.every((duration) => duration > 0 && Number.isFinite(duration))).toBe(true);
    });
  });

  describe('successful authentication', () => {
    it('clears account counters but keeps the address reputation', async () => {
      const ip = '198.51.100.50';
      await failTimes(3, ip, 'user@example.com');
      await service.recordSuccess(ip, 'user@example.com');

      // The account starts clean again...
      await failTimes(IP_ACCOUNT_FAILURE_THRESHOLD - 1, ip, 'user@example.com');
      expect(await service.isAccountProtected('user@example.com')).toBe(false);

      // ...but the address's own failure history was not wiped, so an attacker
      // cannot launder their reputation with one valid sign-in.
      await service.recordFailure(ip, 'user@example.com');
      expect(await service.isAccountProtected('user@example.com')).toBe(true);
    });
  });

  describe('blocked addresses', () => {
    it('refuses authentication while a block is active', async () => {
      blockedIps.findActive.mockResolvedValue({
        reason: 'manual',
        automatic: false,
        expiresAt: null,
      });

      await expect(service.assertAllowed('198.51.100.9', 'user@example.com')).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });
    });
  });

  describe('degraded mode', () => {
    it('does not lock users out when the counter store is unavailable', async () => {
      redisAvailable = false;

      await failTimes(50, '198.51.100.60', 'user@example.com');

      await expect(service.assertAllowed('198.51.100.60', 'user@example.com')).resolves.toBeUndefined();
      expect(blockedIps.blockAutomatically).not.toHaveBeenCalled();
    });
  });
});
