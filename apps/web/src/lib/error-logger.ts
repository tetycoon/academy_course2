export interface ApiRequestContextEntry {
  method: string;
  path: string;
  status: number | 'NETWORK_ERROR' | 'TIMEOUT';
  durationMs: number;
  timestamp: string;
}

export interface ClientErrorReport {
  correlationId: string;
  timestamp: string;
  message: string;
  stack?: string;
  componentStack?: string;
  route: string;
  browser: { name: string; version: string };
  os: { name: string; version: string };
  apiContext: ApiRequestContextEntry[];
}

const MAX_API_CONTEXT = 5;
const recentApiRequests: ApiRequestContextEntry[] = [];
const reportedErrors = new WeakMap<object, ClientErrorReport>();
let globalHandlersInstalled = false;

/** Generates an anonymous correlation ID without requiring crypto.randomUUID. */
export function createCorrelationId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fall back when crypto.randomUUID is unavailable (older iOS Safari or non-secure context).
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `err-${Date.now().toString(36)}-${randomPart}`;
}

/** Strips query strings, Bearer tokens, JWTs, and email addresses from strings. */
export function sanitizeErrorText(input: string | undefined): string | undefined {
  if (!input) return input;
  return input
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT_REDACTED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[EMAIL_REDACTED]')
    .replace(/(\?[^\s)]+)/g, '?[QUERY_REDACTED]');
}

function sanitizePath(rawUrl: string | undefined): string {
  if (!rawUrl) return '/';
  try {
    if (/^https?:\/\//i.test(rawUrl)) {
      return new URL(rawUrl).pathname;
    }
  } catch {
    // Fall through to manual strip.
  }
  return rawUrl.split('?')[0] || '/';
}

export function recordApiRequestContext(entry: Omit<ApiRequestContextEntry, 'path'> & { url?: string }): void {
  recentApiRequests.push({
    method: entry.method.toUpperCase(),
    path: sanitizePath(entry.url),
    status: entry.status,
    durationMs: entry.durationMs,
    timestamp: entry.timestamp,
  });
  if (recentApiRequests.length > MAX_API_CONTEXT) {
    recentApiRequests.shift();
  }
}

export function getRecentApiRequestContext(): ApiRequestContextEntry[] {
  return [...recentApiRequests];
}

export function parseUserAgent(ua: string): {
  browser: { name: string; version: string };
  os: { name: string; version: string };
} {
  let browser = { name: 'Unknown', version: '0' };
  let os = { name: 'Unknown', version: '0' };

  const iosMatch = ua.match(/(?:iPhone|iPad|iPod).*?OS\s([\d_]+)/i);
  const macMatch = ua.match(/Mac OS X\s([\d_]+)/i);
  const androidMatch = ua.match(/Android\s([\d.]+)/i);
  const winMatch = ua.match(/Windows NT\s([\d.]+)/i);

  if (iosMatch) {
    os = { name: 'iOS', version: iosMatch[1].replace(/_/g, '.') };
  } else if (androidMatch) {
    os = { name: 'Android', version: androidMatch[1] };
  } else if (winMatch) {
    os = { name: 'Windows', version: winMatch[1] };
  } else if (macMatch) {
    os = { name: 'macOS', version: macMatch[1].replace(/_/g, '.') };
  } else if (/Linux/i.test(ua)) {
    os = { name: 'Linux', version: 'unknown' };
  }

  const criosMatch = ua.match(/CriOS\/([\d.]+)/);
  const fxiosMatch = ua.match(/FxiOS\/([\d.]+)/);
  const edgeMatch = ua.match(/Edg(?:A|iOS)?\/([\d.]+)/);
  const chromeMatch = ua.match(/Chrome\/([\d.]+)/);
  const firefoxMatch = ua.match(/Firefox\/([\d.]+)/);
  const safariMatch = ua.match(/Version\/([\d.]+).*?Safari/i);

  if (criosMatch) {
    browser = { name: 'Chrome iOS', version: criosMatch[1] };
  } else if (fxiosMatch) {
    browser = { name: 'Firefox iOS', version: fxiosMatch[1] };
  } else if (edgeMatch) {
    browser = { name: 'Edge', version: edgeMatch[1] };
  } else if (chromeMatch) {
    browser = { name: 'Chrome', version: chromeMatch[1] };
  } else if (firefoxMatch) {
    browser = { name: 'Firefox', version: firefoxMatch[1] };
  } else if (safariMatch) {
    browser = { name: 'Safari', version: safariMatch[1] };
  }

  return { browser, os };
}

function normalizeError(error: unknown): { message: string; stack?: string } {
  if (error instanceof Error) {
    return {
      message: error.message || error.name || 'Unknown error',
      stack: error.stack,
    };
  }
  if (typeof error === 'string') {
    return { message: error };
  }
  return { message: 'Non-Error exception thrown' };
}

/**
 * Logs a sanitized client error report with browser, OS, route, and recent
 * API context, returning the anonymous correlation ID for UI display.
 */
export function logClientError(
  error: unknown,
  extra?: { componentStack?: string | null },
): ClientErrorReport {
  if (error !== null && typeof error === 'object') {
    const existing = reportedErrors.get(error);
    if (existing) {
      return existing;
    }
  }

  const { message, stack } = normalizeError(error);
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const { browser, os } = parseUserAgent(ua);
  const route =
    typeof window !== 'undefined' ? window.location.pathname : '/';

  const report: ClientErrorReport = {
    correlationId: createCorrelationId(),
    timestamp: new Date().toISOString(),
    message: sanitizeErrorText(message) ?? 'Unknown error',
    stack: sanitizeErrorText(stack),
    componentStack: sanitizeErrorText(extra?.componentStack ?? undefined),
    route,
    browser,
    os,
    apiContext: getRecentApiRequestContext(),
  };

  // eslint-disable-next-line no-console
  console.error('[AppError]', report);

  if (error !== null && typeof error === 'object') {
    reportedErrors.set(error, report);
  }

  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('antony:client-error', { detail: report }),
      );
    } catch {
      // Ignore event dispatch failures.
    }
  }

  return report;
}

/** Installs global window error and unhandledrejection listeners once. */
export function installGlobalErrorHandlers(): void {
  if (globalHandlersInstalled || typeof window === 'undefined') return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    // Ignore benign ResizeObserver loop notifications in Safari/Chrome.
    if (
      typeof event.message === 'string' &&
      event.message.includes('ResizeObserver loop')
    ) {
      return;
    }
    logClientError(event.error ?? event.message);
  });

  window.addEventListener('unhandledrejection', (event) => {
    logClientError(event.reason);
  });
}
