import { describe, expect, it } from 'vitest';
import type { GameMode } from '@/config/game-config';
import { publicAssetPath } from '@/utils/public-asset-path';
import { GAME_SFX, MODE_CUES } from './game-audio-cues';

const ALL_GAME_MODES: GameMode[] = [
  'mix-tape',
  'timeline',
  'hint-master',
  'lyrics',
  'vibe-check',
  'survivor',
  'cover-confusion',
];

describe('GAME_SFX', () => {
  it('defines valid .mp3 asset paths for every gameplay cue', () => {
    expect(Object.keys(GAME_SFX).sort()).toEqual([
      'correct',
      'incorrect',
      'lose',
      'reveal',
      'win',
    ]);

    for (const path of Object.values(GAME_SFX)) {
      expect(path).toMatch(/^\/audio\/sfx\/[a-z0-9-]+\.mp3$/);
      expect(publicAssetPath(path, '/Phomu')).toBe(`/Phomu${path}`);
    }
  });
});

describe('MODE_CUES', () => {
  it('defines valid .mp3 asset paths for all 7 GameMode values', () => {
    expect(Object.keys(MODE_CUES).sort()).toEqual([...ALL_GAME_MODES].sort());

    for (const mode of ALL_GAME_MODES) {
      const path = MODE_CUES[mode];
      expect(path).toMatch(/^\/audio\/mode-cues\/[a-z0-9-]+\.mp3$/);
      expect(publicAssetPath(path, '')).toBe(path);
    }
  });

  it('uses the vibe-check cue as fallback for mix-tape mode', () => {
    expect(MODE_CUES['mix-tape']).toBe(MODE_CUES['vibe-check']);
  });
});
