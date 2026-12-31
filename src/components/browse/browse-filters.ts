/**
 * Pure filter, sort, and storage helpers for the catalogue browser.
 */

import type { PhomuSong } from '@/types/song';
import { readStoredSongs, writeStoredSongs } from '@/utils/song-storage';

export { readStoredSongs, writeStoredSongs };

export const PAGE_SIZE_OPTIONS = [8, 24, 48, 96, 'all'] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export type BrowseSortBy = 'year' | 'title' | 'artist';
export type BrowseSortOrder = 'asc' | 'desc';

export interface BrowseFilters {
  search: string;
  genre: string;
  decade: string;
  difficulty: string;
  mood: string;
  onlyOneHitWonders: boolean;
  onlyWithLyrics: boolean;
  onlyQR: boolean;
}

export const DEFAULT_BROWSE_FILTERS: BrowseFilters = {
  search: '',
  genre: '',
  decade: '',
  difficulty: '',
  mood: '',
  onlyOneHitWonders: false,
  onlyWithLyrics: false,
  onlyQR: false,
};

/** Decade of a song as a number, e.g. 1980 */
export function getDecadeValue(year: number): number {
  return Math.floor(year / 10) * 10;
}

export function getDecades(songs: PhomuSong[]): number[] {
  const decades = new Set(songs.map((s) => getDecadeValue(s.year)));
  return Array.from(decades).sort();
}

export function getGenres(songs: PhomuSong[]): string[] {
  const genres = new Set(songs.map((s) => s.genre));
  return Array.from(genres).sort();
}

export function getMoods(songs: PhomuSong[]): string[] {
  const allMoods = new Set<string>();
  songs.forEach((s) => s.mood.forEach((m) => allMoods.add(m)));
  return Array.from(allMoods).sort();
}

/**
 * Deduplicates by title+artist, applies active filters, and sorts the result.
 */
export function filterAndSortSongs(
  songs: PhomuSong[],
  filters: BrowseFilters,
  sortBy: BrowseSortBy,
  sortOrder: BrowseSortOrder
): PhomuSong[] {
  const seen = new Set<string>();
  let result = songs.filter((s) => {
    const key = `${s.title.toLowerCase().trim()}|${s.artist.toLowerCase().trim()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const q = filters.search.toLowerCase().trim();
  if (q) {
    result = result.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.genre.toLowerCase().includes(q)
    );
  }
  if (filters.genre) result = result.filter((s) => s.genre === filters.genre);
  if (filters.decade) {
    result = result.filter(
      (s) => String(getDecadeValue(s.year)) === filters.decade
    );
  }
  if (filters.difficulty) {
    result = result.filter((s) => s.difficulty === filters.difficulty);
  }
  if (filters.mood) {
    result = result.filter((s) => s.mood.includes(filters.mood));
  }
  if (filters.onlyOneHitWonders) {
    result = result.filter((s) => s.isOneHitWonder);
  }
  if (filters.onlyWithLyrics) {
    result = result.filter((s) => s.lyrics !== null);
  }
  if (filters.onlyQR) {
    result = result.filter((s) => s.isQRCompatible);
  }

  return [...result].sort((a, b) => {
    let cmp = 0;
    if (sortBy === 'year') cmp = a.year - b.year;
    else if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
    else if (sortBy === 'artist') cmp = a.artist.localeCompare(b.artist);
    return sortOrder === 'asc' ? cmp : -cmp;
  });
}

/** Paginates songs, reserving one slot for the "+ New" card in admin mode. */
export function paginateSongs(
  songs: PhomuSong[],
  pageSize: PageSizeOption,
  currentPage: number,
  adminMode: boolean
): { items: PhomuSong[]; totalPages: number } {
  if (pageSize === 'all') {
    return { items: songs, totalPages: 1 };
  }
  const effectiveSize = adminMode ? pageSize - 1 : pageSize;
  const start = (currentPage - 1) * effectiveSize;
  return {
    items: songs.slice(start, start + effectiveSize),
    totalPages: Math.ceil(songs.length / effectiveSize),
  };
}

/** Creates a blank song template for the admin "add new" action. */
export function createNewDraftSong(): PhomuSong {
  return {
    id: `new-${Date.now()}`,
    title: '',
    artist: '',
    year: new Date().getFullYear(),
    country: 'DE',
    genre: 'Pop',
    difficulty: 'medium',
    mood: [],
    packs: ['Custom'],
    hints: ['', '', '', '', ''],
    lyrics: null,
    hintEvidence: ['', '', '', '', ''],
    isOneHitWonder: false,
    links: { youtube: '' },
    supportedModes: [
      'timeline',
      'hint-master',
      'vibe-check',
      'cover-confusion',
      'survivor',
    ],
    isQRCompatible: true,
  };
}
