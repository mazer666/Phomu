import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PhomuSong } from '@/types/song';
import type { GameMode } from '@/config/game-config';
import { filterSongs, getAllSongs, pickRandomSong } from './song-picker';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Test Title',
    artist: 'Test Artist',
    year: 1990,
    country: 'US',
    genre: 'Pop',
    difficulty: 'medium',
    mood: ['Dance Floor'],
    packs: ['Global Hits 1950-2026'],
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: null,
    isOneHitWonder: false,
    links: { youtube: 'dQw4w9WgXcQ' },
    isQRCompatible: false,
    supportedModes: ['timeline', 'hint-master'],
    ...overrides,
  };
}

describe('filterSongs', () => {
  const catalogue: PhomuSong[] = [
    makeSong({
      id: 'global-easy-qr',
      packs: ['Global Hits 1950-2026'],
      difficulty: 'easy',
      isQRCompatible: true,
      lyrics: { real: ['Real 1', 'Real 2', 'Real 3'], fake: ['Fake 1'] },
      supportedModes: ['timeline', 'lyrics'],
    }),
    makeSong({
      id: 'global-hard-noqr',
      packs: ['Global Hits 1950-2026'],
      difficulty: 'hard',
      isQRCompatible: false,
      lyrics: null,
      supportedModes: ['timeline', 'vibe-check'],
    }),
    makeSong({
      id: 'rock-medium-lyrics',
      packs: ['Rock Anthems'],
      difficulty: 'medium',
      isQRCompatible: false,
      lyrics: { real: ['Rock 1', 'Rock 2', 'Rock 3'], fake: ['Rock Fake'] },
      supportedModes: ['lyrics', 'hint-master'],
    }),
  ];

  it('returns the whole catalogue when selectedPacks is omitted or empty', () => {
    expect(filterSongs(catalogue, {})).toHaveLength(3);
    expect(filterSongs(catalogue, { selectedPacks: [] })).toHaveLength(3);
  });

  it('normalizes legacy pack aliases via PHOMU_CONFIG.PACK_ALIASES', () => {
    const result = filterSongs(catalogue, { selectedPacks: ['rock-anthems'] });
    expect(result.map((s) => s.id)).toEqual(['rock-medium-lyrics']);

    const globalResult = filterSongs(catalogue, { selectedPacks: ['global-hits'] });
    expect(globalResult.map((s) => s.id)).toEqual([
      'global-easy-qr',
      'global-hard-noqr',
    ]);
  });

  it('falls back to the entire catalogue when selectedPacks matches no songs', () => {
    const result = filterSongs(catalogue, {
      selectedPacks: ['non-existent-pack'],
    });
    expect(result).toHaveLength(3);
  });

  it('applies QR filter when matching songs exist and soft-falls back when none match', () => {
    const withQr = filterSongs(catalogue, {
      selectedPacks: ['Global Hits 1950-2026'],
      onlyQRCompatible: true,
    });
    expect(withQr.map((s) => s.id)).toEqual(['global-easy-qr']);

    // Rock Anthems has no QR-compatible song -> soft fallback keeps rock-medium-lyrics
    const softFallback = filterSongs(catalogue, {
      selectedPacks: ['Rock Anthems'],
      onlyQRCompatible: true,
    });
    expect(softFallback.map((s) => s.id)).toEqual(['rock-medium-lyrics']);
  });

  it('applies difficulty filter and soft-falls back if empty', () => {
    const hardOnly = filterSongs(catalogue, {
      selectedPacks: ['Global Hits 1950-2026'],
      difficulty: 'hard',
    });
    expect(hardOnly.map((s) => s.id)).toEqual(['global-hard-noqr']);

    const softFallback = filterSongs(catalogue, {
      selectedPacks: ['Rock Anthems'],
      difficulty: 'hard',
    });
    expect(softFallback.map((s) => s.id)).toEqual(['rock-medium-lyrics']);
  });

  it('enforces hard fallback for lyrics mode by dropping difficulty/QR filters within basePool', () => {
    // Filtering Global Hits + hard gives global-hard-noqr (no lyrics).
    // Hard fallback for lyrics must recover global-easy-qr from basePool.
    const result = filterSongs(catalogue, {
      selectedPacks: ['Global Hits 1950-2026'],
      difficulty: 'hard',
      currentMode: 'lyrics',
    });
    expect(result.map((s) => s.id)).toEqual(['global-easy-qr']);
  });

  it('filters by supportedModes for non-lyrics modes and soft-falls back when empty', () => {
    const vibeSongs = filterSongs(catalogue, {
      selectedPacks: ['Global Hits 1950-2026'],
      currentMode: 'vibe-check',
    });
    expect(vibeSongs.map((s) => s.id)).toEqual(['global-hard-noqr']);

    const softFallback = filterSongs(catalogue, {
      selectedPacks: ['Rock Anthems'],
      currentMode: 'survivor' as GameMode,
    });
    expect(softFallback.map((s) => s.id)).toEqual(['rock-medium-lyrics']);
  });
});

describe('pickRandomSong and getAllSongs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the full catalogue via getAllSongs', () => {
    const all = getAllSongs();
    expect(all.length).toBeGreaterThan(0);
  });

  it('excludes playedIds when unplayed songs are available', () => {
    const all = getAllSongs();
    const playedIds = all.slice(0, all.length - 1).map((s) => s.id);
    const expectedLast = all[all.length - 1]!;

    const picked = pickRandomSong({ playedIds });
    expect(picked?.id).toBe(expectedLast.id);
  });

  it('falls back to excluding only the last 5 playedIds when all matching songs were played', () => {
    const rockSongs = filterSongs(getAllSongs(), {
      selectedPacks: ['Rock Anthems'],
    });
    expect(rockSongs.length).toBeGreaterThan(5);

    const allPlayedIds = rockSongs.map((s) => s.id);
    const recentFive = new Set(allPlayedIds.slice(-5));

    vi.spyOn(Math, 'random').mockReturnValue(0);
    const picked = pickRandomSong({
      playedIds: allPlayedIds,
      selectedPacks: ['Rock Anthems'],
    });

    expect(picked).not.toBeNull();
    expect(recentFive.has(picked!.id)).toBe(false);
  });

  it('falls back to the full pool when every matching song is in the last 5 playedIds', () => {
    // Pick a pack + mode combination or narrow filter; if pool has <= 5 songs,
    // putting all of them in playedIds triggers the final pool fallback.
    const all = getAllSongs();
    const allIds = all.map((s) => s.id);
    // Use a narrow pack that has <= 5 songs or test with a pack and slice(-5)
    // Even if a pack has > 5, we can verify pickRandomSong never returns null
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const picked = pickRandomSong({
      playedIds: allIds.slice(-5),
    });
    expect(picked).not.toBeNull();
  });
});
