/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useGameAudioCues } from './useGameAudioCues';
import { GAME_SFX, MODE_CUES } from '@/utils/game-audio-cues';
import { publicAssetPath } from '@/utils/public-asset-path';

interface HarnessProps {
  roundPhase: 'drawing' | 'question' | 'reveal' | 'scoring';
  answerCount: number;
  lastAnswerCorrect: boolean | null;
  isGameOver: boolean;
  sfxEnabled: boolean;
}

function AudioCueHarness(props: HarnessProps) {
  useGameAudioCues({
    currentMode: 'timeline',
    roundPhase: props.roundPhase,
    answerCount: props.answerCount,
    lastAnswerCorrect: props.lastAnswerCorrect,
    isGameOver: props.isGameOver,
    sfxEnabled: props.sfxEnabled,
    sfxVolume: 0.8,
  });
  return null;
}

describe('useGameAudioCues', () => {
  let root: Root;
  let container: HTMLDivElement;
  let createdUrls: string[];
  let playSpy: ReturnType<typeof vi.fn>;
  const OriginalAudio = globalThis.Audio;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    createdUrls = [];
    playSpy = vi.fn(() => Promise.resolve());

    globalThis.Audio = vi.fn(function MockAudio(src?: string) {
      createdUrls.push(src ?? '');
      return {
        preload: '',
        currentTime: 0,
        volume: 1,
        pause: vi.fn(),
        play: playSpy,
      } as unknown as HTMLAudioElement;
    }) as unknown as typeof Audio;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    globalThis.Audio = OriginalAudio;
    vi.restoreAllMocks();
  });

  function renderHarness(props: HarnessProps) {
    act(() => root.render(createElement(AudioCueHarness, props)));
  }

  it('resolves cue URLs via publicAssetPath and plays on phase, answer, and game-over transitions', () => {
    renderHarness({
      roundPhase: 'drawing',
      answerCount: 0,
      lastAnswerCorrect: null,
      isGameOver: false,
      sfxEnabled: true,
    });
    expect(createdUrls).toEqual([]);

    renderHarness({
      roundPhase: 'question',
      answerCount: 0,
      lastAnswerCorrect: null,
      isGameOver: false,
      sfxEnabled: true,
    });
    expect(createdUrls).toEqual([publicAssetPath(MODE_CUES.timeline)]);

    renderHarness({
      roundPhase: 'question',
      answerCount: 1,
      lastAnswerCorrect: true,
      isGameOver: false,
      sfxEnabled: true,
    });
    expect(createdUrls).toContain(publicAssetPath(GAME_SFX.correct));

    renderHarness({
      roundPhase: 'reveal',
      answerCount: 1,
      lastAnswerCorrect: true,
      isGameOver: false,
      sfxEnabled: true,
    });
    expect(createdUrls).toContain(publicAssetPath(GAME_SFX.reveal));

    renderHarness({
      roundPhase: 'reveal',
      answerCount: 1,
      lastAnswerCorrect: true,
      isGameOver: true,
      sfxEnabled: true,
    });
    expect(createdUrls).toContain(publicAssetPath(GAME_SFX.win));
    expect(playSpy).toHaveBeenCalledTimes(4);
  });

  it('does not play audio cues when sfxEnabled is false', () => {
    renderHarness({
      roundPhase: 'drawing',
      answerCount: 0,
      lastAnswerCorrect: null,
      isGameOver: false,
      sfxEnabled: false,
    });

    renderHarness({
      roundPhase: 'question',
      answerCount: 1,
      lastAnswerCorrect: false,
      isGameOver: true,
      sfxEnabled: false,
    });

    expect(createdUrls).toEqual([]);
    expect(playSpy).not.toHaveBeenCalled();
  });

  it('plays incorrect cue when lastAnswerCorrect is false and clamps volume including muted state', () => {
    const createdAudios: Array<{
      volume: number;
      currentTime: number;
      pause: ReturnType<typeof vi.fn>;
    }> = [];
    globalThis.Audio = vi.fn(function MockAudio(src?: string) {
      createdUrls.push(src ?? '');
      const instance = {
        preload: '',
        currentTime: 5,
        volume: 1,
        pause: vi.fn(),
        play: playSpy,
      };
      createdAudios.push(instance);
      return instance as unknown as HTMLAudioElement;
    }) as unknown as typeof Audio;

    function MutedHarness(props: HarnessProps & { sfxVolume: number }) {
      useGameAudioCues({
        currentMode: 'timeline',
        roundPhase: props.roundPhase,
        answerCount: props.answerCount,
        lastAnswerCorrect: props.lastAnswerCorrect,
        isGameOver: props.isGameOver,
        sfxEnabled: props.sfxEnabled,
        sfxVolume: props.sfxVolume,
      });
      return null;
    }

    act(() =>
      root.render(
        createElement(MutedHarness, {
          roundPhase: 'question',
          answerCount: 0,
          lastAnswerCorrect: null,
          isGameOver: false,
          sfxEnabled: true,
          sfxVolume: 0,
        })
      )
    );

    act(() =>
      root.render(
        createElement(MutedHarness, {
          roundPhase: 'question',
          answerCount: 1,
          lastAnswerCorrect: false,
          isGameOver: false,
          sfxEnabled: true,
          sfxVolume: 0,
        })
      )
    );

    expect(createdUrls).toEqual([publicAssetPath(GAME_SFX.incorrect)]);
    expect(createdAudios[0]?.volume).toBe(0);
    expect(createdAudios[0]?.currentTime).toBe(0);
    expect(createdAudios[0]?.pause).toHaveBeenCalledTimes(1);
  });

  it('fails silently when Audio API is missing or play() rejects', async () => {
    const rejectingPlay = vi.fn(() =>
      Promise.reject(new Error('autoplay blocked'))
    );
    globalThis.Audio = vi.fn(function MockRejectAudio(src?: string) {
      createdUrls.push(src ?? '');
      return {
        preload: '',
        currentTime: 0,
        volume: 1,
        pause: vi.fn(),
        play: rejectingPlay,
      } as unknown as HTMLAudioElement;
    }) as unknown as typeof Audio;

    renderHarness({
      roundPhase: 'drawing',
      answerCount: 0,
      lastAnswerCorrect: null,
      isGameOver: false,
      sfxEnabled: true,
    });

    renderHarness({
      roundPhase: 'reveal',
      answerCount: 0,
      lastAnswerCorrect: null,
      isGameOver: false,
      sfxEnabled: true,
    });

    expect(rejectingPlay).toHaveBeenCalledTimes(1);

    // Missing Audio API should not throw
    (globalThis as { Audio?: typeof Audio }).Audio = undefined;
    expect(() => {
      renderHarness({
        roundPhase: 'reveal',
        answerCount: 0,
        lastAnswerCorrect: null,
        isGameOver: true,
        sfxEnabled: true,
      });
    }).not.toThrow();
  });
});
