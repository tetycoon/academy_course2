import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../common/redis/redis.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { BlockedIpsService } from './blocked-ips.service';

/** Failures for one account from one address before that account is protected. */
export const IP_ACCOUNT_FAILURE_THRESHOLD = 5;
/** Failures for one account from any address before that account is protected. */
export const ACCOUNT_FAILURE_THRESHOLD = 10;
/**
 * Distinct accounts that must fail from a single address before the address
 * itself is considered hostile. Deliberately greater than one: a single account
 * failing repeatedly — however many times — can never block a shared IP.
 */
export const IP_DISTINCT_ACCOUNT_THRESHOLD = 5;
/** Total failures required alongside the distinct-account signal. */
export const IP_TOTAL_FAILURE_THRESHOLD = 15;

export const FAILURE_WINDOW_MS = 15 * 60 * 1000;
export const ACCOUNT_FAILURE_WINDOW_MS = 30 * 60 * 1000;
export const ACCOUNT_PROTECTION_MS = 15 * 60 * 1000;
export const IP_STRIKE_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Escalating, always-temporary IP block durations. There is no permanent tier:
 * an automatic ban that never expires would eventually strand legitimate users
 * behind a recycled or shared address.
 */
export const IP_BLOCK_DURATIONS_MS = [15 * 60 * 1000, 60 * 60 * 1000, 6 * 60 * 60 * 1000];

const KEY_PREFIX = 'authabuse';

/**
 * Layered authentication-abuse protection: **IP + account → account → IP behaviour**.
 *
 * The layering exists to avoid the naive "N failures from an IP blocks the IP"
 * rule, which is unsafe in practice: office Wi-Fi, NAT, VPN exits and corporate
 * gateways routinely put hundreds of unrelated users behind one public address.
 * If 100 employees share an IP and one of them keeps mistyping their sign-in,
 * only that one account is protected — the address is untouched.
 *
 * An address is blocked only on evidence of behaviour no single confused user
 * produces: many *distinct* accounts failing from it inside a short window
 * (credential stuffing / password spraying). Even then the block is temporary,
 * auto-expiring, escalates only on repetition, and applies to the authentication
 * endpoints alone — never to the rest of the application.
 *
 * Counters live in Redis. If Redis is unavailable this degrades to "no signal"
 * rather than failing closed: a counter store outage must not lock every user
 * out of the platform. The DB-backed IP block check keeps working regardless.
 */
@Injectable()
export class AuthAbuseService {
  private readonly logger = new Logger(AuthAbuseService.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly blockedIpsService: BlockedIpsService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Called before an authentication attempt is evaluated. Throws a deliberately
   * uniform 429 so the response never reveals which layer fired, whether the
   * account exists, or how many attempts remain.
   */
  async assertAllowed(ipAddress: string, accountKey?: string): Promise<void> {
    const block = await this.blockedIpsService.findActive(ipAddress);
    if (block) {
      throw this.tooManyAttempts();
    }

    if (accountKey && (await this.isAccountProtected(accountKey))) {
      throw this.tooManyAttempts();
    }
  }

  async isAccountProtected(accountKey: string): Promise<boolean> {
    const ttl = await this.redisService.safe(
      (client) => client.pttl(this.accountLockKey(accountKey)),
      -2,
      'account protection lookup',
    );
    return ttl > 0;
  }

  /**
   * Records a failed authentication attempt across all three layers and applies
   * whatever protection the evidence justifies.
   */
  async recordFailure(
    ipAddress: string,
    accountKey: string,
    context: { userAgent?: string; reason?: string } = {},
  ): Promise<void> {
    const account = this.normalizeAccount(accountKey);

    const counters = await this.redisService.safe(
      async (client) => {
        const results = await client
          .multi()
          .incr(this.ipAccountKey(ipAddress, account))
          .pexpire(this.ipAccountKey(ipAddress, account), FAILURE_WINDOW_MS)
          .incr(this.accountKey(account))
          .pexpire(this.accountKey(account), ACCOUNT_FAILURE_WINDOW_MS)
          .incr(this.ipTotalKey(ipAddress))
          .pexpire(this.ipTotalKey(ipAddress), FAILURE_WINDOW_MS)
          .sadd(this.ipAccountsKey(ipAddress), account)
          .pexpire(this.ipAccountsKey(ipAddress), FAILURE_WINDOW_MS)
          .scard(this.ipAccountsKey(ipAddress))
          .exec();

        const value = (index: number) => Number(results?.[index]?.[1] ?? 0);
        return {
          ipAccountFailures: value(0),
          accountFailures: value(2),
          ipTotalFailures: value(4),
          ipDistinctAccounts: value(8),
        };
      },
      null,
      'abuse counter increment',
    );

    if (!counters) {
      // No Redis: the per-account OTP lock in AuthService still applies, and the
      // request-level rate limiter still applies. Record the gap and move on.
      this.logger.warn('Authentication failure not counted — abuse tracking store unavailable');
      return;
    }

    // Layer A + B — protect the ACCOUNT, never the address it came from.
    if (
      counters.ipAccountFailures >= IP_ACCOUNT_FAILURE_THRESHOLD ||
      counters.accountFailures >= ACCOUNT_FAILURE_THRESHOLD
    ) {
      await this.protectAccount(account, ipAddress, {
        ...context,
        trigger:
          counters.accountFailures >= ACCOUNT_FAILURE_THRESHOLD
            ? 'ACCOUNT_FAILURES_ACROSS_ADDRESSES'
            : 'REPEATED_FAILURES_FROM_ONE_ADDRESS',
        ipAccountFailures: counters.ipAccountFailures,
        accountFailures: counters.accountFailures,
      });
    }

    // Layer C — credential stuffing / password spraying. Requires BOTH a spread
    // across distinct accounts AND sustained volume, so one user failing many
    // times on their own account can never reach it.
    if (
      counters.ipDistinctAccounts >= IP_DISTINCT_ACCOUNT_THRESHOLD &&
      counters.ipTotalFailures >= IP_TOTAL_FAILURE_THRESHOLD
    ) {
      await this.blockAddress(ipAddress, {
        ...context,
        distinctAccounts: counters.ipDistinctAccounts,
        totalFailures: counters.ipTotalFailures,
      });
    }
  }

  /**
   * Clears the account-scoped counters after a genuine sign-in.
   *
   * The IP-behaviour counters are intentionally NOT cleared: an attacker who
   * owns one valid account could otherwise wipe their address reputation
   * between spraying runs. Those counters simply age out of their window.
   */
  async recordSuccess(ipAddress: string, accountKey: string): Promise<void> {
    const account = this.normalizeAccount(accountKey);
    await this.redisService.safe(
      (client) =>
        client.del(
          this.ipAccountKey(ipAddress, account),
          this.accountKey(account),
          this.accountLockKey(account),
        ),
      0,
      'abuse counter reset',
    );
  }

  private async protectAccount(
    account: string,
    ipAddress: string,
    metadata: Record<string, unknown>,
  ): Promise<void> {
    const alreadyProtected = await this.isAccountProtected(account);

    await this.redisService.safe(
      (client) => client.set(this.accountLockKey(account), '1', 'PX', ACCOUNT_PROTECTION_MS),
      null,
      'account protection write',
    );

    if (alreadyProtected) {
      return;
    }

    this.logger.warn(`Temporary account protection engaged for ${account}`);

    void this.auditLogService.record({
      actorEmail: account,
      action: 'ACCOUNT_PROTECTION_ENGAGED',
      success: false,
      ipAddress,
      userAgent: metadata.userAgent as string | undefined,
      metadata: {
        ...metadata,
        protectionMinutes: ACCOUNT_PROTECTION_MS / 60000,
        note: 'Account temporarily protected. The originating IP was NOT blocked.',
      },
    });
  }

  private async blockAddress(ipAddress: string, metadata: Record<string, unknown>): Promise<void> {
    const existing = await this.blockedIpsService.findActive(ipAddress);

    const strikes = await this.redisService.safe(
      async (client) => {
        const count = await client.incr(this.ipStrikeKey(ipAddress));
        await client.pexpire(this.ipStrikeKey(ipAddress), IP_STRIKE_WINDOW_MS);
        return count;
      },
      1,
      'ip strike increment',
    );

    const durationMs =
      IP_BLOCK_DURATIONS_MS[Math.min(Math.max(strikes, 1) - 1, IP_BLOCK_DURATIONS_MS.length - 1)];

    const reason = `Credential-stuffing pattern: ${metadata.distinctAccounts} distinct accounts failed authentication from this address (${metadata.totalFailures} attempts) within ${FAILURE_WINDOW_MS / 60000} minutes`;

    await this.blockedIpsService.blockAutomatically(ipAddress, reason, durationMs);

    this.logger.warn(
      `Temporary authentication block applied to ${ipAddress} for ${durationMs / 60000} minutes (strike ${strikes})`,
    );

    void this.auditLogService.record({
      action: existing ? 'IP_AUTH_BLOCK_ESCALATED' : 'IP_AUTH_BLOCK_ENGAGED',
      success: false,
      ipAddress,
      userAgent: metadata.userAgent as string | undefined,
      metadata: {
        ...metadata,
        strikes,
        blockMinutes: durationMs / 60000,
        scope: 'AUTHENTICATION_ENDPOINTS_ONLY',
        permanent: false,
      },
    });
  }

  private tooManyAttempts(): HttpException {
    return new HttpException(
      'Too many attempts. Please try again later.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private normalizeAccount(accountKey: string): string {
    return accountKey.trim().toLowerCase();
  }

  private ipAccountKey(ip: string, account: string) {
    return `${KEY_PREFIX}:fail:ip-account:${ip}:${account}`;
  }

  private accountKey(account: string) {
    return `${KEY_PREFIX}:fail:account:${account}`;
  }

  private accountLockKey(account: string) {
    return `${KEY_PREFIX}:protect:account:${account}`;
  }

  private ipTotalKey(ip: string) {
    return `${KEY_PREFIX}:fail:ip-total:${ip}`;
  }

  private ipAccountsKey(ip: string) {
    return `${KEY_PREFIX}:fail:ip-accounts:${ip}`;
  }

  private ipStrikeKey(ip: string) {
    return `${KEY_PREFIX}:strikes:ip:${ip}`;
  }
}
