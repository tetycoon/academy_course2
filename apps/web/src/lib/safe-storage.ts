type StorageKind = 'local' | 'session';

function getStorage(kind: StorageKind): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Reads a key from Web Storage without throwing in Safari Private Browsing
 * or restricted WebViews where storage access raises SecurityError.
 */
export function safeGetStorageItem(key: string, kind: StorageKind = 'local'): string | null {
  try {
    return getStorage(kind)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Writes a key to Web Storage, ignoring SecurityError or QuotaExceededError. */
export function safeSetStorageItem(key: string, value: string, kind: StorageKind = 'local'): void {
  try {
    getStorage(kind)?.setItem(key, value);
  } catch {
    // Storage unavailable or quota exceeded; callers continue in-memory.
  }
}

/** Removes a key from Web Storage without throwing when storage is restricted. */
export function safeRemoveStorageItem(key: string, kind: StorageKind = 'local'): void {
  try {
    getStorage(kind)?.removeItem(key);
  } catch {
    // Storage unavailable; nothing to clear.
  }
}
