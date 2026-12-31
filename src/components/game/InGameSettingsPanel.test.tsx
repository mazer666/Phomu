/**
 * @vitest-environment jsdom
 *
 * InGameSettingsPanel component tests.
 *
 * Verifies the modal behaviour of the in-game settings: the dialog
 * attributes, the initial focus on the close button, the Escape key, the
 * restoration of the focus after closing, and the actions of the panel
 * (UI-013).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const mockRouterPush = vi.hoisted(() => vi.fn());

const mockStore = vi.hoisted(() => ({
  preferredPlayer: 'standard' as 'standard' | 'music',
  setPreferredPlayer: vi.fn(),
  preferredMusicProvider: 'youtube' as
    | 'youtube'
    | 'spotify-premium'
    | 'spotify-free'
    | 'amazon-music',
  setPreferredMusicProvider: vi.fn(),
  musicEnabled: true,
  musicVolume: 0.75,
  sfxEnabled: true,
  sfxVolume: 0.5,
  setAudioSettings: vi.fn(),
  config: { noCheatMode: false },
  setConfig: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => mockStore,
}));

vi.mock('framer-motion', () => {
  const render = (tag: 'div' | 'aside') =>
    function MotionElement(props: Record<string, unknown>) {
      const { initial, animate, exit, style, children, ...rest } = props;
      return createElement(
        tag,
        { ...rest, style: style as object },
        children as ReactNode
      );
    };

  return {
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    motion: {
      div: render('div'),
      aside: render('aside'),
    },
  };
});

import { InGameSettingsPanel } from './InGameSettingsPanel';

describe('InGameSettingsPanel', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let onLeaveParty: ReturnType<typeof vi.fn<() => void>>;
  let onOpenFullSettings: ReturnType<typeof vi.fn<() => void>>;
  let triggerButton: HTMLButtonElement;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    onClose = vi.fn();
    onLeaveParty = vi.fn();
    onOpenFullSettings = vi.fn();

    triggerButton = document.createElement('button');
    triggerButton.textContent = 'open settings';
    document.body.appendChild(triggerButton);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    triggerButton.remove();
  });

  function renderPanel(isOpen = true) {
    act(() => {
      root.render(
        createElement(InGameSettingsPanel, {
          isOpen,
          onClose,
          onLeaveParty,
          onOpenFullSettings,
        })
      );
    });
  }

  function dialog(): HTMLElement | null {
    return container.querySelector('[data-phomu-dialog="settings"]');
  }

  function closeButton(): HTMLButtonElement | null {
    return container.querySelector<HTMLButtonElement>(
      `button[aria-label="${i18n.t('game.settings.closeAriaLabel')}"]`
    );
  }

  it('renders nothing while it is closed', () => {
    renderPanel(false);

    expect(dialog()).toBeNull();
  });

  it('renders an accessible dialog with the title of the settings', () => {
    renderPanel();

    const panel = dialog();
    expect(panel).not.toBeNull();
    expect(panel!.getAttribute('role')).toBe('dialog');
    expect(panel!.getAttribute('aria-modal')).toBe('true');
    expect(panel!.getAttribute('aria-label')).toBe(
      i18n.t('game.settings.title')
    );
  });

  it('puts the focus on the close button when it opens', () => {
    renderPanel();

    expect(document.activeElement).toBe(closeButton());
  });

  it('closes on the Escape key', () => {
    renderPanel();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on the close button', () => {
    renderPanel();

    act(() => {
      closeButton()!.click();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('restores the focus on the element that opened it', () => {
    act(() => {
      triggerButton.focus();
    });
    expect(document.activeElement).toBe(triggerButton);

    renderPanel();
    expect(document.activeElement).toBe(closeButton());

    renderPanel(false);

    expect(document.activeElement).toBe(triggerButton);
  });

  it('renders the panels of the settings', () => {
    renderPanel();

    expect(container.textContent).toContain(
      i18n.t('game.settings.backgroundMusic')
    );
    expect(container.textContent).toContain(
      i18n.t('game.settings.soundEffects')
    );
    expect(container.textContent).toContain(i18n.t('game.settings.strictMode'));
  });

  it('offers the actions of the panel', () => {
    renderPanel();

    const backToGame = Array.from(container.querySelectorAll('button')).find(
      (button) =>
        button.textContent?.trim() === i18n.t('game.settings.backToGame')
    );
    expect(backToGame).toBeDefined();

    act(() => {
      backToGame!.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const leaveParty = Array.from(container.querySelectorAll('button')).find(
      (button) =>
        button.textContent?.trim() === i18n.t('game.settings.leaveParty')
    );
    expect(leaveParty).toBeDefined();

    act(() => {
      leaveParty!.click();
    });
    expect(onLeaveParty).toHaveBeenCalledTimes(1);

    const advanced = Array.from(container.querySelectorAll('button')).find(
      (button) =>
        button.textContent?.trim() === i18n.t('game.settings.advancedSettings')
    );
    expect(advanced).toBeDefined();

    act(() => {
      advanced!.click();
    });
    expect(onOpenFullSettings).toHaveBeenCalledTimes(1);
  });
});
