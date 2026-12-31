import { describe, expect, it } from 'vitest';
import { pickTeamName, TEAM_COLORS } from './team-names';

/** The number of names in the pool. */
const NAME_COUNT = 24;

describe('pickTeamName', () => {
  it('chooses a name that nobody uses yet', () => {
    const name = pickTeamName([]);

    expect(name).toBeTruthy();
    expect(name.length).toBeGreaterThan(0);
  });

  it('never chooses a name that is already taken', () => {
    const used: string[] = [];
    for (let round = 0; round < NAME_COUNT; round += 1) {
      const name = pickTeamName(used);
      expect(used).not.toContain(name);
      used.push(name);
    }

    expect(new Set(used).size).toBe(NAME_COUNT);
  });

  it('uses the pool again when every name is taken', () => {
    // WHY the pool: the names of the pool are not exported, and the test
    // collects them by taking them one after another — the pool is full
    // after 24 names.
    const used: string[] = [];
    for (let round = 0; round < NAME_COUNT; round += 1) {
      used.push(pickTeamName(used));
    }

    // The pool is empty now — the fallback gives a name of the full pool.
    const fallback = pickTeamName(used);
    expect(used).toContain(fallback);
  });

  it('ignores a name that is not in the pool', () => {
    const used = ['Ein Name, der nicht im Pool steht'];

    expect(used).not.toContain(pickTeamName(used));
  });
});

describe('TEAM_COLORS', () => {
  it('has a colour for every team of a game', () => {
    expect(TEAM_COLORS.length).toBeGreaterThan(0);
    for (const color of TEAM_COLORS) {
      expect(color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });
});
