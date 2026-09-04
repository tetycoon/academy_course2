# Auth Module

## Purpose
Handle customer authentication using Email OTP-based login. No password-based authentication. Manages OTP generation, verification, JWT token issuance, and token refresh lifecycle.

## Current Session Behaviour

- Customer authentication uses email OTP; the admin console uses email/password authentication.
- Access tokens are held in memory. The rotating refresh token is stored in the HTTP-only `refresh_token` cookie,
  scoped to `/api/auth/refresh`.
- The browser hydrates a saved profile by refreshing its session before treating it as authenticated.
- All concurrent 401 retries share one refresh request. This is required because a refresh token is single-use:
  parallel refresh calls would otherwise reuse the old token and revoke the session.
- If refresh fails, the relevant admin or customer Zustand session is cleared; the user must sign in again.

## Frontend

### Components
| Component | Route | Description |
|-----------|-------|-------------|
| `LoginPage` | `/login` | Email input, OTP input, auto-submit on 6 digits |
| `OtpInput` | — | 6-digit OTP field with auto-focus and paste support |
| `EnrollOtpModal` | — | Modal during enrollment flow — collects email, sends OTP, verifies |
| `AuthGuard` | — | Wrapper component — redirects to `/login` if no valid token |
| `AdminGuard` | — | Wrapper component — redirects if role !== ADMIN |

### Hooks
| Hook | Description |
|------|-------------|
| `useAuth` | `sendOtp(email)`, `verifyOtp(email, otp)`, `logout()`, `refreshToken()` |
| `useAuthStore` | Zustand store — `accessToken`, `customer`, `isAuthenticated`, `isAdmin` |

### States
- **Login**: Collect email → Send OTP → Show OTP input → Verify → Redirect
- **Enroll Flow**: Enroll Click → OtpModal → Verify → Customer Details Form → Razorpay
- **Token Refresh**: Axios interceptor catches 401 → calls `/api/auth/refresh` → retries original request
- **Logout**: Clear Zustand store → call `/api/auth/logout` → redirect to `/`
- **Loading**: Button spinner during OTP send/verify
- **Error**: Invalid OTP toast, expired OTP toast, network error
- **Edge Cases**: OTP resend (30s cooldown), max 3 attempts lockout, browser tab close clears session

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/otp/send` | Public | Send 6-digit OTP to email |
| `POST` | `/api/auth/otp/verify` | Public | Verify OTP, issue tokens |
| `POST` | `/api/auth/login` | Public | Admin email/password login |
| `POST` | `/api/auth/refresh` | Cookie | Refresh access token |
| `POST` | `/api/auth/logout` | JWT | Revoke the active auth session |

### DTOs

```typescript
// SendOtpDto
{ email: string } // validated email format

// VerifyOtpDto
{ email: string, otp: string } // 6-digit string

// AuthResponse
{
  accessToken: string,
  customer?: Customer,      // null for first-time (pre-payment)
  isNewCustomer: boolean,   // true if no existing Customer record
  expiresIn: number         // 900 seconds (15 min)
}
```

### Service Methods

| Method | Description |
|--------|-------------|
| `sendOtp(email)` | Generate 6-digit OTP, hash, store in OTPSession with 5-min TTL, send email |
| `verifyOtp(email, otp)` | Find latest OTPSession, verify hash, mark verified, issue JWT pair |
| `refresh(refreshToken)` | Verify and rotate the database-backed refresh session, then issue a new access token |
| `logout(sessionId)` | Revoke the active database-backed auth session |

### Guards
| Guard | Scope | Logic |
|-------|-------|-------|
| `JwtAuthGuard` | Global (except `@Public()`) | Extract Bearer token, verify, attach `req.user` |
| `AdminGuard` | Admin routes | Check `req.user.role === 'admin'` |

## Database Schema

### OTPSession (Temporary Table)

```prisma
model OTPSession {
  id         String   @id @default(uuid())
  email      String
  otpHash    String
  expiresAt  DateTime
  verifiedAt DateTime?
  createdAt  DateTime @default(now())

  @@index([email])
  @@index([expiresAt])
}
```

### Redis Cache
| Key Pattern | TTL | Value |
|-------------|-----|-------|
| `otp:{email}` | 5 min | `{ hash, attempts }` |
| `refresh:{customerId}` | 7 days | Refresh token JWT |
| `rate:otp:{email}` | 1 min | Request counter (max 3) |

## Module Relationships

```
AuthModule
  ├── OTPSession table (temporary storage)
  ├── Redis (refresh tokens, rate limiting)
  ├── EmailService (send OTP emails)
  └── CustomersModule (identify isNewCustomer / return customer)
```

### Flow Dependencies
- `verifyOtp` → calls `CustomersService.findByEmail()` to determine `isNewCustomer`
- First-time flow → redirects to Customer Details form (collected, passed to Payment)
- Returning customer → issues JWT → redirects to Dashboard
