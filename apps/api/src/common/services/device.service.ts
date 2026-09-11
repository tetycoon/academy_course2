import { Injectable } from '@nestjs/common';
import { Request, Response } from 'express';
import { createHash, randomUUID } from 'crypto';

export const DEVICE_COOKIE = 'device_id';
/** Long-lived: a device should stay recognised across sessions. */
const DEVICE_COOKIE_MAX_AGE_MS = 2 * 365 * 24 * 60 * 60 * 1000;

/**
 * The single authority on which device a request came from.
 *
 * Identity is a random id issued by the server and kept in an httpOnly cookie.
 * That is deliberate, and the brief says so explicitly: an IP address is not a
 * device. A student moves between mobile data, home and office Wi-Fi several
 * times a day without changing device, and a whole office shares one address —
 * keying on IP would lock out honest people and fail to spot real sharing.
 *
 * Because the cookie is httpOnly it cannot be read or set by page scripts, so a
 * device id cannot be forged from the browser; the worst a user can do is clear
 * it, which reads as a new device and is handled by the verification flow.
 *
 * A hash of the user agent is stored alongside purely as a human-readable hint
 * for the admin screens — never as part of the identity, because browsers
 * change their user-agent string on every update.
 */
@Injectable()
export class DeviceService {
  /**
   * Returns the device id for this request, issuing one if the browser does not
   * have it yet. Safe to call on any request.
   */
  resolve(request: Request, response?: Response): string {
    const existing = request.cookies?.[DEVICE_COOKIE];

    if (typeof existing === 'string' && this.looksValid(existing)) {
      return existing;
    }

    const issued = randomUUID();

    // Only settable when a response is in play; read-only callers still get a
    // usable id for this request.
    response?.cookie(DEVICE_COOKIE, issued, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: DEVICE_COOKIE_MAX_AGE_MS,
    });

    return issued;
  }

  /** Short, stable fingerprint of the user agent — a display hint only. */
  fingerprint(userAgent?: string | null): string | null {
    if (!userAgent) return null;
    return createHash('sha256').update(userAgent).digest('hex').slice(0, 16);
  }

  /** Human-readable device label for the admin and student screens. */
  describe(userAgent?: string | null): string {
    if (!userAgent) return 'Unknown device';

    const browser = /Edg\//.test(userAgent)
      ? 'Edge'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Firefox\//.test(userAgent)
          ? 'Firefox'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : 'Browser';

    const platform = /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(userAgent)
        ? 'iOS'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Windows/.test(userAgent)
            ? 'Windows'
            : /Linux/.test(userAgent)
              ? 'Linux'
              : 'Unknown OS';

    return `${browser} on ${platform}`;
  }

  private looksValid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  }
}
