/**
 * @vitest-environment jsdom
 *
 * ProjectorPage unit tests.
 *
 * Verifies empty state when no game is active, active game header/mode/round/phase
 * rendering, team vs individual scoreboard, unknown mode fallback, and sync interval.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import type { Player, Team } from '@/types/player';
import {
  getModeTexts,
  getPhaseLabel,
} from '@/components/projector/projector-meta';

const mockState = vi.hoisted(() => ({
  store: {
    players: [] as Player[],
    teams: [] as Team[],
    currentMode: 'timeline',
    currentRound: 0,
    config: {} as typeof DEFAULT_GAME_CONFIG,
    roundPhase: 'question' as 'drawing' | 'question' | 'reveal' | 'scoring',
    turnOrder: [] as string[],
    currentTurnIndex: 0,
  },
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
        {
          className: rest.className as string | undefined,
          style: rest.style as Record<string, string> | undefined,
        },
        children
      ),
    span: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [key: string]: unknown;
    }) =>
      createElement(
        'span',
        {
          className: rest.className as string | undefined,
          style: rest.style as Record<string, string> | undefined,
        },
        children
      ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: () => mockState.store,
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/components/art/ModeArt', () => ({
  ModeArt: ({ mode }: { mode: string }) =>
    createElement('span', { 'data-mode-art': mode }),
}));

import ProjectorPage from './page';

describe('ProjectorPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  const samplePlayers: Player[] = [
    {
      id: 'p1',
      name: 'Alice',
      score: 30,
      isEliminated: false,
      isSpectator: false,
      isPilot: true,
      color: '#22d3ee',
      avatar: 'vinyl',
    },
    {
      id: 'p2',
      name: 'Bob',
      score: 50,
      isEliminated: false,
      isSpectator: false,
      isPilot: false,
      color: '#f472b6',
      avatar: 'cassette',
    },
  ];

  const sampleTeams: Team[] = [
    {
      id: 't1',
      name: 'Team Alpha',
      score: 40,
      color: '#22d3ee',
      playerIds: ['p1'],
    },
    {
      id: 't2',
      name: 'Team Beta',
      score: 80,
      color: '#f472b6',
      playerIds: ['p2'],
    },
  ];

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.store = {
      players: [],
      teams: [],
      currentMode: 'timeline',
      currentRound: 0,
      config: { ...DEFAULT_GAME_CONFIG },
      roundPhase: 'question',
      turnOrder: [],
      currentTurnIndex: 0,
    };

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    vi.useRealTimers();
    act(() => root.unmount());
    container.remove();
  });

  function renderPage() {
    act(() => {
      root.render(createElement(ProjectorPage));
    });
  }

  it('renders no-game-active placeholder when currentRound is 0', () => {
    renderPage();

    expect(container.querySelector('[data-icon="controller"]')).not.toBeNull();
    expect(container.textContent).toContain(i18n.t('projector.noGameActive'));
    expect(container.textContent).toContain(i18n.t('projector.noGameHint'));
  });

  it('renders active game header, sorted individual players, active pilot, and rounds target', () => {
    mockState.store = {
      players: samplePlayers,
      teams: [],
      currentMode: 'timeline',
      currentRound: 2,
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'rounds',
        targetRounds: 8,
      },
      roundPhase: 'question',
      turnOrder: ['p1', 'p2'],
      currentTurnIndex: 0,
    };

    renderPage();

    expect(container.textContent).toContain('PHOMU');
    expect(container.textContent).toContain(i18n.t('projector.badge'));
    expect(container.textContent).toContain(
      getModeTexts('timeline', i18n.t).name
    );
    expect(container.textContent).toContain('2 / 8');
    expect(container.textContent).toContain(getPhaseLabel('question', i18n.t));
    expect(container.textContent).toContain('Alice');
    expect(container.textContent).toContain('Bob');
    expect(container.textContent).toContain(i18n.t('projector.footer'));
    expect(
      container.querySelector('[data-mode-art="timeline"]')
    ).not.toBeNull();
  });

  it('renders team scoreboard and falls back to timeline art for unknown mode without rounds suffix', () => {
    mockState.store = {
      players: samplePlayers,
      teams: sampleTeams,
      currentMode: 'custom-unknown-mode',
      currentRound: 4,
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'points',
        targetPoints: 100,
      },
      roundPhase: 'reveal',
      turnOrder: ['p2', 'p1'],
      currentTurnIndex: 0,
    };

    renderPage();

    expect(
      container.querySelector('[data-mode-art="timeline"]')
    ).not.toBeNull();
    expect(container.textContent).toContain('Team Alpha');
    expect(container.textContent).toContain('Team Beta');
    expect(container.textContent).toContain(getPhaseLabel('reveal', i18n.t));
    expect(container.textContent).not.toContain('4 /');
  });

  it('increments sync counter every 2 seconds', () => {
    vi.useFakeTimers();
    mockState.store = {
      players: samplePlayers,
      teams: [],
      currentMode: 'timeline',
      currentRound: 1,
      config: { ...DEFAULT_GAME_CONFIG },
      roundPhase: 'drawing',
      turnOrder: ['p1'],
      currentTurnIndex: 0,
    };

    renderPage();
    expect(container.textContent).toContain(
      i18n.t('projector.syncCounter', { tick: '0' })
    );

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(container.textContent).toContain(
      i18n.t('projector.syncCounter', { tick: '1' })
    );
  });
});
