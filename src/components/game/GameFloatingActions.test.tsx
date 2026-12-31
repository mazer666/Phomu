/**
 * @vitest-environment jsdom
 *
 * GameFloatingActions component tests.
 *
 * Verifies the two controls of the floating bar of the game — the points
 * and the settings — with their accessible names and their callbacks, and
 * the slot that takes the action of the current phase.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { GameFloatingActions } from './GameFloatingActions';

describe('GameFloatingActions', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onShowScoreboard: ReturnType<typeof vi.fn<() => void>>;
  let onShowSettings: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    onShowScoreboard = vi.fn();
    onShowSettings = vi.fn();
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

  function renderFloatingActions() {
    act(() => {
      root.render(
        createElement(GameFloatingActions, {
          onShowScoreboard,
          onShowSettings,
        })
      );
    });
  }

  function button(label: string): HTMLButtonElement | null {
    return container.querySelector<HTMLButtonElement>(
      `button[aria-label="${label}"]`
    );
  }

  it('renders the two controls of the bar', () => {
    renderFloatingActions();

    expect(container.querySelectorAll('button').length).toBe(2);
    expect(button(i18n.t('game.page.showScoreboardAria'))).not.toBeNull();
    expect(button(i18n.t('game.page.openSettingsAria'))).not.toBeNull();
  });

  it('opens the scoreboard on the points button', () => {
    renderFloatingActions();

    act(() => {
      button(i18n.t('game.page.showScoreboardAria'))!.click();
    });

    expect(onShowScoreboard).toHaveBeenCalledTimes(1);
    expect(onShowSettings).not.toHaveBeenCalled();
  });

  it('opens the settings on the settings button', () => {
    renderFloatingActions();

    act(() => {
      button(i18n.t('game.page.openSettingsAria'))!.click();
    });

    expect(onShowSettings).toHaveBeenCalledTimes(1);
    expect(onShowScoreboard).not.toHaveBeenCalled();
  });

  it('shows the texts of the controls', () => {
    renderFloatingActions();

    expect(container.textContent).toContain(i18n.t('game.page.pointsButton'));
    expect(container.textContent).toContain(i18n.t('game.page.settingsButton'));
  });

  it('renders the slot for the action of the current phase', () => {
    renderFloatingActions();

    expect(container.querySelector('.game-action-slot')).not.toBeNull();
  });
});
