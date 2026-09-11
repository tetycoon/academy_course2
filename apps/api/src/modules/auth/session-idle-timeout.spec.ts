import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthSessionRevocationReason, Role } from '@prisma/client';
import { JwtStrategy, IDLE_TIMEOUT_MS } from './strategies/jwt.strategy';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * A session must end after 30 minutes of inactivity, enforced on the server so
 * that reopening the tab, using another tab, or calling the API directly cannot
 * extend it. Watching a long video must NOT end it, because the player keeps
 * making authenticated requests while it plays.
 */
describe('Session idle timeout', () => {
  const PAYLOAD = { sub: 'customer-1', sid: 'session-1', role: Role.CUSTOMER };

  let strategy: JwtStrategy;
  let prisma: {
    authSession: { findFirst: jest.Mock; updateMany: jest.Mock };
    customer: { findFirst: jest.Mock };
    admin: { findUnique: jest.Mock };
  };

  const sessionIdleFor = (ms: number) => {
    prisma.authSession.findFirst.mockResolvedValue({
      id: 'session-1',
      lastUsedAt: new Date(Date.now() - ms),
    });
  };

  beforeEach(() => {
    prisma = {
      authSession: { findFirst: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      customer: {
        findFirst: jest.fn().mockResolvedValue({ id: 'customer-1', name: 'A', email: 'a@x.com' }),
      },
      admin: { findUnique: jest.fn() },
    };

    strategy = new JwtStrategy(
      { getOrThrow: () => 'test-secret' } as unknown as ConfigService,
      prisma as unknown as PrismaService,
    );
  });

  it('rejects a session idle for longer than the timeout', async () => {
    sessionIdleFor(IDLE_TIMEOUT_MS + 1000);

    await expect(strategy.validate(PAYLOAD)).rejects.toThrow(UnauthorizedException);
  });

  it('revokes the expired session rather than leaving it usable', async () => {
    sessionIdleFor(IDLE_TIMEOUT_MS + 1000);

    await strategy.validate(PAYLOAD).catch(() => undefined);

    expect(prisma.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          revocationReason: AuthSessionRevocationReason.EXPIRED,
        }),
      }),
    );
  });

  it('allows a session that is still within the window', async () => {
    sessionIdleFor(IDLE_TIMEOUT_MS - 60_000);

    await expect(strategy.validate(PAYLOAD)).resolves.toMatchObject({ id: 'customer-1' });
  });

  it('keeps a video watcher signed in by refreshing activity as they watch', async () => {
    // The player saves progress every few seconds; each of those is an
    // authenticated request, so an hour-long video never goes idle.
    sessionIdleFor(90_000);

    await strategy.validate(PAYLOAD);

    expect(prisma.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { lastUsedAt: expect.any(Date) } }),
    );
  });

  it('does not write on every request', async () => {
    // Bursts of requests within the same minute must not each cost a write.
    sessionIdleFor(5_000);

    await strategy.validate(PAYLOAD);

    expect(prisma.authSession.updateMany).not.toHaveBeenCalled();
  });
});
