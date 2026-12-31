/**
 * @vitest-environment jsdom
 *
 * The branches of the slots of the timeline.
 *
 * WHAT: the states of the rail that the plain rendering of the slots does not
 * reach — the joker slot, the hint of a wrong answer, the drag of the rail,
 * the edges of the scroll and the range of the hovered slot.
 *
 * WHY the file is a file of its own: the plain rendering of the slots lives
 * in `TimelineSlots.test.ts`, and the two files keep the fixtures of the
 * plain and of the tricky states apart from each other.
 *
 * WHY the file is a `.ts` file: the gate of the i18n completeness reads
 * every literal text of a `.tsx` file, and the fixtures of this test carry
 * the names of the songs.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TimelineSlots, type TimelineAxis } from './TimelineSlots';
import i18n from '@/i18n/config';

/** The years that are on the timeline of the fixture. */
const YEARS = [1970, 1980, 1990];

describe('TimelineSlots branches', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    // WHY the cleanup: the tests measure the size of the rail, and jsdom has
    // no layout — the measurement sits on the prototype of the elements, and
    // it must not reach the next test.
    for (const property of [
      'scrollWidth',
      'clientWidth',
      'scrollLeft',
      'scrollBy',
    ]) {
      Reflect.deleteProperty(HTMLElement.prototype, property);
    }
  });

  /**
   * Mounts the slots with the given state.
   *
   * @param overrides - The state that differs from the plain rendering
   */
  function renderSlots(
    overrides: Partial<Parameters<typeof TimelineSlots>[0]> = {}
  ): void {
    act(() => {
      root.render(
        createElement(TimelineSlots, {
          timelineYears: YEARS,
          selectedSlot: 1,
          jokerSlot: null,
          correctSlot: null,
          isAnswerCorrect: true,
          isRevealed: false,
          hasAnswer: true,
          identity: {
            title: 'Example Song',
            artist: 'The Example',
            year: 2001,
          },
          axis: 'horizontal' as TimelineAxis,
          onSelect: () => undefined,
          ...overrides,
        })
      );
    });
  }

  /** The rail of the slots. */
  function rail(): HTMLElement {
    return container.querySelector<HTMLElement>('.timeline-rail')!;
  }

  it('crosses the slot of the joker out and blocks it', () => {
    renderSlots({ jokerSlot: 2 });

    const joker = container.querySelector<HTMLButtonElement>('[data-slot="2"]')!;
    expect(joker.getAttribute('data-kind')).toBe('joker');
    expect(joker.disabled).toBe(true);
  });

  it('marks the slot of the base in a wrong answer as the hint', () => {
    renderSlots({
      isRevealed: true,
      isAnswerCorrect: false,
      selectedSlot: 0,
      correctSlot: 2,
    });

    const hint = container.querySelector<HTMLButtonElement>('[data-slot="2"]')!;
    expect(hint.getAttribute('data-kind')).toBe('hint');
    expect(hint.textContent).toContain(i18n.t('modes.timeline.here'));
  });

  it('shows the answer of the base in a wrong placement', () => {
    renderSlots({
      isRevealed: true,
      isAnswerCorrect: false,
      selectedSlot: 0,
      correctSlot: 2,
    });

    const wrong = container.querySelector<HTMLButtonElement>('[data-slot="0"]')!;
    expect(wrong.getAttribute('data-kind')).toBe('wrong');
    expect(wrong.querySelector('.timeline-answer-card')).not.toBeNull();
  });

  it('dims the slots that carry no answer of the player', () => {
    renderSlots({ isRevealed: true, selectedSlot: 0 });

    const dimmed = container.querySelector<HTMLButtonElement>('[data-slot="3"]')!;
    expect(dimmed.getAttribute('data-kind')).toBe('dimmed');
  });

  it('draws no range of a slot that the player did not choose', () => {
    renderSlots({ selectedSlot: null });

    expect(container.querySelector('.timeline-slot-range')).toBeNull();
  });

  it('draws the range of the slot under the pointer', () => {
    renderSlots({ selectedSlot: 0 });

    // WHY the event: React builds `onMouseEnter` out of `mouseover`, and the
    // browser sends `mouseover` when the pointer enters an element.
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-slot="2"]')!
        .dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    });
    expect(container.querySelector('.timeline-slot-range')?.textContent).toBe(
      '1980–1990'
    );

    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-slot="2"]')!
        .dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    });
    expect(container.querySelector('.timeline-slot-range')?.textContent).toBe(
      '< 1970'
    );
  });

  it('scrolls the rail with the arrows of the toolbar', () => {
    const scrollBy = vi.fn();
    // WHY the sizes: jsdom has no layout, and the edge of the scroll is
    // measured from the width of the rail — without a width the arrow of the
    // toolbar stays disabled.
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      value: 1000,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 200,
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', {
      configurable: true,
      value: scrollBy,
    });

    renderSlots({ selectedSlot: null });

    const later = container.querySelector<HTMLButtonElement>(
      '.timeline-navigation button:last-of-type'
    )!;
    expect(later.disabled).toBe(false);
    act(() => {
      later.click();
    });

    expect(scrollBy).toHaveBeenCalled();
  });

  it('moves the rail with a drag of the pointer and eats the click', () => {
    const onSelect = vi.fn();
    renderSlots({ selectedSlot: null, onSelect });

    const element = rail();
    const pointerDown = new Event('pointerdown', { bubbles: true });
    Object.assign(pointerDown, { pointerType: 'mouse', clientX: 100 });
    act(() => {
      element.dispatchEvent(pointerDown);
    });

    const pointerMove = new Event('pointermove', { bubbles: true });
    Object.assign(pointerMove, { pointerType: 'mouse', clientX: 200 });
    act(() => {
      element.dispatchEvent(pointerMove);
    });

    const slot = container.querySelector<HTMLButtonElement>('[data-slot="1"]')!;
    act(() => {
      slot.click();
    });

    // WHY the assertion: a drag of the rail is a scroll, and a click that
    // follows it must not place the song.
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('keeps the placement when the pointer did not move the rail', () => {
    const onSelect = vi.fn();
    renderSlots({ selectedSlot: null, onSelect });

    const element = rail();
    const pointerDown = new Event('pointerdown', { bubbles: true });
    Object.assign(pointerDown, { pointerType: 'mouse', clientX: 100 });
    act(() => {
      element.dispatchEvent(pointerDown);
    });
    const pointerMove = new Event('pointermove', { bubbles: true });
    Object.assign(pointerMove, { pointerType: 'mouse', clientX: 102 });
    act(() => {
      element.dispatchEvent(pointerMove);
    });

    const slot = container.querySelector<HTMLButtonElement>('[data-slot="1"]')!;
    act(() => {
      slot.click();
    });

    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('does not drag the rail with a touch', () => {
    const onSelect = vi.fn();
    renderSlots({ selectedSlot: null, onSelect });

    const element = rail();
    const pointerDown = new Event('pointerdown', { bubbles: true });
    Object.assign(pointerDown, { pointerType: 'touch', clientX: 100 });
    act(() => {
      element.dispatchEvent(pointerDown);
    });
    const pointerMove = new Event('pointermove', { bubbles: true });
    Object.assign(pointerMove, { pointerType: 'touch', clientX: 300 });
    act(() => {
      element.dispatchEvent(pointerMove);
    });

    const slot = container.querySelector<HTMLButtonElement>('[data-slot="1"]')!;
    act(() => {
      slot.click();
    });

    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('ends the drag with the release, the leave and the cancel of the pointer', () => {
    // WHY the events: React builds `onPointerLeave` out of `pointerout`, and
    // the browser sends `pointerout` when the pointer leaves an element.
    for (const type of ['pointerup', 'pointerout', 'pointercancel']) {
      const onSelect = vi.fn();
      renderSlots({ selectedSlot: null, onSelect });

      const element = rail();
      const pointerDown = new Event('pointerdown', { bubbles: true });
      Object.assign(pointerDown, { pointerType: 'mouse', clientX: 100 });
      act(() => {
        element.dispatchEvent(pointerDown);
      });

      // WHY the release: the drag is over, and the rail forgets where it
      // began — the movement that follows belongs to no drag.
      act(() => {
        element.dispatchEvent(new Event(type, { bubbles: true }));
      });

      const pointerMove = new Event('pointermove', { bubbles: true });
      Object.assign(pointerMove, { pointerType: 'mouse', clientX: 300 });
      act(() => {
        element.dispatchEvent(pointerMove);
      });

      const slot = container.querySelector<HTMLButtonElement>('[data-slot="1"]')!;
      act(() => {
        slot.click();
      });

      // WHY the assertion: the drag was over before the movement, so the
      // click places the song instead of being eaten.
      expect(onSelect).toHaveBeenCalledWith(1);
    }
  });

  it('marks the edges of the rail when it is scrolled', () => {
    renderSlots({ selectedSlot: null });

    const element = rail();
    Object.defineProperty(element, 'scrollLeft', {
      configurable: true,
      value: 100,
    });
    act(() => {
      element.dispatchEvent(new Event('scroll'));
    });

    expect(
      container.querySelector('.timeline-rail-shell')!.getAttribute('data-before')
    ).toBe('true');
  });

  it('draws no range for a slot outside of the timeline', () => {
    renderSlots({ selectedSlot: YEARS.length + 5 });

    expect(container.querySelector('.timeline-slot-range')).toBeNull();
  });

  it('draws no range for a timeline without years', () => {
    renderSlots({ timelineYears: [], selectedSlot: 0 });

    expect(container.querySelector('.timeline-slot-range')).toBeNull();
    expect(container.querySelectorAll('[data-slot]')).toHaveLength(1);
  });

  it('scrolls the rail backwards with the earlier arrow of the toolbar', () => {
    const scrollBy = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
      configurable: true,
      value: 1000,
    });
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
      configurable: true,
      value: 200,
    });
    // WHY the position: the arrow back is only enabled when the rail is
    // scrolled away from its start.
    Object.defineProperty(HTMLElement.prototype, 'scrollLeft', {
      configurable: true,
      value: 100,
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', {
      configurable: true,
      value: scrollBy,
    });

    renderSlots({ selectedSlot: null });

    const earlier = container.querySelector<HTMLButtonElement>(
      '.timeline-navigation button:first-of-type'
    )!;
    expect(earlier.disabled).toBe(false);
    act(() => {
      earlier.click();
    });

    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ left: expect.any(Number) })
    );
  });
});
