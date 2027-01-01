import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Shared ioredis connection for security state (rate-limit counters, abuse
 * tracking). Reuses the same connection settings the notification queue already
 * derives from `REDIS_URL`/`REDIS_HOST` rather than introducing a second Redis
 * configuration path.
 *
 * Every consumer must treat Redis as best-effort: if it is unreachable the API
 * keeps serving requests (a security counter store going down must not take
 * authentication offline), and callers fall back to their own degraded mode.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly redis: Redis;
  private healthy = true;

  constructor(private readonly configService: ConfigService) {
    this.redis = new Redis(this.buildUrl(), {
      // Fail fast instead of queueing commands forever while Redis is down —
      // an auth request must never hang on the abuse tracker.
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      lazyConnect: false,
      retryStrategy: (times) => Math.min(times * 500, 5000),
    });

    this.redis.on('error', (error) => {
      if (this.healthy) {
        this.healthy = false;
        this.logger.error(`Redis connection error: ${error.message}`);
      }
    });

    this.redis.on('ready', () => {
      if (!this.healthy) {
        this.logger.log('Redis connection restored');
      }
      this.healthy = true;
    });
  }

  get client(): Redis {
    return this.redis;
  }

  isAvailable(): boolean {
    return this.redis.status === 'ready';
  }

  /**
   * Runs a Redis operation, returning `fallback` if Redis is unavailable or the
   * command fails. Security counters degrade to "no signal" rather than to an
   * error that would lock every user out.
   */
  async safe<T>(operation: (client: Redis) => Promise<T>, fallback: T, context: string): Promise<T> {
    if (!this.isAvailable()) {
      return fallback;
    }

    try {
      return await operation(this.redis);
    } catch (error) {
      this.logger.warn(`Redis ${context} failed: ${(error as Error).message}`);
      return fallback;
    }
  }

  async onModuleDestroy() {
    try {
      await this.redis.quit();
    } catch {
      this.redis.disconnect();
    }
  }

  private buildUrl(): string {
    const url = this.configService.get<string>('REDIS_URL');
    if (url) {
      return url;
    }

    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = parseInt(this.configService.get<string>('REDIS_PORT', '6379'), 10);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    return `redis://${password ? `:${encodeURIComponent(password)}@` : ''}${host}:${port}`;
  }
}
