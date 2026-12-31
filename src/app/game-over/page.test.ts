/**
 * @vitest-environment jsdom
 *
 * GameOverPage unit tests.
 *
 * Verifies redirect when no players exist, individual & team podium sorting,
 * XP level-up banner logic, and Play Again / New Lobby / Back to Menu actions.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
    replace: vi.fn(),
  },
  reduceMotion: true,
  store: {
    players: [] as Array<{
      id: string;
      name: string;
      score: number;
      color: string;
      avatar?: string;
    }>,
    teams: [] as Array<{
      id: string;
      name: string;
      score: number;
      color: string;
    }>,
    config: {
      teamMode: 'individual' as 'individual' | 'fixed' | 'shifting',
    },
    winnerId: null as string | null,
    currentRound: 5,
    totalXP: 120,
    initSession: vi.fn(),
    startGame: vi.fn(),
    resetScores: vi.fn(),
  },
  podiumCalls: [] as Array<{
    sorted: Array<{ id: string; name: string; score: number; isTeam: boolean }>;
  }>,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

function pickMotionDomProps(rest: Record<string, unknown>) {
  const props: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (
      key === 'className' ||
      key === 'role' ||
      key === 'style' ||
      key.startsWith('aria-')
    ) {
      props[key] = value;
    }
  }
  return props;
}

vi.mock('framer-motion', () => ({
  motion: {
    div: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [k: string]: unknown;
    }) => createElement('div', pickMotionDomProps(rest), children),
    section: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [k: string]: unknown;
    }) => createElement('section', pickMotionDomProps(rest), children),
    span: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [k: string]: unknown;
    }) => createElement('span', pickMotionDomProps(rest), children),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
  useReducedMotion: () => mockState.reduceMotion,
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => mockState.store,
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/components/game-over/PodiumView', () => ({
  PodiumView: (props: {
    sorted: Array<{ id: string; name: string; score: number; isTeam: boolean }>;
  }) => {
    mockState.podiumCalls.push({ sorted: props.sorted });
    return createElement(
      'div',
      { 'data-testid': 'podium-view' },
      props.sorted.map((entry) =>
        createElement(
          'span',
          { key: entry.id, 'data-entry': entry.id },
          `${entry.name}:${entry.score}`
        )
      )
    );
  },
}));

import GameOverPage from './page';

describe('GameOverPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockClear();
    mockState.router.replace.mockClear();
    mockState.store.initSession.mockClear();
    mockState.store.startGame.mockClear();
    mockState.store.resetScores.mockClear();
    mockState.podiumCalls = [];

    mockState.store.players = [
      { id: 'p1', name: 'Alice', score: 30, color: '#f00', avatar: '🎸' },
      { id: 'p2', name: 'Bob', score: 50, color: '#0f0', avatar: '🎤' },
    ];
    mockState.store.teams = [];
    mockState.store.config = { teamMode: 'individual' };
    mockState.store.winnerId = 'p2';
    mockState.store.currentRound = 6;
    mockState.store.totalXP = 120;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('redirects to /lobby and renders nothing when players list is empty', async () => {
    mockState.store.players = [];

    await act(async () => {
      root.render(createElement(GameOverPage));
    });

    expect(mockState.router.replace).toHaveBeenCalledWith('/lobby');
    expect(container.innerHTML).toBe('');
  });

  it('renders winner, sorted individual standings, and level-up banner when leveling up', async () => {
    // sessionXP = 80, totalXP = 120 => previousTotalXP = 40 (lvl 1) -> current = 120 (lvl 2)
    await act(async () => {
      root.render(createElement(GameOverPage));
    });

    expect(container.textContent).toContain('Bob');
    expect(container.textContent).toContain(i18n.t('gameover.levelUp'));
    expect(mockState.podiumCalls.at(-1)?.sorted.map((e) => e.id)).toEqual([
      'p2',
      'p1',
    ]);
    expect(mockState.podiumCalls.at(-1)?.sorted[0].isTeam).toBe(false);
  });

  it('hides level-up banner when level does not increase', async () => {
    // sessionXP = 80, totalXP = 85 => previousTotalXP = 5 (lvl 1) -> current = 85 (lvl 1)
    mockState.store.totalXP = 85;

    await act(async () => {
      root.render(createElement(GameOverPage));
    });

    expect(container.textContent).not.toContain(i18n.t('gameover.levelUp'));
  });

  it('uses team standings and team winner when in team mode', async () => {
    mockState.store.config = { teamMode: 'fixed' };
    mockState.store.teams = [
      { id: 't1', name: 'Beatles', score: 20, color: '#111' },
      { id: 't2', name: 'Stones', score: 60, color: '#222' },
    ];
    mockState.store.winnerId = 't2';

    await act(async () => {
      root.render(createElement(GameOverPage));
    });

    expect(container.textContent).toContain('Stones');
    expect(mockState.podiumCalls.at(-1)?.sorted.map((e) => e.id)).toEqual([
      't2',
      't1',
    ]);
    expect(mockState.podiumCalls.at(-1)?.sorted[0].isTeam).toBe(true);
  });

  it('handles Play Again, New Lobby, and Back to Menu button actions', async () => {
    await act(async () => {
      root.render(createElement(GameOverPage));
    });

    const buttons = Array.from(container.querySelectorAll('button'));
    const playAgainBtn = buttons.find((b) =>
      b.textContent?.includes(i18n.t('gameover.playAgain'))
    );
    const newLobbyBtn = buttons.find((b) =>
      b.textContent?.includes(i18n.t('gameover.newLobby'))
    );
    const backToMenuBtn = buttons.find((b) =>
      b.textContent?.includes(i18n.t('gameover.backToMenu'))
    );

    expect(playAgainBtn).toBeDefined();
    expect(newLobbyBtn).toBeDefined();
    expect(backToMenuBtn).toBeDefined();

    await act(async () => {
      playAgainBtn?.click();
    });
    expect(mockState.store.resetScores).toHaveBeenCalledTimes(1);
    expect(mockState.store.startGame).toHaveBeenCalledTimes(1);
    expect(mockState.router.push).toHaveBeenCalledWith('/game');

    await act(async () => {
      newLobbyBtn?.click();
    });
    expect(mockState.store.initSession).toHaveBeenCalledTimes(1);
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby');

    await act(async () => {
      backToMenuBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/');
  });

  it('focuses the winner heading on mount and exposes progressbar and level-up status semantics', async () => {
    // totalXP = 120 => aria-valuenow = 20, didLevelUp = true
    await act(async () => {
      root.render(createElement(GameOverPage));
    });

    const heading = container.querySelector('h1');
    expect(heading).not.toBeNull();
    expect(heading?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(heading);

    const progressbar = container.querySelector('[role="progressbar"]');
    expect(progressbar).not.toBeNull();
    expect(progressbar?.getAttribute('aria-valuenow')).toBe('20');
    expect(progressbar?.getAttribute('aria-valuemin')).toBe('0');
    expect(progressbar?.getAttribute('aria-valuemax')).toBe('100');

    const statusBanner = container.querySelector('[role="status"]');
    expect(statusBanner).not.toBeNull();
    expect(statusBanner?.getAttribute('aria-live')).toBe('polite');
    expect(statusBanner?.textContent).toContain(i18n.t('gameover.levelUp'));
  });
});

describe('PodiumView', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('renders explicit rank badges (1., 2., 3.) and distinct section landmark labels', async () => {
    const { PodiumView: ActualPodiumView } = await vi.importActual<
      typeof import('@/components/game-over/PodiumView')
    >('@/components/game-over/PodiumView');

    const sorted = [
      { id: 'p1', name: 'Alice', score: 90, isTeam: false },
      { id: 'p2', name: 'Bob', score: 70, isTeam: false },
      { id: 'p3', name: 'Carol', score: 50, isTeam: false },
      { id: 'p4', name: 'Dave', score: 30, isTeam: false },
    ];

    await act(async () => {
      root.render(
        createElement(ActualPodiumView, {
          sorted,
          numberFormat: new Intl.NumberFormat('en'),
          reduceMotion: true,
        })
      );
    });

    const sections = Array.from(container.querySelectorAll('section'));
    expect(sections).toHaveLength(2);

    const labels = sections.map((s) => s.getAttribute('aria-label'));
    expect(labels[0]).toBe(i18n.t('game.scoreboard.title'));
    expect(labels[1]).toBe(i18n.t('gameover.standings'));
    expect(new Set(labels).size).toBe(2);

    const podiumText = sections[0].textContent ?? '';
    expect(podiumText).toContain('1.');
    expect(podiumText).toContain('2.');
    expect(podiumText).toContain('3.');
    expect(sections[1].textContent).toContain('4.');
  });
});
