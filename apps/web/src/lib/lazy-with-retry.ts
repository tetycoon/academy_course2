import { lazy } from 'react';
import type { ComponentType } from 'react';

function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('loading chunk') ||
    msg.includes('importing a module script failed') ||
    msg.includes('error loading dynamically imported module')
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries a dynamic `import()` on transient chunk-fetch failures with bounded
 * backoff so there is never an infinite retry loop.
 */
export async function retryImport<T>(
  importer: () => Promise<T>,
  retries = 2,
  baseDelayMs = 350,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await importer();
    } catch (error) {
      lastError = error;
      if (attempt < retries && isChunkLoadError(error)) {
        await wait(baseDelayMs * (attempt + 1));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

/**
 * Wraps `React.lazy` with bounded retries for transient module-fetch errors
 * (e.g. mobile network hiccups or initial HTTP/2 burst rejections).
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  retries = 2,
) {
  return lazy(() => retryImport(importer, retries));
}
