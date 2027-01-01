/**
 * @vitest-environment jsdom
 *
 * SettingsGovernancePage unit tests.
 *
 * Verifies that the page carries only the strict/no-cheat mode toggle and
 * that the placebo controls — the override governance, the hint release
 * policy and the AI queue strategy — are no longer rendered (GAP-019,
 * GAP-020). The values stay in the store; the interface does not offer
 * them any more.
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

  it('renders the governance heading and the strict mode rule', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('settings.governance.title')
    );
    expect(container.textContent).toContain(
      i18n.t('settings.governance.gameRules')
    );
    expect(container.textContent).toContain(
      i18n.t('settings.governance.strictMode')
    );
    expect(container.textContent).toContain(
      i18n.t('settings.governance.strictModeDescription')
    );
  });

  it('offers no control for the ineffective settings (GAP-019, GAP-020)', () => {
    renderPage();

    // The three settings are stored but control nothing. A control for
    // them would promise a behaviour the product does not have, so the
    // page offers no form control for them at all.
    expect(container.querySelectorAll('select')).toHaveLength(0);
    expect(container.querySelectorAll('input')).toHaveLength(0);
    expect(container.querySelectorAll('textarea')).toHaveLength(0);

    // The only buttons are the way back and the strict-mode toggle — a
    // control for a placebo setting would show up among them.
    const buttons = Array.from(container.querySelectorAll('button'));
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      i18n.t('settings.backToOverview'),
      i18n.t('settings.off'),
    ]);

    expect(mockState.setConfig).not.toHaveBeenCalled();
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
