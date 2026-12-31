// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import { useGameStore } from '@/stores/game-store';
import { CHEAT_PENALTY_HINT_MASTER_MUSIC } from '@/utils/mode-rules';
import type { AnswerResult, RoundQuestion, SongIdentity } from '@/core/types';
import { HintMasterMode } from './HintMasterMode';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
  disclose: vi.fn(),
}));

vi.mock('@/core/session-service', () => service);

const question: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'hint-master',
  hints: ['Hint 1', 'Hint 2', 'Hint 3', 'Hint 4', 'Hint 5'],
  options: [],
  identity: null,
  pointsPossible: 5,
  answersLocked: false,
  songId: 'hm-1',
  media: {
    youtube: 'https://youtu.be/hm1',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 30,
  },
  context: { timelineYears: [], genre: 'Pop', pack: null },
};

const disclosedIdentity: SongIdentity = {
  title: 'Hidden Track',
  artist: 'Mystery Band',
  year: 1999,
};

const answerResult: AnswerResult = {
  score: {
    roundNumber: 1,
    isCorrect: true,
    pointsAwarded: 5,
    playerScore: 5,
    teamScore: null,
    phase: 'question',
  },
  feedback: {
    identity: disclosedIdentity,
    genre: 'Pop',
    detail: {},
  },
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

describe('HintMasterMode', () => {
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

  it('shows only the first hint initially and never leaks the solution', async () => {
    await act(async () => {
      root.render(
        createElement(HintMasterMode, { question, onAnswer: vi.fn() })
      );
    });

    expect(element.textContent).toContain('Hint 1');
    expect(element.textContent).not.toContain('Hint 2');
    expect(element.textContent).not.toContain(disclosedIdentity.title);
    expect(element.textContent).not.toContain(disclosedIdentity.artist);
  });

  it('reveals hints sequentially and activates audio from hint 2', async () => {
    await act(async () => {
      root.render(
        createElement(HintMasterMode, { question, onAnswer: vi.fn() })
      );
    });

    expect(element.textContent).not.toContain(
      i18n.t('modes.hint-master.audioHintActive')
    );

    act(() => {
      findButtonByText(
        element,
        i18n.t('modes.hint-master.nextHint', { points: 4 })
      ).click();
    });

    expect(element.textContent).toContain('Hint 2');
    expect(element.textContent).toContain(
      i18n.t('modes.hint-master.audioHintActive')
    );
  });

  it('applies the music cheat once and hides it when noCheatMode is enabled', async () => {
    await act(async () => {
      root.render(
        createElement(HintMasterMode, { question, onAnswer: vi.fn() })
      );
    });

    const cheatText = i18n.t('modes.hint-master.musicCheat');
    act(() => {
      findButtonByText(element, cheatText).click();
    });

    expect(awardPoints).toHaveBeenCalledWith(
      'player-1',
      CHEAT_PENALTY_HINT_MASTER_MUSIC
    );
    expect(element.textContent).toContain(
      i18n.t('modes.hint-master.cheatBadge')
    );
    expect(element.textContent).not.toContain(cheatText);

    // Re-render with noCheatMode: true
    useGameStore.setState({
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: true },
    });
    await act(async () => {
      root.render(
        createElement(HintMasterMode, { question, onAnswer: vi.fn() })
      );
    });
    expect(element.textContent).not.toContain(cheatText);
  });

  it('discloses the identity on demand and submits the self-assessment once', async () => {
    const onAnswer = vi.fn();
    service.disclose.mockResolvedValueOnce(disclosedIdentity);
    service.submit.mockResolvedValueOnce(answerResult);

    await act(async () => {
      root.render(createElement(HintMasterMode, { question, onAnswer }));
    });

    await act(async () => {
      findButtonByText(
        element,
        i18n.t('modes.hint-master.showSolution')
      ).click();
    });

    expect(service.disclose).toHaveBeenCalledTimes(1);
    expect(element.textContent).toContain(disclosedIdentity.title);
    expect(element.textContent).toContain(disclosedIdentity.artist);

    await act(async () => {
      findButtonByText(element, i18n.t('modes.hint-master.knewBoth')).click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'hint-master',
      level: 1,
      knew: 'both',
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 5);
    expect(element.textContent).toContain(
      i18n.t('modes.hint-master.resultBoth')
    );
  });
});
