/**
 * @vitest-environment jsdom
 *
 * HomePage (Landing Page) unit tests.
 *
 * Verifies branding, Quick Start player/config setup and navigation,
 * Customize navigation, footer links, and reduced-motion rendering.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import { PHOMU_CONFIG } from '@/config/game-config';
import {
  PLAYER_COLORS,
  PLAYER_STICKERS,
} from '@/components/lobby/lobby-options';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
  },
  reduceMotion: false,
  store: {
    players: [] as Array<{
      id: string;
      name: string;
      score: number;
      color: string;
      avatar: string;
    }>,
    setConfig: vi.fn(),
    addPlayer: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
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

vi.mock('framer-motion', () => ({
  motion: {
    div: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [key: string]: unknown;
    }) =>
      createElement(
        'div',
        { className: rest.className as string | undefined },
        children
      ),
  },
  useReducedMotion: () => mockState.reduceMotion,
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => mockState.store,
}));

import HomePage from './page';

describe('HomePage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.store.setConfig.mockReset();
    mockState.store.addPlayer.mockReset();
    mockState.store.players = [];
    mockState.reduceMotion = false;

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
      root.render(createElement(HomePage));
    });
  }

  function findButtonByText(text: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text)
    );
  }

  it('renders branding, action buttons, and footer links', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('app.title')
    );
    expect(container.textContent).toContain(i18n.t('app.subtitle'));
    expect(container.textContent).toContain(i18n.t('landing.quickStart'));
    expect(container.textContent).toContain(i18n.t('landing.quickStartDesc'));
    expect(container.textContent).toContain(i18n.t('landing.customize'));
    expect(container.textContent).toContain(i18n.t('landing.customizeDesc'));
    expect(container.textContent).toContain(i18n.t('landing.footerTagline'));

    const links = Array.from(container.querySelectorAll('a')).map((link) => ({
      href: link.getAttribute('href'),
      text: link.textContent,
    }));
    expect(links).toEqual([
      { href: '/guide', text: i18n.t('landing.footerGuide') },
      { href: '/privacy', text: i18n.t('common.privacyNotice') },
      { href: '/terms', text: i18n.t('landing.footerTerms') },
    ]);
  });

  it('populates missing players up to MIN_PLAYERS on Quick Start and navigates to /lobby?quick=1', () => {
    renderPage();

    const quickStartButton = findButtonByText(i18n.t('landing.quickStart'));
    expect(quickStartButton).toBeDefined();

    act(() => {
      quickStartButton!.click();
    });

    expect(mockState.store.setConfig).toHaveBeenCalledWith(DEFAULT_GAME_CONFIG);
    expect(mockState.store.addPlayer).toHaveBeenCalledTimes(
      PHOMU_CONFIG.MIN_PLAYERS
    );
    for (let index = 0; index < PHOMU_CONFIG.MIN_PLAYERS; index += 1) {
      expect(mockState.store.addPlayer).toHaveBeenNthCalledWith(
        index + 1,
        i18n.t('lobby.defaultPlayerName', { count: index + 1 }),
        PLAYER_STICKERS[index % PLAYER_STICKERS.length],
        PLAYER_COLORS[index % PLAYER_COLORS.length]
      );
    }
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby?quick=1');
  });

  it('does not add players on Quick Start when MIN_PLAYERS are already present', () => {
    mockState.store.players = Array.from(
      { length: PHOMU_CONFIG.MIN_PLAYERS },
      (_, idx) => ({
        id: `p-${idx}`,
        name: `Player ${idx + 1}`,
        score: 0,
        color: '#fff',
        avatar: 'vinyl',
      })
    );
    renderPage();

    const quickStartButton = findButtonByText(i18n.t('landing.quickStart'));
    act(() => {
      quickStartButton!.click();
    });

    expect(mockState.store.setConfig).toHaveBeenCalledWith(DEFAULT_GAME_CONFIG);
    expect(mockState.store.addPlayer).not.toHaveBeenCalled();
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby?quick=1');
  });

  it('navigates to /lobby when Customize is clicked and supports reduced motion', () => {
    mockState.reduceMotion = true;
    renderPage();

    const customizeButton = findButtonByText(i18n.t('landing.customize'));
    expect(customizeButton).toBeDefined();

    act(() => {
      customizeButton!.click();
    });

    expect(mockState.router.push).toHaveBeenCalledWith('/lobby');
  });
});
