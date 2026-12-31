/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { DiceAnimation } from './DiceAnimation';

describe('DiceAnimation', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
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

  it('renders nothing when not visible and does not trigger onComplete', () => {
    const onComplete = vi.fn();
    act(() => {
      root.render(
        createElement(DiceAnimation, { isVisible: false, onComplete })
      );
    });

    expect(container.textContent).toBe('');
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('renders the sorry title, reroll hint, and 3 dice icons when visible', () => {
    act(() => {
      root.render(createElement(DiceAnimation, { isVisible: true }));
    });

    expect(container.textContent).toContain(i18n.t('game.dice.sorryTitle'));
    expect(container.textContent).toContain(i18n.t('game.dice.rerollHint'));
    expect(container.querySelectorAll('svg')).toHaveLength(3);
  });

  it('calls onComplete after 5000ms when visible', () => {
    const onComplete = vi.fn();
    act(() => {
      root.render(
        createElement(DiceAnimation, { isVisible: true, onComplete })
      );
    });

    act(() => {
      vi.advanceTimersByTime(4999);
    });
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('clears the timer when hidden before 5000ms', () => {
    const onComplete = vi.fn();
    act(() => {
      root.render(
        createElement(DiceAnimation, { isVisible: true, onComplete })
      );
    });

    act(() => {
      vi.advanceTimersByTime(2500);
    });
    act(() => {
      root.render(
        createElement(DiceAnimation, { isVisible: false, onComplete })
      );
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });
});
