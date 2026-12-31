/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { GameMode } from '@/config/game-config';

const routerPush = vi.hoisted(() => vi.fn());
const mockReduceMotion = vi.hoisted(() => ({ value: false }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: routerPush }),
}));

vi.mock('framer-motion', async () => {
  const actual =
    await vi.importActual<typeof import('framer-motion')>('framer-motion');
  return {
    ...actual,
    useReducedMotion: () => mockReduceMotion.value,
  };
});

import { GameHeader } from './GameHeader';

describe('GameHeader', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    routerPush.mockClear();
    mockReduceMotion.value = false;
    await i18n.changeLanguage('en');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  function renderHeader(
    props: Partial<{
      roundNumber: number;
      currentMode: GameMode;
      pilotName?: string;
      pilotAvatar?: string;
      pilotColor?: string;
      timeLimitSeconds: number | null;
      progressPercentage?: number;
      targetLabel?: string;
      onTimeUp?: () => void;
      onExit?: () => void;
    }> = {}
  ) {
    act(() => {
      root.render(
        createElement(GameHeader, {
          roundNumber: 1,
          currentMode: 'timeline',
          timeLimitSeconds: null,
          ...props,
        })
      );
    });
  }

  it('displays the mode label, pilot name, and passes pilotColor to PlayerSticker', () => {
    renderHeader({
      currentMode: 'hint-master',
      pilotName: 'DJ Alice',
      pilotAvatar: 'vinyl',
      pilotColor: '#ff00aa',
    });

    expect(container.textContent).toContain(
      i18n.t('game.header.modeLabel.hintMaster')
    );
    expect(container.textContent).toContain(i18n.t('game.header.pilotLabel'));
    expect(container.textContent).toContain('DJ Alice');

    const sticker = container.querySelector(
      '.w-6.h-6 > span[aria-hidden="true"]'
    ) as HTMLElement | null;
    expect(sticker).not.toBeNull();
    expect(sticker!.style.width).toBe('24px');
    expect(sticker!.style.height).toBe('24px');
    expect(sticker!.style.background).toContain('rgb(255, 0, 170)');
  });

  it('renders a progressbar with clamped aria-valuenow and accessible attributes', () => {
    renderHeader({ progressPercentage: 45 });

    const progressbar = container.querySelector('[role="progressbar"]');
    expect(progressbar).not.toBeNull();
    expect(progressbar!.getAttribute('aria-valuemin')).toBe('0');
    expect(progressbar!.getAttribute('aria-valuemax')).toBe('100');
    expect(progressbar!.getAttribute('aria-valuenow')).toBe('45');
    expect(progressbar!.getAttribute('aria-label')).toBe(
      i18n.t('game.header.progress')
    );

    renderHeader({ progressPercentage: 150 });
    expect(
      container
        .querySelector('[role="progressbar"]')
        ?.getAttribute('aria-valuenow')
    ).toBe('100');
  });

  it('displays waiting text when no pilotName is given', () => {
    renderHeader({ pilotName: undefined });

    expect(container.textContent).toContain(i18n.t('game.header.waiting'));
  });

  it('formats progress label for round-only, numeric target, and text target', () => {
    renderHeader({ roundNumber: 3, targetLabel: undefined });
    expect(container.textContent).toContain(
      i18n.t('game.header.round', { round: 3 })
    );

    renderHeader({ roundNumber: 3, targetLabel: '10' });
    expect(container.textContent).toContain(
      i18n.t('game.header.roundOf', { round: 3, total: 10 })
    );

    renderHeader({ roundNumber: 45, targetLabel: '100 pts' });
    expect(container.textContent).toContain(
      i18n.t('game.header.roundOfTarget', { round: 45, target: '100 pts' })
    );
  });

  it('calls onExit when provided, otherwise navigates to /lobby', () => {
    const onExit = vi.fn();
    renderHeader({ onExit });

    const exitButton = container.querySelector(
      `button[aria-label="${i18n.t('game.header.exitAriaLabel')}"]`
    ) as HTMLButtonElement | null;
    expect(exitButton).not.toBeNull();

    act(() => {
      exitButton!.click();
    });
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(routerPush).not.toHaveBeenCalled();

    renderHeader({ onExit: undefined });
    const defaultExitButton = container.querySelector(
      `button[aria-label="${i18n.t('game.header.exitAriaLabel')}"]`
    ) as HTMLButtonElement;
    act(() => {
      defaultExitButton.click();
    });
    expect(routerPush).toHaveBeenCalledWith('/lobby');
  });

  it('does not render a timer when timeLimitSeconds is null', () => {
    renderHeader({ timeLimitSeconds: null });
    expect(container.querySelector('[role="timer"]')).toBeNull();
    expect(
      container.querySelector(
        '[aria-label*="seconds"], [aria-label*="Sekunden"]'
      )
    ).toBeNull();
  });

  it('counts down each second, updates color thresholds, and calls onTimeUp at 0', () => {
    const onTimeUp = vi.fn();
    renderHeader({ roundNumber: 1, timeLimitSeconds: 22, onTimeUp });

    const getTimer = () =>
      container.querySelector(
        `[role="timer"][aria-label="${i18n.t('game.header.secondsLeft', { seconds: 22 })}"]`
      );
    expect(getTimer()?.textContent).toBe('22');
    expect((getTimer() as HTMLElement).style.color).toBe(
      'var(--color-success)'
    );

    // Advance 2 seconds -> 20s (secondary threshold)
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const timerAt20 = container.querySelector(
      `[aria-label="${i18n.t('game.header.secondsLeft', { seconds: 20 })}"]`
    ) as HTMLElement;
    expect(timerAt20?.textContent).toBe('20');
    expect(timerAt20.style.color).toBe('var(--color-secondary)');

    // Advance 10 more seconds -> 10s (error threshold)
    for (let i = 0; i < 10; i += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    const timerAt10 = container.querySelector(
      `[aria-label="${i18n.t('game.header.secondsLeft', { seconds: 10 })}"]`
    ) as HTMLElement;
    expect(timerAt10?.textContent).toBe('10');
    expect(timerAt10.style.color).toBe('var(--color-error)');
    expect(onTimeUp).not.toHaveBeenCalled();

    // Advance remaining 10 seconds -> 0s triggers onTimeUp
    for (let i = 0; i < 10; i += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(onTimeUp).toHaveBeenCalledTimes(1);
  });

  it('resets the countdown when roundNumber changes', () => {
    const onTimeUp = vi.fn();
    renderHeader({ roundNumber: 1, timeLimitSeconds: 5, onTimeUp });

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(
      container.querySelector(
        `[aria-label="${i18n.t('game.header.secondsLeft', { seconds: 4 })}"]`
      )
    ).not.toBeNull();

    renderHeader({ roundNumber: 2, timeLimitSeconds: 5, onTimeUp });
    expect(
      container.querySelector(
        `[aria-label="${i18n.t('game.header.secondsLeft', { seconds: 5 })}"]`
      )
    ).not.toBeNull();
  });

  it('does not re-schedule countdown when onTimeUp identity changes and invokes the latest callback', () => {
    const firstOnTimeUp = vi.fn();
    const secondOnTimeUp = vi.fn();
    renderHeader({
      roundNumber: 1,
      timeLimitSeconds: 2,
      onTimeUp: firstOnTimeUp,
    });

    act(() => {
      vi.advanceTimersByTime(500);
    });
    renderHeader({
      roundNumber: 1,
      timeLimitSeconds: 2,
      onTimeUp: secondOnTimeUp,
    });

    // If timer was not re-scheduled, advancing 500ms more completes the first second
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(
      container.querySelector(
        `[role="timer"][aria-label="${i18n.t('game.header.secondsLeft', { seconds: 1 })}"]`
      )
    ).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(firstOnTimeUp).not.toHaveBeenCalled();
    expect(secondOnTimeUp).toHaveBeenCalledTimes(1);
  });

  it('activates urgency pulse at secondsLeft <= 10 and disables it when reduced motion is preferred', () => {
    renderHeader({ roundNumber: 1, timeLimitSeconds: 11 });

    const getTimerEl = () =>
      container.querySelector('[role="timer"]') as HTMLElement | null;

    expect(getTimerEl()?.getAttribute('data-urgent-pulse')).toBe('false');
    expect(getTimerEl()?.style.color).toBe('var(--color-secondary)');

    // Advance 1s -> 10s (urgent threshold)
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(getTimerEl()?.textContent).toBe('10');
    expect(getTimerEl()?.style.color).toBe('var(--color-error)');
    expect(getTimerEl()?.getAttribute('data-urgent-pulse')).toBe('true');

    // With reduced motion enabled, pulse is disabled while error color remains
    mockReduceMotion.value = true;
    renderHeader({ roundNumber: 2, timeLimitSeconds: 10 });
    expect(getTimerEl()?.textContent).toBe('10');
    expect(getTimerEl()?.style.color).toBe('var(--color-error)');
    expect(getTimerEl()?.getAttribute('data-urgent-pulse')).toBe('false');
  });
});
