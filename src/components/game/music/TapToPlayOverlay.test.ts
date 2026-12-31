/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { TapToPlayOverlay } from './TapToPlayOverlay';

describe('TapToPlayOverlay', () => {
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
    act(() => root.unmount());
    container.remove();
  });

  it('renders accessible tap-to-play button and triggers onTap on click', () => {
    const onTap = vi.fn();

    act(() => {
      root.render(createElement(TapToPlayOverlay, { onTap }));
    });

    const overlay = container.querySelector(
      '[data-testid="music-autoplay-overlay"]'
    );
    expect(overlay).not.toBeNull();

    const hint = container.querySelector(
      '[data-testid="music-audio-blocked-hint"]'
    );
    expect(hint).not.toBeNull();
    expect(hint!.getAttribute('role')).toBe('status');
    expect(hint!.getAttribute('aria-live')).toBe('polite');
    expect(hint!.textContent).toBe(i18n.t('errors.audioBlocked'));

    const button = container.querySelector<HTMLButtonElement>(
      '[data-testid="music-tap-to-play"]'
    );
    expect(button).not.toBeNull();
    expect(button!.type).toBe('button');
    expect(button!.getAttribute('aria-label')).toBe(
      i18n.t('game.music.tapToPlayAria')
    );
    expect(button!.textContent).toContain(i18n.t('game.music.tapToPlay'));

    act(() => {
      button!.click();
    });
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('renders the German audio-blocked hint when locale is de', async () => {
    await i18n.changeLanguage('de');
    act(() => {
      root.render(createElement(TapToPlayOverlay, { onTap: vi.fn() }));
    });

    const hint = container.querySelector(
      '[data-testid="music-audio-blocked-hint"]'
    );
    expect(hint?.textContent).toBe(i18n.t('errors.audioBlocked'));
    expect(hint?.textContent).toContain('Der Ton wird von deinem Browser blockiert');
  });
});
