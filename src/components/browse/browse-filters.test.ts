import { describe, expect, it } from 'vitest';
import type { PhomuSong } from '@/types/song';
import {
  DEFAULT_BROWSE_FILTERS,
  createNewDraftSong,
  filterAndSortSongs,
  getDecadeValue,
  getDecades,
  getGenres,
  getMoods,
  paginateSongs,
  readStoredSongs,
  writeStoredSongs,
} from './browse-filters';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Neon Lights',
    artist: 'The Synths',
    year: 1984,
    country: 'US',
    genre: 'Synthpop',
    difficulty: 'medium',
    mood: ['Neon Night', 'Dance Floor'],
    packs: ['80s'],
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: {
      real: ['Lights in the night'],
      fake: ['f1', 'f2', 'f3'],
    },
    hintEvidence: ['e1', 'e2', 'e3', 'e4', 'e5'],
    isOneHitWonder: false,
    links: { youtube: 'dQw4w9WgXcQ' },
    supportedModes: ['timeline'],
    isQRCompatible: true,
    ...overrides,
  };
}

describe('browse-filters', () => {
  const songs: PhomuSong[] = [
    makeSong({
      id: 's1',
      title: 'Alpha',
      artist: 'Zed',
      year: 1984,
      genre: 'Synthpop',
      difficulty: 'easy',
      mood: ['Neon Night'],
      isOneHitWonder: true,
      lyrics: null,
      isQRCompatible: false,
    }),
    makeSong({
      id: 's2',
      title: ' alpha ',
      artist: ' zed ',
      year: 1984,
      genre: 'Synthpop',
    }),
    makeSong({
      id: 's3',
      title: 'Beta',
      artist: 'Amy',
      year: 1995,
      genre: 'Rock',
      difficulty: 'hard',
      mood: ['Road Trip', 'Neon Night'],
      isOneHitWonder: false,
      isQRCompatible: true,
    }),
    makeSong({
      id: 's4',
      title: 'Gamma',
      artist: 'Miles',
      year: 2003,
      genre: 'Pop',
      difficulty: 'medium',
      mood: ['Dance Floor'],
      isOneHitWonder: false,
      isQRCompatible: true,
    }),
  ];

  it('re-exports storage helpers', () => {
    expect(typeof readStoredSongs).toBe('function');
    expect(typeof writeStoredSongs).toBe('function');
  });

  it('computes decades, genres, and moods sorted and deduplicated', () => {
    expect(getDecadeValue(1984)).toBe(1980);
    expect(getDecadeValue(2000)).toBe(2000);
    expect(getDecades(songs)).toEqual([1980, 1990, 2000]);
    expect(getGenres(songs)).toEqual(['Pop', 'Rock', 'Synthpop']);
    expect(getMoods(songs)).toEqual(['Dance Floor', 'Neon Night', 'Road Trip']);
  });

  it('deduplicates by title+artist and applies all filter criteria', () => {
    const all = filterAndSortSongs(
      songs,
      DEFAULT_BROWSE_FILTERS,
      'year',
      'asc'
    );
    expect(all.map((s) => s.id)).toEqual(['s1', 's3', 's4']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, search: 'rock' },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s3']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, genre: 'Pop' },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s4']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, decade: '1990' },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s3']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, difficulty: 'easy' },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s1']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, mood: 'Neon Night' },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s1', 's3']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, onlyOneHitWonders: true },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s1']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, onlyWithLyrics: true },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s3', 's4']);

    expect(
      filterAndSortSongs(
        songs,
        { ...DEFAULT_BROWSE_FILTERS, onlyQR: true },
        'year',
        'asc'
      ).map((s) => s.id)
    ).toEqual(['s3', 's4']);
  });

  it('sorts by year, title, and artist in both directions', () => {
    expect(
      filterAndSortSongs(songs, DEFAULT_BROWSE_FILTERS, 'year', 'desc').map(
        (s) => s.id
      )
    ).toEqual(['s4', 's3', 's1']);

    expect(
      filterAndSortSongs(songs, DEFAULT_BROWSE_FILTERS, 'title', 'desc').map(
        (s) => s.id
      )
    ).toEqual(['s4', 's3', 's1']);

    expect(
      filterAndSortSongs(songs, DEFAULT_BROWSE_FILTERS, 'artist', 'asc').map(
        (s) => s.id
      )
    ).toEqual(['s3', 's4', 's1']);
  });

  it('paginates songs and reserves one slot in admin mode', () => {
    const items = Array.from({ length: 10 }, (_, idx) =>
      makeSong({ id: `p-${idx}`, title: `Title ${idx}` })
    );

    expect(paginateSongs(items, 'all', 1, false)).toEqual({
      items,
      totalPages: 1,
    });

    const page1 = paginateSongs(items, 8, 1, false);
    expect(page1.items).toHaveLength(8);
    expect(page1.totalPages).toBe(2);

    const adminPage1 = paginateSongs(items, 8, 1, true);
    expect(adminPage1.items).toHaveLength(7);
    expect(adminPage1.totalPages).toBe(2);

    const adminPage2 = paginateSongs(items, 8, 2, true);
    expect(adminPage2.items).toHaveLength(3);
  });

  it('creates a blank draft song template', () => {
    const draft = createNewDraftSong();
    expect(draft.id.startsWith('new-')).toBe(true);
    expect(draft.title).toBe('');
    expect(draft.hints).toEqual(['', '', '', '', '']);
    expect(draft.lyrics).toBeNull();
    expect(draft.links).toEqual({ youtube: '' });
    expect(draft.isQRCompatible).toBe(true);
  });
});
