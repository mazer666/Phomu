/**
 * @vitest-environment jsdom
 *
 * SettingsHubPage unit tests.
 *
 * Verifies header actions, locale-aware stat formatting, level calculation,
 * active-game back-to-game button visibility, and navigation links.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
    back: vi.fn(),
  },
  store: {
    totalXP: 0,
    players: [] as Array<{ id: string; name: string }>,
    currentRound: 0,
  },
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
  useGameStore: () => mockState.store,
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

import SettingsHubPage from './page';

describe('SettingsHubPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.router.back.mockReset();
    mockState.store = {
      totalXP: 0,
      players: [],
      currentRound: 0,
    };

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
      root.render(createElement(SettingsHubPage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === label
    );
  }

  it('renders header, all 5 settings section links, and hides backToGame when idle', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toContain(
      i18n.t('common.settings')
    );
    expect(container.textContent).toContain(i18n.t('settings.subtitle'));
    expect(findButton(i18n.t('settings.backToGame'))).toBeUndefined();

    const links = Array.from(container.querySelectorAll('a')).map((a) => ({
      href: a.getAttribute('href'),
      text: a.textContent,
    }));

    expect(links.map((l) => l.href)).toEqual([
      '/settings/profile',
      '/settings/audio',
      '/settings/governance',
      '/settings/account',
      '/guide',
    ]);
    expect(links[0].text).toContain(i18n.t('settings.sections.profileTitle'));
    expect(links[4].text).toContain(i18n.t('settings.sections.guideTitle'));
  });

  it('describes the governance section honestly (GAP-019, GAP-020)', () => {
    renderPage();

    const governanceCard = Array.from(container.querySelectorAll('a')).find(
      (a) => a.getAttribute('href') === '/settings/governance'
    );
    expect(governanceCard?.textContent).toContain(
      i18n.t('settings.sections.governanceTitle')
    );
    // The section only contains the strict mode, which really works.
    expect(governanceCard?.textContent).toContain(
      i18n.t('settings.governance.strictModeDescription')
    );
    // The override governance, the hint release and the AI strategy are
    // not enforced — the card must not advertise them any more. It carries
    // its title and its own description, nothing else.
    const withoutWhitespace = (text: string | null | undefined) =>
      (text ?? '').replace(/\s+/g, '');
    expect(withoutWhitespace(governanceCard?.textContent)).toBe(
      withoutWhitespace(
        `${i18n.t('settings.sections.governanceTitle')}${i18n.t('settings.governance.strictModeDescription')}`
      )
    );
  });

  it('computes level and formats stats using active locale', async () => {
    mockState.store = {
      totalXP: 1250,
      players: [
        { id: 'p1', name: 'Alice' },
        { id: 'p2', name: 'Bob' },
      ],
      currentRound: 0,
    };

    renderPage();
    expect(container.textContent).toContain('1,250');
    expect(container.textContent).toContain('13'); // Math.floor(1250/100) + 1
    expect(container.textContent).toContain('2');

    await act(async () => {
      await i18n.changeLanguage('de');
    });
    renderPage();
    expect(container.textContent).toContain('1.250');
  });

  it('navigates back via router.back() and shows backToGame when currentRound > 0', () => {
    mockState.store.currentRound = 2;
    renderPage();

    const backToGameBtn = findButton(i18n.t('settings.backToGame'));
    expect(backToGameBtn).toBeDefined();
    act(() => {
      backToGameBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/game');

    const backBtn = findButton(i18n.t('common.back'));
    expect(backBtn).toBeDefined();
    act(() => {
      backBtn?.click();
    });
    expect(mockState.router.back).toHaveBeenCalledTimes(1);
  });
});
