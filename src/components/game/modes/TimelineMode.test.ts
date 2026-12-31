// @vitest-environment jsdom
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TimelineMode } from './TimelineMode';
import { useGameStore } from '@/stores/game-store';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import type { RoundQuestion } from '@/core/types';
import '@/i18n/config';
import i18n from '@/i18n/config';
const service = vi.hoisted(() => ({
  submit: vi.fn(),
  applyCheat: vi.fn(),
  dropTimelineYear: vi.fn(),
}));
vi.mock('@/core/session-service', () => service);
const question: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'timeline',
  hints: [],
  options: [],
  identity: null,
  pointsPossible: 4,
  answersLocked: false,
  songId: 'example',
  media: {
    youtube: '',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 0,
  },
  context: { timelineYears: [1970, 1980, 1990], genre: '', pack: null },
};

describe('Timeline submission', () => {
  let element: HTMLDivElement;
  let root: Root;
  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    useGameStore.setState({
      timelineYears: question.context.timelineYears,
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: true },
    });
    element = document.createElement('div');
    document.body.appendChild(element);
    root = createRoot(element);
    await act(async () => {
      root.render(createElement(TimelineMode, { question, onAnswer: vi.fn() }));
    });
    act(() => {
      element.querySelector<HTMLButtonElement>('[data-slot="0"]')!.click();
    });
  });
  afterEach(() => {
    act(() => root.unmount());
    element.remove();
  });

  it('keeps the card and confirmation usable after a rejected submission', async () => {
    // WHY the spy: a rejected submission is reported in the console, and the
    // test must not let the failure flood the output of the suite.
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('temporarily unavailable');
    service.submit.mockRejectedValueOnce(failure);
    try {
      await act(async () => {
        element
          .querySelector<HTMLButtonElement>('.phomu-primary-action')!
          .click();
      });
      expect(element.querySelector('[role="alert"]')).not.toBeNull();
      expect(
        element.querySelector<HTMLButtonElement>('.phomu-primary-action')!
          .disabled
      ).toBe(false);
      expect(
        element.querySelector('[data-slot="0"]')!.getAttribute('aria-pressed')
      ).toBe('true');
      expect(element.querySelector('.phomu-card-back')).not.toBeNull();
      expect(element.querySelector('.timeline-answer-card')).toBeNull();
      // WHY the assertion: the failure must not be swallowed silently — the
      // player only sees the alert, and nobody can tell a refused answer from
      // a broken base apart without the log.
      expect(errorSpy).toHaveBeenCalledWith(
        'the answer could not be submitted',
        failure
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('submits only once when confirmation is pressed twice before the render', async () => {
    service.submit.mockImplementation(() => new Promise(() => undefined));
    await act(async () => {
      const confirm = element.querySelector<HTMLButtonElement>(
        '.phomu-primary-action'
      )!;
      confirm.click();
      confirm.click();
    });
    expect(service.submit).toHaveBeenCalledTimes(1);
    expect(
      element.querySelector<HTMLButtonElement>('.phomu-primary-action')!
        .disabled
    ).toBe(true);
  });

  it('keeps arrow and number key navigation working when focus is on a timeline slot button', () => {
    const slot0 = element.querySelector<HTMLButtonElement>('[data-slot="0"]')!;
    act(() => {
      slot0.focus();
      slot0.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(
      element.querySelector('[data-slot="1"]')!.getAttribute('aria-pressed')
    ).toBe('true');

    const slot1 = element.querySelector<HTMLButtonElement>('[data-slot="1"]')!;
    act(() => {
      slot1.focus();
      slot1.dispatchEvent(
        new KeyboardEvent('keydown', { key: '3', bubbles: true })
      );
    });
    expect(
      element.querySelector('[data-slot="2"]')!.getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('does not set cheatActive when applyCheat rejects and guards double-clicks', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await act(async () => {
        useGameStore.setState({
          timelineYears: question.context.timelineYears,
          config: { ...DEFAULT_GAME_CONFIG, noCheatMode: false },
          turnOrder: ['p1'],
          currentTurnIndex: 0,
        });
        root.render(
          createElement(TimelineMode, { question, onAnswer: vi.fn() })
        );
      });

      const findCheatButton = () =>
        Array.from(element.querySelectorAll('button')).find((btn) =>
          btn.textContent?.includes(i18n.t('modes.timeline.decadeHintShort'))
        );

      service.applyCheat.mockRejectedValueOnce(new Error('cheat failed'));
      await act(async () => {
        findCheatButton()!.click();
      });
      expect(service.applyCheat).toHaveBeenCalledTimes(1);
      expect(element.querySelector('.timeline-decade-hint')).toBeNull();
      expect(findCheatButton()).toBeDefined();

      service.applyCheat.mockImplementation(() => new Promise(() => undefined));
      await act(async () => {
        const cheatButton = findCheatButton()!;
        cheatButton.click();
        cheatButton.click();
      });
      expect(service.applyCheat).toHaveBeenCalledTimes(2);
    } finally {
      errorSpy.mockRestore();
    }
  });
});
