/**
 * @vitest-environment jsdom
 *
 * SettingsGameRulesPage unit tests.
 *
 * Verifies mode/pack selector wiring, idle vs active-game header controls,
 * and active-game change notice banner.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { GameMode } from '@/config/game-config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
  },
  setConfig: vi.fn(),
  currentRound: 0,
  selectedModes: ['timeline'] as GameMode[],
  selectedPacks: ['global-hits'] as string[],
  modeSelectorProps: null as null | {
    selectedModes: GameMode[];
    onChange: (modes: GameMode[]) => void;
  },
  packSelectorProps: null as null | {
    selectedPacks: string[];
    onChange: (packs: string[]) => void;
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => ({
    config: {
      selectedModes: mockState.selectedModes,
      selectedPacks: mockState.selectedPacks,
    },
    setConfig: mockState.setConfig,
    currentRound: mockState.currentRound,
  }),
}));

vi.mock('@/components/lobby/ModeSelector', () => ({
  ModeSelector: (props: NonNullable<typeof mockState.modeSelectorProps>) => {
    mockState.modeSelectorProps = props;
    return createElement('div', { 'data-testid': 'mode-selector' });
  },
}));

vi.mock('@/components/lobby/PackSelector', () => ({
  PackSelector: (props: NonNullable<typeof mockState.packSelectorProps>) => {
    mockState.packSelectorProps = props;
    return createElement('div', { 'data-testid': 'pack-selector' });
  },
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

import SettingsGameRulesPage from './page';

describe('SettingsGameRulesPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.setConfig.mockReset();
    mockState.currentRound = 0;
    mockState.selectedModes = ['timeline'];
    mockState.selectedPacks = ['global-hits'];
    mockState.modeSelectorProps = null;
    mockState.packSelectorProps = null;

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
      root.render(createElement(SettingsGameRulesPage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === label
    );
  }

  it('renders selectors, lobby back button, and hides active-game notices when idle', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toContain(
      i18n.t('settings.gameRules.title')
    );
    expect(
      container.querySelector('[data-testid="mode-selector"]')
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="pack-selector"]')
    ).not.toBeNull();

    expect(container.textContent).not.toContain(
      i18n.t('settings.gameRules.keepPoints')
    );
    expect(container.textContent).not.toContain(
      i18n.t('settings.gameRules.changeNotice')
    );
    expect(findButton(i18n.t('settings.toGame'))).toBeUndefined();

    const backBtn = findButton(i18n.t('settings.backToLobby'));
    expect(backBtn).toBeDefined();
    act(() => {
      backBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby');
  });

  it('shows active-game notices and navigates to /game and /settings when currentRound > 0', () => {
    mockState.currentRound = 1;
    renderPage();

    expect(container.textContent).toContain(
      i18n.t('settings.gameRules.keepPoints')
    );
    expect(container.textContent).toContain(
      i18n.t('settings.gameRules.changeNotice')
    );

    const toGameBtn = findButton(i18n.t('settings.toGame'));
    expect(toGameBtn).toBeDefined();
    act(() => {
      toGameBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/game');

    const backBtn = findButton(i18n.t('settings.backToOverview'));
    expect(backBtn).toBeDefined();
    act(() => {
      backBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/settings');
  });

  it('forwards mode and pack changes to setConfig', () => {
    renderPage();

    act(() => {
      mockState.modeSelectorProps?.onChange(['timeline', 'hint-master']);
    });
    expect(mockState.setConfig).toHaveBeenCalledWith({
      selectedModes: ['timeline', 'hint-master'],
    });

    act(() => {
      mockState.packSelectorProps?.onChange(['global-hits', 'rock-classics']);
    });
    expect(mockState.setConfig).toHaveBeenCalledWith({
      selectedPacks: ['global-hits', 'rock-classics'],
    });
  });
});
