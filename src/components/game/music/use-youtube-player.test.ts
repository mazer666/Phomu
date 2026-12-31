/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type RefObject } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AUTOPLAY_DETECT_DELAY_MS, YT_PLAYER_STATES } from './autoplay';
import type { PlayerSettings } from './player-settings';
import type { YTPlayerEvent, YTPlayerInstance } from './youtube-player';
import { useYouTubePlayer } from './use-youtube-player';

interface CapturedPlayerOptions {
  videoId: string;
  playerVars: Record<string, unknown>;
  events: {
    onReady: (event: YTPlayerEvent) => void;
    onError: (event: YTPlayerEvent) => void;
    onStateChange: (event: YTPlayerEvent) => void;
  };
}

describe('useYouTubePlayer', () => {
  let container: HTMLDivElement;
  let hostDiv: HTMLDivElement;
  let root: Root;
  let mockPlayer: YTPlayerInstance;
  let capturedOptions: CapturedPlayerOptions | null;
  let ytPlayerConstructor: ReturnType<typeof vi.fn>;

  function makeHarnessParams(
    overrides: Partial<Parameters<typeof useYouTubePlayer>[0]> = {}
  ): Parameters<typeof useYouTubePlayer>[0] {
    const settingsRef: RefObject<PlayerSettings> = {
      current: {
        musicEnabled: overrides.musicEnabled ?? true,
        musicVolume: overrides.musicVolume ?? 0.8,
        playerState: overrides.playerState ?? 'loading',
      },
    };
    const containerRef: RefObject<HTMLDivElement | null> = {
      current: hostDiv,
    };
    const playerRef: RefObject<YTPlayerInstance | null> = { current: null };
    const autoplayTimerRef: RefObject<ReturnType<typeof setTimeout> | null> = {
      current: null,
    };

    return {
      disabled: false,
      videoId: 'dQw4w9WgXcQ',
      activeDomain: 'www.youtube.com',
      startSeconds: 10,
      musicEnabled: true,
      musicVolume: 0.8,
      playerState: 'loading',
      autoplayBlocked: false,
      settings: settingsRef,
      containerRef,
      playerRef,
      clearAutoplayTimer: vi.fn(() => {
        if (autoplayTimerRef.current) {
          clearTimeout(autoplayTimerRef.current);
          autoplayTimerRef.current = null;
        }
      }),
      autoplayTimerRef,
      setPlayerState: vi.fn(),
      setAutoplayBlocked: vi.fn(),
      onError: vi.fn(),
      ...overrides,
    };
  }

  function mountHook(params: Parameters<typeof useYouTubePlayer>[0]) {
    function Harness(props: Parameters<typeof useYouTubePlayer>[0]) {
      useYouTubePlayer(props);
      return createElement('div', { 'data-testid': 'yt-harness' });
    }
    act(() => {
      root.render(createElement(Harness, params));
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    hostDiv = document.createElement('div');
    document.body.appendChild(container);
    document.body.appendChild(hostDiv);
    root = createRoot(container);

    capturedOptions = null;
    mockPlayer = {
      playVideo: vi.fn(),
      pauseVideo: vi.fn(),
      setVolume: vi.fn(),
      mute: vi.fn(),
      unMute: vi.fn(),
      getCurrentTime: vi.fn().mockReturnValue(0),
      getPlayerState: vi.fn().mockReturnValue(YT_PLAYER_STATES.UNSTARTED),
      getIframe: vi.fn().mockReturnValue(document.createElement('iframe')),
      destroy: vi.fn(),
    };

    ytPlayerConstructor = vi.fn(function (
      _target: HTMLElement | string,
      options: CapturedPlayerOptions
    ) {
      capturedOptions = options;
      return mockPlayer;
    });

    window.YT = {
      Player: ytPlayerConstructor as unknown as typeof window.YT.Player,
      PlayerState: { ...YT_PLAYER_STATES },
    };
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    hostDiv.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does not create a player when disabled or videoId is null', () => {
    mountHook(makeHarnessParams({ disabled: true }));
    expect(ytPlayerConstructor).not.toHaveBeenCalled();

    mountHook(makeHarnessParams({ videoId: null }));
    expect(ytPlayerConstructor).not.toHaveBeenCalled();
  });

  it('initializes player, unmutes and plays on ready when musicEnabled is true', () => {
    const params = makeHarnessParams({ musicEnabled: true, musicVolume: 0.75 });
    mountHook(params);

    expect(ytPlayerConstructor).toHaveBeenCalledTimes(1);
    expect(capturedOptions?.videoId).toBe('dQw4w9WgXcQ');

    act(() => {
      capturedOptions?.events.onReady({ target: mockPlayer, data: 0 });
    });

    expect(mockPlayer.setVolume).toHaveBeenCalledWith(75);
    expect(mockPlayer.unMute).toHaveBeenCalled();
    expect(mockPlayer.playVideo).toHaveBeenCalled();

    // Autoplay detection fires after AUTOPLAY_DETECT_DELAY_MS when still UNSTARTED
    act(() => {
      vi.advanceTimersByTime(AUTOPLAY_DETECT_DELAY_MS);
    });
    expect(params.setAutoplayBlocked).toHaveBeenCalledWith(true);
    expect(params.setPlayerState).toHaveBeenCalledWith('paused');
  });

  it('mutes and pauses on ready when musicEnabled is false', () => {
    const params = makeHarnessParams({ musicEnabled: false });
    mountHook(params);

    act(() => {
      capturedOptions?.events.onReady({ target: mockPlayer, data: 0 });
    });

    expect(mockPlayer.mute).toHaveBeenCalled();
    expect(mockPlayer.pauseVideo).toHaveBeenCalled();
    expect(mockPlayer.playVideo).not.toHaveBeenCalled();
    expect(params.setPlayerState).toHaveBeenCalledWith('paused');
  });

  it('pauses and updates state when endSeconds is reached', () => {
    const params = makeHarnessParams({ endSeconds: 30 });
    mountHook(params);

    act(() => {
      capturedOptions?.events.onReady({ target: mockPlayer, data: 0 });
    });

    (mockPlayer.getCurrentTime as ReturnType<typeof vi.fn>).mockReturnValue(31);
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(mockPlayer.pauseVideo).toHaveBeenCalled();
    expect(params.setPlayerState).toHaveBeenCalledWith('paused');
  });

  it('handles onStateChange for PLAYING, BUFFERING, and stalled UNSTARTED', () => {
    const params = makeHarnessParams({ playerState: 'loading' });
    mountHook(params);

    act(() => {
      capturedOptions?.events.onStateChange({
        target: mockPlayer,
        data: YT_PLAYER_STATES.BUFFERING,
      });
    });
    expect(params.setPlayerState).not.toHaveBeenCalled();

    act(() => {
      capturedOptions?.events.onStateChange({
        target: mockPlayer,
        data: YT_PLAYER_STATES.PLAYING,
      });
    });
    expect(params.setPlayerState).toHaveBeenCalledWith('playing');
    expect(params.setAutoplayBlocked).toHaveBeenCalledWith(false);

    act(() => {
      capturedOptions?.events.onStateChange({
        target: mockPlayer,
        data: YT_PLAYER_STATES.UNSTARTED,
      });
    });
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(params.onError).toHaveBeenCalledTimes(1);
  });

  it('calls onError and clears timers on player onError event', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const params = makeHarnessParams();
    mountHook(params);

    act(() => {
      capturedOptions?.events.onError({ target: mockPlayer, data: 150 });
    });

    expect(warnSpy).toHaveBeenCalled();
    expect(params.clearAutoplayTimer).toHaveBeenCalled();
    expect(params.setAutoplayBlocked).toHaveBeenCalledWith(false);
    expect(params.onError).toHaveBeenCalledTimes(1);
  });

  it('destroys player and clears host on unmount', () => {
    const params = makeHarnessParams();
    mountHook(params);

    act(() => root.unmount());
    expect(mockPlayer.destroy).toHaveBeenCalledTimes(1);
    expect(hostDiv.children.length).toBe(0);
  });
});
