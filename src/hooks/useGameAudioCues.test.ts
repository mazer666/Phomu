/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useGameAudioCues } from './useGameAudioCues';
import { GAME_SFX, MODE_CUES } from '@/utils/game-audio-cues';
import { publicAssetPath } from '@/utils/public-asset-path';

interface HarnessProps {
  roundPhase: 'drawing' | 'question' | 'locked-in' | 'reveal' | 'scoring';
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
});
