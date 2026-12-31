/**
 * Autoplay detection and state-transition helpers for MusicPlayer.
 *
 * iOS / iPadOS Safari blocks unmuted programmatic playback without a user
 * gesture. These helpers distinguish real playback from blocked states so
 * the player can offer a synchronous Tap-to-Play gesture instead of
 * falsely reporting "playing" or auto-skipping the song.
 */

import { useEffect, type RefObject } from 'react';

export type PlayerPlaybackState = 'loading' | 'playing' | 'error' | 'paused';

/** Delay before assuming programmatic autoplay was blocked by the browser. */
export const AUTOPLAY_DETECT_DELAY_MS = 1500;

/** Numeric constants matching window.YT.PlayerState. */
export const YT_PLAYER_STATES = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export interface AutoplayTransitionResult {
  playerState?: PlayerPlaybackState;
  autoplayBlocked?: boolean;
  clearDetectionTimer: boolean;
  isBuffering: boolean;
}

/**
 * Evaluates a YouTube `onStateChange` event code into player state updates.
 *
 * - `PLAYING` (1): confirms playback, clears `autoplayBlocked` and any timer.
 * - `BUFFERING` (3): keeps loading/buffering; does not mark blocked.
 * - `PAUSED` (2) / `CUED` (5) / `UNSTARTED` (-1): does not mark playing.
 */
export function evaluateYouTubeStateChange(
  ytState: number
): AutoplayTransitionResult {
  if (ytState === YT_PLAYER_STATES.PLAYING) {
    return {
      playerState: 'playing',
      autoplayBlocked: false,
      clearDetectionTimer: true,
      isBuffering: false,
    };
  }

  if (ytState === YT_PLAYER_STATES.BUFFERING) {
    return {
      clearDetectionTimer: false,
      isBuffering: true,
    };
  }

  if (
    ytState === YT_PLAYER_STATES.PAUSED ||
    ytState === YT_PLAYER_STATES.CUED ||
    ytState === YT_PLAYER_STATES.UNSTARTED
  ) {
    return {
      clearDetectionTimer: false,
      isBuffering: false,
    };
  }

  return {
    clearDetectionTimer: true,
    isBuffering: false,
  };
}

/**
 * Determines whether the autoplay-detection timer should mark playback as
 * blocked when it fires.
 */
export function shouldMarkAutoplayBlocked(params: {
  musicEnabled: boolean;
  playerState: PlayerPlaybackState;
  ytPlayerState?: number;
  isBuffering: boolean;
}): boolean {
  const { musicEnabled, playerState, ytPlayerState, isBuffering } = params;
  if (!musicEnabled) return false;
  if (isBuffering) return false;
  if (playerState === 'playing' || playerState === 'error') return false;
  if (
    ytPlayerState === YT_PLAYER_STATES.PLAYING ||
    ytPlayerState === YT_PLAYER_STATES.BUFFERING
  ) {
    return false;
  }
  return true;
}

/**
 * Returns true if an HTMLAudioElement.play() rejection was caused by
 * browser autoplay policy (`NotAllowedError`).
 */
export function isAutoplayBlockedError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'NotAllowedError'
  );
}

/**
 * Triggers playback on an HTMLAudioElement and reports whether autoplay was
 * blocked by the browser.
 */
export function playAudioPreview(
  audio: HTMLAudioElement,
  musicVolume: number,
  onPlaying: () => void,
  onBlocked: () => void
): void {
  audio.volume = Math.max(0, Math.min(1, musicVolume));
  void audio
    .play()
    .then(onPlaying)
    .catch((error: unknown) => {
      if (isAutoplayBlockedError(error)) {
        onBlocked();
      }
    });
}

/**
 * Synchronizes an HTMLAudioElement preview (Spotify Free / Amazon Prime)
 * with musicEnabled and musicVolume, flagging autoplayBlocked on NotAllowedError.
 */
export function useAudioPreviewAutoplay(params: {
  enabled: boolean;
  audioRef: RefObject<HTMLAudioElement | null>;
  previewUrl?: string;
  musicEnabled: boolean;
  musicVolume: number;
  setAutoplayBlocked: (blocked: boolean) => void;
  setPlayerState: (state: PlayerPlaybackState) => void;
}): void {
  const {
    enabled,
    audioRef,
    previewUrl,
    musicEnabled,
    musicVolume,
    setAutoplayBlocked,
    setPlayerState,
  } = params;

  useEffect(() => {
    if (!enabled || !audioRef.current) return;
    const audio = audioRef.current;
    if (!musicEnabled) {
      audio.volume = Math.max(0, Math.min(1, musicVolume));
      audio.pause();
      setAutoplayBlocked(false);
      return;
    }
    playAudioPreview(
      audio,
      musicVolume,
      () => {
        setAutoplayBlocked(false);
        setPlayerState('playing');
      },
      () => {
        setAutoplayBlocked(true);
        setPlayerState('paused');
      }
    );
  }, [
    enabled,
    audioRef,
    previewUrl,
    musicEnabled,
    musicVolume,
    setAutoplayBlocked,
    setPlayerState,
  ]);
}
