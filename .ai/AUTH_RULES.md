# Authentication & Authorization Rules

## Table of Contents
1. [Purpose & Scope](#purpose--scope)
2. [Authentication Flow Overview](#authentication-flow-overview)
3. [JWT Configuration](#jwt-configuration)
4. [Access Tokens](#access-tokens)
5. [Refresh Tokens](#refresh-tokens)
6. [Cookie Configuration](#cookie-configuration)
7. [Password Hashing](#password-hashing)
8. [Auth Modules & Structure](#auth-modules--structure)
9. [Endpoints](#endpoints)
10. [Guards](#guards)
11. [Role-Based Access Control](#role-based-access-control)
12. [Public Routes](#public-routes)
13. [Current User Decorator](#current-user-decorator)
14. [Rate Limiting](#rate-limiting)
15. [Token Rotation & Revocation](#token-rotation--revocation)
16. [Session Management](#session-management)
17. [Security Considerations](#security-considerations)
18. [Testing Auth](#testing-auth)
19. [Good & Bad Examples](#good--bad-examples)
20. [Checklist](#checklist)

---

## Purpose & Scope

This document defines the **mandatory** rules for authentication and authorization in this project. The system uses **JWT-based authentication** with **access tokens** (short-lived) and **refresh tokens** (long-lived with rotation).

These rules ensure:
- Secure user identity verification
- Protection against common auth attacks (CSRF, XSS, token theft)
- Stateless scalability with JWT
- Fine-grained role-based access control
- Compliance with security best practices

---

## Authentication Flow Overview

```
┌──────────┐         ┌──────────────┐         ┌──────────┐
│  Client  │         │   Backend    │         │  DB      │
└────┬─────┘         └──────┬───────┘         └────┬─────┘
     │                      │                      │
     │  POST /auth/login    │                      │
     │  {email, password}   │                      │
     ├─────────────────────>│                      │
     │                      │  Find user by email  │
     │                      ├─────────────────────>│
     │                      │  User data           │
     │                      │<─────────────────────┤
     │                      │                      │
     │                      │  Verify bcrypt hash  │
     │                      │  Generate access JWT │
     │                      │  Generate refresh JWT│
     │                      │  Store refresh hash  │
     │                      ├─────────────────────>│
     │                      │                      │
     │  Set-Cookie:         │                      │
     │  access_token=...    │                      │
     │  (httpOnly,secure,   │                      │
     │   sameSite=strict)   │                      │
     │<─────────────────────┤                      │
     │                      │                      │
     │  {user, tokenInfo}   │                      │
     │<─────────────────────┤                      │
```

---

## JWT Configuration

### Environment Variables

```env
# JWT Secrets (minimum 256-bit random string)
JWT_ACCESS_SECRET="your-access-secret-min-32-chars-long"
JWT_REFRESH_SECRET="your-refresh-secret-min-32-chars-long"

# Token Expiry
JWT_ACCESS_EXPIRY="15m"
JWT_REFRESH_EXPIRY="7d"
```

### JWT Module Configuration

```typescript
// auth/jwt.config.ts
import { registerAs } from '@nestjs/config';

export default registerAs('jwt', () => ({
  accessSecret: process.env.JWT_ACCESS_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  accessExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
  refreshExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
}));
```

### JWT Payload Structure

```typescript
// auth/interfaces/jwt-payload.interface.ts
export interface JwtPayload {
  sub: string;    // User ID (UUID)
  email: string;  // User email
  role: Role;     // User role (STUDENT, INSTRUCTOR, ADMIN)
  iat: number;    // Issued at timestamp
  exp: number;    // Expiration timestamp
}
```

### JWT Rules

1. **Never** include sensitive data in the JWT payload (password, SSN, credit card, etc.).
2. The payload only contains: `sub` (userId), `email`, `role`, `iat`, `exp`.
3. JWTs are signed with HS256 (HMAC with SHA-256) using a secret minimum 32 characters.
4. Access and refresh tokens use different signing secrets.

---

## Access Tokens

### Configuration

- **Expiry:** 15 minutes (`15m`)
- **Storage:** httpOnly cookie (never localStorage, never sessionStorage)
- **Signing:** HS256 with `JWT_ACCESS_SECRET`
- **Usage:** Sent with every authenticated request via cookie

### Generation

```typescript
// auth/services/token.service.ts
import { Injectable } from '@nestjs/common';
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

  async generateAccessToken(payload: { sub: string; email: string; role: string }) {
    return this.jwtService.signAsync(payload, {
      secret: this.config.accessSecret,
      expiresIn: this.config.accessExpiry,
    });
  }

  async verifyAccessToken(token: string): Promise<JwtPayload> {
    return this.jwtService.verifyAsync<JwtPayload>(token, {
      secret: this.config.accessSecret,
    });
  }
}
```

### Cookie Settings (Access Token)

```typescript
const accessTokenCookieOptions = {
  httpOnly: true,           // Not accessible via JavaScript
  secure: process.env.NODE_ENV === 'production', // HTTPS only in production
  sameSite: 'strict' as const, // CSRF protection
  path: '/',
  maxAge: 15 * 60 * 1000,  // 15 minutes in milliseconds
};
```

---

## Refresh Tokens

### Configuration

- **Expiry:** 7 days (`7d`)
- **Storage:** Database (hashed), plus returned to client
- **Signing:** HS256 with `JWT_REFRESH_SECRET`
- **Rotation:** Old token invalidated on each refresh
- **Reuse detection:** If a rotated token is reused, all sessions are revoked

### Database Schema

```prisma
model RefreshToken {
  id        String   @id @default(uuid())
  tokenHash String   // bcrypt hash of the refresh token
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())
  revokedAt DateTime?

  @@index([userId])
  @@index([tokenHash])
  @@index([expiresAt])
}
```

### Generation & Storage

```typescript
async generateRefreshToken(userId: string): Promise<string> {
  const refreshToken = crypto.randomUUID(); // Or use JWT
  const tokenHash = await bcrypt.hash(refreshToken, 12);

  await this.prisma.refreshToken.create({
    data: {
      tokenHash,
      userId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    },
  });

  return refreshToken;
}
```

### Rotation Logic

```typescript
async rotateRefreshToken(oldToken: string): Promise<{ accessToken: string; refreshToken: string }> {
  // Find all tokens matching the old token (hash comparison)
  const existingTokens = await this.prisma.refreshToken.findMany({
    where: {
      userId: /* from decoded old token */,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
  });

  // Find the matching token by comparing hashes
  let matchedToken: RefreshToken | null = null;
  for (const token of existingTokens) {
    const isMatch = await bcrypt.compare(oldToken, token.tokenHash);
    if (isMatch) {
      matchedToken = token;
      break;
    }
  }

  if (!matchedToken) {
    // Possible token reuse attack — revoke all tokens for this user
    await this.revokeAllUserTokens(matchedToken.userId);
    throw new UnauthorizedException('Token has been compromised');
  }

  // Revoke old token
  await this.prisma.refreshToken.update({
    where: { id: matchedToken.id },
    data: { revokedAt: new Date() },
  });

  // Generate new tokens
  const newRefreshToken = await this.generateRefreshToken(matchedToken.userId);
  const newAccessToken = await this.generateAccessToken({
    sub: matchedToken.userId,
    email: user.email,
    role: user.role,
  });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}
```

### Cookie Settings (Refresh Token)

```typescript
const refreshTokenCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/api/auth/refresh', // Only sent to refresh endpoint
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in milliseconds
};
```

---

## Cookie Configuration

### Complete Cookie Helper

```typescript
// auth/helpers/cookie.helper.ts
import { Response } from 'express';
import { CookieOptions } from 'express';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

const defaultOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
};

export function setAuthCookies(
  response: Response,
  accessToken: string,
  refreshToken: string,
) {
  response.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    ...defaultOptions,
    maxAge: 15 * 60 * 1000, // 15 minutes
  });

  response.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...defaultOptions,
    path: '/api/auth/refresh', // Only sent to refresh endpoint
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

export function clearAuthCookies(response: Response) {
  response.clearCookie(ACCESS_TOKEN_COOKIE, { ...defaultOptions });
  response.clearCookie(REFRESH_TOKEN_COOKIE, {
    ...defaultOptions,
    path: '/api/auth/refresh',
  });
}
```

### Cookie Comparison

| Setting        | Development       | Production        |
|----------------|-------------------|-------------------|
| `httpOnly`     | `true`            | `true`            |
| `secure`       | `false`           | `true`            |
| `sameSite`     | `strict`          | `strict`          |
| `path`         | `/`               | `/`               |
| `maxAge`       | Token-dependent   | Token-dependent   |

---

## Password Hashing

### Configuration

- **Algorithm:** bcrypt
- **Rounds:** 12 (minimum)
- **Library:** `bcrypt` (or `bcryptjs` for cross-platform)

### Implementation

```typescript
// auth/services/password.service.ts
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

@Injectable()
export class PasswordService {
  private readonly SALT_ROUNDS = 12;

  async hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.SALT_ROUNDS);
  }

  async compare(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
```

### Password Validation Rules

```typescript
// auth/dto/register.dto.ts
import { IsString, MinLength, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'john@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'John Doe' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'P@ssw0rd!' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/, {
    message: 'Password must contain at least one uppercase, one lowercase, one number, and one special character',
  })
  password: string;
}
```

### Password Storage Rules

1. **Never** store plain-text passwords.
2. **Never** log passwords or password hashes.
3. **Never** return password hash in any API response.
4. **Never** use MD5, SHA1, or unsalted SHA256 for passwords.

---

## Auth Modules & Structure

### Directory Structure

```
src/auth/
├── auth.module.ts
├── auth.controller.ts
├── auth.service.ts
├── jwt.config.ts
├── decorators/
│   ├── current-user.decorator.ts
│   ├── public.decorator.ts
│   ├── roles.decorator.ts
├── guards/
│   ├── jwt-auth.guard.ts
│   ├── roles.guard.ts
├── interfaces/
│   ├── jwt-payload.interface.ts
│   ├── auth-request.interface.ts
├── dto/
│   ├── login.dto.ts
│   ├── register.dto.ts
│   ├── refresh.dto.ts
├── services/
│   ├── token.service.ts
│   ├── password.service.ts
├── helpers/
│   ├── cookie.helper.ts
├── strategies/
│   ├── jwt.strategy.ts
```

### Auth Module Registration

```typescript
// auth/auth.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokenService } from './services/token.service';
import { PasswordService } from './services/password.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import jwtConfig from './jwt.config';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.accessSecret'),
        signOptions: {
          expiresIn: configService.get<string>('jwt.accessExpiry'),
        },
      }),
      inject: [ConfigService],
    }),
    ConfigModule.forFeature(jwtConfig),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    PasswordService,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [JwtAuthGuard, RolesGuard, TokenService],
})
export class AuthModule {}
```

---

## Endpoints

### POST /auth/register

**Purpose:** Create a new user account and return auth tokens.

```typescript
@Public()
@Post('register')
@HttpCode(HttpStatus.CREATED)
@ApiOperation({ summary: 'Register a new user' })
@ApiResponse({ status: 201, description: 'User registered successfully' })
@ApiResponse({ status: 409, description: 'Email already exists' })
@ApiResponse({ status: 422, description: 'Validation failed' })
@Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute
async register(
  @Body() dto: RegisterDto,
  @Res({ passthrough: true }) response: Response,
) {
  const { user, accessToken, refreshToken } = await this.authService.register(dto);
  setAuthCookies(response, accessToken, refreshToken);
  return { user, message: 'Registration successful' };
}
```

### POST /auth/login

**Purpose:** Authenticate existing user and return auth tokens.

```typescript
@Public()
@Post('login')
@HttpCode(HttpStatus.OK)
@ApiOperation({ summary: 'Login with email and password' })
@ApiResponse({ status: 200, description: 'Login successful' })
@ApiResponse({ status: 401, description: 'Invalid credentials' })
@Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
async login(
  @Body() dto: LoginDto,
  @Res({ passthrough: true }) response: Response,
) {
  const { user, accessToken, refreshToken } = await this.authService.login(dto);
  setAuthCookies(response, accessToken, refreshToken);
  return { user, message: 'Login successful' };
}
```

### POST /auth/refresh

**Purpose:** Rotate refresh token and issue new access token.

```typescript
@Public()
@Post('refresh')
@HttpCode(HttpStatus.OK)
@ApiOperation({ summary: 'Refresh access token' })
@ApiResponse({ status: 200, description: 'Token refreshed' })
@ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
async refresh(
  @Cookie(REFRESH_TOKEN_COOKIE) refreshToken: string,
  @Res({ passthrough: true }) response: Response,
) {
  if (!refreshToken) {
    throw new UnauthorizedException('Refresh token not provided');
  }

  const { accessToken, newRefreshToken } = await this.authService.refresh(refreshToken);
  setAuthCookies(response, accessToken, newRefreshToken);
  return { message: 'Token refreshed' };
}
```

### POST /auth/logout

**Purpose:** Invalidate refresh token and clear cookies.

```typescript
@Post('logout')
@HttpCode(HttpStatus.OK)
@ApiOperation({ summary: 'Logout and invalidate tokens' })
@ApiResponse({ status: 200, description: 'Logged out successfully' })
async logout(
  @CurrentUser() user: JwtPayload,
  @Cookie(REFRESH_TOKEN_COOKIE) refreshToken: string,
  @Res({ passthrough: true }) response: Response,
) {
  if (refreshToken) {
    await this.authService.logout(user.sub, refreshToken);
  }
  clearAuthCookies(response);
  return { message: 'Logged out successfully' };
}
```

### GET /auth/me

**Purpose:** Get current authenticated user's profile.

```typescript
@Get('me')
@ApiOperation({ summary: 'Get current user profile' })
@ApiResponse({ status: 200, description: 'User profile' })
@ApiResponse({ status: 401, description: 'Unauthorized' })
async getProfile(@CurrentUser() user: JwtPayload) {
  return this.authService.getProfile(user.sub);
}
```

---

## Guards

### JwtAuthGuard (Default Guard)

Applied **globally** to protect all routes by default.

```typescript
// auth/guards/jwt-auth.guard.ts
import { Injectable, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private reflector: Reflector) {
    super();
  }

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    return super.canActivate(context);
  }

  handleRequest(err: any, user: any) {
    if (err || !user) {
      throw err || new UnauthorizedException('Authentication required');
    }
    return user;
  }
}
```

### JWT Strategy (Passport)

```typescript
// auth/strategies/jwt.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          return request?.cookies?.access_token;
        },
        ExtractJwt.fromAuthHeaderAsBearerToken(), // Fallback for testing
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.accessSecret'),
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, deletedAt: true },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User not found or deactivated');
    }

    return payload;
  }
}
```

### Global Guard Registration

```typescript
// main.ts or app.module.ts
import { APP_GUARD } from '@nestjs/core';

@Module({
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule {}
```

---

## Role-Based Access Control

### RolesGuard

```typescript
// auth/guards/roles.guard.ts
import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { Role } from '../enums/role.enum';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true; // No roles required = allowed
    }

    const { user } = context.switchToHttp().getRequest();
    const hasRole = requiredRoles.includes(user.role);

    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Required roles: ${requiredRoles.join(', ')}`,
      );
    }

    return true;
  }
}
```

### Roles Decorator

```typescript
// auth/decorators/roles.decorator.ts
import { SetMetadata } from '@nestjs/common';
import { Role } from '../enums/role.enum';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
```

### Role Enum

```typescript
// auth/enums/role.enum.ts
export enum Role {
  STUDENT = 'STUDENT',
  INSTRUCTOR = 'INSTRUCTOR',
  ADMIN = 'ADMIN',
}
```

### Usage Examples

```typescript
// Controller-level: All routes require ADMIN role
@Roles(Role.ADMIN)
@Controller({ path: 'admin/users', version: '1' })
export class AdminUsersController {
  @Get()
  async findAll() { ... }
}

// Method-level: Only INSTRUCTORS and ADMINS can create courses
@Roles(Role.INSTRUCTOR, Role.ADMIN)
@Post()
async create(@Body() dto: CreateCourseDto) { ... }

// Mixed: Role required for specific operations
@Roles(Role.ADMIN)
@Delete(':id')
async remove(@Param('id') id: string) { ... }
```

---

## Public Routes

### Public Decorator

```typescript
// auth/decorators/public.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
```

### Usage

```typescript
@Public()
@Post('login')
async login(@Body() dto: LoginDto) { ... }

@Public()
@Get('public/courses')
async getPublicCourses() { ... }

// Public at controller level
@Public()
@Controller({ path: 'webhooks', version: '1' })
export class WebhooksController { ... }
```

---

## Current User Decorator

```typescript
// auth/decorators/current-user.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

export const CurrentUser = createParamDecorator(
  (data: keyof JwtPayload | undefined, ctx: ExecutionContext): JwtPayload | any => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as JwtPayload;

    if (!user) {
      return null;
    }

    return data ? user[data] : user;
  },
);
```

### Usage

```typescript
// Get full user payload
@Get('profile')
async getProfile(@CurrentUser() user: JwtPayload) {
  return user;
}

// Get specific field
@Get('my-id')
async getMyId(@CurrentUser('sub') userId: string) {
  return userId;
}
```

---

## Rate Limiting

### Auth-Specific Rate Limits

```typescript
// auth/auth.controller.ts
import { Throttle } from '@nestjs/throttler';

@Public()
@Throttle({ default: { limit: 5, ttl: 60000 } }) // 5 requests per minute
@Post('register')
async register(...) { ... }

@Public()
@Throttle({ default: { limit: 10, ttl: 60000 } }) // 10 requests per minute
@Post('login')
async login(...) { ... }

@Public()
@Throttle({ default: { limit: 20, ttl: 60000 } }) // 20 requests per minute
@Post('refresh')
async refresh(...) { ... }
```

### Global Throttler Configuration

```typescript
// app.module.ts
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute window
        limit: 100, // 100 requests per window (general)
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

---

## Token Rotation & Revocation

### Token Rotation Flow

```
1. Client sends refresh token to /auth/refresh
2. Server verifies refresh token signature
3. Server finds matching token in database (hash comparison)
4a. If found: revoke old token, create new access + refresh tokens
4b. If NOT found (reuse detection): revoke ALL tokens for user (compromise detected)
5. Server returns new tokens
```

### Reuse Detection Implementation

```typescript
async refresh(refreshToken: string) {
  // Decode without verifying to get userId
  const payload = this.jwtService.decode(refreshToken) as any;
  if (!payload || !payload.sub) {
    throw new UnauthorizedException('Invalid refresh token');
  }

  // Find all active refresh tokens for user
  const userTokens = await this.prisma.refreshToken.findMany({
    where: {
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
  });

  // Check if the provided token matches any stored hash
  let matchedToken: RefreshToken | null = null;
  for (const token of userTokens) {
    if (await bcrypt.compare(refreshToken, token.tokenHash)) {
      matchedToken = token;
      break;
    }
  }

  // Token reuse detection
  if (!matchedToken) {
    // Someone is trying to reuse a rotated token — revoke all sessions
    await this.prisma.refreshToken.updateMany({
      where: { userId: payload.sub, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    throw new UnauthorizedException(
      'Token has been compromised. All sessions have been revoked.',
    );
  }

  // Revoke old token
  await this.prisma.refreshToken.update({
    where: { id: matchedToken.id },
    data: { revokedAt: new Date() },
  });

  // Get user data
  const user = await this.prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true },
  });

  if (!user) {
    throw new UnauthorizedException('User not found');
  }

  // Generate new tokens
  const newAccessToken = await this.tokenService.generateAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  const newRefreshToken = await this.generateRefreshToken(user.id);

  return { accessToken: newAccessToken, newRefreshToken };
}
```

### Revocation Scenarios

| Scenario                  | Action                                    |
|---------------------------|-------------------------------------------|
| User logs out             | Revoke current refresh token              |
| User changes password     | Revoke all refresh tokens                 |
| Token reuse detected      | Revoke all tokens for the user            |
| Admin deactivates user    | Revoke all tokens for the user            |
| Token expires naturally   | Token becomes invalid; no action needed   |
| User deletes account      | Revoke all tokens + cascade delete        |

---

## Session Management

### View Active Sessions

```typescript
@Get('sessions')
@ApiOperation({ summary: 'List all active sessions' })
async getActiveSessions(@CurrentUser('sub') userId: string) {
  return this.prisma.refreshToken.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      createdAt: true,
      expiresAt: true,
    },
    orderBy: { createdAt: 'desc' },
  });
}
```

### Revoke Specific Session

```typescript
@Delete('sessions/:sessionId')
@ApiOperation({ summary: 'Revoke a specific session' })
async revokeSession(
  @CurrentUser('sub') userId: string,
  @Param('sessionId') sessionId: string,
) {
  const session = await this.prisma.refreshToken.findFirst({
    where: { id: sessionId, userId, revokedAt: null },
  });

  if (!session) {
    throw new NotFoundException('Session not found');
  }

  await this.prisma.refreshToken.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });

  return { message: 'Session revoked' };
}
```

---

## Security Considerations

### Token Storage Rules

| Storage Method | Acceptable? | Reason                        |
|----------------|-------------|-------------------------------|
| httpOnly Cookie| ✅ Yes      | Not accessible via JS         |
| Secure Cookie  | ✅ Yes      | Encrypted in transit          |
| localStorage   | ❌ No       | Vulnerable to XSS             |
| sessionStorage | ❌ No       | Vulnerable to XSS             |
| URL params     | ❌ No       | Leaks in logs/referrer       |
| Custom header  | ⚠️ Fallback | Acceptable for mobile/API     |

### CSRF Protection

1. **SameSite=Strict** on cookies prevents CSRF by default.
2. If SameSite is not sufficient (e.g., subdomain scenario), implement CSRF tokens:
   - Generate CSRF token on login
   - Return CSRF token in response body (not cookie)
   - Client sends CSRF token in `X-CSRF-Token` header
   - Server validates CSRF token for state-changing requests

### XSS Protection

1. httpOnly cookies prevent token theft via XSS.
2. Helmet.js CSP headers prevent script injection.
3. Input sanitization prevents stored XSS in user-generated content.

### Brute Force Protection

1. Rate limiting on `/auth/login` and `/auth/register`.
2. Optional: Account lockout after N failed attempts.
3. Optional: CAPTCHA after suspicious activity.

### Sensitive Data Exposure

```typescript
// ✅ Good — Never expose sensitive data
@Injectable()
export class UserMapper {
  toResponse(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
      // passwordHash is NOT included
    };
  }
}

// ✅ Good — Always exclude passwordHash from Prisma queries
await this.prisma.user.findUnique({
  where: { id },
  select: {
    id: true,
    email: true,
    name: true,
    role: true,
    createdAt: true,
    updatedAt: true,
  },
});
```

---

## Testing Auth

### Unit Test Examples

```typescript
// auth.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PasswordService } from './services/password.service';
import { TokenService } from './services/token.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConflictException, UnauthorizedException } from '@nestjs/common';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaService;
  let passwordService: PasswordService;
  let tokenService: TokenService;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        PasswordService,
        TokenService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: 'JWT_MODULE_OPTIONS', useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  describe('register', () => {
    it('should throw ConflictException when email already exists', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing-id' });
      await expect(
        service.register({
          email: 'test@test.com',
          name: 'Test',
          password: 'P@ssw0rd!',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should create user and return tokens', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue({
        id: 'new-id',
        email: 'test@test.com',
        name: 'Test',
        role: 'STUDENT',
      });

      const result = await service.register({
        email: 'test@test.com',
        name: 'Test',
        password: 'P@ssw0rd!',
      });

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException when email not found', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ email: 'notfound@test.com', password: 'test' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
```

### E2E Test Examples

```typescript
// auth.e2e-spec.ts
import * as request from 'supertest';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { INestApplication } from '@nestjs/common';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('POST /auth/register - should create user and set cookies', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test-e2e@test.com',
        name: 'E2E Test',
        password: 'Test@123456',
      })
      .expect(201);

    expect(response.headers['set-cookie']).toBeDefined();
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe('test-e2e@test.com');
  });

  it('POST /auth/login - should authenticate and set cookies', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test-e2e@test.com',
        password: 'Test@123456',
      })
      .expect(200);

    expect(response.headers['set-cookie']).toBeDefined();
  });

  it('POST /auth/login - should reject invalid password', async () => {
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'test-e2e@test.com',
        password: 'wrong-password',
      })
      .expect(401);
  });

  it('GET /auth/me - should return current user', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'test-e2e@test.com', password: 'Test@123456' });

    const cookies = loginResponse.headers['set-cookie'];

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookies)
      .expect(200)
      .expect((res) => {
        expect(res.body.data.email).toBe('test-e2e@test.com');
      });
  });

  afterAll(async () => {
    await app.close();
  });
});
```

---

## Good & Bad Examples

### Example 1: Registration

#### ✅ Good

```typescript
async register(dto: RegisterDto) {
  // Check for existing user
  const existing = await this.prisma.user.findUnique({
    where: { email: dto.email },
  });

  if (existing) {
    throw new ConflictException('Email already registered');
  }

  // Hash password
  const passwordHash = await this.passwordService.hash(dto.password);

  // Create user in transaction
  const user = await this.prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    // Create initial profile
    await tx.profile.create({
      data: { userId: newUser.id },
    });

    return newUser;
  });

  // Generate tokens
  const accessToken = await this.tokenService.generateAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const refreshToken = await this.generateRefreshToken(user.id);

  return { user, accessToken, refreshToken };
}
```

#### ❌ Bad

```typescript
async register(dto: any) {
  // No validation, no duplicate check, no password hashing
  const user = await this.prisma.user.create({
    data: {
      email: dto.email,
      name: dto.name,
      password: dto.password, // Plain text!
    },
  });

  return { user, token: dto.password }; // Returns password as token!
}
```

### Example 2: Login

#### ✅ Good

```typescript
async login(dto: LoginDto) {
  const user = await this.prisma.user.findUnique({
    where: { email: dto.email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      passwordHash: true,
      deletedAt: true,
    },
  });

  if (!user || user.deletedAt) {
    // Use generic message to not reveal whether email exists
    throw new UnauthorizedException('Invalid email or password');
  }

  const isPasswordValid = await this.passwordService.compare(
    dto.password,
    user.passwordHash,
  );

  if (!isPasswordValid) {
    throw new UnauthorizedException('Invalid email or password');
  }

  const accessToken = await this.tokenService.generateAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const refreshToken = await this.generateRefreshToken(user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    accessToken,
    refreshToken,
  };
}
```

#### ❌ Bad

```typescript
async login(email: string, password: string) {
  const user = await this.prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new NotFoundException('User not found'); // Reveals existence
  }

  if (user.password === password) { // Plain text comparison!
    return { token: user.id };
  }

  throw new UnauthorizedException('Wrong password'); // Reveals email exists
}
```

### Example 3: Role Protection

#### ✅ Good

```typescript
@Roles(Role.ADMIN)
@Delete('users/:id')
@ApiOperation({ summary: 'Delete user (Admin only)' })
@ApiResponse({ status: 204, description: 'User deleted' })
@ApiResponse({ status: 403, description: 'Forbidden: Admin role required' })
async deleteUser(@Param('id') id: string) {
  return this.adminService.deleteUser(id);
}
```

#### ❌ Bad

```typescript
@Delete('users/:id')
async deleteUser(@Param('id') id: string, @Req() req: any) {
  // Manual, inconsistent role check
  if (req.user.role !== 'admin') {
    throw new ForbiddenException();
  }
  return this.prisma.user.delete({ where: { id } });
}
```

### Example 4: Token Handling

#### ✅ Good

```typescript
@Public()
@Post('refresh')
async refresh(
  @Cookie('refresh_token') token: string,
  @Res({ passthrough: true }) response: Response,
) {
  if (!token) {
    throw new UnauthorizedException('No refresh token provided');
  }

  const { accessToken, newRefreshToken } = await this.authService.refresh(token);
  setAuthCookies(response, accessToken, newRefreshToken);
  return { message: 'Token refreshed' };
}
```

#### ❌ Bad

```typescript
@Post('refresh')
async refresh(@Body('token') token: string) {
  // Token sent in request body (logged, stored in server logs)
  // No cookie-based approach
  return this.jwtService.sign({ userId: this.jwtService.verify(token).sub });
}
```

---

## Checklist

### Implementation

- [ ] JWT secrets are 32+ characters and stored in environment variables
- [ ] Access token expiry is 15 minutes or less
- [ ] Refresh token expiry is 7 days or less
- [ ] Access tokens stored in httpOnly, secure, sameSite cookies
- [ ] Refresh tokens stored in database as bcrypt hashes
- [ ] Refresh token rotation implemented (old token invalidated on refresh)
- [ ] Reuse detection implemented (all sessions revoked if rotated token reused)
- [ ] Password hashing uses bcrypt with 12 rounds minimum
- [ ] Password validation enforces minimum complexity requirements
- [ ] Login endpoint rate-limited (10 req/min)
- [ ] Register endpoint rate-limited (5 req/min)
- [ ] JwtAuthGuard registered as global guard
- [ ] @Public() decorator available for public routes
- [ ] @Roles() decorator and RolesGuard implemented
- [ ] @CurrentUser() decorator available
- [ ] Logout endpoint invalidates refresh token and clears cookies

### Security

- [ ] Passwords never returned in API responses
- [ ] Password hashes never returned in API responses
- [ ] Refresh tokens never exposed in URL, body, or logs
- [ ] Generic error messages for login failures ("Invalid email or password")
- [ ] No sensitive data in JWT payload (sub, email, role only)
- [ ] Cookie `path` correctly scoped (refresh token restricted to /auth/refresh)
- [ ] Helmet.js configured with CSP headers
- [ ] CORS configured with specific origins (not wildcard)
- [ ] SameSite=Strict on all auth cookies

### Testing

- [ ] Unit tests for register (success, duplicate email)
- [ ] Unit tests for login (success, wrong password, nonexistent user)
- [ ] Unit tests for refresh (success, expired token, reuse detection)
- [ ] Unit tests for logout (success, invalid token)
- [ ] E2E tests for full auth flow (register -> login -> refresh -> logout)
- [ ] E2E tests for protected routes (unauthenticated access)
- [ ] E2E tests for role-based access (authorized, unauthorized)
- [ ] Rate limiting tests for auth endpoints

### Code Review

- [ ] No plain-text passwords anywhere in code
- [ ] No tokens in localStorage or sessionStorage
- [ ] No custom auth implementations (use guards)
- [ ] No role checks in controller logic (use RolesGuard)
- [ ] All auth endpoints have Swagger documentation
- [ ] Refresh token rotation and reuse detection correctly implemented
- [ ] Cookie configuration correct for current environment
