/**
 * @vitest-environment jsdom
 *
 * PlayerSticker component tests.
 *
 * Verifies all sticker kinds, default/custom sizing and styling, and
 * fallback to the note glyph for unknown or legacy emoji kinds.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PLAYER_STICKER_KINDS, PlayerSticker } from './PlayerSticker';

describe('PlayerSticker', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;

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

  function renderSticker(props: Parameters<typeof PlayerSticker>[0] = {}) {
    act(() => {
      root.render(createElement(PlayerSticker, props));
    });
  }

  it('renders a decorative span with default size and class', () => {
    renderSticker();

    const span = container.querySelector('span');
    expect(span).not.toBeNull();
    expect(span?.getAttribute('aria-hidden')).toBe('true');
    expect(span?.style.width).toBe('28px');
    expect(span?.style.height).toBe('28px');

    const svg = span?.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('width')).toBe(String(28 * 0.62));
    expect(svg?.getAttribute('height')).toBe(String(28 * 0.62));
  });

  it('applies custom size, color, and className', () => {
    renderSticker({
      kind: 'guitar',
      color: '#123456',
      size: 40,
      className: 'custom-sticker',
    });

    const span = container.querySelector('span');
    expect(span?.className).toContain('custom-sticker');
    expect(span?.style.width).toBe('40px');
    expect(span?.style.height).toBe('40px');

    const svg = span?.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe(String(40 * 0.62));
  });

  it('renders distinct SVG geometry for every known sticker kind', () => {
    const renderedSvgs = new Set<string>();

    for (const kind of PLAYER_STICKER_KINDS) {
      renderSticker({ kind });
      const svg = container.querySelector('svg');
      expect(svg).not.toBeNull();
      renderedSvgs.add(svg?.innerHTML ?? '');
    }

    expect(renderedSvgs.size).toBe(PLAYER_STICKER_KINDS.length);
  });

  it('falls back to the note glyph for unknown or legacy emoji kinds', () => {
    renderSticker({ kind: 'note' });
    const noteMarkup = container.querySelector('svg')?.innerHTML;

    renderSticker({ kind: '🎸' });
    const emojiFallbackMarkup = container.querySelector('svg')?.innerHTML;

    renderSticker({ kind: 'unknown-instrument' });
    const unknownFallbackMarkup = container.querySelector('svg')?.innerHTML;

    expect(emojiFallbackMarkup).toBe(noteMarkup);
    expect(unknownFallbackMarkup).toBe(noteMarkup);
  });
});
