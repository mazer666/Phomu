/**
 * @vitest-environment jsdom
 *
 * ScoreboardList component tests.
 *
 * Verifies the list of the players and of the teams: the order by the
 * points, the list of the members of a team, the mark of the leader, and
 * the guard against a win condition of zero, which would divide by zero
 * and would show "NaN %" in the progress bar.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { Player, Team } from '@/types/player';

vi.mock('framer-motion', () => {
  /**
   * Renders the element of the motion without the animation.
   *
   * WHY the width of the animated value: the progress bar of the list
   * carries its width in `animate`, and the guard against a win condition
   * of zero has to be visible in the DOM.
   */
  const render = (tag: 'div' | 'aside') =>
    function MotionElement(props: Record<string, unknown>) {
      const { initial, animate, exit, style, children, ...rest } = props;
      const width =
        animate && typeof animate === 'object'
          ? (animate as { width?: unknown }).width
          : undefined;
      return createElement(
        tag,
        {
          ...rest,
          style: width === undefined ? style : { ...(style as object), width },
        },
        children as ReactNode
      );
    };

  return {
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    motion: {
      div: render('div'),
      aside: render('aside'),
    },
  };
});

vi.mock('@/components/art/Icon', () => ({
  /**
   * Stands in for the symbol of the interface.
   *
   * WHY the name in the attribute: the list marks the leader with a crown
   * and the others with a trophy. The two symbols have to be told apart in
   * the assertion, and the real symbol draws them without a name.
   */
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name, 'aria-hidden': 'true' }),
}));

import { ScoreboardList } from './ScoreboardList';

function createPlayer(overrides: Partial<Player> & { id: string }): Player {
  return {
    name: `Player ${overrides.id}`,
    score: 0,
    isEliminated: false,
    isSpectator: false,
    isPilot: false,
    ...overrides,
  };
}

function createTeam(overrides: Partial<Team> & { id: string }): Team {
  return {
    name: `Team ${overrides.id}`,
    playerIds: [],
    score: 0,
    color: '#ff6b35',
    ...overrides,
  };
}

describe('ScoreboardList', () => {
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

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderList(
    overrides: Partial<Parameters<typeof ScoreboardList>[0]> = {}
  ) {
    act(() => {
      root.render(
        createElement(ScoreboardList, {
          players: [createPlayer({ id: 'p1', name: 'Alex', score: 3 })],
          teams: [],
          teamMode: 'individual',
          winCondition: 10,
          ...overrides,
        })
      );
    });
  }

  function entries(): string[] {
    return Array.from(container.querySelectorAll('li')).map(
      (entry) => entry.textContent ?? ''
    );
  }

  function progressWidths(): string[] {
    return Array.from(container.querySelectorAll<HTMLElement>('li div[style]'))
      .map((element) => element.style.width)
      .filter((width) => width.length > 0);
  }

  function iconNames(entry: Element): string[] {
    return Array.from(entry.querySelectorAll('[data-icon]')).map(
      (icon) => icon.getAttribute('data-icon') ?? ''
    );
  }

  it('renders the players, the best one first', () => {
    renderList({
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 3 }),
        createPlayer({ id: 'p2', name: 'Bea', score: 7 }),
      ],
    });

    const list = entries();
    expect(list.length).toBe(2);
    expect(list[0]).toContain('Bea');
    expect(list[0]).not.toContain('Alex');
    expect(list[1]).toContain('Alex');
  });

  it('numbers the entries with the position', () => {
    renderList({
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 3 })],
    });

    expect(container.textContent).toContain('1.');
  });

  it('marks the leader with a crown', () => {
    renderList({
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 3 }),
        createPlayer({ id: 'p2', name: 'Bea', score: 7 }),
      ],
    });

    const firstEntry = container.querySelector('li')!;
    const secondEntry = container.querySelectorAll('li')[1];
    expect(iconNames(firstEntry)).toContain('crown');
    expect(iconNames(secondEntry)).not.toContain('crown');
  });

  it('marks no leader when the leading player has no points', () => {
    renderList({
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 0 }),
        createPlayer({ id: 'p2', name: 'Bea', score: 0 }),
      ],
    });

    const firstEntry = container.querySelector('li')!;
    expect(iconNames(firstEntry)).not.toContain('crown');
  });

  it('marks the leading team with a crown and the others with a trophy', () => {
    renderList({
      teamMode: 'fixed',
      teams: [
        createTeam({ id: 't1', name: 'Rockers', score: 4 }),
        createTeam({ id: 't2', name: 'Singers', score: 9 }),
      ],
      players: [],
    });

    const [leading, other] = Array.from(container.querySelectorAll('li'));
    expect(iconNames(leading)).toContain('crown');
    expect(iconNames(other)).toContain('trophy');
    expect(iconNames(other)).not.toContain('crown');
  });

  it('renders the teams with their members in the team mode', () => {
    renderList({
      teamMode: 'fixed',
      teams: [
        createTeam({ id: 't1', name: 'Rockers', score: 4 }),
        createTeam({ id: 't2', name: 'Singers', score: 9 }),
      ],
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 4, teamId: 't1' }),
        createPlayer({ id: 'p2', name: 'Bea', score: 9, teamId: 't2' }),
      ],
    });

    const list = entries();
    expect(list.length).toBe(2);
    expect(list[0]).toContain('Singers');
    expect(list[0]).toContain('Bea');
    expect(list[1]).toContain('Rockers');
    expect(list[1]).toContain('Alex');
  });

  it('joins the members of a team with a comma', () => {
    renderList({
      teamMode: 'shifting',
      teams: [createTeam({ id: 't1', name: 'Rockers', score: 4 })],
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 2, teamId: 't1' }),
        createPlayer({ id: 'p2', name: 'Bea', score: 2, teamId: 't1' }),
        createPlayer({ id: 'p3', name: 'Cem', score: 1, teamId: 't2' }),
      ],
    });

    expect(container.textContent).toContain('Alex, Bea');
  });

  it('renders no members for a team without players', () => {
    renderList({
      teamMode: 'fixed',
      teams: [createTeam({ id: 't1', name: 'Rockers', score: 4 })],
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 4 })],
    });

    expect(container.textContent).toContain('Rockers');
    expect(container.textContent).not.toContain('Alex');
  });

  it('renders the players when the team mode is individual', () => {
    renderList({
      teamMode: 'individual',
      teams: [createTeam({ id: 't1', name: 'Rockers', score: 4 })],
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 4 })],
    });

    const list = entries();
    expect(list.length).toBe(1);
    expect(list[0]).toContain('Alex');
    expect(list[0]).not.toContain('Rockers');
  });

  it('renders the players when the list of the teams is empty', () => {
    renderList({
      teamMode: 'fixed',
      teams: [],
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 4 })],
    });

    const list = entries();
    expect(list.length).toBe(1);
    expect(list[0]).toContain('Alex');
  });

  it('shows no broken progress bar when the win condition is zero', () => {
    renderList({
      winCondition: 0,
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 3 }),
        createPlayer({ id: 'p2', name: 'Bea', score: 0 }),
      ],
    });

    const widths = progressWidths();
    expect(widths.length).toBeGreaterThan(0);
    for (const width of widths) {
      expect(width).not.toContain('NaN');
      expect(width).not.toContain('Infinity');
      expect(width).toBe('0%');
    }
  });

  it('shows no broken progress bar when the win condition is zero in the team mode', () => {
    renderList({
      teamMode: 'fixed',
      winCondition: 0,
      teams: [
        createTeam({ id: 't1', name: 'Rockers', score: 3 }),
        createTeam({ id: 't2', name: 'Singers', score: 0 }),
      ],
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 3, teamId: 't1' }),
      ],
    });

    const widths = progressWidths();
    expect(widths.length).toBeGreaterThan(0);
    for (const width of widths) {
      expect(width).not.toContain('NaN');
      expect(width).not.toContain('Infinity');
      expect(width).toBe('0%');
    }
  });

  it('caps the progress at a hundred percent', () => {
    renderList({
      winCondition: 10,
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 25 })],
    });

    for (const width of progressWidths()) {
      expect(width).toBe('100%');
    }
  });

  it('renders the progress of the points towards the win condition', () => {
    renderList({
      winCondition: 10,
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 5 })],
    });

    for (const width of progressWidths()) {
      expect(width).toBe('50%');
    }
  });
});
