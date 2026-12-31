import type { PhomuSong } from '@/types/song';

// ─── Types ────────────────────────────────────────────────────────────────────

export type Edits = Record<string, Partial<PhomuSong>>;
export type SortField = 'year' | 'artist' | 'title' | 'pack';
export type SortDir = 'asc' | 'desc';
export type FilterStatus = 'all' | 'complete' | 'incomplete' | 'stub' | 'modified';

// ─── Constants ────────────────────────────────────────────────────────────────

export const STORAGE_KEY = 'phomu-review-edits';

// ─── Predicates ───────────────────────────────────────────────────────────────

/** Songs added as stubs (empty hints, no YouTube) — these are the newly imported ones. */
export function isStub(song: PhomuSong): boolean {
  return (
    (!song.links.youtube || song.links.youtube === '') &&
    song.hints.every((h) => h.trim() === '')
  );
}

export function isComplete(song: PhomuSong): boolean {
  return !!(
    song.links.youtube &&
    !song.links.youtube.startsWith('TODO') &&
    song.hints.every((h) => h.trim() !== '') &&
    song.lyrics
  );
}

export function hasYoutube(song: PhomuSong): boolean {
  return !!(
    song.links.youtube &&
    !song.links.youtube.startsWith('TODO') &&
    song.links.youtube !== ''
  );
}

export function hasHints(song: PhomuSong): boolean {
  return song.hints.every((h) => h.trim() !== '');
}

// ─── localStorage helpers ─────────────────────────────────────────────────────

export function loadEdits(): Edits {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Edits) : {};
  } catch {
    return {};
  }
}

export function saveEdits(edits: Edits): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(edits));
  } catch {
    /* ignore */
  }
}

// ─── Merge baseline + edits ───────────────────────────────────────────────────

export function mergeSong(baseline: PhomuSong, edits: Edits): PhomuSong {
  const delta = edits[baseline.id];
  if (!delta) return baseline;
  return {
    ...baseline,
    ...delta,
    links: { ...baseline.links, ...(delta.links ?? {}) },
    hints: (delta.hints as PhomuSong['hints']) ?? baseline.hints,
  };
}

// ─── Filtering, sorting & stats ───────────────────────────────────────────────

export interface ReviewFilterOptions {
  edits: Edits;
  filterPack: string;
  filterStatus: FilterStatus;
  search: string;
  sortField: SortField;
  sortDir: SortDir;
}

export function filterAndSortSongs(
  mergedSongs: PhomuSong[],
  {
    edits,
    filterPack,
    filterStatus,
    search,
    sortField,
    sortDir,
  }: ReviewFilterOptions
): PhomuSong[] {
  let list = mergedSongs;

  if (filterPack !== 'all') {
    list = list.filter((s) => s.packs.includes(filterPack));
  }

  if (filterStatus === 'complete') list = list.filter(isComplete);
  else if (filterStatus === 'incomplete')
    list = list.filter((s) => !isComplete(s));
  else if (filterStatus === 'stub') list = list.filter(isStub);
  else if (filterStatus === 'modified') list = list.filter((s) => !!edits[s.id]);

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.id.includes(q)
    );
  }

  return [...list].sort((a, b) => {
    let cmp = 0;
    if (sortField === 'year') cmp = a.year - b.year;
    else if (sortField === 'artist') cmp = a.artist.localeCompare(b.artist);
    else if (sortField === 'title') cmp = a.title.localeCompare(b.title);
    else if (sortField === 'pack')
      cmp = (a.packs[0] || '').localeCompare(b.packs[0] || '');
    return sortDir === 'asc' ? cmp : -cmp;
  });
}

export interface ReviewStats {
  total: number;
  complete: number;
  withYT: number;
  stubs: number;
  modified: number;
}

export function computeReviewStats(
  mergedSongs: PhomuSong[],
  edits: Edits
): ReviewStats {
  return {
    total: mergedSongs.length,
    complete: mergedSongs.filter(isComplete).length,
    withYT: mergedSongs.filter(hasYoutube).length,
    stubs: mergedSongs.filter(isStub).length,
    modified: Object.keys(edits).length,
  };
}

export const SORT_COLUMNS = [
  ['year', 'admin.review.columnYear'],
  ['artist', 'admin.review.columnArtist'],
  ['title', 'admin.review.columnTitle'],
  ['pack', 'admin.review.columnPack'],
] as const satisfies ReadonlyArray<readonly [SortField, string]>;

export const STATUS_FILTER_OPTIONS = [
  ['all', 'admin.review.filterAllStatus'],
  ['stub', 'admin.review.filterStub'],
  ['incomplete', 'admin.review.filterIncomplete'],
  ['complete', 'admin.review.filterComplete'],
  ['modified', 'admin.review.filterModified'],
] as const satisfies ReadonlyArray<readonly [FilterStatus, string]>;

export const LEGEND_ITEMS = [
  ['orange', 'admin.review.statusStub', 'admin.review.legendStub'],
  ['yellow', 'admin.review.statusIncomplete', 'admin.review.legendIncomplete'],
  ['green', 'admin.review.statusComplete', 'admin.review.legendComplete'],
  ['blue', 'admin.review.statusModified', 'admin.review.legendModified'],
] as const satisfies ReadonlyArray<
  readonly ['orange' | 'yellow' | 'green' | 'blue', string, string]
>;

export function buildStatCards(
  stats: ReviewStats,
  numberFormat: Intl.NumberFormat
) {
  const totalStr = numberFormat.format(stats.total);
  return [
    {
      labelKey: 'admin.review.statTotal' as const,
      value: totalStr,
      color: 'text-gray-900',
    },
    {
      labelKey: 'admin.review.statComplete' as const,
      value: `${numberFormat.format(stats.complete)} / ${totalStr}`,
      color: 'text-green-700',
    },
    {
      labelKey: 'admin.review.statYoutube' as const,
      value: `${numberFormat.format(stats.withYT)} / ${totalStr}`,
      color: 'text-blue-700',
    },
    {
      labelKey: 'admin.review.statStubs' as const,
      value: numberFormat.format(stats.stubs),
      color: 'text-orange-600',
    },
    {
      labelKey: 'admin.review.statModified' as const,
      value: numberFormat.format(stats.modified),
      color: 'text-amber-700',
    },
  ];
}

// ─── JSON export helpers ──────────────────────────────────────────────────────

export function downloadJson(data: unknown, filename: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportDeltaJson(
  mergedSongs: PhomuSong[],
  edits: Edits,
  unassignedPackLabel: string
): void {
  const changedIds = Object.keys(edits);
  const byPack: Record<string, PhomuSong[]> = {};

  mergedSongs.forEach((s) => {
    if (edits[s.id]) {
      const targetPack = s.packs[0] || unassignedPackLabel;
      if (!byPack[targetPack]) byPack[targetPack] = [];
      byPack[targetPack].push(s);
    }
  });

  const exportData = {
    meta: {
      exportType: 'delta',
      exportedAt: new Date().toISOString(),
      changedSongCount: changedIds.length,
      packs: Object.keys(byPack),
    },
    changes: Object.entries(byPack).map(([pack, songs]) => ({
      pack,
      songs,
    })),
  };

  downloadJson(exportData, `phomu-delta-${Date.now()}.json`);
}

export function exportPackJson(mergedSongs: PhomuSong[], packName: string): void {
  const songs = mergedSongs.filter((s) => s.packs.includes(packName));
  const exportData = {
    meta: {
      pack: packName,
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      songCount: songs.length,
    },
    songs,
  };
  const filename =
    packName
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '') + '-export.json';
  downloadJson(exportData, filename);
}

export function exportAllJson(mergedSongs: PhomuSong[]): void {
  const exportData = {
    meta: {
      exportType: 'full',
      exportedAt: new Date().toISOString(),
      songCount: mergedSongs.length,
    },
    songs: mergedSongs,
  };
  downloadJson(exportData, `phomu-all-songs-${Date.now()}.json`);
}
