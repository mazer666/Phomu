/**
 * Tests for the Amazon Music link resolution.
 *
 * Background: the catalog delivered the Amazon Music URLs in very different
 * shapes. The player (src/components/game/MusicPlayer.tsx) could only derive
 * a track ASIN from some of them - with bare ASINs and /tracks/ links the
 * Amazon player stayed silent. These tests cover the resolution for all
 * shapes.
 */
import { describe, it, expect, vi } from 'vitest';
import { extractAmazonTrackId } from '@/components/game/MusicPlayer';
import {
  buildYouTubePlayerVars,
  ensureIframeAutoplayAllow,
} from '@/components/game/music/youtube-player';
import {
  YT_PLAYER_STATES,
  evaluateYouTubeStateChange,
  isAutoplayBlockedError,
  shouldMarkAutoplayBlocked,
} from '@/components/game/music/autoplay';

describe('extractAmazonTrackId', () => {
  it('reads the track ASIN from the album form with trackAsin', () => {
    expect(
      extractAmazonTrackId('https://music.amazon.com/albums/B001SPZM72?trackAsin=B001SPY6LK')
    ).toBe('B001SPY6LK');
  });

  it('reads the track ASIN from the track page', () => {
    expect(extractAmazonTrackId('https://music.amazon.com/tracks/B0F3SFFFLQ')).toBe('B0F3SFFFLQ');
  });

  it('reads the track ASIN from a retail /dp/ link', () => {
    expect(extractAmazonTrackId('https://www.amazon.de/dp/B0F3SFFFLQ')).toBe('B0F3SFFFLQ');
  });

  it('reads the track ASIN from a bare ASIN (legacy import)', () => {
    expect(extractAmazonTrackId('B0F3SFFFLQ')).toBe('B0F3SFFFLQ');
  });

  it('falls back to /albums/<ASIN> when nothing else matches', () => {
    expect(extractAmazonTrackId('https://music.amazon.com/albums/B000091CWR')).toBe('B000091CWR');
  });

  it('prefers trackAsin over the album path', () => {
    expect(
      extractAmazonTrackId('https://music.amazon.com/albums/B000091CWR?trackAsin=B073M9NBFP')
    ).toBe('B073M9NBFP');
  });

  it('returns null for empty or unusable values', () => {
    expect(extractAmazonTrackId(undefined)).toBeNull();
    expect(extractAmazonTrackId('')).toBeNull();
    expect(extractAmazonTrackId('https://music.amazon.com/')).toBeNull();
  });
});

describe('buildYouTubePlayerVars', () => {
  it('includes playsinline: 1 and autoplay: 1 for iOS/iPadOS inline playback', () => {
    const vars = buildYouTubePlayerVars({
      startSeconds: 15,
      origin: 'https://phomu.example',
      activeDomain: 'www.youtube.com',
    });

    expect(vars.playsinline).toBe(1);
    expect(vars.autoplay).toBe(1);
    expect(vars.start).toBe(15);
    expect(vars.origin).toBe('https://phomu.example');
    expect(vars.host).toBe('https://www.youtube.com');
  });

  it('uses music.youtube.com host when activeDomain is music.youtube.com', () => {
    const vars = buildYouTubePlayerVars({
      startSeconds: 0,
      origin: 'https://phomu.example',
      activeDomain: 'music.youtube.com',
    });

    expect(vars.playsinline).toBe(1);
    expect(vars.host).toBe('https://music.youtube.com');
  });
});

describe('ensureIframeAutoplayAllow', () => {
  it('sets allow="autoplay; encrypted-media; picture-in-picture" on the YouTube iframe', () => {
    const setAttribute = vi.fn();
    ensureIframeAutoplayAllow({
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      setVolume: vi.fn(),
      mute: vi.fn(),
      unMute: vi.fn(),
      getCurrentTime: vi.fn(() => 0),
      getPlayerState: vi.fn(() => -1),
      destroy: vi.fn(),
      getIframe: () => ({ setAttribute }) as unknown as HTMLIFrameElement,
    });

    expect(setAttribute).toHaveBeenCalledWith(
      'allow',
      'autoplay; encrypted-media; picture-in-picture'
    );
  });

  it('is safe when getIframe is missing or throws', () => {
    expect(() => ensureIframeAutoplayAllow(null)).not.toThrow();
    expect(() =>
      ensureIframeAutoplayAllow({
        playVideo: vi.fn(),
        pauseVideo: vi.fn(),
        setVolume: vi.fn(),
        mute: vi.fn(),
        unMute: vi.fn(),
        getCurrentTime: vi.fn(() => 0),
        getPlayerState: vi.fn(() => -1),
        destroy: vi.fn(),
        getIframe: () => {
          throw new Error('detached');
        },
      })
    ).not.toThrow();
  });
});

describe('autoplay detection and YT.PlayerState transitions', () => {
  it('marks playing and clears autoplayBlocked on PLAYING (1)', () => {
    expect(evaluateYouTubeStateChange(YT_PLAYER_STATES.PLAYING)).toEqual({
      playerState: 'playing',
      autoplayBlocked: false,
      clearDetectionTimer: true,
      isBuffering: false,
    });
  });

  it('keeps buffering without marking blocked or playing on BUFFERING (3)', () => {
    expect(evaluateYouTubeStateChange(YT_PLAYER_STATES.BUFFERING)).toEqual({
      clearDetectionTimer: false,
      isBuffering: true,
    });
  });

  it('does not falsely mark playing on PAUSED (2), CUED (5), or UNSTARTED (-1)', () => {
    for (const state of [
      YT_PLAYER_STATES.PAUSED,
      YT_PLAYER_STATES.CUED,
      YT_PLAYER_STATES.UNSTARTED,
    ]) {
      const result = evaluateYouTubeStateChange(state);
      expect(result.playerState).toBeUndefined();
      expect(result.clearDetectionTimer).toBe(false);
      expect(result.isBuffering).toBe(false);
    }
  });

  it('detects blocked autoplay when still unstarted/paused/cued after timeout', () => {
    expect(
      shouldMarkAutoplayBlocked({
        musicEnabled: true,
        playerState: 'loading',
        ytPlayerState: YT_PLAYER_STATES.UNSTARTED,
        isBuffering: false,
      })
    ).toBe(true);

    expect(
      shouldMarkAutoplayBlocked({
        musicEnabled: true,
        playerState: 'loading',
        ytPlayerState: YT_PLAYER_STATES.CUED,
        isBuffering: false,
      })
    ).toBe(true);
  });

  it('does not mark blocked while buffering, playing, or when music is disabled', () => {
    expect(
      shouldMarkAutoplayBlocked({
        musicEnabled: true,
        playerState: 'loading',
        ytPlayerState: YT_PLAYER_STATES.BUFFERING,
        isBuffering: true,
      })
    ).toBe(false);

    expect(
      shouldMarkAutoplayBlocked({
        musicEnabled: true,
        playerState: 'playing',
        ytPlayerState: YT_PLAYER_STATES.PLAYING,
        isBuffering: false,
      })
    ).toBe(false);

    expect(
      shouldMarkAutoplayBlocked({
        musicEnabled: false,
        playerState: 'paused',
        ytPlayerState: YT_PLAYER_STATES.PAUSED,
        isBuffering: false,
      })
    ).toBe(false);
  });

  it('recognizes NotAllowedError from HTMLAudioElement.play()', () => {
    const notAllowed = new Error('Autoplay blocked');
    notAllowed.name = 'NotAllowedError';
    expect(isAutoplayBlockedError(notAllowed)).toBe(true);

    const otherError = new Error('Network error');
    otherError.name = 'AbortError';
    expect(isAutoplayBlockedError(otherError)).toBe(false);
    expect(isAutoplayBlockedError(null)).toBe(false);
  });
});
