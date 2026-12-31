// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import { useGameStore } from '@/stores/game-store';
import { CHEAT_PENALTY_SURVIVOR } from '@/utils/mode-rules';
import type { AnswerResult, CheatOutcome, RoundQuestion } from '@/core/types';
import { SurvivorMode } from './SurvivorMode';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
  applyCheat: vi.fn(),
}));

vi.mock('@/core/session-service', () => service);

const question: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'survivor',
  hints: [],
  options: [],
  identity: null,
  pointsPossible: 3,
  answersLocked: false,
  songId: 'surv-1',
  media: {
    youtube: 'https://youtu.be/surv1',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 30,
  },
  context: { timelineYears: [], genre: 'Synthpop', pack: null },
};

const survivorResult: AnswerResult = {
  score: {
    roundNumber: 1,
    isCorrect: true,
    pointsAwarded: 3,
    playerScore: 3,
    teamScore: null,
    phase: 'question',
  },
  feedback: {
    identity: {
      title: 'Tainted Love',
      artist: 'Soft Cell',
      year: 1981,
    },
    genre: 'Synthpop',
    detail: { isOneHitWonder: true },
  },
};

const cheatOutcome: CheatOutcome = {
  penalty: 1,
  decadeHint: null,
  jokerSlot: null,
  identity: {
    title: 'Tainted Love',
    artist: 'Soft Cell',
    year: 1981,
  },
  options: [],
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

describe('SurvivorMode', () => {
  let element: HTMLDivElement;
  let root: Root;
  let anchorScript: HTMLScriptElement;
  let awardPoints: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    anchorScript = document.createElement('script');
    document.head.appendChild(anchorScript);
    awardPoints = vi.fn();
    useGameStore.setState({
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: false },
      turnOrder: ['player-1'],
      currentTurnIndex: 0,
      awardPoints: awardPoints as unknown as (
        playerId: string,
        points: number
      ) => void,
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

  it('hides the artist and title before answering or cheating', async () => {
    await act(async () => {
      root.render(createElement(SurvivorMode, { question, onAnswer: vi.fn() }));
    });

    expect(element.textContent).toContain(
      i18n.t('modes.survivor.hiddenArtist')
    );
    expect(element.textContent).not.toContain('Soft Cell');
    expect(element.textContent).not.toContain('Tainted Love');
  });

  it('submits the choice, reveals the identity, and locks out further answers', async () => {
    const onAnswer = vi.fn();
    service.submit.mockResolvedValueOnce(survivorResult);

    await act(async () => {
      root.render(createElement(SurvivorMode, { question, onAnswer }));
    });

    await act(async () => {
      findButtonByText(element, i18n.t('modes.survivor.yes')).click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'survivor',
      guessedOneHit: true,
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 3);
    expect(element.textContent).toContain('Soft Cell');
    expect(element.textContent).toContain('Tainted Love');
    expect(element.textContent).toContain(
      i18n.t('modes.survivor.resultOneHit')
    );
    // Answer buttons are replaced by result view
    expect(element.textContent).toContain(
      i18n.t('modes.survivor.waitingForReveal')
    );
    const buttons = Array.from(element.querySelectorAll('button'));
    expect(
      buttons.some(
        (b) =>
          b.textContent === i18n.t('modes.survivor.yes') ||
          b.textContent === i18n.t('modes.survivor.no')
      )
    ).toBe(false);
  });

  it('applies the artist cheat once, deducts points, and respects noCheatMode', async () => {
    service.applyCheat.mockResolvedValueOnce(cheatOutcome);

    await act(async () => {
      root.render(createElement(SurvivorMode, { question, onAnswer: vi.fn() }));
    });

    const cheatText = i18n.t('modes.survivor.cheatButton');
    await act(async () => {
      findButtonByText(element, cheatText).click();
    });

    expect(service.applyCheat).toHaveBeenCalledWith('survivor-artist');
    expect(awardPoints).toHaveBeenCalledWith(
      'player-1',
      CHEAT_PENALTY_SURVIVOR
    );
    expect(element.textContent).toContain('Soft Cell');
    expect(element.textContent).toContain(i18n.t('modes.survivor.cheatBadge'));
    expect(element.textContent).not.toContain(cheatText);

    // Re-render with noCheatMode: true on a fresh component
    act(() => root.unmount());
    root = createRoot(element);
    useGameStore.setState({
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: true },
    });
    await act(async () => {
      root.render(createElement(SurvivorMode, { question, onAnswer: vi.fn() }));
    });
    expect(element.textContent).not.toContain(cheatText);
  });
});
