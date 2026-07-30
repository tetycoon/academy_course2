# Security Rules

## Table of Contents
1. [Purpose & Scope](#purpose--scope)
2. [Security Mindset](#security-mindset)
3. [Helmet.js — HTTP Headers](#helmetjs--http-headers)
4. [CORS Configuration](#cors-configuration)
5. [Rate Limiting](#rate-limiting)
6. [Input Validation & Sanitization](#input-validation--sanitization)
7. [SQL Injection Prevention](#sql-injection-prevention)
8. [XSS Prevention](#xss-prevention)
9. [CSRF Protection](#csrf-protection)
10. [JWT Security](#jwt-security)
11. [Password Hashing](#password-hashing)
12. [Environment Variables & Secrets](#environment-variables--secrets)
13. [HTTPS & TLS](#https--tls)
14. [Cookie Security](#cookie-security)
15. [Audit Logging](#audit-logging)
16. [Principle of Least Privilege](#principle-of-least-privilege)
17. [File Upload Security](#file-upload-security)
18. [Dependency Security](#dependency-security)
19. [Security Headers Checklist](#security-headers-checklist)
20. [Incident Response](#incident-response)
21. [Good & Bad Examples](#good--bad-examples)
22. [Checklist](#checklist)

---

## Purpose & Scope

This document defines the **mandatory** security rules for the entire project. Security is **not optional** and is **every developer's responsibility**. Every line of code must consider:

- **Confidentiality** — Data is only accessible by authorized parties.
- **Integrity** — Data is accurate and has not been tampered with.
- **Availability** — The system is resilient and available to legitimate users.

Failure to follow these rules is a **critical** code review finding and will block deployment.

---

## Security Mindset

### Core Principles

1. **Defense in Depth** — Multiple layers of security controls. If one layer fails, others still provide protection.
2. **Least Privilege** — Every component and user has the minimum permissions necessary.
3. **Fail Secure** — When something fails, it should fail in a secure state (deny access by default).
4. **Never Trust User Input** — All input is potentially malicious until validated.
5. **Security by Default** — Secure defaults that developers must explicitly weaken.
6. **Keep It Simple** — Complex security mechanisms are harder to audit and more likely to have bugs.
7. **Fix Root Causes, Not Symptoms** — Address the underlying vulnerability, not just the immediate exploit.

### Threat Modeling

Before implementing any feature, ask:
- What is the attacker trying to do?
- What are the attack vectors?
- What security controls are in place?
- What could go wrong?

---

## Helmet.js — HTTP Headers

### Configuration in main.ts

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Helmet must be applied before any other middleware
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"], // unsafe-inline only if needed
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", 'https:', 'data:'],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: true,
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      dnsPrefetchControl: { allow: false },
      frameguard: { action: 'deny' },
      hsts: {
        maxAge: 31536000, // 1 year in seconds
        includeSubDomains: true,
        preload: true,
      },
      ieNoOpen: true,
      noSniff: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      xssFilter: true,
    }),
  );

  await app.listen(3000);
}
bootstrap();
```

### HTTP Security Headers Explained

| Header                            | Purpose                                          | Helmet Config            |
|-----------------------------------|--------------------------------------------------|---------------------------|
| `Content-Security-Policy`         | Prevents XSS and data injection attacks          | `contentSecurityPolicy`   |
| `X-Content-Type-Options`          | Prevents MIME type sniffing                      | `noSniff`                 |
| `X-Frame-Options`                 | Prevents clickjacking                            | `frameguard`              |
| `Strict-Transport-Security`       | Enforces HTTPS                                   | `hsts`                    |
| `X-XSS-Protection`                | Enables browser XSS filter                       | `xssFilter`               |
| `Referrer-Policy`                 | Controls referrer header                         | `referrerPolicy`          |
| `Permissions-Policy`              | Restricts browser features                       | N/A (set manually)        |
| `Cross-Origin-Embedder-Policy`    | Prevents loading cross-origin resources          | `crossOriginEmbedderPolicy` |
| `Cross-Origin-Opener-Policy`      | Isolates cross-origin windows                    | `crossOriginOpenerPolicy` |

### Security Headers Verification

Use these tools to verify headers:
- [Security Headers](https://securityheaders.com/)
- [Mozilla Observatory](https://observatory.mozilla.org/)
- `curl -I https://yourdomain.com`

---

## CORS Configuration

### Strict CORS Policy

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const allowedOrigins = process.env.CORS_ORIGINS?.split(',') || [
    'http://localhost:3000',
    'http://localhost:5173',
  ];

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (server-to-server, Postman, curl)
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    exposedHeaders: ['Content-Disposition'],
    credentials: true, // Required for cookies
    maxAge: 86400, // 24 hours (preflight cache)
  });

  await app.listen(3000);
}
bootstrap();
```

### CORS Rules

| Environment | Allowed Origins           | Credentials | Explanation                             |
|-------------|---------------------------|-------------|-----------------------------------------|
| Development | `http://localhost:3000`   | `true`      | Local frontend dev server               |
| Development | `http://localhost:5173`   | `true`      | Vite dev server                         |
| Staging     | `https://staging.example.com` | `true`   | Staging frontend                        |
| Production  | `https://app.example.com` | `true`      | Production frontend                     |

#### ❌ Never Do This

```typescript
// 🚫 NEVER — Allows any origin to make requests with credentials
app.enableCors({
  origin: '*',   // Wildcard — extremely dangerous with credentials
  credentials: true,
});

// 🚫 NEVER — Allows all origins without checking
app.enableCors(); // Defaults to all origins
```

### CORS Middleware Order

CORS middleware must be registered **before** Helmet and authentication middleware to ensure preflight requests (OPTIONS) are handled correctly.

---

## Rate Limiting

### Global Configuration

```typescript
// app.module.ts
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'short',     // Short burst
        ttl: 1000,         // 1 second
        limit: 10,         // 10 requests
      },
      {
        name: 'medium',    // Medium window
        ttl: 60000,        // 1 minute
        limit: 100,        // 100 requests
      },
      {
        name: 'long',      // Long window
        ttl: 3600000,      // 1 hour
        limit: 1000,       // 1000 requests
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
export class AppModule {}
```

### Endpoint-Specific Limits

```typescript
import { Throttle } from '@nestjs/throttler';
import { SkipThrottle } from '@nestjs/throttler';

// Auth endpoints — strict limits
@Throttle({ short: { limit: 5, ttl: 60000 } }) // 5 per minute
@Post('login')
async login(@Body() dto: LoginDto) { ... }

@Throttle({ short: { limit: 3, ttl: 60000 } }) // 3 per minute
@Post('register')
async register(@Body() dto: RegisterDto) { ... }

// Heavy endpoints — strict limits
@Throttle({ short: { limit: 30, ttl: 60000 } }) // 30 per minute
@Post('upload')
async upload(@UploadedFile() file: Express.Multer.File) { ... }

// Internal/health endpoints — no limit
@SkipThrottle()
@Get('health')
async health() { ... }
```

### Rate Limit Headers

The ThrottlerGuard automatically sets these response headers:
- `X-RateLimit-Limit` — Maximum requests in the window
- `X-RateLimit-Remaining` — Remaining requests in the window
- `X-RateLimit-Reset` — Time when the window resets

### Distributed Rate Limiting

For multi-instance deployments, use an external store:

```typescript
import ThrottlerStorageRedisService from 'nestjs-throttler-storage-redis';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
  ],
  providers: [
    {
      provide: ThrottlerStorage,
      useFactory: () => new ThrottlerStorageRedisService(process.env.REDIS_URL),
    },
  ],
})
export class AppModule {}
```

---

## Input Validation & Sanitization

### Global ValidationPipe

```typescript
// main.ts
import { ValidationPipe } from '@nestjs/common';

app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,                  // Strip unknown properties
    forbidNonWhitelisted: true,       // Throw on unknown properties
    forbidUnknownValues: true,        // Throw on unknown values
    transform: true,                  // Auto-transform types
    disableErrorMessages: process.env.NODE_ENV === 'production', // Hide error details in prod
    validationError: {
      target: false,                  // Do not expose target object in errors
      value: false,                   // Do not expose provided values in errors
    },
  }),
);
```

### DTO Validation Examples

```typescript
// dto/create-course.dto.ts
import {
  IsString,
  IsNumber,
  IsOptional,
  MinLength,
  MaxLength,
  Min,
  Max,
  IsUrl,
  IsBoolean,
  IsUUID,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCourseDto {
  @ApiProperty({ example: 'Introduction to TypeScript' })
  @IsString()
  @MinLength(3, { message: 'Title must be at least 3 characters' })
  @MaxLength(200, { message: 'Title must not exceed 200 characters' })
  @Matches(/^[a-zA-Z0-9\s\-_.,!?()]+$/, {
    message: 'Title contains invalid characters',
  })
  title: string;

  @ApiProperty({ example: 'A comprehensive course...' })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  description: string;

  @ApiProperty({ example: 49.99 })
  @IsNumber()
  @Min(0)
  @Max(9999.99)
  price: number;

  @ApiPropertyOptional({ example: 'https://example.com/thumbnail.jpg' })
  @IsOptional()
  @IsUrl({ protocols: ['https'] })
  @MaxLength(500)
  thumbnailUrl?: string;

  @ApiProperty()
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  published?: boolean;
}
```

### Sanitization Rules

1. **Strip HTML tags** from user-generated content (name, bio, description).
2. **Normalize Unicode** to prevent homograph attacks.
3. **Validate URLs** with strict protocols (only `https://` allowed).
4. **Limit string lengths** to reasonable maximums.
5. **Reject null bytes** and control characters in strings.

### HTML Sanitization Example

```typescript
// helpers/sanitize.helper.ts
import * as sanitizeHtml from 'sanitize-html';

export function sanitizeContent(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: ['b', 'i', 'em', 'strong', 'a', 'p', 'ul', 'ol', 'li', 'br'],
    allowedAttributes: {
      a: ['href', 'target'],
    },
    allowedSchemes: ['https'],
    transformTags: {
      a: (tagName, attribs) => ({
        tagName,
        attribs: {
          ...attribs,
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
    },
  });
}
```

---

## SQL Injection Prevention

### Rule: Never Use Raw SQL Strings

Prisma parameterized queries prevent SQL injection **automatically** when used correctly.

#### ✅ Good — Prisma Parameterized Queries

```typescript
// Prisma automatically parameterizes all queries
await this.prisma.user.findMany({
  where: {
    email: userProvidedEmail, // Automatically parameterized
    name: { contains: userProvidedSearch },
  },
});

// Even raw queries with parameterization
await this.prisma.$queryRaw`
  SELECT * FROM users
  WHERE email = ${userProvidedEmail}
  AND deleted_at IS NULL
`;
```

#### ❌ Bad — String Concatenation

```typescript
// 🚫 NEVER — Direct string interpolation
await this.prisma.$queryRawUnsafe(`
  SELECT * FROM users WHERE email = '${userProvidedEmail}'
`);

// 🚫 NEVER — String building
const query = `SELECT * FROM users WHERE id = '${req.params.id}'`;
await this.prisma.$executeRawUnsafe(query);
```

### Additional Protection

1. **Validate and sanitize** all inputs before they reach Prisma.
2. **Use `$queryRaw` (tagged template)** instead of `$queryRawUnsafe`.
3. **Limit database user permissions** — the app's DB user should only have CRUD on specific tables, not schema modification.

---

## XSS Prevention

### Content Security Policy (CSP)

```typescript
// CSP headers via Helmet
helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", 'https:', 'data:'],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      formAction: ["'self'"],
      baseUri: ["'self'"],
    },
  },
})
```

### Output Encoding

1. **JSON responses** — NestJS automatically serializes objects; no HTML injection through JSON.
2. **Escape user data** when included in HTML emails or templates.
3. **Use Content-Type: application/json** for all API responses (prevents MIME-based XSS).

### Stored XSS Prevention

```typescript
// Service layer: sanitize user input before storing
async createReview(courseId: string, dto: CreateReviewDto) {
  const sanitizedContent = sanitizeContent(dto.content);

  return this.prisma.review.create({
    data: {
      courseId,
      userId: dto.userId,
      rating: dto.rating,
      content: sanitizedContent,
    },
  });
}
```

### Reflected XSS Prevention

```typescript
// Always validate and encode query parameters
@Get('search')
async search(@Query('q') query: string) {
  // Validate: reject dangerous characters
  if (query && /[<>&"']/.test(query)) {
    throw new BadRequestException('Invalid search query');
  }

  return this.coursesService.search(query);
}
```

---

## CSRF Protection

### CSRF Risk Assessment

| Auth Method          | CSRF Risk | Mitigation                     |
|----------------------|-----------|--------------------------------|
| httpOnly cookies     | High      | SameSite=Strict                |
| Bearer token header  | Low       | Not vulnerable to CSRF         |
| Basic auth           | High      | Rarely used, prefer tokens     |

### SameSite Cookie Protection

```typescript
// All auth cookies use SameSite=Strict
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,  // Blocks cross-site form submissions
  path: '/',
};
```

### CSRF Token Implementation (If Required)

```typescript
// auth/services/csrf.service.ts
import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class CsrfService {
  private readonly secrets = new Map<string, { token: string; expires: Date }>();
  private readonly TOKEN_EXPIRY = 3600000; // 1 hour

  generateToken(userId: string): string {
    const token = crypto.randomBytes(32).toString('hex');
    this.secrets.set(token, {
      token,
      expires: new Date(Date.now() + this.TOKEN_EXPIRY),
    });
    return token;
  }

  validateToken(token: string): boolean {
    const record = this.secrets.get(token);
    if (!record) return false;
    if (record.expires < new Date()) {
      this.secrets.delete(token);
      return false;
    }
    this.secrets.delete(token); // Single-use
    return true;
  }
}
```

### CSRF Middleware

```typescript
// middleware/csrf.middleware.ts
import { Injectable, NestMiddleware, ForbiddenException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class CsrfMiddleware implements NestMiddleware {
  constructor(private readonly csrfService: CsrfService) {}

  use(req: Request, res: Response, next: NextFunction) {
    // Only protect state-changing methods
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return next();
    }

    const csrfToken = req.headers['x-csrf-token'] as string;
    if (!csrfToken || !this.csrfService.validateToken(csrfToken)) {
      throw new ForbiddenException('Invalid CSRF token');
    }

    next();
  }
}
```

---

## JWT Security

### Token Configuration

```typescript
// auth/jwt.config.ts
export default registerAs('jwt', () => ({
  accessSecret: process.env.JWT_ACCESS_SECRET,       // 32+ char random string
  refreshSecret: process.env.JWT_REFRESH_SECRET,     // Different from access secret
  accessExpiry: '15m',                               // Short-lived
  refreshExpiry: '7d',                               // Longer but limited
  algorithm: 'HS256',                                // Strong algorithm
  issuer: 'antony-courses-api',                      // Identify token issuer
  audience: 'antony-courses-client',                  // Identify token audience
}));
```

### JWT Best Practices

1. **Short expiry** for access tokens (15 minutes or less).
2. **Separate secrets** for access and refresh tokens.
3. **No sensitive data** in the payload (sub, email, role only).
4. **httpOnly cookies** to prevent XSS token theft.
5. **Secure flag** enabled in production.
6. **Validate `aud` and `iss`** claims if using third-party auth.
7. **Never log JWT tokens** in any log output.
8. **Revoke tokens** on logout and password change.

### JWT Validation Service

```typescript
// auth/services/token.service.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigType } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import jwtConfig from '../jwt.config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class TokenService {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(jwtConfig.KEY)
    private readonly config: ConfigType<typeof jwtConfig>,
  ) {}

  async generateAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>) {
    return this.jwtService.signAsync(payload, {
      secret: this.config.accessSecret,
      expiresIn: this.config.accessExpiry,
      algorithm: 'HS256',
      issuer: this.config.issuer,
      audience: this.config.audience,
    });
  }

  async verifyAccessToken(token: string): Promise<JwtPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: this.config.accessSecret,
        issuer: this.config.issuer,
        audience: this.config.audience,
      });
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Access token has expired');
      }
      throw new UnauthorizedException('Invalid access token');
    }
  }
}
```

---

## Password Hashing

### bcrypt Configuration

```typescript
// auth/services/password.service.ts
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

@Injectable()
export class PasswordService {
  // 12 rounds = ~250ms on modern hardware
  // This is slow enough to prevent brute force but fast enough for UX
  private readonly SALT_ROUNDS = 12;

  async hash(password: string): Promise<string> {
    if (!password || password.length < 8) {
      throw new Error('Password must be at least 8 characters');
    }

    const salt = await bcrypt.genSalt(this.SALT_ROUNDS);
    return bcrypt.hash(password, salt);
  }

  async compare(password: string, hash: string): Promise<boolean> {
    if (!password || !hash) {
      return false;
    }

    try {
      return await bcrypt.compare(password, hash);
    } catch {
      return false; // Fail secure — never throw on comparison error
    }
  }

  async needsRehash(hash: string): Promise<boolean> {
    // Check if the hash uses current cost parameters
    const currentRounds = this.SALT_ROUNDS;
    const hashRounds = hash.substring(0, hash.lastIndexOf('$'));
    return !hashRounds.includes(`$${currentRounds}$`);
  }
}
```

### Password History & Expiration

```typescript
// Optional: prevent password reuse
async checkPasswordHistory(userId: string, newPassword: string): Promise<boolean> {
  const recentPasswords = await this.prisma.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 5, // Last 5 passwords
    select: { hash: true },
  });

  for (const entry of recentPasswords) {
    if (await bcrypt.compare(newPassword, entry.hash)) {
      return false; // Password was used recently
    }
  }

  return true;
}
```

### Password Validation

```typescript
// Shared validation rules
export const PASSWORD_RULES = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumber: true,
  requireSpecialChar: true,
} as const;

// DTO validation
@Matches(
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,128}$/,
  {
    message:
      'Password must be 8-128 characters with at least one uppercase, one lowercase, one number, and one special character (@$!%*?&)',
  },
)
password: string;
```

---

## Environment Variables & Secrets

### .env Template

```env
# .env.example — committed to git (no secrets)
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/antony_courses_dev"

# JWT
JWT_ACCESS_SECRET=change-me-to-a-random-32-char-string
JWT_REFRESH_SECRET=change-me-to-another-random-32-char-string

# CORS
CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# Rate Limiting
THROTTLE_TTL=60000
THROTTLE_LIMIT=100

# Redis (optional)
REDIS_URL=redis://localhost:6379

# File Upload
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=5242880
```

### .gitignore

```gitignore
# .gitignore
.env
.env.local
.env.production
.env.*.local

# Uploaded files
/uploads/*

# Logs
*.log
```

### Secret Management Rules

1. **Never commit secrets** to git (use `.env.example` with placeholders).
2. **Use environment variables** for all configuration that differs between environments.
3. **Rotate secrets regularly** (especially after developer departures).
4. **Use a secret manager** (AWS Secrets Manager, HashiCorp Vault) in production.
5. **Audit secret access** — know who has access to production secrets.
6. **Separate secrets per environment** — dev secrets != staging != production.

### ConfigService Usage

```typescript
// ✅ Good — Using ConfigService
@Injectable()
export class AppService {
  constructor(private configService: ConfigService) {
    const dbUrl = this.configService.get<string>('DATABASE_URL');
    const secret = this.configService.get<string>('JWT_ACCESS_SECRET');
  }
}

// ❌ Bad — Hardcoded secrets
const SECRET = 'my-hardcoded-secret';
const DB_URL = 'postgresql://admin:password123@localhost:5432/db';
```

---

## HTTPS & TLS

### Configuration

In production, HTTPS is terminated at the **load balancer** or **reverse proxy** (nginx, AWS ALB).

#### Nginx Configuration

```nginx
server {
    listen 443 ssl http2;
    server_name api.antonycourses.com;

    ssl_certificate /etc/ssl/certs/antonycourses.com.pem;
    ssl_certificate_key /etc/ssl/private/antonycourses.com.key;

    # Modern TLS configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;

    # HSTS
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

    # Proxy to NestJS
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name api.antonycourses.com;
    return 301 https://$server_name$request_uri;
}
```

### Trust Proxy

```typescript
// main.ts — Required when behind a proxy/load balancer
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Trust the proxy to provide correct IP/protocol
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  await app.listen(3000);
}
```

---

## Cookie Security

### Complete Cookie Configuration

```typescript
// helpers/cookie.helper.ts
import { Response } from 'express';
import { CookieOptions } from 'express';

export interface CookieConfig {
  name: string;
  options: CookieOptions;
}

export const ACCESS_TOKEN_COOKIE: CookieConfig = {
  name: 'access_token',
  options: {
    httpOnly: true,                              // Not accessible via JS
    secure: process.env.NODE_ENV === 'production', // HTTPS only in prod
    sameSite: 'strict',                          // CSRF protection
    path: '/',                                   // Available across the site
    maxAge: 15 * 60 * 1000,                      // 15 minutes
  },
};

export const REFRESH_TOKEN_COOKIE: CookieConfig = {
  name: 'refresh_token',
  options: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/auth/refresh',                   // Only sent to refresh endpoint
    maxAge: 7 * 24 * 60 * 60 * 1000,             // 7 days
  },
};

export function setCookie(response: Response, config: CookieConfig, value: string) {
  response.cookie(config.name, value, config.options);
}

export function clearCookie(response: Response, config: CookieConfig) {
  response.clearCookie(config.name, config.options);
}
```

### Cookie Attribute Comparison

| Attribute      | Development | Production | Purpose                    |
|----------------|-------------|------------|----------------------------|
| `httpOnly`     | `true`      | `true`     | Prevent XSS token theft    |
| `secure`       | `false`     | `true`     | HTTPS-only transmission    |
| `sameSite`     | `strict`    | `strict`   | CSRF prevention            |
| `path`         | `/`         | `/`        | Cookie scope               |
| `domain`       | not set     | not set    | Restrict to exact domain   |

### Cookie Size Limits

- Each cookie should be under **4KB** (browser limit per cookie).
- JWT tokens must be kept small (sub, email, role only).
- If tokens exceed 4KB, consider using a reference token (opaque token stored in DB).

---

## Audit Logging

### Audit Log Service

```typescript
// audit/audit.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Request } from 'express';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    userId?: string;
    action: AuditAction;
    entity: string;
    entityId?: string;
    oldValue?: any;
    newValue?: any;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, any>;
  }) {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: params.userId,
          action: params.action,
          entity: params.entity,
          entityId: params.entityId,
          oldValue: params.oldValue ?? undefined,
          newValue: params.newValue ?? undefined,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          metadata: params.metadata ?? undefined,
        },
      });
    } catch (error) {
      // Log failure should not break the main operation
      console.error('Audit log failed:', error);
    }
  }

  createAuditContext(request: Request) {
    return {
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    };
  }
}

export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  PASSWORD_CHANGE = 'PASSWORD_CHANGE',
  ROLE_CHANGE = 'ROLE_CHANGE',
  ACCOUNT_LOCK = 'ACCOUNT_LOCK',
  EXPORT = 'EXPORT',
  IMPERSONATE = 'IMPERSONATE',
}
```

### Audit Log Schema

```prisma
model AuditLog {
  id        String   @id @default(uuid())
  userId    String?
  action    String   // CREATE, UPDATE, DELETE, LOGIN, etc.
  entity    String   // User, Course, Enrollment, etc.
  entityId  String?
  oldValue  Json?
  newValue  Json?
  ipAddress String?
  userAgent String?
  metadata  Json?
  createdAt DateTime @default(now())

  @@index([userId])
  @@index([action])
  @@index([entity, entityId])
  @@index([createdAt])
  @@index([userId, action])
}
```

### Audit Log Usage

```typescript
// During sensitive operations
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async deleteUser(adminId: string, targetUserId: string, request: Request) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id: targetUserId },
    });

    // Perform the deletion
    await this.prisma.user.update({
      where: { id: targetUserId },
      data: { deletedAt: new Date() },
    });

    // Log the action
    await this.auditService.log({
      userId: adminId,
      action: AuditAction.DELETE,
      entity: 'User',
      entityId: targetUserId,
      oldValue: { email: targetUser.email, role: targetUser.role },
      metadata: { reason: 'Admin action' },
      ...this.auditService.createAuditContext(request),
    });
  }
}
```

### Audit Log Retention

- Keep audit logs for **minimum 1 year** (regulatory compliance).
- Archive logs older than 1 year to cold storage.
- Audit logs are **append-only** — never delete or modify existing audit entries.

---

## Principle of Least Privilege

### Database User Permissions

```sql
-- Production database user should have minimal privileges
CREATE USER antony_app WITH PASSWORD 'strong-password';
GRANT CONNECT ON DATABASE antony_courses_prod TO antony_app;

-- Schema-level permissions (only what's needed)
GRANT USAGE ON SCHEMA public TO antony_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO antony_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO antony_app;

-- REVOKE dangerous permissions
REVOKE CREATE ON SCHEMA public FROM antony_app;   -- Cannot create new tables
REVOKE DROP ON ALL TABLES IN SCHEMA public FROM antony_app; -- Cannot drop tables
-- Cannot create extensions or roles
-- Cannot access pg_catalog or information_schema beyond normal limits
```

### Application-Level Permissions

```typescript
// Role hierarchy
export enum Role {
  STUDENT = 'STUDENT',       // View courses, enroll, submit assignments
  INSTRUCTOR = 'INSTRUCTOR', // Create/manage own courses, view own analytics
  ADMIN = 'ADMIN',           // Full access to all resources
}

// Permission matrix via RolesGuard
const PERMISSIONS = {
  [Role.STUDENT]: [
    'course:read',
    'enrollment:create',
    'enrollment:read:own',
    'review:create',
    'review:update:own',
    'profile:update:own',
  ],
  [Role.INSTRUCTOR]: [
    ...PERMISSIONS[Role.STUDENT],
    'course:create',
    'course:update:own',
    'course:delete:own',
    'lesson:create',
    'lesson:update:own',
    'lesson:delete:own',
    'analytics:read:own',
  ],
  [Role.ADMIN]: [
    '*', // All permissions
  ],
};
```

### API Key Permissions (If Applicable)

```typescript
// For server-to-server API keys
interface ApiKeyPermissions {
  key: string;
  name: string;
  permissions: string[];    // Specific resource:action pairs
  rateLimitMultiplier: number;
  expiresAt: Date;
  allowedIPs: string[];     // Restrict by IP
}
```

---

## File Upload Security

### Upload Configuration

```typescript
// File upload configuration
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { BadRequestException } from '@nestjs/common';

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'video/mp4',
  'video/webm',
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export const fileUploadOptions = {
  storage: diskStorage({
    destination: join(__dirname, '../../uploads'),
    filename: (req, file, cb) => {
      // Sanitize filename
      const sanitizedName = file.originalname
        .replace(/\s+/g, '_')
        .replace(/[^a-zA-Z0-9._-]/g, '');
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `${uniqueSuffix}-${sanitizedName}`);
    },
  }),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1, // Single file upload
  },
  fileFilter: (req: any, file: Express.Multer.File, cb: any) => {
    // Validate MIME type (not file extension)
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(new BadRequestException(`File type ${file.mimetype} is not allowed`), false);
      return;
    }

    // Additional validation
    if (!file.originalname || file.originalname.length > 255) {
      cb(new BadRequestException('Invalid filename'), false);
      return;
    }

    cb(null, true);
  },
};
```

### Upload Security Rules

1. **Validate MIME type** server-side (never trust the `Content-Type` header alone).
2. **Scan files** for malware (ClamAV integration for production).
3. **Generate unique filenames** — never use user-provided filenames directly.
4. **Store files outside the web root** — serve via a controlled endpoint or CDN.
5. **Set file size limits** — both at app level and reverse proxy level.
6. **Restrict file types** to only what the application needs.
7. **Serve uploaded files via an authenticated endpoint** (not direct static serving).
8. **Set proper Content-Disposition** headers to prevent MIME sniffing.

### Secure File Serving

```typescript
@Get('uploads/:filename')
@ApiOperation({ summary: 'Serve uploaded file securely' })
@ApiResponse({ status: 200, description: 'File stream' })
@Header('Content-Security-Policy', "default-src 'none'")
@Header('X-Content-Type-Options', 'nosniff')
async serveFile(
  @Param('filename') filename: string,
  @Res() response: Response,
) {
  // Validate filename to prevent path traversal
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    throw new BadRequestException('Invalid filename');
  }

  const filePath = join(this.uploadDir, filename);

  // Verify file exists and is within the upload directory
  if (!filePath.startsWith(this.uploadDir)) {
    throw new BadRequestException('Invalid file path');
  }

  if (!existsSync(filePath)) {
    throw new NotFoundException('File not found');
  }

  // Stream the file
  const stream = createReadStream(filePath);
  stream.pipe(response);
}
```

---

## Dependency Security

### Audit Commands

```bash
# Check for known vulnerabilities
npm audit

# Fix vulnerabilities automatically (when safe)
npm audit fix

# Review vulnerabilities
npm audit --audit-level=high

# Check outdated packages
npm outdated
```

### Automated Checks (CI/CD)

```yaml
# .github/workflows/security.yml
name: Security Scan

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run npm audit
        run: npm audit --audit-level=high
        continue-on-error: true
      
      - name: Run Snyk Security Scan
        uses: snyk/actions/node@master
        env:
          SNYK_TOKEN: ${{ secrets.SNYK_TOKEN }}
```

### Dependency Rules

1. **Pin dependency versions** in `package.json` (use exact versions, not ranges).
2. **Review lockfile changes** in pull requests for unexpected dependency changes.
3. **Avoid deprecated packages** — check npm package health before adding.
4. **Regularly update dependencies** — schedule monthly dependency updates.
5. **Remove unused dependencies** — use `depcheck` or similar tools.
6. **Never use `npm install -g`** in production.
7. **Use `npm ci`** in CI/CD (clean install from lockfile).

---

## Security Headers Checklist

### Response Headers to Verify

| Header | Expected Value | Status |
|--------|---------------|--------|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | ✅ |
| `X-Content-Type-Options` | `nosniff` | ✅ |
| `X-Frame-Options` | `DENY` | ✅ |
| `X-XSS-Protection` | `1; mode=block` | ✅ |
| `Content-Security-Policy` | `default-src 'self'; ...` | ✅ |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | ✅ |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | ✅ |
| `Cross-Origin-Embedder-Policy` | `require-corp` | ✅ |
| `Cross-Origin-Opener-Policy` | `same-origin` | ✅ |
| `Cross-Origin-Resource-Policy` | `same-origin` | ✅ |

---

## Incident Response

### Security Incident Types

| Incident | Severity | Example |
|----------|----------|---------|
| Data Breach | Critical | Database compromised, user data exposed |
| Account Takeover | High | Attacker gains access to user accounts |
| Service Disruption | High | DDoS attack, resource exhaustion |
| XSS/CSRF Exploit | Medium | Stored XSS affecting other users |
| Dependency Vulnerability | Medium | Known CVE in a dependency |
| Rate Limit Bypass | Low | Attacker bypasses rate limiting |

### Incident Response Steps

1. **Detect** — Identify the security incident via monitoring, logs, or user reports.
2. **Contain** — Limit the damage (revoke tokens, block IPs, take services offline if needed).
3. **Assess** — Determine the scope, impact, and root cause.
4. **Remediate** — Fix the vulnerability, rotate secrets, restore from backup.
5. **Notify** — Inform affected users (if required by law), notify authorities (GDPR: 72 hours).
6. **Post-Mortem** — Document what happened, why, and how to prevent recurrence.

### Emergency Commands

```bash
# Revoke all user sessions (if database compromised)
UPDATE "RefreshToken" SET "revokedAt" = NOW() WHERE "revokedAt" IS NULL;

# Rotate JWT secrets
# 1. Update JWT_ACCESS_SECRET and JWT_REFRESH_SECRET in environment
# 2. Restart the application
# 3. All existing access tokens become invalid immediately

# Block an IP address (via nginx)
deny 192.168.1.100;

# Rate limit specific route (emergency)
@Throttle({ default: { limit: 1, ttl: 60000 } })
@Post('login')
```

---

## Good & Bad Examples

### Example 1: Input Validation

#### ✅ Good

```typescript
@Post()
async create(@Body() dto: CreateCourseDto) {
  // DTO validation handles:
  // - Type checking (title must be string)
  // - Length validation (3-200 chars)
  // - Pattern validation (no dangerous characters)
  // - Whitelisting (unknown properties rejected)
  return this.coursesService.create(dto);
}
```

#### ❌ Bad

```typescript
@Post()
async create(@Body() body: any) {
  // No validation at all — attacker can:
  // - Send arbitrary data (e.g., price: -1000000)
  // - Inject malicious scripts in text fields
  // - Override internal fields (e.g., isAdmin: true)
  return this.prisma.course.create({ data: body });
}
```

### Example 2: SQL Injection

#### ✅ Good

```typescript
@Get('search')
async search(@Query('q') query: string) {
  // Safe: Prisma parameterized queries
  return this.prisma.course.findMany({
    where: {
      OR: [
        { title: { contains: query } },
        { description: { contains: query } },
      ],
    },
  });
}
```

#### ❌ Bad

```typescript
@Get('search')
async search(@Query('q') query: string) {
  // DANGEROUS: Raw string interpolation
  return this.prisma.$queryRawUnsafe(`
    SELECT * FROM courses
    WHERE title ILIKE '%${query}%'
    OR description ILIKE '%${query}%'
  `);
}
```

### Example 3: Secrets Management

#### ✅ Good

```typescript
@Injectable()
export class DatabaseConfig {
  constructor(private configService: ConfigService) {
    const url = this.configService.get<string>('DATABASE_URL');
    if (!url) {
      throw new Error('DATABASE_URL is required');
    }
  }
}
```

#### ❌ Bad

```typescript
// Hardcoded credentials in source code
const DATABASE_URL = 'postgresql://admin:Password123!@localhost:5432/prod';
const JWT_SECRET = 'supersecretkey123';
```

### Example 4: Error Handling (Information Leakage)

#### ✅ Good

```typescript
@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let statusCode = 500;
    let message = 'Internal server error';

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      // Use generic messages in production
      if (process.env.NODE_ENV === 'production' && statusCode === 500) {
        message = 'Internal server error';
      } else {
        message = exception.message;
      }
    }

    response.status(statusCode).json({
      success: false,
      message,
      statusCode,
      timestamp: new Date().toISOString(),
    });
  }
}
```

#### ❌ Bad

```typescript
@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    // Leaks internal details
    response.status(500).json({
      error: exception.message,
      stack: exception.stack,   // Exposes code structure
      sql: exception.query,     // Exposes SQL queries
    });
  }
}
```

### Example 5: File Upload

#### ✅ Good

```typescript
@Post('upload')
@UseInterceptors(FileInterceptor('file', {
  storage: diskStorage({
    destination: './uploads',
    filename: (req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '');
      cb(null, `${Date.now()}-${safeName}`);
    },
  }),
  fileFilter: (req, file, cb) => {
    if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
      cb(new BadRequestException('Only JPEG and PNG allowed'), false);
    } else {
      cb(null, true);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
}))
async uploadFile(@UploadedFile() file: Express.Multer.File) {
  return { filename: file.filename };
}
```

#### ❌ Bad

```typescript
@Post('upload')
@UseInterceptors(FileInterceptor('file'))
async uploadFile(@UploadedFile() file: Express.Multer.File) {
  // No validation:
  // - Attacker can upload executable files (.exe, .sh, .php)
  // - Attacker can upload extremely large files (DoS)
  // - Attacker can use path traversal in filename
  // - No file type verification
  return { path: `/uploads/${file.originalname}` };
}
```

---

## Checklist

### Pre-Deployment Security Checklist

- [ ] Helmet.js configured with strict CSP headers
- [ ] CORS configured with specific origins (no wildcard)
- [ ] Rate limiting configured globally and per-endpoint
- [ ] Global ValidationPipe with whitelist and forbidNonWhitelisted
- [ ] All DTOs have proper class-validator decorators
- [ ] No raw SQL queries (all via Prisma parameterized queries)
- [ ] CSP headers set and restrictive
- [ ] CSRF protection in place (SameSite cookies or CSRF tokens)
- [ ] JWT access tokens expire in 15 minutes or less
- [ ] JWT refresh tokens expire in 7 days or less
- [ ] Passwords hashed with bcrypt (12 rounds minimum)
- [ ] httpOnly, secure, sameSite cookies configured correctly
- [ ] No secrets in source code (all in environment variables)
- [ ] .env in .gitignore
- [ ] HTTPS configured at the load balancer/proxy level
- [ ] HSTS headers set (max-age 31536000)
- [ ] File uploads validated (MIME type, size, filename)
- [ ] Audit logging implemented for sensitive operations
- [ ] npm audit passes (no critical or high vulnerabilities)

### Development Checklist

- [ ] No console.log statements in production code
- [ ] No debug endpoints left in the codebase
- [ ] No hardcoded IP addresses or URLs
- [ ] No TODO comments with security implications
- [ ] All inputs validated before processing
- [ ] Error messages do not leak sensitive information
- [ ] No commented-out security checks
- [ ] .env.example up to date with all required variables

### Code Review Security Checklist

- [ ] Endpoint has appropriate authentication guard
- [ ] Endpoint has appropriate authorization check
- [ ] No business logic bypass possible without authentication
- [ ] Input is validated, sanitized, and type-checked
- [ ] Output does not expose sensitive data
- [ ] No SQL injection vectors (parameterized queries only)
- [ ] No XSS vectors (CSP, output encoding)
- [ ] No CSRF vulnerabilities (SameSite, tokens)
- [ ] Rate limiting applied to expensive/auth endpoints
- [ ] File uploads are secured (type, size, path)
- [ ] Error handling does not leak stack traces or internals
- [ ] Dependencies are up to date with no known vulnerabilities

### Continuous Monitoring

- [ ] Security headers verified with securityheaders.com
- [ ] npm audit run weekly
- [ ] Dependency updates reviewed monthly
- [ ] Access logs reviewed for suspicious patterns
- [ ] Failed login attempts monitored
- [ ] Rate limit triggers monitored
- [ ] Database query performance monitored (slow queries)
- [ ] File upload patterns monitored (unusual sizes/types)

### Incident Response Readiness

- [ ] Incident response plan documented
- [ ] Emergency contacts accessible (on-call rotation)
- [ ] Database backups tested (restore verified)
- [ ] Secret rotation runbook documented
- [ ] Log analysis tools configured (ELK, Datadog, etc.)
- [ ] Communication template for user notification drafted
