/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import {
  LAST_ROUND_HEADLINE_KEYS,
  LAST_ROUND_SUBLINE_KEYS,
} from '@/i18n/variant-keys';
import {
  LAST_ROUND_MESSAGES,
  type LastRoundMessage,
} from '@/utils/last-round-messages';
import { LastRoundBanner } from './LastRoundBanner';

describe('LastRoundBanner', () => {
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

  function renderBanner(message: LastRoundMessage | null, onDismiss = vi.fn()) {
    act(() => {
      root.render(createElement(LastRoundBanner, { message, onDismiss }));
    });
    return onDismiss;
  }

  it('renders nothing when message is null', () => {
    renderBanner(null);
    expect(container.textContent).toBe('');
    expect(container.querySelector('h1')).toBeNull();
  });

  it('renders translated headline and subline for a known LAST_ROUND_MESSAGES entry', () => {
    const entry = LAST_ROUND_MESSAGES[0]!;
    renderBanner(entry);

    const headline = container.querySelector('h1');
    expect(headline?.textContent).toBe(i18n.t(LAST_ROUND_HEADLINE_KEYS[0]!));
    expect(container.textContent).toContain(
      i18n.t(LAST_ROUND_SUBLINE_KEYS[0]!)
    );
  });

  it('falls back to raw message headline and subline when not found in LAST_ROUND_MESSAGES', () => {
    const custom: LastRoundMessage = {
      symbol: LAST_ROUND_MESSAGES[0]!.symbol,
      headline: 'CUSTOM FINALE',
      subline: 'Custom subline text',
    };
    renderBanner(custom);

    expect(container.querySelector('h1')?.textContent).toBe('CUSTOM FINALE');
    expect(container.textContent).toContain('Custom subline text');
  });

  it('calls onDismiss automatically after 3200ms and not before', () => {
    const onDismiss = renderBanner(LAST_ROUND_MESSAGES[0]!);

    act(() => {
      vi.advanceTimersByTime(3199);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('clears the dismiss timer when message becomes null', () => {
    const onDismiss = vi.fn();
    renderBanner(LAST_ROUND_MESSAGES[0]!, onDismiss);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    renderBanner(null, onDismiss);

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
