/**
 * @vitest-environment jsdom
 *
 * timeline-slot-art tests.
 *
 * Verifies slotBoxClass styling for all TimelineSlotKind variants and
 * SlotContent rendering for placed, correct, wrong, open, hint, and dimmed slots.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { TimelineSlotKind } from './timeline-logic';
import { SlotContent, slotBoxClass } from './timeline-slot-art';

describe('slotBoxClass', () => {
  it('returns distinct border/background classes for each slot kind', () => {
    const kinds: TimelineSlotKind[] = [
      'placed',
      'open',
      'correct',
      'wrong',
      'hint',
      'dimmed',
    ];

    const classes = kinds.map((kind) => slotBoxClass(kind));
    // Every kind produces a unique class string
    expect(new Set(classes).size).toBe(kinds.length);

    expect(slotBoxClass('placed')).toContain('border-[var(--color-accent)]');
    expect(slotBoxClass('open')).toContain('border-white/10');
    expect(slotBoxClass('correct')).toContain('border-green-500');
    expect(slotBoxClass('wrong')).toContain('border-red-500');
    expect(slotBoxClass('hint')).toContain('border-green-500/50');
    expect(slotBoxClass('dimmed')).toContain('border-white/5');
  });
});

describe('SlotContent', () => {
  let container: HTMLDivElement;
  let root: Root;

  const yearFormat = new Intl.NumberFormat('en', { useGrouping: false });
  const numberFormat = new Intl.NumberFormat('en');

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
  });

  function renderSlot(
    kind: TimelineSlotKind,
    index = 0,
    identity: { artist: string; title: string; year: number } | null = null
  ) {
    act(() => {
      root.render(
        createElement(SlotContent, {
          kind,
          index,
          identity,
          yearFormat,
          numberFormat,
        })
      );
    });
  }

  it('renders placed label and note icon for placed slots', () => {
    renderSlot('placed');

    expect(container.textContent).toContain(i18n.t('modes.timeline.placed'));
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('renders artist, title, and formatted year for correct and wrong slots', () => {
    const identity = {
      artist: 'Queen',
      title: 'Bohemian Rhapsody',
      year: 1975,
    };

    renderSlot('correct', 0, identity);
    expect(container.textContent).toContain('Queen');
    expect(container.textContent).toContain('Bohemian Rhapsody');
    expect(container.textContent).toContain('1975');

    renderSlot('wrong', 1, identity);
    expect(container.textContent).toContain('Queen');
    expect(container.textContent).toContain('Bohemian Rhapsody');
    expect(container.textContent).toContain('1975');
  });

  it('falls back to year 0 when identity is null on a wrong/correct slot', () => {
    renderSlot('wrong', 0, null);
    expect(container.textContent).toContain('0');
  });

  it('renders 1-based slot number for open slots', () => {
    renderSlot('open', 0);
    expect(container.textContent).toBe('1');

    renderSlot('open', 4);
    expect(container.textContent).toBe('5');
  });

  it('renders arrow and hint label for hint slots', () => {
    renderSlot('hint');
    expect(container.textContent).toContain('←');
    expect(container.textContent).toContain(i18n.t('modes.timeline.here'));
  });

  it('renders nothing for dimmed slots', () => {
    renderSlot('dimmed');
    expect(container.innerHTML).toBe('');
  });
});
