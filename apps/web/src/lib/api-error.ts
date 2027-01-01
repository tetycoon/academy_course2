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

/**
 * Extracts a list of human-readable error messages from an error,
 * preserving all validation details returned by NestJS ValidationPipe.
 */
export function getApiErrors(error: unknown): string[] {
  if (!error) {
    return [];
  }

  if (typeof error === 'string' && error.trim()) {
    return [error.trim()];
  }

  if (typeof error === 'object' && 'response' in error) {
    const response = (error as {
      response?: {
        status?: number;
        data?: {
          message?: string | string[];
          error?: string;
          errors?: Record<string, string | string[]> | string[];
        };
      };
    }).response;

    const data = response?.data;
    if (data) {
      if (Array.isArray(data.message) && data.message.length > 0) {
        return data.message
          .map((m) => (typeof m === 'string' ? m.trim() : String(m)))
          .filter(Boolean);
      }
      if (typeof data.message === 'string' && data.message.trim()) {
        return [data.message.trim()];
      }
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        return data.errors
          .map((e) => (typeof e === 'string' ? e.trim() : String(e)))
          .filter(Boolean);
      }
      if (data.errors && typeof data.errors === 'object') {
        const errorList: string[] = [];
        for (const [key, val] of Object.entries(data.errors)) {
          if (Array.isArray(val)) {
            errorList.push(...val.map((v) => `${key}: ${v}`));
          } else if (typeof val === 'string') {
            errorList.push(`${key}: ${val}`);
          }
        }
        if (errorList.length > 0) {
          return errorList;
        }
      }
      if (typeof data.error === 'string' && data.error.trim()) {
        return [data.error.trim()];
      }
    }

    if (response?.status) {
      switch (response.status) {
        case 400:
          return ['Invalid request data. Please check your inputs.'];
        case 401:
          return ['You must be signed in to perform this action.'];
        case 403:
          return ['You do not have permission to perform this action.'];
        case 404:
          return ['The requested resource was not found.'];
        case 409:
          return ['A conflict occurred. This record may already exist.'];
        case 429:
          return ['Too many attempts. Please try again later.'];
        case 500:
          return ['A server error occurred. Please try again later.'];
        default:
          return [`Request failed with status ${response.status}.`];
      }
    }
  }

  if (error instanceof Error && error.message && error.message.trim()) {
    return [error.message.trim()];
  }

  return [];
}

/**
 * Returns a single consolidated error string, ideal for toasts or single-line alerts.
 */
export function getApiError(error: unknown, fallback?: string): string {
  const errors = getApiErrors(error);
  if (errors.length > 0) {
    return errors.join('. ');
  }
  return fallback ?? 'Something went wrong. Please try again.';
}

/**
 * Maps NestJS validation messages to specific form field names when possible.
 * e.g. "property conventionalFee should not exist" -> { conventionalFee: "Property should not exist" }
 * e.g. "price must not be less than 0" -> { price: "Price must not be less than 0" }
 */
export function getApiFieldErrors(error: unknown): Record<string, string> {
  const errors = getApiErrors(error);
  const fieldErrors: Record<string, string> = {};

  for (const message of errors) {
    // Check for "property <name> should not exist"
    const shouldNotExistMatch = message.match(/^property\s+(\w+)\s+should not exist/i);
    if (shouldNotExistMatch) {
      const field = shouldNotExistMatch[1];
      fieldErrors[field] = 'This field is not allowed or should not exist.';
      continue;
    }

    // Check for "<field> must..." or "<field> should..." or "<field> is..."
    const fieldMatch = message.match(/^(\w+)\s+(must|should|is|cannot|has)/i);
    if (fieldMatch) {
      const field = fieldMatch[1];
      const formattedMessage = message.charAt(0).toUpperCase() + message.slice(1);
      fieldErrors[field] = formattedMessage;
    }
  }

  return fieldErrors;
}
