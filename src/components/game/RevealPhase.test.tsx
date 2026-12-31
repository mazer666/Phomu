/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import de from '@/i18n/locales/de.json';

const mockReduceMotion = vi.hoisted(() => ({ value: false }));

vi.mock('framer-motion', async () => {
  const actual =
    await vi.importActual<typeof import('framer-motion')>('framer-motion');
  return {
    ...actual,
    useReducedMotion: () => mockReduceMotion.value,
  };
});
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
    mockReduceMotion.value = false;
    act(() => root.unmount());
    container.remove();
  });

  function renderReveal(
    answers: PlayerAnswer[],
    overrides?: Partial<React.ComponentProps<typeof RevealPhase>>
  ) {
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
              {...overrides}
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

  it('gives power-user trigger and override buttons >= 44px touch targets (min-h-[44px])', () => {
    renderReveal([
      { playerId: 'p1', answer: 'wrong', isCorrect: false, pointsAwarded: 0 },
    ]);

    const trigger = container.querySelector<HTMLButtonElement>(
      `button[aria-label="${de.game.reveal.powerActionsAria}"]`
    )!;
    expect(trigger).not.toBeNull();
    expect(trigger.className).toContain('min-h-[44px]');

    act(() => {
      trigger.click();
    });

    const menuItems =
      container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    expect(menuItems).toHaveLength(2);
    for (const item of menuItems) {
      expect(item.className).toContain('min-h-[44px]');
    }
  });

  it('wires menu ARIA attributes, moves focus into the menu on open, and returns focus to trigger on Escape and selection', () => {
    const onOverrideRedraw = vi.fn();
    renderReveal(
      [{ playerId: 'p1', answer: 'wrong', isCorrect: false, pointsAwarded: 0 }],
      { onOverrideRedraw }
    );

    const trigger = container.querySelector<HTMLButtonElement>(
      `button[aria-label="${de.game.reveal.powerActionsAria}"]`
    )!;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    const controlsId = trigger.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    expect(document.getElementById(controlsId!)).toBeNull();

    act(() => {
      trigger.click();
    });

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const menu = document.getElementById(controlsId!);
    expect(menu).not.toBeNull();
    expect(menu!.getAttribute('role')).toBe('menu');

    const menuItems =
      menu!.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
    expect(menuItems).toHaveLength(2);
    expect(document.activeElement).toBe(menuItems[0]);

    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.getElementById(controlsId!)).toBeNull();
    expect(document.activeElement).toBe(trigger);

    act(() => {
      trigger.click();
    });
    const redrawButton =
      container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[1]!;
    act(() => {
      redrawButton.click();
    });

    expect(onOverrideRedraw).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('announces verdict and winner regions with aria-live="polite" and role="status"', () => {
    renderReveal(
      [
        {
          playerId: 'p1',
          answer: 'correct',
          isCorrect: true,
          pointsAwarded: 1,
        },
      ],
      { isGameOver: true }
    );

    const liveRegions = Array.from(
      container.querySelectorAll('[role="status"][aria-live="polite"]')
    );
    expect(
      liveRegions.some((el) => el.textContent?.includes(de.game.reveal.fullHit))
    ).toBe(true);
    expect(
      liveRegions.some((el) =>
        el.textContent?.includes(
          de.game.reveal.playerWinner.replace('{{name}}', 'p1')
        )
      )
    ).toBe(true);
  });

  it('skips initial motion offsets when prefers-reduced-motion matches', () => {
    mockReduceMotion.value = true;
    renderReveal([
      {
        playerId: 'p1',
        answer: 'correct',
        isCorrect: true,
        pointsAwarded: 1,
      },
    ]);

    const verdictRegion = container.querySelector<HTMLElement>(
      '[role="status"][aria-live="polite"]'
    )!;
    expect(verdictRegion.style.opacity).not.toBe('0');
    expect(verdictRegion.style.transform).toBe('none');
  });
});
