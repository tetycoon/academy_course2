import { join } from 'path';

/**
 * Resolves the root directory for uploaded media.
 * Uses process.env.UPLOADS_DIR if defined.
 * If running inside a subfolder like `apps/api`, normalizes to the workspace root directory `uploads`
 * so production Docker containers (/app/apps/api -> /app/uploads) and local dev environments
 * both target the persistent volume / base uploads path consistently.
 */
export function getUploadsDir(...subPaths: string[]): string {
  if (process.env.UPLOADS_DIR) {
    return join(process.env.UPLOADS_DIR, ...subPaths);
  }
  const rootDir = process.cwd().replace(/[/\\]apps[/\\]api\/?$/, '');
  return join(rootDir, 'uploads', ...subPaths);
}
