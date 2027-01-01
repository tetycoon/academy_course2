import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ContactDetailsService } from './services/contact-details.service';
import { DeviceService } from './services/device.service';
import {
  RequestContextMiddleware,
  RequestContextService,
} from './context/request-context';
import { RedisService } from './redis/redis.service';
import { RequestClientInfoService } from './services/request-client-info.service';
import { RedisThrottlerStorage } from './throttler/redis-throttler.storage';

/**
 * Cross-cutting primitives that must exist exactly once in the process: the
 * authoritative client-IP and device extractors, the shared Redis connection
 * used for security counters, the Redis-backed rate-limit storage, and the
 * contact-details validator.
 *
 * Global so no feature module can accidentally instantiate a second copy — two
 * IP extractors, two device resolvers or two counter stores would silently
 * disagree with each other.
 */
@Global()
@Module({
  providers: [
    RequestClientInfoService,
    RedisService,
    RedisThrottlerStorage,
    ContactDetailsService,
    DeviceService,
    RequestContextService,
  ],
  exports: [
    RequestClientInfoService,
    RedisService,
    RedisThrottlerStorage,
    ContactDetailsService,
    DeviceService,
    RequestContextService,
  ],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // Every route: the device id has to be established before any handler or
    // guard runs, including public ones, so a visitor keeps the same identity
    // from their first page view through to signing in.
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
