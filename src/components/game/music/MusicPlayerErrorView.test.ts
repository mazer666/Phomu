/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { MusicPlayerErrorView } from './MusicPlayerErrorView';

describe('MusicPlayerErrorView', () => {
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

  function renderView(
    overrides: Partial<Parameters<typeof MusicPlayerErrorView>[0]> = {}
  ) {
    const props = {
      visible: true,
      fallbackCount: 1,
      videoIndex: 0,
      autoSkipCountdown: null,
      isStandardYouTubeDomain: true,
      canReportMissing: true,
      onSkip: vi.fn(),
      onToggleDomain: vi.fn(),
      onReportMissing: vi.fn(),
      ...overrides,
    };
    act(() => {
      root.render(createElement(MusicPlayerErrorView, props));
    });
    return props;
  }

  it('renders nothing when visible is false', () => {
    renderView({ visible: false });
    expect(container.textContent).toBe('');
    expect(container.querySelector('button')).toBeNull();
  });

  it('renders error heading, description, and all three action buttons when visible', () => {
    renderView({ visible: true });

    expect(container.textContent).toContain(i18n.t('game.music.lockedOrError'));
    expect(container.textContent).toContain(
      i18n.t('game.music.videoUnavailable')
    );
    const buttons = container.querySelectorAll('button');
    expect(buttons).toHaveLength(3);
    expect(buttons[0].textContent).toBe(i18n.t('game.music.skipNow'));
    expect(buttons[2].textContent).toBe(i18n.t('game.music.reportMissing'));
  });

  it('shows fallback progress only when fallbackCount > 1 and clamps current index', () => {
    renderView({ fallbackCount: 1, videoIndex: 0 });
    expect(container.textContent).not.toContain(
      i18n.t('game.music.fallbacksTested', { current: 1, total: 1 })
    );

    renderView({ fallbackCount: 3, videoIndex: 1 });
    expect(container.textContent).toContain(
      i18n.t('game.music.fallbacksTested', { current: 2, total: 3 })
    );

    renderView({ fallbackCount: 3, videoIndex: 10 });
    expect(container.textContent).toContain(
      i18n.t('game.music.fallbacksTested', { current: 3, total: 3 })
    );
  });

  it('renders auto-skip countdown badge when autoSkipCountdown is non-null', () => {
    renderView({ autoSkipCountdown: null });
    expect(container.textContent).not.toContain(
      i18n.t('game.music.skipIn', { seconds: 5 })
    );

    renderView({ autoSkipCountdown: 4 });
    expect(container.textContent).toContain(
      i18n.t('game.music.skipIn', { seconds: 4 })
    );

    renderView({ autoSkipCountdown: 0 });
    expect(container.textContent).toContain(
      i18n.t('game.music.skipIn', { seconds: 0 })
    );
  });

  it('switches alternative player label based on isStandardYouTubeDomain', () => {
    renderView({ isStandardYouTubeDomain: true });
    expect(container.textContent).toContain(
      i18n.t('game.music.alternativePlayer', {
        variant: i18n.t('game.music.playerVariantMusic'),
      })
    );

    renderView({ isStandardYouTubeDomain: false });
    expect(container.textContent).toContain(
      i18n.t('game.music.alternativePlayer', {
        variant: i18n.t('game.music.playerVariantStandard'),
      })
    );
  });

  it('disables report button when canReportMissing is false and invokes callbacks on click', () => {
    const props = renderView({ canReportMissing: false });
    const buttons = container.querySelectorAll('button');
    expect(buttons[2].disabled).toBe(true);

    act(() => {
      buttons[0].click();
      buttons[1].click();
      buttons[2].click();
    });
    expect(props.onSkip).toHaveBeenCalledTimes(1);
    expect(props.onToggleDomain).toHaveBeenCalledTimes(1);
    expect(props.onReportMissing).not.toHaveBeenCalled();

    const enabledProps = renderView({ canReportMissing: true });
    const enabledButtons = container.querySelectorAll('button');
    expect(enabledButtons[2].disabled).toBe(false);
    act(() => {
      enabledButtons[2].click();
    });
    expect(enabledProps.onReportMissing).toHaveBeenCalledTimes(1);
  });
});
