/**
 * Seconds the server says the caller must wait, from a `429` lockout response.
 * Returns null when the error is not a lockout, so callers can tell "blocked"
 * apart from "failed for some other reason".
 */
export function getRetryAfterSeconds(error: unknown): number | null {
  if (!error || typeof error !== 'object' || !('response' in error)) {
    return null;
  }

  const response = (error as {
    response?: { status?: number; data?: { retryAfterSeconds?: unknown }; headers?: Record<string, unknown> };
  }).response;

  if (response?.status !== 429) {
    return null;
  }

  const fromBody = response.data?.retryAfterSeconds;
  if (typeof fromBody === 'number' && Number.isFinite(fromBody) && fromBody > 0) {
    return Math.ceil(fromBody);
  }

  const header = response.headers?.['retry-after'];
  const fromHeader = Number(header);
  if (Number.isFinite(fromHeader) && fromHeader > 0) {
    return Math.ceil(fromHeader);
  }

  // A 429 with no hint still means "blocked" — fall back to a conservative wait
  // rather than leaving the button enabled.
  return 60;
}

export function getApiError(error: unknown): string | null {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as {
      response?: { data?: { message?: string | string[] } };
    }).response;
    const message = response?.data?.message;
    if (typeof message === 'string' && message.trim()) {
      return message;
    }
    if (Array.isArray(message) && message.length > 0) {
      return message[0];
    }
  }
  return null;
}
