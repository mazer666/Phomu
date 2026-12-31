/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import de from '@/i18n/locales/de.json';
import { useGameStore } from '@/stores/game-store';
import { DRAW_TRANSITION_MS, DrawingPhase } from './DrawingPhase';
import { GameActionsProvider } from './GameAction';

const i18n = createInstance();
await i18n.init({
  lng: 'de',
  resources: { de: { translation: de } },
  initAsync: false,
});

describe('DrawingPhase', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    useGameStore.setState({ autoDrawIntent: false });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  function renderPhase(onDraw = vi.fn()) {
    act(() =>
      root.render(
        <I18nextProvider i18n={i18n}>
          <GameActionsProvider phase="drawing">
            <DrawingPhase
              currentMode="timeline"
              playedSongIds={[]}
              pilotName="Alex"
              pilotColor="#4ade80"
              onDraw={onDraw}
            />
          </GameActionsProvider>
        </I18nextProvider>
      )
    );
    return onDraw;
  }

  it('renders ModeArt alongside CardBack and uses var(--color-on-primary) on the draw button', () => {
    renderPhase();

    const modeImage = container.querySelector<HTMLImageElement>(
      'img[src*="/art/modes/timeline-"]'
    );
    expect(modeImage).not.toBeNull();
    expect(container.querySelector('.drawing-card')).not.toBeNull();

    const drawButton = container.querySelector<HTMLButtonElement>(
      '[data-testid="draw-card"]'
    );
    expect(drawButton).not.toBeNull();
    expect(drawButton!.style.color).toBe('var(--color-on-primary)');
    expect(drawButton!.className).toContain('min-h-[68px]');
  });

  it('keeps button height stable during the draw transition and prevents double draw', () => {
    const onDraw = renderPhase();

    const drawButton = container.querySelector<HTMLButtonElement>(
      '[data-testid="draw-card"]'
    )!;
    act(() => {
      drawButton.click();
    });

    const loading = container.querySelector<HTMLDivElement>(
      '[data-testid="draw-loading"]'
    );
    expect(loading).not.toBeNull();
    expect(loading!.className).toContain('min-h-[68px]');
    expect(onDraw).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(DRAW_TRANSITION_MS);
    });
    expect(onDraw).toHaveBeenCalledTimes(1);
  });
});
