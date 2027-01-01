import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StreamVideoStatus } from '@prisma/client';
import { createHmac, createPrivateKey, createSign, KeyObject, timingSafeEqual } from 'crypto';

export interface StreamCopyResult {
  uid: string;
  status: StreamVideoStatus;
  readyToStream: boolean;
  durationSec: number | null;
}

export interface StreamWebhookPayload {
  uid?: string;
  readyToStream?: boolean;
  status?: {
    state?: string;
    pctComplete?: string;
    errorReasonCode?: string;
    errorReasonText?: string;
  };
  duration?: number;
}

function normalizePemKey(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes('-----BEGIN ')) {
    return trimmed.replace(/\\n/g, '\n');
  }
  // Cloudflare's /stream/keys endpoint returns PEM base64-encoded.
  const decoded = Buffer.from(trimmed, 'base64').toString('utf8').trim();
  if (decoded.includes('-----BEGIN ')) {
    return decoded;
  }
  return trimmed;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

const DEFAULT_ALLOWED_ORIGINS = ['academy.techtycoon.in'];
const CLOUDFLARE_API_TIMEOUT_MS = 15_000;
const MAX_SEEN_WEBHOOKS = 5_000;

export function parseAllowedOrigins(raw?: string): string[] {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return [...DEFAULT_ALLOWED_ORIGINS];
  }

  const origins = trimmed
    .split(',')
    .map((entry) =>
      entry
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/\/+$/, ''),
    )
    .filter(Boolean);

  if (origins.length === 0) {
    throw new Error('CLOUDFLARE_STREAM_ALLOWED_ORIGINS must contain at least one valid origin');
  }

  for (const origin of origins) {
    if (origin.includes('*') || !/^[a-z0-9.-]+(:\d{1,5})?$/i.test(origin)) {
      throw new Error(`Invalid Cloudflare Stream allowed origin: ${origin}`);
    }
  }

  return Array.from(new Set(origins));
}

export function mapCloudflareStreamState(
  state?: string,
  readyToStream?: boolean,
): StreamVideoStatus {
  if (readyToStream === true || state === 'ready') {
    return StreamVideoStatus.READY;
  }
  if (state === 'error') {
    return StreamVideoStatus.FAILED;
  }
  if (state === 'downloading' || state === 'inprogress') {
    return StreamVideoStatus.PROCESSING;
  }
  return StreamVideoStatus.PENDING;
}

@Injectable()
export class CloudflareStreamService {
  private readonly logger = new Logger(CloudflareStreamService.name);
  private readonly accountId: string;
  private readonly apiToken: string;
  private readonly customerSubdomain: string;
  private readonly signingKeyId: string;
  private readonly webhookSecret: string;
  private readonly allowedOrigins: string[];
  private readonly privateKey?: KeyObject;
  private readonly seenWebhookSignatures = new Map<string, number>();

  constructor(private readonly configService: ConfigService) {
    this.accountId = (configService.get<string>('CLOUDFLARE_ACCOUNT_ID') ?? '').trim();
    this.apiToken = (configService.get<string>('CLOUDFLARE_STREAM_API_TOKEN') ?? '').trim();
    this.customerSubdomain = (
      configService.get<string>('CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN') ?? ''
    )
      .trim()
      .replace(/^https?:\/\//i, '')
      .replace(/\/+$/, '');
    this.signingKeyId = (configService.get<string>('CLOUDFLARE_STREAM_SIGNING_KEY_ID') ?? '').trim();
    this.webhookSecret = (configService.get<string>('CLOUDFLARE_STREAM_WEBHOOK_SECRET') ?? '').trim();
    this.allowedOrigins = parseAllowedOrigins(
      configService.get<string>('CLOUDFLARE_STREAM_ALLOWED_ORIGINS'),
    );

    const rawPem = configService.get<string>('CLOUDFLARE_STREAM_SIGNING_KEY_PEM') ?? '';
    if (rawPem.trim()) {
      try {
        this.privateKey = createPrivateKey(normalizePemKey(rawPem));
      } catch (error) {
        this.logger.warn(
          `Invalid CLOUDFLARE_STREAM_SIGNING_KEY_PEM; Stream token signing disabled: ${(error as Error).message}`,
        );
      }
    }
  }

  isPlaybackEnabled(): boolean {
    return (
      this.configService.get<string>('STREAM_PLAYBACK_ENABLED') === 'true' &&
      Boolean(this.customerSubdomain && this.signingKeyId && this.privateKey)
    );
  }

  isApiConfigured(): boolean {
    return Boolean(this.accountId && this.apiToken);
  }

  isWebhookConfigured(): boolean {
    return Boolean(this.webhookSecret);
  }

  getAllowedOrigins(): string[] {
    return [...this.allowedOrigins];
  }

  /**
   * Copies an existing R2 video (via a short-lived signed GET URL) into Cloudflare Stream
   * with `requireSignedURLs: true` so the video can never be played without a backend token.
   */
  async copyFromUrl(input: {
    sourceUrl: string;
    name: string;
    meta?: Record<string, string>;
  }): Promise<StreamCopyResult> {
    if (!this.isApiConfigured()) {
      throw new ServiceUnavailableException('Cloudflare Stream API is not configured');
    }

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(this.accountId)}/stream/copy`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: input.sourceUrl,
          requireSignedURLs: true,
          allowedOrigins: this.allowedOrigins,
          meta: {
            name: input.name,
            ...(input.meta ?? {}),
          },
        }),
        signal: AbortSignal.timeout(CLOUDFLARE_API_TIMEOUT_MS),
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        `Cloudflare Stream copy request failed: ${(error as Error).message}`,
      );
    }

    const payload = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: {
        uid?: string;
        readyToStream?: boolean;
        duration?: number;
        status?: { state?: string };
      };
    };

    if (!response.ok || !payload.success || !payload.result?.uid) {
      const reason = payload.errors?.[0]?.message || `HTTP ${response.status}`;
      throw new ServiceUnavailableException(`Cloudflare Stream copy failed: ${reason}`);
    }

    return {
      uid: payload.result.uid,
      status: mapCloudflareStreamState(
        payload.result.status?.state,
        payload.result.readyToStream,
      ),
      readyToStream: Boolean(payload.result.readyToStream),
      durationSec:
        typeof payload.result.duration === 'number' && payload.result.duration > 0
          ? payload.result.duration
          : null,
    };
  }

  /** Fetches the latest processing state for an ingested Stream video UID. */
  async getVideoStatus(streamUid: string): Promise<StreamCopyResult> {
    if (!this.isApiConfigured()) {
      throw new ServiceUnavailableException('Cloudflare Stream API is not configured');
    }

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(this.accountId)}/stream/${encodeURIComponent(streamUid)}`;
    let response: Response;
    try {
      response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${this.apiToken}`,
        },
        signal: AbortSignal.timeout(CLOUDFLARE_API_TIMEOUT_MS),
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        `Cloudflare Stream status request failed: ${(error as Error).message}`,
      );
    }

    const payload = (await response.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
      result?: {
        uid?: string;
        readyToStream?: boolean;
        duration?: number;
        status?: { state?: string };
      };
    };

    if (!response.ok || !payload.success || !payload.result?.uid) {
      const reason = payload.errors?.[0]?.message || `HTTP ${response.status}`;
      throw new ServiceUnavailableException(`Cloudflare Stream status lookup failed: ${reason}`);
    }

    return {
      uid: payload.result.uid,
      status: mapCloudflareStreamState(
        payload.result.status?.state,
        payload.result.readyToStream,
      ),
      readyToStream: Boolean(payload.result.readyToStream),
      durationSec:
        typeof payload.result.duration === 'number' && payload.result.duration > 0
          ? payload.result.duration
          : null,
    };
  }

  /**
   * Signs an RS256 Cloudflare Stream playback JWT locally using the Stream Signing Key.
   * No Cloudflare API call is made during student playback.
   */
  generatePlaybackToken(streamUid: string, expiresInSeconds = 3600): string {
    if (!this.signingKeyId || !this.privateKey) {
      throw new ServiceUnavailableException('Cloudflare Stream signing key is not configured');
    }

    const header = base64UrlEncode(
      JSON.stringify({ alg: 'RS256', kid: this.signingKeyId }),
    );
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const payload = base64UrlEncode(
      JSON.stringify({
        sub: streamUid,
        kid: this.signingKeyId,
        exp,
      }),
    );

    const signingInput = `${header}.${payload}`;
    const signer = createSign('RSA-SHA256');
    signer.update(signingInput);
    signer.end();
    const signature = base64UrlEncode(signer.sign(this.privateKey));

    return `${signingInput}.${signature}`;
  }

  buildHlsManifestUrl(streamUid: string, expiresInSeconds = 3600): string {
    if (!this.customerSubdomain) {
      throw new ServiceUnavailableException('Cloudflare Stream customer subdomain is not configured');
    }
    const token = this.generatePlaybackToken(streamUid, expiresInSeconds);
    return `https://${this.customerSubdomain}/${token}/manifest/video.m3u8`;
  }

  /**
   * Verifies Cloudflare Stream's `Webhook-Signature` header (`time=<unix>,sig1=<hex>`)
   * using HMAC-SHA256 over `${time}.${rawBody}` with constant-time comparison.
   */
  verifyWebhookSignature(
    signatureHeader: string | undefined,
    rawBody: string | Buffer,
    maxSkewSeconds = 300,
  ): boolean {
    if (!this.webhookSecret || !signatureHeader) {
      return false;
    }

    const pairs = new Map<string, string>();
    for (const part of signatureHeader.split(',')) {
      const idx = part.indexOf('=');
      if (idx > 0) {
        pairs.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
      }
    }

    const timeStr = pairs.get('time');
    const sig1 = pairs.get('sig1');
    if (!timeStr || !sig1 || !/^\d+$/.test(timeStr) || !/^[a-f0-9]+$/i.test(sig1)) {
      return false;
    }

    const timestampSec = Number(timeStr);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(timestampSec) || Math.abs(nowSec - timestampSec) > maxSkewSeconds) {
      return false;
    }

    const rawText = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
    const expectedHex = createHmac('sha256', this.webhookSecret)
      .update(`${timeStr}.${rawText}`)
      .digest('hex');

    const providedBuf = Buffer.from(sig1.toLowerCase(), 'hex');
    const expectedBuf = Buffer.from(expectedHex.toLowerCase(), 'hex');
    if (providedBuf.length !== expectedBuf.length || providedBuf.length === 0) {
      return false;
    }

    if (!timingSafeEqual(providedBuf, expectedBuf)) {
      return false;
    }

    // In-memory replay protection for the duration of the timestamp skew window.
    const nowMs = Date.now();
    for (const [key, expiresAtMs] of this.seenWebhookSignatures.entries()) {
      if (expiresAtMs <= nowMs) {
        this.seenWebhookSignatures.delete(key);
      }
    }

    const replayKey = `${timeStr}.${sig1.toLowerCase()}`;
    const existingExpiry = this.seenWebhookSignatures.get(replayKey);
    if (existingExpiry && existingExpiry > nowMs) {
      return false;
    }

    if (this.seenWebhookSignatures.size >= MAX_SEEN_WEBHOOKS) {
      const oldestKey = this.seenWebhookSignatures.keys().next().value;
      if (oldestKey) {
        this.seenWebhookSignatures.delete(oldestKey);
      }
    }

    this.seenWebhookSignatures.set(replayKey, (timestampSec + maxSkewSeconds) * 1000);
    return true;
  }
}
