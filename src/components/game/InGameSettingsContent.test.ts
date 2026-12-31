/**
 * @vitest-environment jsdom
 *
 * InGameSettingsContent component tests.
 *
 * Verifies audio toggles and volume sliders, music provider and YouTube player
 * selection, strict mode toggle, and navigation/action buttons.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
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

import { InGameSettingsContent } from './InGameSettingsContent';

function setRangeValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value'
  )?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('InGameSettingsContent', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let onLeaveParty: ReturnType<typeof vi.fn<() => void>>;
  let onOpenFullSettings: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockRouterPush.mockClear();
    mockStore.preferredPlayer = 'standard';
    mockStore.preferredMusicProvider = 'youtube';
    mockStore.musicEnabled = true;
    mockStore.musicVolume = 0.75;
    mockStore.sfxEnabled = true;
    mockStore.sfxVolume = 0.5;
    mockStore.config = { noCheatMode: false };
    mockStore.setPreferredPlayer.mockClear();
    mockStore.setPreferredMusicProvider.mockClear();
    mockStore.setAudioSettings.mockClear();
    mockStore.setConfig.mockClear();

    onClose = vi.fn();
    onLeaveParty = vi.fn();
    onOpenFullSettings = vi.fn();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  function renderContent() {
    act(() => {
      root.render(
        createElement(InGameSettingsContent, {
          onClose,
          onLeaveParty,
          onOpenFullSettings,
        })
      );
    });
  }

  function findButtonByText(text: string): HTMLButtonElement {
    const btn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(text)
    );
    if (!btn) {
      throw new Error(`Button with text "${text}" not found`);
    }
    return btn;
  }

  it('renders audio controls, toggles music and sfx, and updates volume sliders', () => {
    renderContent();

    expect(container.textContent).toContain('75%');
    expect(container.textContent).toContain('50%');

    const onText = i18n.t('game.settings.on');
    const toggleButtons = Array.from(
      container.querySelectorAll('button')
    ).filter((b) => b.textContent === onText);
    expect(toggleButtons).toHaveLength(2);

    act(() => {
      toggleButtons[0]!.click();
    });
    expect(mockStore.setAudioSettings).toHaveBeenCalledWith({
      musicEnabled: false,
    });

    act(() => {
      toggleButtons[1]!.click();
    });
    expect(mockStore.setAudioSettings).toHaveBeenCalledWith({
      sfxEnabled: false,
    });

    const sliders = Array.from(
      container.querySelectorAll('input[type="range"]')
    ) as HTMLInputElement[];
    expect(sliders).toHaveLength(2);
    expect(sliders[0]!.disabled).toBe(false);
    expect(sliders[1]!.disabled).toBe(false);

    act(() => {
      setRangeValue(sliders[0]!, '40');
    });
    expect(mockStore.setAudioSettings).toHaveBeenCalledWith({
      musicVolume: 0.4,
    });

    act(() => {
      setRangeValue(sliders[1]!, '85');
    });
    expect(mockStore.setAudioSettings).toHaveBeenCalledWith({
      sfxVolume: 0.85,
    });
  });

  it('disables volume sliders and displays off state when audio is disabled', () => {
    mockStore.musicEnabled = false;
    mockStore.sfxEnabled = false;
    renderContent();

    const sliders = Array.from(
      container.querySelectorAll('input[type="range"]')
    ) as HTMLInputElement[];
    expect(sliders[0]!.disabled).toBe(true);
    expect(sliders[1]!.disabled).toBe(true);

    const offText = i18n.t('game.settings.off');
    const offButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent === offText
    );
    expect(offButtons).toHaveLength(3);
  });

  it('switches music providers and YouTube player preference', () => {
    renderContent();

    act(() => {
      findButtonByText('YouTube').click();
    });
    expect(mockStore.setPreferredMusicProvider).toHaveBeenCalledWith('youtube');

    act(() => {
      findButtonByText('Spotify Free').click();
    });
    expect(mockStore.setPreferredMusicProvider).toHaveBeenCalledWith(
      'spotify-free'
    );

    const spotifyExact = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Spotify'
    )!;
    act(() => {
      spotifyExact.click();
    });
    expect(mockStore.setPreferredMusicProvider).toHaveBeenCalledWith(
      'spotify-premium'
    );

    act(() => {
      findButtonByText('Amazon Prime').click();
    });
    expect(mockStore.setPreferredMusicProvider).toHaveBeenCalledWith(
      'amazon-music'
    );

    act(() => {
      findButtonByText(i18n.t('game.settings.playerMusic')).click();
    });
    expect(mockStore.setPreferredPlayer).toHaveBeenCalledWith('music');

    act(() => {
      findButtonByText(i18n.t('game.settings.playerStandard')).click();
    });
    expect(mockStore.setPreferredPlayer).toHaveBeenCalledWith('standard');
  });

  it('toggles strict mode (noCheatMode)', () => {
    renderContent();

    const strictToggle = findButtonByText(i18n.t('game.settings.off'));
    act(() => {
      strictToggle.click();
    });
    expect(mockStore.setConfig).toHaveBeenCalledWith({ noCheatMode: true });

    mockStore.config = { noCheatMode: true };
    renderContent();
    expect(container.textContent).toContain(i18n.t('game.settings.strictMode'));
  });

  it('handles action buttons for full settings, game rules, projector, leave party, and close', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    renderContent();

    act(() => {
      findButtonByText(i18n.t('game.settings.advancedSettings')).click();
    });
    expect(onOpenFullSettings).toHaveBeenCalledTimes(1);

    act(() => {
      findButtonByText(i18n.t('game.settings.changeModesPacks')).click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockRouterPush).toHaveBeenCalledWith('/settings/game-rules');

    act(() => {
      findButtonByText(i18n.t('game.settings.openProjector')).click();
    });
    expect(openSpy).toHaveBeenCalledWith('/projector', '_blank');

    act(() => {
      findButtonByText(i18n.t('game.settings.leaveParty')).click();
    });
    expect(onLeaveParty).toHaveBeenCalledTimes(1);

    act(() => {
      findButtonByText(i18n.t('game.settings.backToGame')).click();
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
