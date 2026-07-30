# Redis Rules

## Overview

This document defines Redis usage standards for this project. Redis is used for caching, temporary data storage, rate limiting, session storage, and background job queues. It MUST NEVER store permanent business data.

## Table of Contents

1. [Use Cases](#1-use-cases)
2. [Never Store Permanent Business Data](#2-never-store-permanent-business-data)
3. [TTL Must Be Set on All Keys](#3-ttl-must-be-set-on-all-keys)
4. [Key Naming Convention](#4-key-naming-convention)
5. [Connection via ioredis](#5-connection-via-ioredis)
6. [Rate Limiting](#6-rate-limiting)
7. [Cache Invalidation Strategies](#7-cache-invalidation-strategies)
8. [Error Handling](#8-error-handling)
9. [No Complex Queries](#9-no-complex-queries)
10. [Background Queues with Bull](#10-background-queues-with-bull)
11. [Session Storage](#11-session-storage)
12. [OTP Storage](#12-otp-storage)
13. [Memory Management](#13-memory-management)
14. [Checklist](#14-checklist)

---

## 1. Use Cases

### Allowed Use Cases

Redis MAY be used for:

1. **Caching** — API response cache, database query cache, computed data cache
2. **OTP Storage** — Email/SMS verification codes with short TTL
3. **Rate Limiting** — Per-IP, per-user, per-endpoint rate limits
4. **Session Storage** — User session data (when JWT is not sufficient)
5. **Background Queues** — Email sending, video processing, notifications (via Bull)
6. **Real-Time Features** — WebSocket pub/sub for live events
7. **Job Locks** — Distributed locks for preventing duplicate job execution

### NOT Allowed Use Cases

- **Primary database** — Use PostgreSQL
- **Permanent business data** — Transactions, user records, course data
- **Complex queries** — Redis is key-value, not a document store
- **Relationships** — Redis has no JOIN capability
- **Full-text search** — Use PostgreSQL full-text search or Elasticsearch

---

## 2. Never Store Permanent Business Data

### Rule

Redis data MUST be ephemeral. All data stored in Redis must be recoverable from PostgreSQL or another permanent store. Losing all Redis data should be an inconvenience, NOT a data loss event.

### Good Example

```typescript
// ✅ Caching — data can be re-fetched from database
async function getCourse(id: string): Promise<Course> {
  const cacheKey = `course:${id}`;
  const cached = await this.cacheManager.get<Course>(cacheKey);

  if (cached) return cached;

  const course = await this.prisma.course.findUnique({ where: { id } });
  if (course) {
    await this.cacheManager.set(cacheKey, course, 300); // 5 min TTL
  }
  return course;
}

// ✅ OTP — temporary, self-destructing
async function sendOtp(email: string): Promise<void> {
  const otp = generateOtp();
  await this.cacheManager.set(`otp:${email}`, otp, 300); // 5 min TTL
  await this.emailService.send(email, `Your OTP is: ${otp}`);
}
```

### Bad Example

```typescript
// ❌ Storing permanent business data in Redis
async function createCourse(data: CreateCourseDto): Promise<void> {
  const course = { id: uuid(), ...data };
  await this.cacheManager.set(`course:${course.id}`, course);
  // ❌ No TTL, no database write — data lost if Redis restarts
}

// ❌ Using Redis as primary data store
async function createUser(data: CreateUserDto): Promise<void> {
  await this.redis.hset(`user:${data.email}`, data);
  // ❌ Data only in Redis — unrecoverable
}
```

---

## 3. TTL Must Be Set on All Keys

### Rule

EVERY key written to Redis MUST have a TTL (Time To Live). The ONLY exception is for distributed locks that should be manually released (but even those should have a fallback TTL).

### Good Example

```typescript
// ✅ Short TTL for OTP
await this.cacheManager.set(`otp:${email}`, otp, 300); // 5 minutes

// ✅ Medium TTL for API cache
await this.cacheManager.set(`courses:list:${page}`, data, 60); // 1 minute

// ✅ Long TTL for reference data
await this.cacheManager.set(`categories:all`, categories, 3600); // 1 hour

// ✅ Variable TTL based on data type
const ttl = data.type === 'static' ? 86400 : 300; // Static: 24h, Dynamic: 5m
await this.cacheManager.set(key, data, ttl);

// ✅ TTL for rate limiting (auto-expires)
await this.redis.setex(`ratelimit:${ip}:${endpoint}`, 60, count);
```

### Bad Example

```typescript
// ❌ No TTL — key lives forever
await this.cacheManager.set(`course:${id}`, course);
// ❌ Memory leak — stale data accumulates

// ❌ Very long TTL for dynamic data
await this.cacheManager.set(`course:${id}`, course, 604800); // 7 days for course details
// ❌ Data could be stale for a week

// ❌ TTL too short for stable reference data
await this.cacheManager.set(`categories:all`, categories, 10); // 10 seconds
// ❌ Unnecessary cache misses
```

### TTL Guidelines

| Data Type | TTL | Example |
|-----------|-----|---------|
| OTP/Verification codes | 5 min | `otp:email:user@example.com` |
| Rate limit counters | 1-60 min | `ratelimit:ip:192.168.1.1` |
| API response cache | 1-5 min | `courses:list:1` |
| Reference data (categories) | 1-24 h | `categories:all` |
| User session | 1-24 h | `session:user:uuid` |
| Job locks | 30 sec | `lock:job:process-video` |

---

## 4. Key Naming Convention

### Rule

Keys MUST follow the pattern: `service:entity:id[:subentity]`

### Convention

```
<service>:<entity>:<identifier>[:<sub-entity>:<sub-identifier>]
```

### Good Example

```
# Cache keys
course:550e8400-e29b-41d4-a716-446655440000
courses:list:page:1
courses:list:search:react
categories:all

# OTP keys
otp:email:user@example.com
otp:sms:+1234567890

# Rate limiting
ratelimit:ip:192.168.1.1
ratelimit:user:550e8400-e29b:api:courses

# Session keys
session:user:550e8400-e29b

# Bull queue keys (automatic by Bull)
bull:email:queue
bull:video:queue

# Lock keys
lock:job:send-email:msg-123
lock:job:process-video:video-456
```

### Bad Example

```
# ❌ No namespace
course-550e8400-e29b-41d4-a716-446655440000  # Inconsistent separator

# ❌ No entity type
550e8400-e29b-41d4-a716-446655440000         # What is this?

# ❌ No service prefix
list:1                                        # Which service?

# ❌ Hard to read
crs:lst:1                                     # Unclear abbreviations

# ❌ Inconsistent separators
course/550e8400-e29b                          # Mixed separators
course.550e8400-e29b
```

---

## 5. Connection via ioredis

### Rule

Use `ioredis` for direct Redis connections OR NestJS cache manager for standard caching. Configure connection pooling, retries, and timeouts.

### Good Example

```typescript
// NestJS — Cache Module (for standard caching)
// app.module.ts
import { CacheModule } from '@nestjs/cache-manager';
import { redisStore } from 'cache-manager-ioredis-yet';

@Module({
  imports: [
    CacheModule.registerAsync({
      useFactory: () => ({
        store: redisStore,
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD,
        ttl: 60, // Default TTL in seconds
        max: 100, // Maximum number of items in cache
      }),
      isGlobal: true,
    }),
  ],
})

// Usage in service
@Injectable()
export class CoursesService {
  constructor(@Inject(CACHE_MANAGER) private cacheManager: Cache) {}

  async getCachedCourse(id: string): Promise<Course | null> {
    return this.cacheManager.get<Course>(`course:${id}`);
  }

  async setCachedCourse(id: string, course: Course): Promise<void> {
    await this.cacheManager.set(`course:${id}`, course, 300);
  }

  async clearCourseCache(id: string): Promise<void> {
    await this.cacheManager.del(`course:${id}`);
  }
}

// Direct ioredis (for advanced use cases like pub/sub, lua scripts)
// redis/redis.service.ts
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
    });
  }

  async onModuleDestroy() {
    await this.redis.quit();
  }

  getClient(): Redis {
    return this.redis;
  }
}
```

### Bad Example

```typescript
// ❌ No retry strategy
const redis = new Redis({ host: 'localhost', port: 6379 });

// ❌ No connection error handling
// If Redis is down, app crashes with unhandled error

// ❌ Creating new connections per request
async function getFromCache(key: string) {
  const redis = new Redis(); // ❌ New connection each time — exhausts connections
  const value = await redis.get(key);
  await redis.quit();
  return value;
}
```

---

## 6. Rate Limiting

### Rule

Use `@nestjs/throttler` for rate limiting backed by Redis.

### Good Example

```typescript
// app.module.ts
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ThrottlerStorageRedisService } from 'nestjs-throttler-storage-redis';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,     // 1 second
        limit: 10,     // 10 requests per second
      },
      {
        name: 'medium',
        ttl: 60000,    // 1 minute
        limit: 100,    // 100 requests per minute
      },
      {
        name: 'long',
        ttl: 3600000,  // 1 hour
        limit: 1000,   // 1000 requests per hour
      },
    ]),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})

// Custom per-endpoint limits
@Controller('courses')
export class CoursesController {
  @Throttle({ default: { limit: 30, ttl: 60000 } }) // 30 req/min
  @Get()
  async findAll() { ... }

  @Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 req/min for mutations
  @Post()
  async create(@Body() dto: CreateCourseDto) { ... }
}

// Manual rate limiting (when you need custom logic)
@Injectable()
export class RateLimitService {
  constructor(private readonly redis: RedisService) {}

  async checkRateLimit(key: string, limit: number, window: number): Promise<boolean> {
    const current = await this.redis.getClient().incr(key);
    if (current === 1) {
      await this.redis.getClient().pexpire(key, window);
    }
    return current <= limit;
  }
}
```

### Bad Example

```typescript
// ❌ No rate limiting — vulnerable to abuse
@Controller('courses')
export class CoursesController {
  @Post()
  async create(@Body() dto: CreateCourseDto) {
    // Anyone can call this unlimited times
  }
}

// ❌ In-memory rate limiting (not shared across instances)
const rateLimitMap = new Map<string, number>();
setInterval(() => rateLimitMap.clear(), 60000); // ❌ Won't work with multiple servers
```

---

## 7. Cache Invalidation Strategies

### Rule

Always invalidate related cached data when the underlying data changes.

### Good Example

```typescript
@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async update(id: string, dto: UpdateCourseDto): Promise<Course> {
    const course = await this.prisma.course.update({
      where: { id },
      data: dto,
    });

    // Invalidate specific cache
    await this.cacheManager.del(`course:${id}`);

    // Invalidate list caches (all pages)
    await this.invalidateListCache('courses:list:*');

    // Invalidate related caches
    if (dto.categoryId) {
      await this.cacheManager.del(`category:${dto.categoryId}:courses`);
    }

    return course;
  }

  async delete(id: string): Promise<void> {
    await this.prisma.course.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    // Invalidate all related caches
    await this.cacheManager.del(`course:${id}`);
    await this.invalidateListCache('courses:list:*');
  }

  private async invalidateListCache(pattern: string): Promise<void> {
    // For Redis direct: scan and delete matching keys
    const client = this.cacheManager.store.getClient();
    const stream = client.scanStream({ match: pattern, count: 100 });
    for await (const keys of stream) {
      if (keys.length > 0) {
        await client.del(...keys);
      }
    }
  }
}
```

### Bad Example

```typescript
// ❌ No cache invalidation — stale data served
async function updateCourse(id: string, dto: UpdateCourseDto): Promise<Course> {
  const course = await this.prisma.course.update({ where: { id }, data: dto });
  return course;
  // ❌ Cache still holds old value
}

// ❌ Deleting wrong key
await this.cacheManager.del(`courses:${id}`); // ❌ Wrong key pattern — should be `course:${id}`
```

### Invalidation Strategies

| Strategy | When to Use |
|----------|-------------|
| **Explicit delete** | Update/delete operations — delete specific key |
| **Pattern delete** | When multiple keys could be affected (list caches) |
| **TTL-based expiry** | For automatically expiring cache (always set TTL) |
| **Write-through** | Update cache on every write (not recommended — use explicit delete) |
| **Tag-based** | Tag related cache entries and invalidate by tag |

---

## 8. Error Handling

### Rule

Redis connection failures MUST NOT crash the application. Implement graceful degradation.

### Good Example

```typescript
@Injectable()
export class CoursesService {
  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
    private readonly prisma: PrismaService,
    private readonly logger: Logger,
  ) {}

  async getCourse(id: string): Promise<Course> {
    try {
      const cached = await this.cacheManager.get<Course>(`course:${id}`);
      if (cached) return cached;
    } catch (error) {
      // Log but don't fail — fall through to database
      this.logger.warn(`Cache unavailable for course:${id}`, error);
    }

    // Fallback to database
    const course = await this.prisma.course.findUnique({ where: { id } });
    if (!course) throw new NotFoundException(`Course ${id} not found`);

    // Try to cache, but don't fail if cache is down
    try {
      await this.cacheManager.set(`course:${id}`, course, 300);
    } catch (error) {
      this.logger.warn(`Failed to cache course:${id}`, error);
    }

    return course;
  }
}

// Redis service with reconnection handling
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private redis: Redis;

  async onModuleInit() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      retryStrategy: (times) => {
        if (times > 10) {
          this.logger.error('Redis connection failed after 10 retries');
          return null; // Stop retrying
        }
        return Math.min(times * 200, 3000);
      },
      reconnectOnError: (err) => {
        this.logger.error('Redis reconnection error', err);
        return true; // Always reconnect
      },
    });

    this.redis.on('connect', () => this.logger.log('Connected to Redis'));
    this.redis.on('error', (err) => this.logger.error('Redis error', err));
    this.redis.on('close', () => this.logger.warn('Redis connection closed'));
    this.redis.on('reconnecting', () => this.logger.warn('Reconnecting to Redis...'));
  }

  async onModuleDestroy() {
    await this.redis?.quit();
  }
}
```

### Bad Example

```typescript
// ❌ No error handling — app crashes if Redis is down
async function getCourse(id: string): Promise<Course> {
  const cached = await cacheManager.get(`course:${id}`);
  return cached;
}

// ❌ Throwing on cache failure
async function setCache(key: string, value: unknown): Promise<void> {
  try {
    await cacheManager.set(key, value, 300);
  } catch (error) {
    throw new InternalServerErrorException('Cache failed'); // ❌ Don't throw for cache failures
  }
}
```

---

## 9. No Complex Queries

### Rule

Redis is a key-value store. Do NOT use it for complex queries, relationships, or full-text search.

### Good Example

```typescript
// ✅ Redis: simple key lookup
const user = await redis.get(`session:${sessionId}`);

// ✅ Redis: sorted set for leaderboard (appropriate Redis use)
await redis.zadd('leaderboard:weekly', score, userId);

// ✅ Redis: set membership check
const isMember = await redis.sismember(`course:${id}:enrolled`, userId);

// ✅ PostgreSQL: complex queries belong here
const courses = await prisma.course.findMany({
  where: {
    category: { slug: 'web-development' },
    status: 'PUBLISHED',
    price: { lte: 5000 },
  },
  orderBy: { rating: 'desc' },
  include: { instructor: true },
});
```

### Bad Example

```typescript
// ❌ Redis for complex queries
// ❌ Simulating WHERE clause in application code
const allCourses = await redis.hgetall('courses');
const filtered = Object.values(allCourses)
  .filter((c: any) => c.status === 'PUBLISHED')
  .sort((a: any, b: any) => b.rating - a.rating);
// ❌ Slow, memory-intensive, defeats Redis purpose

// ❌ Storing relational data in Redis
await redis.hset('course:123', {
  id: '123',
  title: 'React Course',
  instructorName: 'John',     // ❌ Denormalized — should reference user
  categoryName: 'Development', // ❌ Denormalized — should reference category
});
```

---

## 10. Background Queues with Bull

### Rule

Use `@nestjs/bull` for background job processing with Redis.

### Good Example

```typescript
// queues/email.queue.ts
import { Processor, Process, OnQueueFailed } from '@nestjs/bull';
import { Job } from 'bull';

@Injectable()
@Processor('email')
export class EmailProcessor {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(private readonly emailService: EmailService) {}

  @Process('send-welcome')
  async handleWelcomeEmail(job: Job<{ userId: string; email: string }>) {
    this.logger.log(`Sending welcome email to ${job.data.email}`);
    await this.emailService.sendWelcome(job.data.userId, job.data.email);
  }

  @Process('send-reset-password')
  async handleResetPassword(job: Job<{ email: string; token: string }>) {
    this.logger.log(`Sending password reset to ${job.data.email}`);
    await this.emailService.sendPasswordReset(job.data.email, job.data.token);
  }

  @OnQueueFailed()
  async handleError(job: Job, error: Error) {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
    // Implement retry logic or move to dead letter queue
    if (job.attemptsMade < 3) {
      await job.retry();
    }
  }
}

// queues/email.service.ts
@Injectable()
export class EmailQueueService {
  constructor(@InjectQueue('email') private emailQueue: Queue) {}

  async sendWelcome(userId: string, email: string): Promise<void> {
    await this.emailQueue.add('send-welcome', { userId, email }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: true,
      removeOnFail: 100, // Keep last 100 failed jobs
    });
  }
}

// app.module.ts
@Module({
  imports: [
    BullModule.forRoot({
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 1000,
      },
    }),
    BullModule.registerQueue({ name: 'email' }),
    BullModule.registerQueue({ name: 'video' }),
    BullModule.registerQueue({ name: 'notification' }),
  ],
})
export class AppModule {}
```

### Bad Example

```typescript
// ❌ Synchronous email sending (blocks request)
@Post('register')
async register(@Body() dto: RegisterDto) {
  const user = await this.authService.register(dto);
  await this.emailService.sendWelcome(user.id, user.email); // ❌ Blocks response
  return { message: 'Registered' };
}
// ✅ Better: enqueue and respond immediately
```

---

## 11. Session Storage

### Rule

Use Redis for session storage when server-side sessions are needed (beyond JWT).

### Good Example

```typescript
@Injectable()
export class SessionService {
  private readonly SESSION_TTL = 86400; // 24 hours

  constructor(private readonly redis: RedisService) {}

  async createSession(userId: string, data: SessionData): Promise<string> {
    const sessionId = uuid();
    await this.redis.getClient().setex(
      `session:${sessionId}`,
      this.SESSION_TTL,
      JSON.stringify({ userId, ...data, createdAt: new Date().toISOString() }),
    );
    return sessionId;
  }

  async getSession(sessionId: string): Promise<SessionData | null> {
    const data = await this.redis.getClient().get(`session:${sessionId}`);
    if (!data) return null;
    return JSON.parse(data);
  }

  async extendSession(sessionId: string): Promise<void> {
    await this.redis.getClient().expire(`session:${sessionId}`, this.SESSION_TTL);
  }

  async destroySession(sessionId: string): Promise<void> {
    await this.redis.getClient().del(`session:${sessionId}`);
  }

  async destroyAllUserSessions(userId: string): Promise<void> {
    // Find all sessions for a user and delete them
    const stream = this.redis.getClient().scanStream({
      match: `session:*`,
      count: 100,
    });
    for await (const keys of stream) {
      for (const key of keys) {
        const data = await this.redis.getClient().get(key);
        if (data) {
          const session = JSON.parse(data);
          if (session.userId === userId) {
            await this.redis.getClient().del(key);
          }
        }
      }
    }
  }
}
```

### Bad Example

```typescript
// ❌ In-memory session storage (not shared across instances)
const sessions = new Map<string, SessionData>(); // ❌ Lost on restart, not replicated
```

---

## 12. OTP Storage

### Rule

Store OTPs in Redis with short TTL (5 minutes). Never store OTPs in PostgreSQL.

### Good Example

```typescript
@Injectable()
export class OtpService {
  private readonly OTP_TTL = 300; // 5 minutes
  private readonly OTP_LENGTH = 6;

  constructor(
    private readonly redis: RedisService,
    private readonly emailService: EmailService,
    private readonly logger: Logger,
  ) {}

  async generateAndSendOtp(email: string): Promise<void> {
    const otp = this.generateOtp();
    const key = `otp:email:${email}`;

    // Rate limit: max 3 OTP requests per 10 minutes
    const requestCount = await this.redis.getClient().incr(`${key}:requests`);
    if (requestCount === 1) {
      await this.redis.getClient().pexpire(`${key}:requests`, 600000); // 10 min
    }
    if (requestCount > 3) {
      throw new TooManyRequestsException('Too many OTP requests. Try again later.');
    }

    // Store OTP
    await this.redis.getClient().setex(key, this.OTP_TTL, otp);

    // Send email (asynchronously via queue)
    await this.emailService.sendOtp(email, otp);

    this.logger.log(`OTP sent to ${email}`);
  }

  async verifyOtp(email: string, otp: string): Promise<boolean> {
    const key = `otp:email:${email}`;
    const storedOtp = await this.redis.getClient().get(key);

    if (!storedOtp) return false; // Expired or not requested

    const isValid = storedOtp === otp;
    if (isValid) {
      // Delete OTP after successful verification (one-time use)
      await this.redis.getClient().del(key);
    }

    return isValid;
  }

  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }
}
```

### Bad Example

```typescript
// ❌ Storing OTP in database
@Entity()
class OtpEntity {
  @PrimaryColumn()
  email: string;

  @Column()
  otp: string;

  @Column()
  expiresAt: Date;
}
// ❌ Database writes for temporary data, cleanup queries needed
```

---

## 13. Memory Management

### Rule

Monitor Redis memory usage and configure eviction policies appropriately.

### Configuration

```conf
# redis.conf
# Set max memory limit
maxmemory 512mb

# Eviction policy: allkeys-lru (remove least recently used keys)
# For cache-only use cases
maxmemory-policy allkeys-lru

# For mixed use (caching + queues), use volatile-ttl
# maxmemory-policy volatile-ttl
```

### Good Practices

```typescript
// ✅ Monitor memory usage
async function getMemoryInfo(): Promise<RedisMemoryInfo> {
  const info = await this.redis.getClient().info('memory');
  const usedMemory = info.match(/used_memory_human:([^\r\n]+)/)?.[1];
  const peakMemory = info.match(/used_memory_peak_human:([^\r\n]+)/)?.[1];
  return { usedMemory, peakMemory };
}

// ✅ Set max memory in connection config
const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT),
  maxRetriesPerRequest: 3,
  enableOfflineQueue: false, // Don't queue commands when disconnected
});
```

### Bad Example

```conf
# ❌ No memory limit — Redis can consume all server RAM
# maxmemory 0 (default — no limit)

# ❌ No eviction policy (default: noeviction)
# maxmemory-policy noeviction — Redis will return errors when memory is full
```

---

## 14. Checklist

Before submitting Redis-related code for review, ensure:

- [ ] Use case is appropriate for Redis (caching, OTP, rate limiting, sessions, queues)
- [ ] No permanent business data stored in Redis
- [ ] ALL keys have TTL set
- [ ] Key naming convention followed: `service:entity:id`
- [ ] ioredis or NestJS cache manager used (not raw redis package)
- [ ] Retry strategy configured for Redis connections
- [ ] Connection errors do NOT crash the app
- [ ] Rate limiting uses ThrottlerModule with Redis storage
- [ ] Cache invalidation performed on data mutations
- [ ] No complex queries attempted on Redis
- [ ] Bull queues used for background jobs
- [ ] OTPs have 5-minute TTL and are rate-limited
- [ ] Redis memory limit and eviction policy configured
- [ ] Graceful degradation when Redis is unavailable
- [ ] No orphaned keys (keys without TTL or cleanup)
- [ ] Session TTL extended on activity
- [ ] One-time use verification codes deleted after verification
- [ ] Queue job error handling (retries, dead letter)
- [ ] Monitor Redis with `INFO memory` and `SLOWLOG`
