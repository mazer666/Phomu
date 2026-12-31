/**
 * @vitest-environment jsdom
 *
 * SwipeToShow component tests.
 *
 * Verifies the gesture that reveals the player: the keyboard (the arrow to
 * the right), the activation without a pointer and the drag of the handle
 * — including the threshold of the gesture.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

/**
 * The state of the mock of the motion.
 *
 * WHY the capture of the props: the drag of framer-motion needs a pointer
 * with coordinates, which the test does not have. The mock keeps the props
 * of the last rendered element, so the test can call the handler of the
 * drag itself.
 */
const motionState = vi.hoisted(() => ({
  button: null as Record<string, unknown> | null,
}));

vi.mock('framer-motion', () => ({
  motion: {
    button: (props: Record<string, unknown>) => {
      motionState.button = props;
      const {
        initial,
        animate,
        exit,
        transition,
        drag,
        dragConstraints,
        dragElastic,
        dragSnapToOrigin,
        ...rest
      } = props;
      return createElement('button', rest as Record<string, unknown>);
    },
    div: (props: Record<string, unknown>) => {
      const { initial, animate, exit, transition, ...rest } = props;
      return createElement(
        'div',
        rest as Record<string, unknown>,
        props.children as ReactNode
      );
    },
  },
}));

import { SwipeToShow, isRevealSwipe } from './SwipeToShow';

describe('isRevealSwipe', () => {
  it('accepts a drag of two thirds of the way', () => {
    // WHY the numbers: the rail is 300 pixels wide, the handle 60 — the
    // travel is 240 pixels, the threshold 156 pixels.
    expect(isRevealSwipe(200, 300, 60)).toBe(true);
  });

  it('refuses a drag that is too short', () => {
    expect(isRevealSwipe(100, 300, 60)).toBe(false);
  });

  it('accepts a drag exactly at the threshold', () => {
    expect(isRevealSwipe(156, 300, 60)).toBe(true);
  });

  it('refuses the drag when the rail has no travel', () => {
    // WHY the numbers: the handle fills the whole rail — the gesture has
    // no distance to cover.
    expect(isRevealSwipe(60, 60, 60)).toBe(false);
  });

  it('refuses the drag when the handle is wider than the rail', () => {
    expect(isRevealSwipe(100, 60, 120)).toBe(false);
  });
});

describe('SwipeToShow', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onReveal: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    onReveal = vi.fn();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    motionState.button = null;
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderSwipe() {
    act(() => {
      root.render(createElement(SwipeToShow, { onReveal }));
    });
  }

  function handle(): HTMLButtonElement {
    return container.querySelector<HTMLButtonElement>(
      '[data-testid="music-swipe-handle"]'
    )!;
  }

  function rail(): HTMLElement {
    return container.querySelector<HTMLElement>('.music-swipe-rail')!;
  }

  /** Sets the widths of the rail and of the handle — jsdom measures nothing. */
  function measure(railWidth: number, handleWidth: number) {
    Object.defineProperty(rail(), 'clientWidth', {
      value: railWidth,
      configurable: true,
    });
    Object.defineProperty(handle(), 'clientWidth', {
      value: handleWidth,
      configurable: true,
    });
  }

  /** Ends a drag with the given distance. */
  function endDrag(offsetX: number) {
    const onDragEnd = motionState.button!.onDragEnd as (
      event: unknown,
      info: { offset: { x: number } }
    ) => void;
    act(() => {
      onDragEnd({}, { offset: { x: offsetX } });
    });
  }

  it('renders the handle with its accessible name', () => {
    renderSwipe();

    const button = handle();
    expect(button).not.toBeNull();
    expect(button.getAttribute('aria-label')).toBe(
      i18n.t('game.music.openPlayer')
    );
    expect(container.textContent).toContain(i18n.t('game.music.swipeToReveal'));
  });

  it('reveals the player on the arrow to the right', () => {
    renderSwipe();

    const event = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      handle().dispatchEvent(event);
    });

    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('reveals nothing on another key', () => {
    renderSwipe();

    act(() => {
      handle().dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
      );
    });

    expect(onReveal).not.toHaveBeenCalled();
  });

  it('reveals the player on an activation without a pointer', () => {
    renderSwipe();

    act(() => {
      handle().dispatchEvent(
        new MouseEvent('click', { bubbles: true, detail: 0 })
      );
    });

    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('reveals nothing on a click with a pointer', () => {
    // WHY the detail: a click with a pointer follows a drag, and the drag
    // decides on its own whether the gesture was long enough.
    renderSwipe();

    act(() => {
      handle().dispatchEvent(
        new MouseEvent('click', { bubbles: true, detail: 1 })
      );
    });

    expect(onReveal).not.toHaveBeenCalled();
  });

  it('reveals the player after a drag that is long enough', () => {
    renderSwipe();
    measure(300, 60);

    endDrag(200);

    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('reveals nothing after a drag that is too short', () => {
    renderSwipe();
    measure(300, 60);

    endDrag(100);

    expect(onReveal).not.toHaveBeenCalled();
  });

  it('reveals nothing after a drag without a measured rail', () => {
    renderSwipe();

    endDrag(200);

    expect(onReveal).not.toHaveBeenCalled();
  });
});
