/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useAutoSkip } from './auto-skip';

describe('useAutoSkip', () => {
  let container: HTMLDivElement;
  let root: Root;

  function Harness({ cb }: { cb: () => void }) {
    const controls = useAutoSkip(cb);
    return createElement(
      'div',
      {
        'data-testid': 'countdown',
        'data-seconds':
          controls.secondsLeft === null ? 'null' : String(controls.secondsLeft),
      },
      createElement('button', {
        type: 'button',
        'data-testid': 'start',
        onClick: controls.startCountdown,
      }),
      createElement('button', {
        type: 'button',
        'data-testid': 'stop',
        onClick: controls.stopCountdown,
      })
    );
  }

  function mountHook(onSkip: () => void) {
    act(() => {
      root.render(createElement(Harness, { cb: onSkip }));
    });
  }

  function start() {
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="start"]')!
        .click();
    });
  }

  function stop() {
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="stop"]')!
        .click();
    });
  }

  function getSeconds(): string | null {
    return (
      container
        .querySelector('[data-testid="countdown"]')
        ?.getAttribute('data-seconds') ?? null
    );
  }

  beforeEach(() => {
    vi.useFakeTimers();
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
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts at null and counts down from 10 to 0 before calling onSkip once', () => {
    const onSkip = vi.fn();
    mountHook(onSkip);
    expect(getSeconds()).toBe('null');

    start();
    expect(getSeconds()).toBe('10');

    for (let expected = 9; expected >= 1; expected--) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(getSeconds()).toBe(String(expected));
      expect(onSkip).not.toHaveBeenCalled();
    }

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(getSeconds()).toBe('0');
    expect(onSkip).toHaveBeenCalledTimes(1);

    // Further ticks do not re-trigger onSkip
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('stopCountdown clears the timer and resets secondsLeft to null', () => {
    const onSkip = vi.fn();
    mountHook(onSkip);

    start();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(getSeconds()).toBe('7');

    stop();
    expect(getSeconds()).toBe('null');

    act(() => {
      vi.advanceTimersByTime(15000);
    });
    expect(onSkip).not.toHaveBeenCalled();
  });

  it('clears the timer on unmount without calling onSkip', () => {
    const onSkip = vi.fn();
    mountHook(onSkip);

    start();
    act(() => {
      vi.advanceTimersByTime(2000);
    });

    act(() => root.unmount());
    act(() => {
      vi.advanceTimersByTime(15000);
    });
    expect(onSkip).not.toHaveBeenCalled();
  });

  it('invokes the latest onSkip callback when updated mid-countdown', () => {
    const firstSkip = vi.fn();
    const secondSkip = vi.fn();
    mountHook(firstSkip);

    start();
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    mountHook(secondSkip);
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(firstSkip).not.toHaveBeenCalled();
    expect(secondSkip).toHaveBeenCalledTimes(1);
  });
});
