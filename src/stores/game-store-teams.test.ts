// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { TEAM_COLORS } from '@/utils/team-names';
import { useGameStore } from '@/stores/game-store';

describe('game-store team actions', () => {
  beforeEach(() => {
    useGameStore.getState().initSession();
  });

  it('initializes N teams with unique names, zero scores, and cycling colors', () => {
    useGameStore.getState().initTeams(4);

    const { teams } = useGameStore.getState();
    expect(teams).toHaveLength(4);

    const names = teams.map((t) => t.name);
    expect(new Set(names).size).toBe(4);
    teams.forEach((team, idx) => {
      expect(team.playerIds).toEqual([]);
      expect(team.score).toBe(0);
      expect(team.color).toBe(TEAM_COLORS[idx % TEAM_COLORS.length]);
    });
  });

  it('creates a team with an explicit name or a generated name', () => {
    const store = useGameStore.getState();
    store.createTeam('The Rockets');
    store.createTeam();

    const { teams } = useGameStore.getState();
    expect(teams).toHaveLength(2);
    expect(teams[0]!.name).toBe('The Rockets');
    expect(teams[0]!.color).toBe(TEAM_COLORS[0]);
    expect(teams[1]!.name.length).toBeGreaterThan(0);
    expect(teams[1]!.color).toBe(TEAM_COLORS[1]);
  });

  it('removes a team and clears teamId from its assigned players', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.createTeam('Alpha');
    store.createTeam('Beta');

    const [ada, grace] = useGameStore.getState().players;
    const [alpha, beta] = useGameStore.getState().teams;

    store.assignPlayerToTeam(ada!.id, alpha!.id);
    store.assignPlayerToTeam(grace!.id, beta!.id);

    store.removeTeam(alpha!.id);

    const state = useGameStore.getState();
    expect(state.teams.map((t) => t.id)).toEqual([beta!.id]);
    expect(state.players.find((p) => p.id === ada!.id)?.teamId).toBeUndefined();
    expect(state.players.find((p) => p.id === grace!.id)?.teamId).toBe(beta!.id);
  });

  it('assigns and reassigns players between teams and handles unassignment', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.createTeam('Alpha');
    store.createTeam('Beta');

    const adaId = useGameStore.getState().players[0]!.id;
    const [alpha, beta] = useGameStore.getState().teams;

    store.assignPlayerToTeam(adaId, alpha!.id);
    expect(useGameStore.getState().players[0]!.teamId).toBe(alpha!.id);
    expect(useGameStore.getState().teams[0]!.playerIds).toEqual([adaId]);

    // Move to Beta
    store.assignPlayerToTeam(adaId, beta!.id);
    expect(useGameStore.getState().players[0]!.teamId).toBe(beta!.id);
    expect(useGameStore.getState().teams[0]!.playerIds).toEqual([]);
    expect(useGameStore.getState().teams[1]!.playerIds).toEqual([adaId]);

    // Unassign
    store.assignPlayerToTeam(adaId, undefined);
    expect(useGameStore.getState().players[0]!.teamId).toBeUndefined();
    expect(useGameStore.getState().teams[1]!.playerIds).toEqual([]);

    // Non-existent player is a no-op
    store.assignPlayerToTeam('missing-player', alpha!.id);
    expect(useGameStore.getState().teams[0]!.playerIds).toEqual([]);
  });

  it('awards points to a team directly and clamps at 0', () => {
    const store = useGameStore.getState();
    store.createTeam('Alpha');
    const teamId = useGameStore.getState().teams[0]!.id;

    store.awardPoints(teamId, 5);
    expect(useGameStore.getState().teams[0]!.score).toBe(5);

    store.awardPoints(teamId, -10);
    expect(useGameStore.getState().teams[0]!.score).toBe(0);
  });

  it('awards points to an individual player and syncs to their team when assigned', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.createTeam('Alpha');

    const [ada, grace] = useGameStore.getState().players;
    const alphaId = useGameStore.getState().teams[0]!.id;
    store.assignPlayerToTeam(ada!.id, alphaId);

    // Ada is in team Alpha -> both Ada and Alpha receive points
    store.awardPoints(ada!.id, 4);
    expect(useGameStore.getState().players[0]!.score).toBe(4);
    expect(useGameStore.getState().teams[0]!.score).toBe(4);

    // Grace has no team -> only Grace receives points
    store.awardPoints(grace!.id, 3);
    expect(useGameStore.getState().players[1]!.score).toBe(3);
    expect(useGameStore.getState().teams[0]!.score).toBe(4);

    // Negative points clamp at 0
    store.awardPoints(ada!.id, -10);
    expect(useGameStore.getState().players[0]!.score).toBe(0);
    expect(useGameStore.getState().teams[0]!.score).toBe(0);
  });

  it('ignores awardPoints for an unknown entityId', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.awardPoints('unknown-id', 10);
    expect(useGameStore.getState().players[0]!.score).toBe(0);
  });
});
