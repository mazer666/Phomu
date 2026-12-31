/**
 * @vitest-environment jsdom
 *
 * SettingsAudioPage unit tests.
 *
 * Verifies music provider selection, player mode toggles, music/SFX enable
 * toggles and volume sliders, and lobby/settings/game header navigation.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { MusicProvider } from '@/config/game-config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
  },
  fromParam: null as string | null,
  preferredMusicProvider: 'youtube' as MusicProvider,
  setPreferredMusicProvider: vi.fn(),
  preferredPlayer: 'standard' as 'standard' | 'music',
  setPreferredPlayer: vi.fn(),
  musicEnabled: true,
  musicVolume: 0.75,
  sfxEnabled: true,
  sfxVolume: 0.5,
  setAudioSettings: vi.fn(),
  currentRound: 0,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
  useSearchParams: () => ({
    get: (key: string) => (key === 'from' ? mockState.fromParam : null),
  }),
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => ({
    preferredMusicProvider: mockState.preferredMusicProvider,
    setPreferredMusicProvider: mockState.setPreferredMusicProvider,
    preferredPlayer: mockState.preferredPlayer,
    setPreferredPlayer: mockState.setPreferredPlayer,
    musicEnabled: mockState.musicEnabled,
    musicVolume: mockState.musicVolume,
    sfxEnabled: mockState.sfxEnabled,
    sfxVolume: mockState.sfxVolume,
    setAudioSettings: mockState.setAudioSettings,
    currentRound: mockState.currentRound,
  }),
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

import SettingsAudioPage from './page';

describe('SettingsAudioPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.fromParam = null;
    mockState.preferredMusicProvider = 'youtube';
    mockState.setPreferredMusicProvider.mockReset();
    mockState.preferredPlayer = 'standard';
    mockState.setPreferredPlayer.mockReset();
    mockState.musicEnabled = true;
    mockState.musicVolume = 0.75;
    mockState.sfxEnabled = true;
    mockState.sfxVolume = 0.5;
    mockState.setAudioSettings.mockReset();
    mockState.currentRound = 0;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function renderPage() {
    act(() => {
      root.render(createElement(SettingsAudioPage));
    });
  }

  function findButtonByText(text: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) =>
        btn.textContent?.trim() === text || btn.textContent?.includes(text)
    );
  }

  function findExactButton(text: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === text
    );
  }

  function setRangeValue(input: HTMLInputElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  it('renders providers and updates preferredMusicProvider on click', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('settings.audio.title')
    );

    const spotifyBtn = findButtonByText(
      i18n.t('settings.audio.providerSpotify')
    );
    expect(spotifyBtn).toBeDefined();
    act(() => {
      spotifyBtn?.click();
    });
    expect(mockState.setPreferredMusicProvider).toHaveBeenCalledWith(
      'spotify-premium'
    );

    const amazonPrimeBtn = findButtonByText(
      i18n.t('settings.audio.providerAmazonPrime')
    );
    act(() => {
      amazonPrimeBtn?.click();
    });
    expect(mockState.setPreferredMusicProvider).toHaveBeenCalledWith(
      'amazon-music'
    );
  });

  it('switches player mode between standard and music', () => {
    renderPage();

    const musicPlayerBtn = findExactButton(
      i18n.t('settings.audio.playerMusic')
    );
    expect(musicPlayerBtn).toBeDefined();
    act(() => {
      musicPlayerBtn?.click();
    });
    expect(mockState.setPreferredPlayer).toHaveBeenCalledWith('music');

    mockState.preferredPlayer = 'music';
    renderPage();

    const standardPlayerBtn = findExactButton(
      i18n.t('settings.audio.playerStandard')
    );
    expect(standardPlayerBtn).toBeDefined();
    act(() => {
      standardPlayerBtn?.click();
    });
    expect(mockState.setPreferredPlayer).toHaveBeenCalledWith('standard');
  });

  it('toggles music/SFX enabled state and updates volume sliders', () => {
    renderPage();

    const toggleButtons = Array.from(
      container.querySelectorAll('button')
    ).filter((btn) => btn.textContent?.trim() === i18n.t('settings.on'));
    expect(toggleButtons).toHaveLength(2);

    act(() => {
      toggleButtons[0].click();
      toggleButtons[1].click();
    });

    expect(mockState.setAudioSettings).toHaveBeenNthCalledWith(1, {
      musicEnabled: false,
    });
    expect(mockState.setAudioSettings).toHaveBeenNthCalledWith(2, {
      sfxEnabled: false,
    });

    const sliders = Array.from(
      container.querySelectorAll('input[type="range"]')
    ) as HTMLInputElement[];
    expect(sliders).toHaveLength(2);
    expect(sliders[0].value).toBe('75');
    expect(sliders[1].value).toBe('50');

    setRangeValue(sliders[0], '40');
    setRangeValue(sliders[1], '90');

    expect(mockState.setAudioSettings).toHaveBeenCalledWith({
      musicVolume: 0.4,
    });
    expect(mockState.setAudioSettings).toHaveBeenCalledWith({
      sfxVolume: 0.9,
    });
  });

  it('disables volume sliders when audio channels are off', () => {
    mockState.musicEnabled = false;
    mockState.sfxEnabled = false;
    renderPage();

    const offButtons = Array.from(container.querySelectorAll('button')).filter(
      (btn) => btn.textContent?.trim() === i18n.t('settings.off')
    );
    expect(offButtons).toHaveLength(2);

    const sliders = Array.from(
      container.querySelectorAll('input[type="range"]')
    ) as HTMLInputElement[];
    expect(sliders[0].disabled).toBe(true);
    expect(sliders[1].disabled).toBe(true);
  });

  it('navigates back to /settings by default, /lobby when from=lobby, and /game when active', () => {
    renderPage();

    expect(findButtonByText(i18n.t('settings.toGame'))).toBeUndefined();

    const backToSettingsBtn = findButtonByText(
      i18n.t('settings.backToOverview')
    );
    act(() => {
      backToSettingsBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/settings');

    mockState.fromParam = 'lobby';
    mockState.currentRound = 2;
    renderPage();

    const toGameBtn = findButtonByText(i18n.t('settings.toGame'));
    expect(toGameBtn).toBeDefined();
    act(() => {
      toGameBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/game');

    const backToLobbyBtn = findButtonByText(
      i18n.t('settings.audio.backToLobby')
    );
    act(() => {
      backToLobbyBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby');
  });
});
