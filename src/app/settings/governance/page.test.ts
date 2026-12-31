/**
 * @vitest-environment jsdom
 *
 * SettingsGovernancePage unit tests.
 *
 * Verifies override governance, hint release policy, AI queue strategy selects,
 * strict/no-cheat mode toggle, and header navigation controls.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type {
  AIQueueStrategy,
  HintReleasePolicy,
  OverrideGovernance,
} from '@/types/game-state';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
  },
  setConfig: vi.fn(),
  currentRound: 0,
  overrideGovernance: 'host' as OverrideGovernance,
  hintReleasePolicy: 'auto-publish' as HintReleasePolicy,
  aiQueueStrategy: 'queue-retry-pending' as AIQueueStrategy,
  noCheatMode: false,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => ({
    config: {
      overrideGovernance: mockState.overrideGovernance,
      hintReleasePolicy: mockState.hintReleasePolicy,
      aiQueueStrategy: mockState.aiQueueStrategy,
      noCheatMode: mockState.noCheatMode,
    },
    setConfig: mockState.setConfig,
    currentRound: mockState.currentRound,
  }),
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

import SettingsGovernancePage from './page';

describe('SettingsGovernancePage', () => {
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
    mockState.overrideGovernance = 'host';
    mockState.hintReleasePolicy = 'auto-publish';
    mockState.aiQueueStrategy = 'queue-retry-pending';
    mockState.noCheatMode = false;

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
      root.render(createElement(SettingsGovernancePage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === label
    );
  }

  function changeSelect(select: HTMLSelectElement, value: string) {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(select, value);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  it('renders governance selects and updates config on change', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('settings.governance.title')
    );

    const selects = Array.from(
      container.querySelectorAll('select')
    ) as HTMLSelectElement[];
    expect(selects).toHaveLength(3);
    expect(selects[0].value).toBe('host');
    expect(selects[1].value).toBe('auto-publish');
    expect(selects[2].value).toBe('queue-retry-pending');

    changeSelect(selects[0], 'majority');
    changeSelect(selects[1], 'manual-review');
    changeSelect(selects[2], 'fail-fast');

    expect(mockState.setConfig).toHaveBeenNthCalledWith(1, {
      overrideGovernance: 'majority',
    });
    expect(mockState.setConfig).toHaveBeenNthCalledWith(2, {
      hintReleasePolicy: 'manual-review',
    });
    expect(mockState.setConfig).toHaveBeenNthCalledWith(3, {
      aiQueueStrategy: 'fail-fast',
    });
  });

  it('toggles strict no-cheat mode on click', () => {
    renderPage();

    const offBtn = findButton(i18n.t('settings.off'));
    expect(offBtn).toBeDefined();
    act(() => {
      offBtn?.click();
    });
    expect(mockState.setConfig).toHaveBeenCalledWith({ noCheatMode: true });

    mockState.noCheatMode = true;
    renderPage();

    const onBtn = findButton(i18n.t('settings.on'));
    expect(onBtn).toBeDefined();
    act(() => {
      onBtn?.click();
    });
    expect(mockState.setConfig).toHaveBeenCalledWith({ noCheatMode: false });
  });

  it('hides to-game button when idle and navigates to /settings or /game when active', () => {
    renderPage();

    expect(findButton(i18n.t('settings.toGame'))).toBeUndefined();
    const backBtn = findButton(i18n.t('settings.backToOverview'));
    act(() => {
      backBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/settings');

    mockState.currentRound = 3;
    renderPage();

    const toGameBtn = findButton(i18n.t('settings.toGame'));
    expect(toGameBtn).toBeDefined();
    act(() => {
      toGameBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/game');
  });
});
