import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { StreamVideoStatus } from '@prisma/client';
import { createHmac, generateKeyPairSync, createVerify } from 'crypto';
import {
  CloudflareStreamService,
  mapCloudflareStreamState,
  parseAllowedOrigins,
} from './cloudflare-stream.service';

describe('CloudflareStreamService', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const base64Pem = Buffer.from(privateKey, 'utf8').toString('base64');
  const webhookSecret = 'whsec_test_stream_secret_123456';

  function buildService(overrides: Record<string, string> = {}) {
    const env: Record<string, string> = {
      STREAM_PLAYBACK_ENABLED: 'true',
      CLOUDFLARE_ACCOUNT_ID: 'acc-123',
      CLOUDFLARE_STREAM_API_TOKEN: 'tok-abc',
      CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN: 'customer-xyz.cloudflarestream.com',
      CLOUDFLARE_STREAM_SIGNING_KEY_ID: 'kid-001',
      CLOUDFLARE_STREAM_SIGNING_KEY_PEM: base64Pem,
      CLOUDFLARE_STREAM_WEBHOOK_SECRET: webhookSecret,
      ...overrides,
    };
    const config = {
      get: jest.fn((key: string) => env[key]),
    } as unknown as ConfigService;
    return new CloudflareStreamService(config);
  }

  it('signs verifiable RS256 playback tokens from base64-encoded PEM', () => {
    const service = buildService();
    const token = service.generatePlaybackToken('stream-uid-42', 3600);
    const [headerB64, payloadB64, sigB64] = token.split('.');

    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));

    expect(header).toEqual({ alg: 'RS256', kid: 'kid-001' });
    expect(payload.sub).toBe('stream-uid-42');
    expect(payload.kid).toBe('kid-001');
    expect(payload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));

    const verifier = createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    expect(verifier.verify(publicKey, Buffer.from(sigB64, 'base64url'))).toBe(true);

    const manifestUrl = service.buildHlsManifestUrl('stream-uid-42', 3600);
    expect(manifestUrl).toMatch(
      /^https:\/\/customer-xyz\.cloudflarestream\.com\/[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\/manifest\/video\.m3u8$/,
    );
  });

  it('verifies valid Cloudflare Stream Webhook-Signature headers and rejects tampered/expired ones', () => {
    const service = buildService();
    const rawBody = JSON.stringify({
      uid: 'stream-uid-42',
      readyToStream: true,
      status: { state: 'ready' },
      duration: 425.5,
    });
    const nowSec = Math.floor(Date.now() / 1000);
    const sigHex = createHmac('sha256', webhookSecret)
      .update(`${nowSec}.${rawBody}`)
      .digest('hex');

    expect(
      service.verifyWebhookSignature(`time=${nowSec},sig1=${sigHex}`, Buffer.from(rawBody, 'utf8')),
    ).toBe(true);

    // Tampered body
    expect(
      service.verifyWebhookSignature(
        `time=${nowSec},sig1=${sigHex}`,
        Buffer.from(rawBody.replace('425.5', '999'), 'utf8'),
      ),
    ).toBe(false);

    // Expired timestamp (> 5 minutes old)
    const oldSec = nowSec - 600;
    const oldSig = createHmac('sha256', webhookSecret)
      .update(`${oldSec}.${rawBody}`)
      .digest('hex');
    expect(
      service.verifyWebhookSignature(`time=${oldSec},sig1=${oldSig}`, rawBody),
    ).toBe(false);

    // Future timestamp (> 5 minutes ahead)
    const futureSec = nowSec + 600;
    const futureSig = createHmac('sha256', webhookSecret)
      .update(`${futureSec}.${rawBody}`)
      .digest('hex');
    expect(
      service.verifyWebhookSignature(`time=${futureSec},sig1=${futureSig}`, rawBody),
    ).toBe(false);

    // Replay of the exact same valid webhook within 5 minutes must be rejected
    expect(
      service.verifyWebhookSignature(`time=${nowSec},sig1=${sigHex}`, Buffer.from(rawBody, 'utf8')),
    ).toBe(false);

    // Missing/malformed header and invalid signature length
    expect(service.verifyWebhookSignature(undefined, rawBody)).toBe(false);
    expect(service.verifyWebhookSignature('time=abc,sig1=deadbeef', rawBody)).toBe(false);
    expect(service.verifyWebhookSignature(`time=${nowSec},sig1=deadbeef`, rawBody)).toBe(false);
  });

  it('generates expired tokens when expiresInSeconds <= 0', () => {
    const service = buildService();
    const token = service.generatePlaybackToken('stream-uid-42', -10);
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    expect(payload.exp).toBeLessThan(Math.floor(Date.now() / 1000));
  });

  it('parses and validates CLOUDFLARE_STREAM_ALLOWED_ORIGINS safely', () => {
    expect(parseAllowedOrigins(undefined)).toEqual(['academy.techtycoon.in']);
    expect(parseAllowedOrigins('  ')).toEqual(['academy.techtycoon.in']);
    expect(
      parseAllowedOrigins(' https://staging.academy.techtycoon.in/ , academy.techtycoon.in '),
    ).toEqual(['staging.academy.techtycoon.in', 'academy.techtycoon.in']);
    expect(() => parseAllowedOrigins('*')).toThrow();
    expect(() => parseAllowedOrigins('https://*.techtycoon.in')).toThrow();
  });

  it('handles Cloudflare API timeouts and error responses in copyFromUrl and getVideoStatus', async () => {
    const service = buildService({
      CLOUDFLARE_STREAM_ALLOWED_ORIGINS: 'staging.academy.techtycoon.in, academy.techtycoon.in',
    });
    const originalFetch = global.fetch;

    try {
      // Timeout / network error
      global.fetch = jest.fn().mockRejectedValue(new DOMException('The operation timed out', 'TimeoutError'));
      await expect(
        service.copyFromUrl({ sourceUrl: 'https://r2.example.com/v.mp4', name: 'Lesson 1' }),
      ).rejects.toThrow(ServiceUnavailableException);
      await expect(service.getVideoStatus('uid-1')).rejects.toThrow(ServiceUnavailableException);

      // Non-OK / API error response
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ success: false, errors: [{ message: 'Bad Gateway' }] }),
      } as Response);
      await expect(
        service.copyFromUrl({ sourceUrl: 'https://r2.example.com/v.mp4', name: 'Lesson 1' }),
      ).rejects.toThrow('Cloudflare Stream copy failed: Bad Gateway');

      // Success passes configured allowedOrigins
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          result: { uid: 'uid-99', readyToStream: false, status: { state: 'downloading' } },
        }),
      } as Response);
      const copied = await service.copyFromUrl({
        sourceUrl: 'https://r2.example.com/v.mp4',
        name: 'Lesson 1',
      });
      expect(copied).toEqual({
        uid: 'uid-99',
        status: StreamVideoStatus.PROCESSING,
        readyToStream: false,
        durationSec: null,
      });
      const [, fetchInit] = (global.fetch as jest.Mock).mock.calls[0];
      expect(JSON.parse(fetchInit.body).allowedOrigins).toEqual([
        'staging.academy.techtycoon.in',
        'academy.techtycoon.in',
      ]);
      expect(fetchInit.signal).toBeDefined();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('maps Cloudflare Stream states accurately', () => {
    expect(mapCloudflareStreamState('queued', false)).toBe(StreamVideoStatus.PENDING);
    expect(mapCloudflareStreamState('downloading', false)).toBe(StreamVideoStatus.PROCESSING);
    expect(mapCloudflareStreamState('inprogress', false)).toBe(StreamVideoStatus.PROCESSING);
    expect(mapCloudflareStreamState('ready', true)).toBe(StreamVideoStatus.READY);
    expect(mapCloudflareStreamState('error', false)).toBe(StreamVideoStatus.FAILED);
  });
});
