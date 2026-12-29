import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  attachVideoSource,
  shouldRefreshExpiredPlayback,
  type HlsLike,
  type HTMLVideoElementLike,
} from '../src/lib/video-playback';

function createMockVideo(canPlayHls = ''): HTMLVideoElementLike & {
  removedAttrs: string[];
  pauseCount: number;
  loadCount: number;
} {
  return {
    src: '',
    paused: true,
    currentTime: 0,
    removedAttrs: [],
    pauseCount: 0,
    loadCount: 0,
    pause() {
      this.pauseCount += 1;
    },
    load() {
      this.loadCount += 1;
    },
    removeAttribute(name: string) {
      this.removedAttrs.push(name);
      if (name === 'src') this.src = '';
    },
    canPlayType(type: string) {
      return type === 'application/vnd.apple.mpegurl' ? canPlayHls : '';
    },
  };
}

describe('CourseContent Video Playback & HLS Fallback', () => {
  it('destroys hls.js and falls back to MP4 when a fatal HLS error occurs', () => {
    const video = createMockVideo();
    const handlers: Record<string, (_event: unknown, data: { fatal?: boolean }) => void> = {};
    let destroyed = false;
    let loadedSource = '';
    let attached = false;
    let fallbackCalledWith = '';
    let fatalErrorCalled = false;

    const mockHls: HlsLike = {
      on(event, handler) {
        handlers[event] = handler;
      },
      loadSource(url) {
        loadedSource = url;
      },
      attachMedia() {
        attached = true;
      },
      destroy() {
        destroyed = true;
      },
    };

    const activeHls = attachVideoSource({
      video,
      currentHls: null,
      playbackUrl: 'https://customer-xyz.cloudflarestream.com/tok/manifest/video.m3u8',
      playbackType: 'hls',
      fallbackUrl: 'https://r2.example.com/signed.mp4',
      isHlsSupported: true,
      hlsFatalEvent: 'hlsError',
      createHls: () => mockHls,
      resolveUrl: (u) => u,
      onFallbackToMp4: (mp4Url) => {
        fallbackCalledWith = mp4Url;
      },
      onFatalError: () => {
        fatalErrorCalled = true;
      },
    });

    assert.equal(activeHls, mockHls);
    assert.equal(loadedSource, 'https://customer-xyz.cloudflarestream.com/tok/manifest/video.m3u8');
    assert.equal(attached, true);

    // Non-fatal error should not destroy or fall back
    handlers['hlsError']?.({}, { fatal: false });
    assert.equal(destroyed, false);
    assert.equal(fallbackCalledWith, '');

    // Fatal error destroys hls.js and triggers MP4 fallback
    handlers['hlsError']?.({}, { fatal: true });
    assert.equal(destroyed, true);
    assert.equal(fallbackCalledWith, 'https://r2.example.com/signed.mp4');
    assert.equal(fatalErrorCalled, false);
  });

  it('uses native HLS on Safari when hls.js is not supported', () => {
    const video = createMockVideo('maybe');
    let hlsCreated = false;

    const activeHls = attachVideoSource({
      video,
      currentHls: null,
      playbackUrl: 'https://customer-xyz.cloudflarestream.com/tok/manifest/video.m3u8',
      playbackType: 'hls',
      fallbackUrl: 'https://r2.example.com/signed.mp4',
      isHlsSupported: false,
      hlsFatalEvent: 'hlsError',
      createHls: () => {
        hlsCreated = true;
        return {} as HlsLike;
      },
      resolveUrl: (u) => u,
      onFallbackToMp4: () => {},
      onFatalError: () => {},
    });

    assert.equal(activeHls, null);
    assert.equal(hlsCreated, false);
    assert.equal(video.src, 'https://customer-xyz.cloudflarestream.com/tok/manifest/video.m3u8');
    assert.equal(video.pauseCount, 1);
    assert.equal(video.loadCount, 1);
  });

  it('cleans up hls.js and avoids load() on empty src during lesson switching', () => {
    const video = createMockVideo();
    let prevDestroyed = false;
    const prevHls: HlsLike = {
      on() {},
      loadSource() {},
      attachMedia() {},
      destroy() {
        prevDestroyed = true;
      },
    };

    const nextHls = attachVideoSource({
      video,
      currentHls: prevHls,
      playbackUrl: '',
      playbackType: 'mp4',
      fallbackUrl: '',
      isHlsSupported: true,
      hlsFatalEvent: 'hlsError',
      createHls: () => prevHls,
      resolveUrl: (u) => u,
      onFallbackToMp4: () => {},
      onFatalError: () => {},
    });

    assert.equal(nextHls, null);
    assert.equal(prevDestroyed, true);
    assert.equal(video.pauseCount, 1);
    assert.equal(video.loadCount, 0);
    assert.deepEqual(video.removedAttrs, ['src']);
  });

  it('refreshes expired playback tokens once near/after TTL and preserves position', () => {
    const fetchedAt = 1_000_000;
    // Fresh (10 mins elapsed out of 60 mins)
    assert.equal(shouldRefreshExpiredPlayback(fetchedAt, 3600, false, fetchedAt + 600_000), false);
    // Near expiry (56 mins elapsed >= 55 min threshold)
    assert.equal(shouldRefreshExpiredPlayback(fetchedAt, 3600, false, fetchedAt + 3_360_000), true);
    // Already refreshed once -> do not loop
    assert.equal(shouldRefreshExpiredPlayback(fetchedAt, 3600, true, fetchedAt + 3_360_000), false);
  });
});
