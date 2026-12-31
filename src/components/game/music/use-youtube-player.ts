'use client';

import { useEffect, useRef, type RefObject } from 'react';
import type { PlayerSettings } from './player-settings';
import {
  AUTOPLAY_DETECT_DELAY_MS,
  YT_PLAYER_STATES,
  evaluateYouTubeStateChange,
  shouldMarkAutoplayBlocked,
  type PlayerPlaybackState,
} from './autoplay';
import {
  buildYouTubePlayerVars,
  createPlayerTarget,
  ensureIframeAutoplayAllow,
  loadYouTubeApi,
  type YTPlayerEvent,
  type YTPlayerInstance,
} from './youtube-player';

interface UseYouTubePlayerParams {
  disabled: boolean;
  videoId: string | null;
  activeDomain: 'music.youtube.com' | 'www.youtube.com';
  startSeconds: number;
  endSeconds?: number;
  musicEnabled: boolean;
  musicVolume: number;
  playerState: PlayerPlaybackState;
  autoplayBlocked: boolean;
  settings: RefObject<PlayerSettings>;
  containerRef: RefObject<HTMLDivElement | null>;
  playerRef: RefObject<YTPlayerInstance | null>;
  clearAutoplayTimer: () => void;
  autoplayTimerRef: RefObject<ReturnType<typeof setTimeout> | null>;
  setPlayerState: (state: PlayerPlaybackState) => void;
  setAutoplayBlocked: (blocked: boolean) => void;
  onError: () => void;
}

/**
 * Manages the lifecycle, autoplay detection, and volume/mute synchronization
 * of the YouTube IFrame Player.
 */
export function useYouTubePlayer({
  disabled,
  videoId,
  activeDomain,
  startSeconds,
  endSeconds,
  musicEnabled,
  musicVolume,
  playerState,
  autoplayBlocked,
  settings,
  containerRef,
  playerRef,
  clearAutoplayTimer,
  autoplayTimerRef,
  setPlayerState,
  setAutoplayBlocked,
  onError,
}: UseYouTubePlayerParams): void {
  const endCheckRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isBufferingRef = useRef(false);
  const autoplayBlockedRef = useRef(autoplayBlocked);
  const callbacksRef = useRef({
    clearAutoplayTimer,
    setPlayerState,
    setAutoplayBlocked,
    onError,
  });

  useEffect(() => {
    autoplayBlockedRef.current = autoplayBlocked;
  }, [autoplayBlocked]);

  useEffect(() => {
    callbacksRef.current = {
      clearAutoplayTimer,
      setPlayerState,
      setAutoplayBlocked,
      onError,
    };
  }, [clearAutoplayTimer, setPlayerState, setAutoplayBlocked, onError]);

  useEffect(() => {
    if (disabled || !videoId || typeof window === 'undefined') return;

    const host = containerRef.current;
    callbacksRef.current.clearAutoplayTimer();
    isBufferingRef.current = false;
    callbacksRef.current.setAutoplayBlocked(false);

    const initPlayer = () => {
      if (!host) return;
      const target = createPlayerTarget(host);

      playerRef.current = new window.YT.Player(target, {
        height: '100%',
        width: '100%',
        videoId,
        playerVars: buildYouTubePlayerVars({
          startSeconds,
          origin: window.location.origin,
          activeDomain,
        }),
        events: {
          onReady: (event: YTPlayerEvent) => {
            ensureIframeAutoplayAllow(event.target);
            event.target.setVolume(
              Math.round(
                Math.max(0, Math.min(1, settings.current.musicVolume)) * 100
              )
            );
            if (!settings.current.musicEnabled) {
              event.target.mute();
              event.target.pauseVideo();
              callbacksRef.current.setAutoplayBlocked(false);
              callbacksRef.current.setPlayerState('paused');
              return;
            }
            event.target.unMute();
            event.target.playVideo();

            callbacksRef.current.clearAutoplayTimer();
            autoplayTimerRef.current = setTimeout(() => {
              autoplayTimerRef.current = null;
              const ytState = playerRef.current?.getPlayerState?.();
              if (
                shouldMarkAutoplayBlocked({
                  musicEnabled: settings.current.musicEnabled,
                  playerState: settings.current.playerState,
                  ytPlayerState: ytState,
                  isBuffering: isBufferingRef.current,
                })
              ) {
                callbacksRef.current.setAutoplayBlocked(true);
                callbacksRef.current.setPlayerState('paused');
              }
            }, AUTOPLAY_DETECT_DELAY_MS);

            if (endSeconds) {
              if (endCheckRef.current) clearInterval(endCheckRef.current);
              endCheckRef.current = setInterval(() => {
                const currentTime = event.target.getCurrentTime();
                if (currentTime >= endSeconds) {
                  event.target.pauseVideo();
                  callbacksRef.current.setPlayerState('paused');
                  if (endCheckRef.current) {
                    clearInterval(endCheckRef.current);
                    endCheckRef.current = null;
                  }
                }
              }, 500);
            }
          },
          onError: (event: YTPlayerEvent) => {
            console.warn('❌ YouTube IFrame Error:', event.data);
            callbacksRef.current.clearAutoplayTimer();
            callbacksRef.current.setAutoplayBlocked(false);
            if (endCheckRef.current) {
              clearInterval(endCheckRef.current);
              endCheckRef.current = null;
            }
            callbacksRef.current.onError();
          },
          onStateChange: (event: YTPlayerEvent) => {
            const transition = evaluateYouTubeStateChange(event.data);
            isBufferingRef.current = transition.isBuffering;
            if (transition.clearDetectionTimer) {
              callbacksRef.current.clearAutoplayTimer();
            }
            if (transition.playerState) {
              callbacksRef.current.setPlayerState(transition.playerState);
            }
            if (transition.autoplayBlocked !== undefined) {
              callbacksRef.current.setAutoplayBlocked(
                transition.autoplayBlocked
              );
            }

            const unstarted =
              window.YT?.PlayerState?.UNSTARTED ?? YT_PLAYER_STATES.UNSTARTED;
            if (event.data === unstarted) {
              setTimeout(() => {
                if (
                  settings.current.playerState === 'loading' &&
                  playerRef.current?.getPlayerState() === unstarted
                ) {
                  callbacksRef.current.onError();
                }
              }, 6000);
            }
          },
        },
      });
    };

    loadYouTubeApi(initPlayer);

    return () => {
      callbacksRef.current.clearAutoplayTimer();
      isBufferingRef.current = false;
      if (endCheckRef.current) {
        clearInterval(endCheckRef.current);
        endCheckRef.current = null;
      }
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          /* noop */
        }
        playerRef.current = null;
      }
      host?.replaceChildren();
    };
  }, [
    disabled,
    videoId,
    activeDomain,
    startSeconds,
    endSeconds,
    autoplayTimerRef,
    containerRef,
    playerRef,
    settings,
  ]);

  useEffect(() => {
    if (disabled || !playerRef.current) return;
    try {
      playerRef.current.setVolume(
        Math.round(Math.max(0, Math.min(1, musicVolume)) * 100)
      );
      if (musicEnabled) {
        playerRef.current.unMute();
        if (
          !autoplayBlockedRef.current &&
          settings.current.playerState !== 'playing'
        ) {
          playerRef.current.playVideo();
        }
      } else {
        callbacksRef.current.clearAutoplayTimer();
        callbacksRef.current.setAutoplayBlocked(false);
        playerRef.current.mute();
        playerRef.current.pauseVideo();
      }
    } catch {
      // noop (e.g. player not ready)
    }
  }, [disabled, musicEnabled, musicVolume, playerRef, settings]);
}
