/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';

const mockReduceMotion = vi.hoisted(() => ({ value: false }));
const capturedMotionProps = vi.hoisted(
  () => [] as Array<Record<string, unknown>>
);

vi.mock('framer-motion', async () => {
  const actual =
    await vi.importActual<typeof import('framer-motion')>('framer-motion');
  return {
    ...actual,
    useReducedMotion: () => mockReduceMotion.value,
    motion: {
      ...actual.motion,
      div: (props: Record<string, unknown>) => {
        capturedMotionProps.push(props);
        return createElement(actual.motion.div, props as never);
      },
    },
  };
});

import { DiceAnimation } from './DiceAnimation';

describe('DiceAnimation', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    mockReduceMotion.value = false;
    capturedMotionProps.length = 0;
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

  it('uses accessible status semantics, hides decorative dice, and avoids mix-blend-difference', () => {
    act(() => {
      root.render(createElement(DiceAnimation, { isVisible: true }));
    });

    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toContain(i18n.t('game.dice.sorryTitle'));

    const hiddenDiceWrappers = container.querySelectorAll(
      'div[aria-hidden="true"]'
    );
    expect(hiddenDiceWrappers).toHaveLength(3);

    const heading = container.querySelector('h3');
    expect(heading).not.toBeNull();
    expect(heading?.className).not.toContain('mix-blend-difference');
    expect(heading?.className).toContain('text-4xl');
    expect(heading?.className).toContain('sm:text-6xl');

    const banner = heading?.parentElement;
    expect(banner?.className).toContain('bg-red-600');
    expect(banner?.className).toContain('text-white');
    expect(banner?.className).toContain('px-6');
    expect(banner?.className).toContain('sm:px-8');
  });

  it('skips translation, rotation, and scale bounce when useReducedMotion is true', () => {
    mockReduceMotion.value = true;
    act(() => {
      root.render(createElement(DiceAnimation, { isVisible: true }));
    });

    expect(capturedMotionProps).toHaveLength(4);
    for (const props of capturedMotionProps) {
      const initial = props.initial as Record<string, unknown>;
      const animate = props.animate as Record<string, unknown>;
      expect(initial).not.toHaveProperty('x');
      expect(initial).not.toHaveProperty('y');
      expect(initial).not.toHaveProperty('rotate');
      expect(initial).not.toHaveProperty('scale');
      expect(animate).not.toHaveProperty('x');
      expect(animate).not.toHaveProperty('y');
      expect(animate).not.toHaveProperty('rotate');
      expect(animate).not.toHaveProperty('scale');
      expect(initial).toHaveProperty('opacity', 0);
      expect(animate).toHaveProperty('opacity');
    }
  });
});
