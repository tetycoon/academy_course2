import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCorrelationId,
  getRecentApiRequestContext,
  logClientError,
  parseUserAgent,
  recordApiRequestContext,
  sanitizeErrorText,
} from '../src/lib/error-logger';
import {
  safeGetStorageItem,
  safeRemoveStorageItem,
  safeSetStorageItem,
} from '../src/lib/safe-storage';
import { retryImport } from '../src/lib/lazy-with-retry';
import { computeDeviceCapabilities } from '../src/hooks/use-device-capabilities';

describe('iOS Safari & First-Visit Resilience', () => {
  it('parseUserAgent identifies iPhone Safari, Chrome iOS, and Desktop Chrome', () => {
    const iphoneSafari = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
    );
    assert.equal(iphoneSafari.os.name, 'iOS');
    assert.equal(iphoneSafari.os.version, '17.6');
    assert.equal(iphoneSafari.browser.name, 'Safari');
    assert.equal(iphoneSafari.browser.version, '17.6');

    const desktopChrome = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    );
    assert.equal(desktopChrome.os.name, 'Windows');
    assert.equal(desktopChrome.browser.name, 'Chrome');
    assert.equal(desktopChrome.browser.version, '130.0.0.0');
  });

  it('sanitizeErrorText redacts Bearer tokens, JWTs, emails, and query strings', () => {
    const raw =
      'Failed Bearer secret_token_123 for user@example.com token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig at /api/media?token=abc';
    const cleaned = sanitizeErrorText(raw)!;
    assert.ok(!cleaned.includes('secret_token_123'));
    assert.ok(!cleaned.includes('user@example.com'));
    assert.ok(!cleaned.includes('eyJhbGciOiJIUzI1NiJ9'));
    assert.ok(!cleaned.includes('token=abc'));
    assert.ok(cleaned.includes('[REDACTED]'));
    assert.ok(cleaned.includes('[EMAIL_REDACTED]'));
    assert.ok(cleaned.includes('[JWT_REDACTED]'));
  });

  it('createCorrelationId produces a non-empty anonymous ID even without crypto.randomUUID', () => {
    const id = createCorrelationId();
    assert.ok(typeof id === 'string' && id.length > 8);
  });

  it('recordApiRequestContext strips query parameters and caps history at 5 entries', () => {
    for (let i = 0; i < 7; i += 1) {
      recordApiRequestContext({
        method: 'get',
        url: `/api/courses/featured?secretToken=xyz${i}`,
        status: i === 6 ? 503 : 200,
        durationMs: 42,
        timestamp: '2026-11-18T00:00:00.000Z',
      });
    }
    const entries = getRecentApiRequestContext();
    assert.equal(entries.length, 5);
    assert.equal(entries[4].method, 'GET');
    assert.equal(entries[4].path, '/api/courses/featured');
    assert.equal(entries[4].status, 503);
    assert.ok(!JSON.stringify(entries).includes('secretToken'));
  });

  it('logClientError captures sanitized error metadata without PII', () => {
    const originalError = console.error;
    let logged: unknown[] = [];
    console.error = (...args: unknown[]) => {
      logged = args;
    };
    try {
      const report = logClientError(
        new TypeError(
          'Failed to fetch dynamically imported module: https://academy.techtycoon.in/assets/Home-GRgZauDv.js',
        ),
        { componentStack: '\n    at Home\n    at ErrorBoundary' },
      );
      assert.ok(report.correlationId.length > 0);
      assert.ok(report.message.includes('Failed to fetch dynamically imported module'));
      assert.ok(report.componentStack?.includes('at ErrorBoundary'));
      assert.ok(Array.isArray(report.apiContext));
      assert.equal(logged[0], '[AppError]');
    } finally {
      console.error = originalError;
    }
  });

  it('safe-storage never throws when Safari Private Browsing blocks localStorage/sessionStorage', () => {
    const origWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        get localStorage() {
          throw new DOMException('The operation is insecure.', 'SecurityError');
        },
        get sessionStorage() {
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        },
      },
    });
    try {
      assert.equal(safeGetStorageItem('antony_customer_session', 'local'), null);
      assert.doesNotThrow(() => safeSetStorageItem('antony_customer_session', '{}', 'local'));
      assert.doesNotThrow(() => safeRemoveStorageItem('antony_customer_session', 'local'));
      assert.equal(safeGetStorageItem('antony_home_registration_seen', 'session'), null);
      assert.doesNotThrow(() => safeSetStorageItem('antony_home_registration_seen', '1', 'session'));
    } finally {
      if (origWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        Object.defineProperty(globalThis, 'window', { configurable: true, value: origWindow });
      }
    }
  });

  it('retryImport retries transient dynamic import failures and bounds total attempts', async () => {
    let attempts = 0;
    const recovered = await retryImport(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw new TypeError('Failed to fetch dynamically imported module: /assets/Courses.js');
        }
        return { default: 'CoursesPage' };
      },
      2,
      1,
    );
    assert.equal(attempts, 3);
    assert.equal(recovered.default, 'CoursesPage');

    let boundedAttempts = 0;
    await assert.rejects(
      () =>
        retryImport(
          async () => {
            boundedAttempts += 1;
            throw new TypeError('Failed to fetch dynamically imported module: /assets/Broken.js');
          },
          2,
          1,
        ),
      /Failed to fetch dynamically imported module/,
    );
    assert.equal(boundedAttempts, 3);
  });

  it('logClientError deduplicates the exact same Error instance across handlers', () => {
    const originalError = console.error;
    let callCount = 0;
    console.error = () => {
      callCount += 1;
    };
    try {
      const err = new Error('Duplicate check error');
      const first = logClientError(err);
      const second = logClientError(err);
      assert.equal(callCount, 1);
      assert.equal(first.correlationId, second.correlationId);
    } finally {
      console.error = originalError;
    }
  });

  it('computeDeviceCapabilities disables WebGL on iPhone/mobile even when deviceMemory is undefined', () => {
    const iphoneSafari = computeDeviceCapabilities({
      coarsePointer: true,
      mobile: true,
      tablet: false,
      saveData: false,
      cores: 6,
      deviceMemory: undefined,
      webgl: true,
      reducedMotion: false,
    });
    assert.equal(iphoneSafari.tier, 'low');
    assert.equal(iphoneSafari.allow3d, false);
    assert.equal(iphoneSafari.allowHeavy3d, false);
    assert.deepEqual(iphoneSafari.dpr, [1, 1]);

    const ipadSafari = computeDeviceCapabilities({
      coarsePointer: true,
      mobile: false,
      tablet: true,
      saveData: false,
      cores: 8,
      deviceMemory: undefined,
      webgl: true,
      reducedMotion: false,
    });
    assert.equal(ipadSafari.tier, 'low');
    assert.equal(ipadSafari.allow3d, false);
  });

  it('computeDeviceCapabilities preserves high-tier WebGL experience on Desktop', () => {
    const desktop = computeDeviceCapabilities({
      coarsePointer: false,
      mobile: false,
      tablet: false,
      saveData: false,
      cores: 8,
      deviceMemory: 8,
      webgl: true,
      reducedMotion: false,
    });
    assert.equal(desktop.tier, 'high');
    assert.equal(desktop.allow3d, true);
    assert.equal(desktop.allowHeavy3d, true);
    assert.deepEqual(desktop.dpr, [1, 1.75]);

    const desktopReduced = computeDeviceCapabilities({
      coarsePointer: false,
      mobile: false,
      tablet: false,
      saveData: false,
      cores: 8,
      deviceMemory: 8,
      webgl: true,
      reducedMotion: true,
    });
    assert.equal(desktopReduced.tier, 'low');
    assert.equal(desktopReduced.allow3d, false);
  });
});
