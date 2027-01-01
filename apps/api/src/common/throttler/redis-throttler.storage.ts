import { Injectable, Logger } from '@nestjs/common';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import { RedisService } from '../redis/redis.service';

// Derived from the interface rather than deep-imported: @nestjs/throttler does
// not re-export the record type from its package root.
type ThrottlerStorageRecord = Awaited<ReturnType<ThrottlerStorage['increment']>>;

const HIT_PREFIX = 'throttle:hits';
const BLOCK_PREFIX = 'throttle:block';

/**
 * Redis-backed rate-limit storage.
 *
 * The default in-memory storage keeps counters per process, so limits reset on
 * every deploy or restart and never federate across replicas — an attacker only
 * has to wait for a rolling restart. Redis is already a hard dependency of this
 * API (the notification queue), so this reuses it rather than adding anything.
 *
 * If Redis is unreachable the storage transparently falls back to the framework's
 * in-memory implementation: degraded (per-process) limiting is far better than
 * either failing open entirely or 500-ing every request.
 *
 * `ttl`/`blockDuration` arrive in milliseconds; `timeToExpire`/`timeToBlockExpire`
 * are returned in seconds, matching @nestjs/throttler v6's contract.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private readonly fallback = new ThrottlerStorageService();
  private warnedAboutFallback = false;

  constructor(private readonly redisService: RedisService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    if (!this.redisService.isAvailable()) {
      this.warnFallbackOnce();
      return this.fallback.increment(key, ttl, limit, blockDuration, throttlerName);
    }

    try {
      return await this.incrementInRedis(key, ttl, limit, blockDuration, throttlerName);
    } catch (error) {
      this.logger.warn(`Redis rate-limit store failed, using in-memory counters: ${(error as Error).message}`);
      return this.fallback.increment(key, ttl, limit, blockDuration, throttlerName);
    }
  }

  private async incrementInRedis(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const client = this.redisService.client;
    const hitKey = `${HIT_PREFIX}:${throttlerName}:${key}`;
    const blockKey = `${BLOCK_PREFIX}:${throttlerName}:${key}`;

    const blockTtlMs = await client.pttl(blockKey);
    if (blockTtlMs > 0) {
      return {
        totalHits: limit + 1,
        timeToExpire: Math.ceil(blockTtlMs / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil(blockTtlMs / 1000),
      };
    }

    const [[, totalHits], [, hitTtlMs]] = (await client
      .multi()
      .incr(hitKey)
      .pttl(hitKey)
      .exec()) as [[Error | null, number], [Error | null, number]];

    let remainingMs = hitTtlMs;
    // -1 = key exists without a TTL, -2 = key vanished between commands.
    if (remainingMs < 0) {
      await client.pexpire(hitKey, ttl);
      remainingMs = ttl;
    }

    if (totalHits <= limit) {
      return {
        totalHits,
        timeToExpire: Math.ceil(remainingMs / 1000),
        isBlocked: false,
        timeToBlockExpire: 0,
      };
    }

    const blockMs = blockDuration > 0 ? blockDuration : ttl;
    await client.set(blockKey, '1', 'PX', blockMs);

    return {
      totalHits,
      timeToExpire: Math.ceil(remainingMs / 1000),
      isBlocked: true,
      timeToBlockExpire: Math.ceil(blockMs / 1000),
    };
  }

  private warnFallbackOnce() {
    if (this.warnedAboutFallback) {
      return;
    }
    this.warnedAboutFallback = true;
    this.logger.warn('Redis unavailable — rate limiting has fallen back to per-process in-memory counters');
  }
}
