import { getUploadsDir } from './uploads.utils';

describe('getUploadsDir', () => {
  const originalEnv = process.env.UPLOADS_DIR;

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.UPLOADS_DIR = originalEnv;
    } else {
      delete process.env.UPLOADS_DIR;
    }
  });

  it('should use UPLOADS_DIR env var when defined', () => {
    process.env.UPLOADS_DIR = '/custom/uploads';
    expect(getUploadsDir('images')).toContain('images');
    expect(getUploadsDir('images')).toContain('custom');
  });

  it('should resolve subPaths correctly when UPLOADS_DIR is unset', () => {
    delete process.env.UPLOADS_DIR;
    const resolved = getUploadsDir('images');
    expect(resolved).toContain('uploads');
    expect(resolved.endsWith('images')).toBe(true);
  });
});
