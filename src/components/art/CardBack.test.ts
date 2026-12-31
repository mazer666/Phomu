/**
 * @vitest-environment jsdom
 *
 * CardBack component tests.
 *
 * Verifies the spoiler-free card back structure, accessibility attributes,
 * SVG geometry, wordmark, and optional className forwarding.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { CardBack } from './CardBack';

describe('CardBack', () => {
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

  it('renders a hidden decorative card back with SVG sleeve and PHOMU wordmark', () => {
    act(() => {
      root.render(createElement(CardBack));
    });

    const outer = container.querySelector('span.phomu-card-back');
    expect(outer).not.toBeNull();
    expect(outer?.getAttribute('aria-hidden')).toBe('true');

    const svg = outer?.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute('viewBox')).toBe('0 0 120 160');
    expect(svg?.getAttribute('focusable')).toBe('false');

    const wordmark = outer?.querySelector('span.phomu-card-wordmark');
    expect(wordmark?.textContent).toBe('PHOMU');
  });

  it('appends custom className when provided', () => {
    act(() => {
      root.render(createElement(CardBack, { className: 'extra-sleeve' }));
    });

    const outer = container.querySelector('span.phomu-card-back');
    expect(outer?.className).toContain('phomu-card-back');
    expect(outer?.className).toContain('extra-sleeve');
  });
});
