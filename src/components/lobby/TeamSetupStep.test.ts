/**
 * @vitest-environment jsdom
 *
 * TeamSetupStep component tests.
 *
 * Verifies team mode selection, team name/random-name/color editing,
 * team creation/removal boundaries, player assignment in fixed mode,
 * and minimum-player warning.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import {
  CURATED_TEAM_COLORS,
  FUNNY_NAME_KEYS,
} from '@/components/lobby/lobby-options';
import type { Player, Team } from '@/types/player';
import { TeamSetupStep } from './TeamSetupStep';

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p-${i + 1}`,
    name: `Player ${i + 1}`,
    score: 0,
    teamId: i === 0 ? 't-1' : undefined,
    isEliminated: false,
    isSpectator: false,
    isPilot: i === 0,
    color: '#FF6B35',
    avatar: 'guitar',
  }));
}

function makeTeams(count: number): Team[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `t-${i + 1}`,
    name: `Team ${i + 1}`,
    playerIds: i === 0 ? ['p-1'] : [],
    score: 0,
    color: CURATED_TEAM_COLORS[i % CURATED_TEAM_COLORS.length].value,
  }));
}

describe('TeamSetupStep', () => {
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

  function renderStep(
    overrides: Partial<Parameters<typeof TeamSetupStep>[0]> = {}
  ) {
    const onTeamModeChange = overrides.onTeamModeChange ?? vi.fn();
    const onUpdateTeam = overrides.onUpdateTeam ?? vi.fn();
    const onRemoveTeam = overrides.onRemoveTeam ?? vi.fn();
    const onCreateTeam = overrides.onCreateTeam ?? vi.fn();
    const onAssignPlayerToTeam = overrides.onAssignPlayerToTeam ?? vi.fn();

    act(() => {
      root.render(
        createElement(TeamSetupStep, {
          players: makePlayers(4),
          teams: makeTeams(2),
          teamMode: 'fixed',
          onTeamModeChange,
          onUpdateTeam,
          onRemoveTeam,
          onCreateTeam,
          onAssignPlayerToTeam,
          ...overrides,
        })
      );
    });

    return {
      onTeamModeChange,
      onUpdateTeam,
      onRemoveTeam,
      onCreateTeam,
      onAssignPlayerToTeam,
    };
  }

  it('switches team modes and hides team cards in individual mode', () => {
    const { onTeamModeChange } = renderStep({ teamMode: 'individual' });

    expect(container.querySelector('input')).toBeNull();

    const fixedBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('lobby.teamMode.fixedLabel'))
    ) as HTMLButtonElement;
    const shiftingBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('lobby.teamMode.shiftingLabel'))
    ) as HTMLButtonElement;

    act(() => {
      fixedBtn.click();
      shiftingBtn.click();
    });

    expect(onTeamModeChange).toHaveBeenNthCalledWith(1, 'fixed');
    expect(onTeamModeChange).toHaveBeenNthCalledWith(2, 'shifting');
  });

  it('updates team name, random funny name, and team color', () => {
    const onUpdateTeam = vi.fn();
    renderStep({ teamMode: 'fixed', onUpdateTeam });

    const nameInput = container.querySelector('input') as HTMLInputElement;
    act(() => {
      const descriptor = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      );
      descriptor?.set?.call(nameInput, 'Vinyl Legends');
      nameInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onUpdateTeam).toHaveBeenCalledWith('t-1', {
      name: 'Vinyl Legends',
    });

    const randomBtn = container.querySelector(
      `button[aria-label="${i18n.t('lobby.team.randomNameTitle')}"]`
    ) as HTMLButtonElement;
    act(() => {
      randomBtn.click();
    });
    const funnyNames = FUNNY_NAME_KEYS.map((k) => i18n.t(k));
    const randomCall = onUpdateTeam.mock.calls[1];
    expect(randomCall[0]).toBe('t-1');
    expect(funnyNames).toContain((randomCall[1] as Partial<Team>).name);

    const secondColor = CURATED_TEAM_COLORS[1];
    const colorBtn = container.querySelector(
      `button[aria-label="${secondColor.name}"]`
    ) as HTMLButtonElement;
    act(() => {
      colorBtn.click();
    });
    expect(onUpdateTeam).toHaveBeenCalledWith('t-1', {
      color: secondColor.value,
    });
  });

  it('allows removing teams only when more than 2 teams exist and creating teams up to cap', () => {
    renderStep({ players: makePlayers(4), teams: makeTeams(2) });
    expect(
      container.querySelector(
        `button[aria-label="${i18n.t('lobby.team.deleteTitle')}"]`
      )
    ).toBeNull();

    const { onRemoveTeam, onCreateTeam } = renderStep({
      players: makePlayers(8),
      teams: makeTeams(3),
    });

    const deleteBtn = container.querySelector(
      `button[aria-label="${i18n.t('lobby.team.deleteTitle')}"]`
    ) as HTMLButtonElement;
    expect(deleteBtn).not.toBeNull();

    act(() => {
      deleteBtn.click();
    });
    expect(onRemoveTeam).toHaveBeenCalledWith('t-1');

    const addBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(i18n.t('lobby.team.addMore'))
    ) as HTMLButtonElement;
    expect(addBtn).toBeDefined();

    act(() => {
      addBtn.click();
    });
    expect(onCreateTeam).toHaveBeenCalledTimes(1);
  });

  it('assigns and unassigns players in fixed mode and hides assignment in shifting mode', () => {
    const { onAssignPlayerToTeam } = renderStep({
      players: makePlayers(4),
      teams: makeTeams(2),
      teamMode: 'fixed',
    });

    expect(container.textContent).toContain(
      i18n.t('lobby.team.assignmentLabel')
    );

    const assignButtons = Array.from(
      container.querySelectorAll('button')
    ).filter((b) => b.textContent?.trim() === 'Team');

    // Player 1 is already in t-1, clicking Team 1 unassigns (undefined)
    act(() => {
      assignButtons[0].click();
      // Player 2 is unassigned, clicking Team 2 assigns ('t-2')
      assignButtons[3].click();
    });

    expect(onAssignPlayerToTeam).toHaveBeenNthCalledWith(1, 'p-1', undefined);
    expect(onAssignPlayerToTeam).toHaveBeenNthCalledWith(2, 'p-2', 't-2');

    renderStep({
      players: makePlayers(4),
      teams: makeTeams(2),
      teamMode: 'shifting',
    });
    expect(container.textContent).not.toContain(
      i18n.t('lobby.team.assignmentLabel')
    );
  });

  it('displays minimum players hint when fewer than 4 players are present', () => {
    renderStep({ players: makePlayers(3), teams: makeTeams(2) });
    expect(container.textContent).toContain(
      i18n.t('lobby.team.minPlayersHint', { count: 4 })
    );
  });

  it('gives team name input an accessible label, 44px touch target, and focus-visible ring', () => {
    renderStep({ teamMode: 'fixed' });

    const nameInput = container.querySelector('input') as HTMLInputElement;
    expect(nameInput.getAttribute('aria-label')).toBe(i18n.t('common.team'));
    expect(nameInput.className).toContain('min-h-[44px]');
    expect(nameInput.className).toContain('focus:outline-none');
    expect(nameInput.className).toContain('focus-visible:ring-2');
    expect(nameInput.className).toContain(
      'focus-visible:ring-[var(--color-accent)]'
    );
    expect(nameInput.className).toContain('rounded-lg');
  });
});
