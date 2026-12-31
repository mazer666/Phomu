/**
 * @vitest-environment jsdom
 *
 * SettingsAccountPage unit tests.
 *
 * Verifies legal links, active-game navigation, and the inline reset
 * confirmation flow (open, cancel, confirm, and status banner).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
  },
  resetProgress: vi.fn(),
  currentRound: 0,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => createElement('a', { href, ...rest }, children),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => ({
    resetProgress: mockState.resetProgress,
    currentRound: mockState.currentRound,
  }),
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

import SettingsAccountPage from './page';

describe('SettingsAccountPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.resetProgress.mockReset();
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
      root.render(createElement(SettingsAccountPage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === label
    );
  }

  it('renders title, legal links (/privacy, /terms), and back-to-overview navigation', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('settings.account.title')
    );

    const links = Array.from(container.querySelectorAll('a')).map((a) => ({
      href: a.getAttribute('href'),
      text: a.textContent,
    }));
    expect(links).toEqual([
      { href: '/privacy', text: i18n.t('legal.privacy.linkLabel') },
      { href: '/terms', text: i18n.t('legal.terms.linkLabel') },
    ]);

    expect(findButton(i18n.t('settings.toGame'))).toBeUndefined();

    const backBtn = findButton(i18n.t('settings.backToOverview'));
    expect(backBtn).toBeDefined();
    act(() => {
      backBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/settings');
  });

  it('shows toGame button when currentRound > 0 and navigates to /game', () => {
    mockState.currentRound = 3;
    renderPage();

    const toGameBtn = findButton(i18n.t('settings.toGame'));
    expect(toGameBtn).toBeDefined();
    act(() => {
      toGameBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/game');
  });

  it('cancels inline reset confirmation without calling resetProgress', () => {
    renderPage();

    act(() => {
      findButton(i18n.t('settings.account.resetButton'))?.click();
    });

    const region = container.querySelector('[role="region"]');
    expect(region).not.toBeNull();
    expect(region?.getAttribute('aria-label')).toBe(
      i18n.t('settings.account.dangerZone')
    );
    expect(region?.textContent).toContain(
      i18n.t('settings.account.resetConfirm')
    );

    act(() => {
      findButton(i18n.t('common.cancel'))?.click();
    });

    expect(mockState.resetProgress).not.toHaveBeenCalled();
    expect(container.querySelector('[role="region"]')).toBeNull();
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it('confirms inline reset, calls resetProgress, shows status banner, and clears banner on re-open', () => {
    renderPage();

    act(() => {
      findButton(i18n.t('settings.account.resetButton'))?.click();
    });

    act(() => {
      findButton(i18n.t('common.confirm'))?.click();
    });

    expect(mockState.resetProgress).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="region"]')).toBeNull();

    const status = container.querySelector('[role="status"]');
    expect(status?.textContent).toContain(i18n.t('settings.account.resetDone'));

    // Opening confirmation again clears the previous status banner
    act(() => {
      findButton(i18n.t('settings.account.resetButton'))?.click();
    });
    expect(container.querySelector('[role="status"]')).toBeNull();
    expect(container.querySelector('[role="region"]')).not.toBeNull();
  });
});
