import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis/redis.service';
import { RequestClientInfoService } from './services/request-client-info.service';
import { RedisThrottlerStorage } from './throttler/redis-throttler.storage';

/**
 * Cross-cutting security primitives that must exist exactly once in the
 * process: the authoritative client-IP extractor, the shared Redis connection
 * used for security counters, and the Redis-backed rate-limit storage.
 *
 * Global so no feature module can accidentally instantiate a second copy — two
 * IP extractors or two counter stores would silently disagree.
 */
@Global()
@Module({
  providers: [RequestClientInfoService, RedisService, RedisThrottlerStorage],
  exports: [RequestClientInfoService, RedisService, RedisThrottlerStorage],
})
export class CommonModule {}
