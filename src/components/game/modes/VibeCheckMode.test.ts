// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import { useGameStore } from '@/stores/game-store';
import type { AnswerResult, CheatOutcome, RoundQuestion } from '@/core/types';
import { VibeCheckMode } from './VibeCheckMode';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
  applyCheat: vi.fn(),
}));

vi.mock('@/core/session-service', () => service);

const question: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'vibe-check',
  hints: [],
  options: [
    'Dance Floor',
    'Nostalgic',
    'Party Anthem',
    'Heartbreak',
    'Epic',
    'Chill',
  ],
  identity: { title: 'Dancing Queen', artist: 'ABBA', year: 1976 },
  pointsPossible: 2,
  answersLocked: false,
  songId: 'vibe-1',
  media: {
    youtube: 'https://youtu.be/vibe1',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 30,
  },
  context: { timelineYears: [], genre: 'Disco', pack: null },
};

const vibeResult: AnswerResult = {
  score: {
    roundNumber: 1,
    isCorrect: true,
    pointsAwarded: 2,
    playerScore: 2,
    teamScore: null,
    phase: 'question',
  },
  feedback: {
    identity: { title: 'Dancing Queen', artist: 'ABBA', year: 1976 },
    genre: 'Disco',
    detail: { correctMood: 'Dance Floor' },
  },
};

const cheatOutcome: CheatOutcome = {
  penalty: 1,
  decadeHint: null,
  jokerSlot: null,
  identity: null,
  options: ['Dance Floor', 'Epic', 'Chill'],
};

function findButtonByText(
  container: HTMLElement,
  text: string
): HTMLButtonElement {
  const buttons = Array.from(container.querySelectorAll('button'));
  const match = buttons.find((button) => button.textContent?.includes(text));
  if (!match) {
    throw new Error(`Button containing "${text}" not found`);
  }
  return match;
}

describe('VibeCheckMode', () => {
  let element: HTMLDivElement;
  let root: Root;
  let anchorScript: HTMLScriptElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    anchorScript = document.createElement('script');
    document.head.appendChild(anchorScript);
    useGameStore.setState({
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: false },
    });
    element = document.createElement('div');
    document.body.appendChild(element);
    root = createRoot(element);
  });

  afterEach(() => {
    act(() => root.unmount());
    element.remove();
    anchorScript.remove();
  });

  it('renders song info and all 6 mood options without revealing the answer', async () => {
    await act(async () => {
      root.render(
        createElement(VibeCheckMode, { question, onAnswer: vi.fn() })
      );
    });

    expect(element.textContent).toContain('ABBA');
    expect(element.textContent).toContain('Dancing Queen');
    const moodButtons =
      element.querySelectorAll<HTMLButtonElement>('[data-mood]');
    expect(moodButtons).toHaveLength(6);
    expect(element.textContent).not.toContain(
      i18n.t('modes.vibe-check.theVibeIs')
    );
  });

  it('submits the picked mood, disables all mood buttons, and reveals the correct mood', async () => {
    const onAnswer = vi.fn();
    service.submit.mockResolvedValueOnce(vibeResult);

    await act(async () => {
      root.render(createElement(VibeCheckMode, { question, onAnswer }));
    });

    const danceFloorButton = element.querySelector<HTMLButtonElement>(
      '[data-mood="Dance Floor"]'
    )!;
    await act(async () => {
      danceFloorButton.click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'vibe-check',
      mood: 'Dance Floor',
      cheatUsed: false,
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 2);
    expect(element.textContent).toContain(i18n.t('modes.vibe-check.theVibeIs'));
    expect(element.textContent).toContain(i18n.t('modes.vibe-check.perfect'));

    const moodButtons =
      element.querySelectorAll<HTMLButtonElement>('[data-mood]');
    for (const button of moodButtons) {
      expect(button.disabled).toBe(true);
    }

    // Clicking again after answered must not re-submit
    await act(async () => {
      element.querySelector<HTMLButtonElement>('[data-mood="Chill"]')!.click();
    });
    expect(service.submit).toHaveBeenCalledTimes(1);
  });

  it('halves options via cheat and hides cheat button when noCheatMode is enabled', async () => {
    service.applyCheat.mockResolvedValueOnce(cheatOutcome);
    service.submit.mockResolvedValueOnce({
      ...vibeResult,
      score: { ...vibeResult.score, pointsAwarded: 1 },
    });
    const onAnswer = vi.fn();

    await act(async () => {
      root.render(createElement(VibeCheckMode, { question, onAnswer }));
    });

    await act(async () => {
      findButtonByText(element, i18n.t('modes.vibe-check.cheatButton')).click();
    });

    expect(service.applyCheat).toHaveBeenCalledWith('vibe-check-options');
    expect(
      element.querySelectorAll<HTMLButtonElement>('[data-mood]')
    ).toHaveLength(3);
    expect(element.textContent).toContain(
      i18n.t('modes.vibe-check.cheatActive')
    );

    await act(async () => {
      element
        .querySelector<HTMLButtonElement>('[data-mood="Dance Floor"]')!
        .click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'vibe-check',
      mood: 'Dance Floor',
      cheatUsed: true,
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 1);

    // Re-render with noCheatMode: true on a fresh component
    act(() => root.unmount());
    root = createRoot(element);
    useGameStore.setState({
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: true },
    });
    await act(async () => {
      root.render(
        createElement(VibeCheckMode, { question, onAnswer: vi.fn() })
      );
    });
    expect(element.textContent).not.toContain(
      i18n.t('modes.vibe-check.cheatButton')
    );
  });
});
