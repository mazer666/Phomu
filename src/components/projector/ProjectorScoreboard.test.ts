/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { Player, Team } from '@/types/player';
import { ProjectorScoreboard } from './ProjectorScoreboard';

describe('ProjectorScoreboard', () => {
  let container: HTMLDivElement;
  let root: Root;
  const numberFormat = new Intl.NumberFormat('en-US');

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
    act(() => root.unmount());
    container.remove();
  });

  it('renders team scoreboard with ranks, colors, and formatted scores when isTeamMode is true', () => {
    const teams: Team[] = [
      {
        id: 't1',
        name: 'Team Alpha',
        playerIds: ['p1', 'p2'],
        score: 1200,
        color: '#22d3ee',
      },
      {
        id: 't2',
        name: 'Team Beta',
        playerIds: ['p3'],
        score: 800,
        color: '#f87171',
      },
    ];

    act(() => {
      root.render(
        createElement(ProjectorScoreboard, {
          isTeamMode: true,
          sortedTeams: teams,
          sortedPlayers: [],
          numberFormat,
        })
      );
    });

    expect(container.textContent).toContain(i18n.t('projector.teamScoreboard'));
    expect(container.textContent).toContain('Team Alpha');
    expect(container.textContent).toContain('1,200');
    expect(container.textContent).toContain('Team Beta');
    expect(container.textContent).toContain('800');
    expect(container.textContent).toContain(i18n.t('projector.pointsShort'));

    const rows = container.querySelectorAll('.space-y-3 > div');
    expect(rows).toHaveLength(2);
    const firstScore = rows[0].querySelectorAll('span')[2] as HTMLElement;
    const secondScore = rows[1].querySelectorAll('span')[2] as HTMLElement;
    expect(firstScore.style.color).toBe('rgb(34, 211, 238)');
    expect(secondScore.style.color).toBe('white');
  });

  it('renders player scoreboard with stickers, names, and formatted scores when isTeamMode is false', () => {
    const players: Player[] = [
      {
        id: 'p1',
        name: 'Alice',
        score: 1500,
        isEliminated: false,
        isSpectator: false,
        isPilot: true,
        color: '#34d399',
        avatar: 'vinyl',
      },
      {
        id: 'p2',
        name: 'Bob',
        score: 400,
        isEliminated: false,
        isSpectator: false,
        isPilot: false,
        color: '#fb923c',
        avatar: 'star',
      },
    ];

    act(() => {
      root.render(
        createElement(ProjectorScoreboard, {
          isTeamMode: false,
          sortedTeams: [],
          sortedPlayers: players,
          numberFormat,
        })
      );
    });

    expect(container.textContent).toContain(
      i18n.t('projector.playerScoreboard')
    );
    expect(container.textContent).toContain('Alice');
    expect(container.textContent).toContain('1,500');
    expect(container.textContent).toContain('Bob');
    expect(container.textContent).toContain('400');

    const stickers = container.querySelectorAll('span[aria-hidden="true"]');
    expect(stickers.length).toBeGreaterThanOrEqual(2);

    const rows = container.querySelectorAll('.space-y-3 > div');
    expect(rows).toHaveLength(2);
    const leaderScore = rows[0].querySelector(
      '.text-4xl.font-black'
    ) as HTMLElement;
    const runnerUpScore = rows[1].querySelector(
      '.text-4xl.font-black'
    ) as HTMLElement;
    expect(leaderScore.style.color).toBe('rgb(52, 211, 153)');
    expect(runnerUpScore.style.color).toBe('white');
  });
});
