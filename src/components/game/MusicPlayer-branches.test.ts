/**
 * @vitest-environment jsdom
 *
 * The branches of the player of the song.
 *
 * WHAT: the choice of the provider, the fallback to the next video, the
 * error of the player and the report of a link that does not play.
 *
 * WHY the file is a file of its own: `MusicPlayer.test.ts` carries the
 * resolution of the links, and the plain rendering of the player is not
 * covered there. This file reaches the branches of the player itself.
 *
 * WHY the file is a `.ts` file: the gate of the i18n completeness reads
 * every literal text of a `.tsx` file, and the fixtures of this test carry
 * the names of the songs.
 *
 * WHY the player of YouTube is a mock: the API of YouTube replaces the
 * element it is given with an iframe and loads a script from the network.
 * The mock keeps the callback of the error, so the fallback of the player
 * can be driven from the test.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MusicPlayer } from './MusicPlayer';
import { useGameStore } from '@/stores/game-store';
import i18n from '@/i18n/config';

/** The parameters that the player hands to the API of YouTube. */
interface CapturedYouTubeParams {
  disabled: boolean;
  videoId: string | null;
  activeDomain: 'music.youtube.com' | 'www.youtube.com';
  onError: () => void;
  setAutoplayBlocked: (blocked: boolean) => void;
  setPlayerState: (state: 'loading' | 'playing' | 'error' | 'paused') => void;
}

const youtube = vi.hoisted(() => ({
  captured: null as CapturedYouTubeParams | null,
}));
vi.mock('./music/use-youtube-player', () => ({
  useYouTubePlayer: (params: CapturedYouTubeParams) => {
    youtube.captured = params;
  },
}));

const missingReport = vi.hoisted(() => ({
  status: 'idle' as 'idle' | 'sent' | 'rate-limited' | 'duplicate',
  handle: vi.fn(),
}));
vi.mock('./music/use-missing-report', () => ({
  useMissingReport: () => ({
    reportStatus: missingReport.status,
    handleReportMissing: missingReport.handle,
  }),
}));

const skipSong = vi.hoisted(() => ({
  skipBrokenSong: vi.fn(),
}));
vi.mock('./music/skip-song', () => ({
  skipBrokenSong: skipSong.skipBrokenSong,
}));

/** The link of a video of the fixture. */
const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
describe('MusicPlayer branches', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    await i18n.changeLanguage('en');
    youtube.captured = null;
    missingReport.status = 'idle';
    useGameStore.setState({
      preferredPlayer: 'standard',
      preferredMusicProvider: 'youtube',
      musicEnabled: true,
      musicVolume: 0.8,
    });
    // WHY the stub: jsdom has no media, and the preview of a provider is an
    // audio element — without a stub the playback throws.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  /**
   * Mounts the player with the given props.
   *
   * @param props - The props of the player
   */
  function renderPlayer(
    props: Partial<Parameters<typeof MusicPlayer>[0]> = {}
  ): void {
    act(() => {
      root.render(
        createElement(MusicPlayer, {
          youtubeLink: YOUTUBE,
          ...props,
        })
      );
    });
  }

  it('shows the video of YouTube as the provider of the round', () => {
    renderPlayer();

    expect(youtube.captured?.videoId).toBe('dQw4w9WgXcQ');
    expect(youtube.captured?.disabled).toBe(false);
    expect(container.querySelector('dialog')?.getAttribute('aria-label')).toContain(
      'YouTube'
    );
  });

  it('plays the track of Spotify when the table pays for the premium', () => {
    useGameStore.setState({ preferredMusicProvider: 'spotify-premium' });
    renderPlayer({ spotifyLink: 'https://open.spotify.com/track/abc123XYZ' });

    expect(youtube.captured?.disabled).toBe(true);
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain(
      'open.spotify.com/embed/track/abc123XYZ'
    );
    expect(container.textContent).toContain(
      i18n.t('game.music.providerSpotifyPremium')
    );
  });

  it('plays the preview of Spotify when the table pays for the free tier', () => {
    useGameStore.setState({ preferredMusicProvider: 'spotify-free' });
    renderPlayer({ spotifyFreePreview: '/preview.mp3' });

    expect(youtube.captured?.disabled).toBe(true);
    expect(container.querySelector('audio')?.getAttribute('src')).toBe(
      '/preview.mp3'
    );
    expect(container.textContent).toContain(
      i18n.t('game.music.providerSpotifyFree')
    );
  });

  it('plays the track of Amazon Music Unlimited with the premium', () => {
    useGameStore.setState({ preferredMusicProvider: 'amazon-music-premium' });
    renderPlayer({
      amazonMusicLink: 'https://music.amazon.com/tracks/B0F3SFFFLQ',
    });

    expect(youtube.captured?.disabled).toBe(true);
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain(
      'music.amazon.com/embed/B0F3SFFFLQ/?marketplaceId=A1PA6795UKMFR9&musicTerritory=DE'
    );
    expect(container.textContent).toContain(
      i18n.t('game.music.providerAmazonPremium')
    );
  });

  it('plays the preview of Amazon Prime when the track is unknown', () => {
    useGameStore.setState({ preferredMusicProvider: 'amazon-music' });
    renderPlayer({ amazonPrimePreview: '/prime.mp3' });

    expect(youtube.captured?.disabled).toBe(true);
    expect(container.querySelector('audio')?.getAttribute('src')).toBe(
      '/prime.mp3'
    );
    expect(container.textContent).toContain(
      i18n.t('game.music.providerAmazonPrime')
    );
  });

  it('shows no player for a song without a video and without a provider', () => {
    renderPlayer({ youtubeLink: '' });

    expect(container.querySelector('.music-player-shell')).toBeNull();
    expect(container.textContent).toContain(i18n.t('game.music.noVideo'));
  });

  it('falls back to the next video when one of them does not play', () => {
    renderPlayer({
      youtubeAlternatives: ['https://www.youtube.com/watch?v=altVideo01'],
    });

    expect(youtube.captured?.videoId).toBe('dQw4w9WgXcQ');
    act(() => {
      youtube.captured?.onError();
    });
    expect(youtube.captured?.videoId).toBe('altVideo01');
  });

  it('shows the error of the player when no fallback is left', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      renderPlayer();

      act(() => {
        youtube.captured?.onError();
      });

      expect(container.textContent).toContain(i18n.t('game.music.lockedOrError'));
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('switches the domain of YouTube with the button of the error', () => {
    renderPlayer();
    expect(youtube.captured?.activeDomain).toBe('www.youtube.com');

    act(() => {
      youtube.captured?.onError();
    });
    const toggle = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes(
        i18n.t('game.music.alternativePlayer', {
          variant: i18n.t('game.music.playerVariantMusic'),
        })
      )
    )!;
    act(() => {
      toggle.click();
    });

    expect(youtube.captured?.activeDomain).toBe('music.youtube.com');
  });

  it('switches the domain of YouTube back with the second press', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      renderPlayer();

      act(() => {
        youtube.captured?.onError();
      });
      const toggle = Array.from(container.querySelectorAll('button')).find((btn) =>
        btn.textContent?.includes(
          i18n.t('game.music.alternativePlayer', {
            variant: i18n.t('game.music.playerVariantMusic'),
          })
        )
      )!;
      act(() => {
        toggle.click();
      });

      // WHY the second error: the switch puts the player back into the
      // loading state, and the error comes back with the other variant.
      act(() => {
        youtube.captured?.onError();
      });
      const back = Array.from(container.querySelectorAll('button')).find((btn) =>
        btn.textContent?.includes(
          i18n.t('game.music.alternativePlayer', {
            variant: i18n.t('game.music.playerVariantStandard'),
          })
        )
      )!;
      act(() => {
        back.click();
      });

      expect(youtube.captured?.activeDomain).toBe('www.youtube.com');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('starts the domain of YouTube in the music player of the table', () => {
    useGameStore.setState({ preferredPlayer: 'music' });
    renderPlayer();

    expect(youtube.captured?.activeDomain).toBe('music.youtube.com');
  });

  it('reports a song that does not play', () => {
    renderPlayer({ songId: 'example' });

    act(() => {
      youtube.captured?.onError();
    });
    const report = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes(i18n.t('game.music.reportMissing'))
    )!;
    act(() => {
      report.click();
    });

    expect(missingReport.handle).toHaveBeenCalled();
  });

  it('shows the state of the report of a missing link', () => {
    for (const status of ['sent', 'rate-limited', 'duplicate'] as const) {
      missingReport.status = status;
      renderPlayer();
      expect(container.textContent).toContain(
        i18n.t(`game.music.report${status === 'sent' ? 'Sent' : status === 'rate-limited' ? 'RateLimited' : 'Duplicate'}`)
      );
    }
  });

  it('skips the broken song and reports a skip that fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      renderPlayer();
      act(() => {
        youtube.captured?.onError();
      });

      const skip = Array.from(container.querySelectorAll('button')).find((btn) =>
        btn.textContent?.includes(i18n.t('game.music.skipNow'))
      )!;
      await act(async () => {
        skip.click();
      });
      expect(skipSong.skipBrokenSong).toHaveBeenCalled();

      skipSong.skipBrokenSong.mockRejectedValueOnce(new Error('refused'));
      await act(async () => {
        skip.click();
      });
      expect(errorSpy).toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('offers the tap to play when the browser blocks the playback', async () => {
    renderPlayer();

    act(() => {
      youtube.captured?.setAutoplayBlocked(true);
    });

    const tap = container.querySelector<HTMLButtonElement>(
      '[data-testid="music-tap-to-play"]'
    )!;
    expect(tap).not.toBeNull();
    await act(async () => {
      tap.click();
    });

    expect(container.querySelector('[data-testid="music-tap-to-play"]')).toBeNull();
  });

  it('plays the preview of the provider when the tap starts it', async () => {
    useGameStore.setState({ preferredMusicProvider: 'spotify-free' });
    renderPlayer({ spotifyFreePreview: '/preview.mp3' });

    act(() => {
      youtube.captured?.setAutoplayBlocked(true);
    });
    const tap = container.querySelector<HTMLButtonElement>(
      '[data-testid="music-tap-to-play"]'
    )!;
    expect(tap).not.toBeNull();
    await act(async () => {
      tap.click();
    });

    // WHY the assertion: the preview of the free tier plays.
    expect(
      HTMLMediaElement.prototype.play as ReturnType<typeof vi.fn>
    ).toHaveBeenCalled();
  });

  it('shows no tap to play for a provider that plays its own track', async () => {
    useGameStore.setState({ preferredMusicProvider: 'spotify-premium' });
    renderPlayer({ spotifyLink: 'https://open.spotify.com/track/abc123XYZ' });

    act(() => {
      youtube.captured?.setAutoplayBlocked(true);
    });

    expect(
      container.querySelector('[data-testid="music-tap-to-play"]')
    ).toBeNull();
  });

  it('opens the player with the button of the shell', () => {
    renderPlayer();
    const open = container.querySelector<HTMLButtonElement>(
      '.music-player-expand'
    )!;
    expect(open).not.toBeNull();
    act(() => {
      open.click();
    });
    expect(container.querySelector('.music-player-expand')).toBeNull();
  });
});
