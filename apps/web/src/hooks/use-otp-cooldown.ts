import { useCallback, useEffect, useRef, useState } from 'react';
import { getRetryAfterSeconds } from '@/lib/api-error';

const STORAGE_PREFIX = 'antony_otp_cooldown:';

function storageKey(email: string) {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

function readDeadline(email: string): number {
  if (!email.trim()) return 0;
  try {
    const raw = window.localStorage.getItem(storageKey(email));
    if (!raw) return 0;
    const deadline = Number(raw);
    return Number.isFinite(deadline) && deadline > Date.now() ? deadline : 0;
  } catch {
    // Private-mode / storage-disabled browsers: fall back to no local memory.
    // The server still rejects an early retry, so nothing is bypassed.
    return 0;
  }
}

function writeDeadline(email: string, deadline: number) {
  if (!email.trim()) return;
  try {
    window.localStorage.setItem(storageKey(email), String(deadline));
  } catch {
    /* ignore */
  }
}

function clearDeadline(email: string) {
  if (!email.trim()) return;
  try {
    window.localStorage.removeItem(storageKey(email));
  } catch {
    /* ignore */
  }
}

function secondsUntil(deadline: number): number {
  return deadline > 0 ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0;
}

export interface OtpCooldown {
  /** Seconds remaining; 0 when a request is allowed. */
  secondsLeft: number;
  /** True while the send/resend action must stay disabled. */
  isLocked: boolean;
  /** Begin a cooldown after a successful send. */
  start: (seconds: number) => void;
  /**
   * Adopt the server's cooldown from a rejected request. Returns true when the
   * error was in fact a lockout, so callers can skip showing a generic message.
   */
  adoptFromError: (error: unknown) => boolean;
  /** Clear the cooldown (e.g. the user switched to a different email). */
  reset: () => void;
}

/**
 * OTP send/resend cooldown that the user cannot restart by refreshing.
 *
 * The countdown is anchored to an absolute deadline in `localStorage` rather
 * than held in component state, so a page refresh, a browser back/forward, or a
 * second tab all see the same remaining time instead of a fresh timer.
 *
 * This is a UX mirror of the server's rule, never the rule itself: the API
 * enforces the cooldown independently and answers `429` with `retryAfterSeconds`.
 * Clearing storage or editing the page only removes the local hint — the next
 * request is still rejected, and `adoptFromError` immediately re-locks the UI
 * from the server's own answer.
 */
export function useOtpCooldown(email: string): OtpCooldown {
  const [secondsLeft, setSecondsLeft] = useState(() => secondsUntil(readDeadline(email)));
  const emailRef = useRef(email);
  emailRef.current = email;

  // Re-read whenever the email changes — each address has its own cooldown.
  useEffect(() => {
    setSecondsLeft(secondsUntil(readDeadline(email)));
  }, [email]);

  // Tick while locked.
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft(secondsUntil(readDeadline(emailRef.current)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  // Keep other tabs of the same browser in step.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey(emailRef.current)) {
        setSecondsLeft(secondsUntil(readDeadline(emailRef.current)));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const start = useCallback((seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const deadline = Date.now() + seconds * 1000;
    writeDeadline(emailRef.current, deadline);
    setSecondsLeft(secondsUntil(deadline));
  }, []);

  const adoptFromError = useCallback(
    (error: unknown) => {
      const seconds = getRetryAfterSeconds(error);
      if (seconds === null) return false;
      start(seconds);
      return true;
    },
    [start],
  );

  const reset = useCallback(() => {
    clearDeadline(emailRef.current);
    setSecondsLeft(0);
  }, []);

  return { secondsLeft, isLocked: secondsLeft > 0, start, adoptFromError, reset };
}
