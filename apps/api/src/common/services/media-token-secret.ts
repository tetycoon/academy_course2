import { ConfigService } from '@nestjs/config';

/**
 * Signing key for short-lived protected-media links.
 *
 * These tokens were previously signed with `JWT_SECRET`, which meant one key
 * covered three unrelated purposes (access tokens, video stream links, material
 * download links). Rotating it for any one reason forcibly signed every user out
 * of the platform, and a leak anywhere widened to all three at once.
 *
 * `MEDIA_TOKEN_SECRET` gives media links their own key. It falls back to
 * `JWT_SECRET` when unset so existing deployments keep working unchanged — set
 * it in production to get the separation.
 */
export function resolveMediaTokenSecret(configService: ConfigService): string {
  const dedicated = configService.get<string>('MEDIA_TOKEN_SECRET');
  if (dedicated && dedicated.trim().length > 0) {
    return dedicated;
  }
  return configService.getOrThrow<string>('JWT_SECRET');
}
