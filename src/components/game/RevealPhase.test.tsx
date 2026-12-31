/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import de from '@/i18n/locales/de.json';
import type { RevealSong } from '@/core/types';
import type { PlayerAnswer } from '@/types/game-state';
import type { Player } from '@/types/player';
import { getSpicyColor } from '@/utils/feedback-messages';
import { RevealPhase } from './RevealPhase';
import { GameActionsProvider } from './GameAction';

const i18n = createInstance();
await i18n.init({
  lng: 'de',
  resources: { de: { translation: de } },
  initAsync: false,
});

const SAMPLE_SONG: RevealSong = {
  id: 'song-1985',
  title: 'song-title-1985',
  artist: 'a-ha',
  year: 1985,
  genre: 'synth-pop',
  mood: ['upbeat'],
  hints: ['hint-1'],
  lyrics: null,
  isOneHitWonder: false,
  links: { youtube: 'https://www.youtube.com/watch?v=djV11Xbc914' },
};

const SAMPLE_PLAYERS: Player[] = [
  {
    id: 'p1',
    name: 'p1',
    avatar: 'vinyl',
    color: '#4ade80',
    score: 1,
    isEliminated: false,
    isSpectator: false,
    isPilot: true,
  },
];

describe('RevealPhase', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function renderReveal(answers: PlayerAnswer[]) {
    act(() =>
      root.render(
        <I18nextProvider i18n={i18n}>
          <GameActionsProvider phase="reveal">
            <RevealPhase
              song={SAMPLE_SONG}
              currentMode="timeline"
              answers={answers}
              players={SAMPLE_PLAYERS}
              teams={[]}
              winCondition={10}
              endingCondition="rounds"
              isGameOver={false}
              onNextRound={vi.fn()}
              onEndGame={vi.fn()}
            />
          </GameActionsProvider>
        </I18nextProvider>
      )
    );
  }

  it('uses the latest answer so host overrideCorrect updates verdict headline, spicyMessage, and spicyColor', () => {
    renderReveal([
      {
        playerId: 'p1',
        answer: 'wrong',
        isCorrect: false,
        pointsAwarded: 0,
      },
    ]);

    expect(container.textContent).toContain(de.game.reveal.noHit);
    const wrongHeadline = container.querySelector('h2')!;
    const wrongMessage = wrongHeadline.textContent;
    expect(wrongHeadline.style.color).not.toBe('');

    renderReveal([
      {
        playerId: 'p1',
        answer: 'wrong',
        isCorrect: false,
        pointsAwarded: 0,
      },
      {
        playerId: 'p1',
        answer: 'override-correct',
        isCorrect: true,
        pointsAwarded: 1,
      },
    ]);

    expect(container.textContent).toContain(de.game.reveal.fullHit);
    expect(container.textContent).not.toContain(de.game.reveal.noHit);
    const correctHeadline = container.querySelector('h2')!;
    expect(correctHeadline.textContent).not.toBe(wrongMessage);
    // Verify color corresponds to getSpicyColor(true, song.id)
    const probe = document.createElement('span');
    probe.style.color = getSpicyColor(true, SAMPLE_SONG.id);
    expect(correctHeadline.style.color).toBe(probe.style.color);
  });
});
