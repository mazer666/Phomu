import type { TFunction } from 'i18next';
import { describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_META,
  MODE_META,
  getModeTexts,
  getPhaseLabel,
} from './projector-meta';

function makeTranslator(): TFunction {
  return vi.fn((key: string) => `t:${key}`) as unknown as TFunction;
}

describe('projector-meta', () => {
  it('defines MODE_META for all six modes and FALLBACK_META', () => {
    expect(Object.keys(MODE_META)).toEqual([
      'timeline',
      'hint-master',
      'lyrics',
      'vibe-check',
      'survivor',
      'cover-confusion',
    ]);
    for (const meta of Object.values(MODE_META)) {
      expect(meta.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(FALLBACK_META).toEqual({ color: '#fff' });
  });

  it.each([
    ['timeline', 'modes.timeline.name', 'modes.timeline.description'],
    ['hint-master', 'modes.hint-master.name', 'modes.hint-master.description'],
    ['lyrics', 'modes.lyrics.name', 'modes.lyrics.description'],
    ['vibe-check', 'modes.vibe-check.name', 'modes.vibe-check.description'],
    ['survivor', 'modes.survivor.name', 'modes.survivor.description'],
    [
      'cover-confusion',
      'modes.cover-confusion.name',
      'modes.cover-confusion.description',
    ],
  ])(
    'getModeTexts returns translated name and description for %s',
    (mode, nameKey, descKey) => {
      const t = makeTranslator();
      expect(getModeTexts(mode, t)).toEqual({
        name: `t:${nameKey}`,
        description: `t:${descKey}`,
      });
    }
  );

  it('getModeTexts returns raw mode name and empty description for unknown modes', () => {
    const t = makeTranslator();
    expect(getModeTexts('mystery-mode', t)).toEqual({
      name: 'mystery-mode',
      description: '',
    });
    expect(t).not.toHaveBeenCalled();
  });

  it.each([
    ['drawing', 'projector.phase.drawing'],
    ['question', 'projector.phase.question'],
    ['locked-in', 'projector.phase.lockedIn'],
    ['reveal', 'projector.phase.reveal'],
    ['scoring', 'projector.phase.scoring'],
    ['gameover', 'projector.phase.gameover'],
  ])('getPhaseLabel translates %s using %s', (phase, key) => {
    const t = makeTranslator();
    expect(getPhaseLabel(phase, t)).toBe(`t:${key}`);
  });

  it('getPhaseLabel returns raw phase for unknown phases', () => {
    const t = makeTranslator();
    expect(getPhaseLabel('intermission', t)).toBe('intermission');
    expect(t).not.toHaveBeenCalled();
  });
});
