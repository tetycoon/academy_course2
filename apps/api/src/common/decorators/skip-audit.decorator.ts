import { SetMetadata } from '@nestjs/common';

export const SKIP_AUDIT_KEY = 'skipAudit';

/** Excludes a route from the global audit-log interceptor — for high-frequency,
 * low-audit-value endpoints (e.g. watch-progress ticks fired every few seconds). */
export const SkipAudit = () => SetMetadata(SKIP_AUDIT_KEY, true);
