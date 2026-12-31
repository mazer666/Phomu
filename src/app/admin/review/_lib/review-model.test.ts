/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhomuSong } from '@/types/song';
import {
  STORAGE_KEY,
  buildStatCards,
  computeReviewStats,
  downloadJson,
  exportAllJson,
  exportDeltaJson,
  exportPackJson,
  filterAndSortSongs,
  hasHints,
  hasYoutube,
  isComplete,
  isStub,
  loadEdits,
  mergeSong,
  saveEdits,
  type Edits,
} from './review-model';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Neon Lights',
    artist: 'The Synths',
    year: 1984,
    country: 'US',
    genre: 'Synthpop',
    difficulty: 'medium',
    mood: ['Neon Night'],
    packs: ['80s Hits'],
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: {
      real: ['Neon lights'],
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

describe('review-model', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('predicates', () => {
    it('detects stubs, complete songs, youtube links, and hints', () => {
      const complete = makeSong();
      expect(isComplete(complete)).toBe(true);
      expect(isStub(complete)).toBe(false);
      expect(hasYoutube(complete)).toBe(true);
      expect(hasHints(complete)).toBe(true);

      const stub = makeSong({
        links: { youtube: '' },
        hints: ['', ' ', '', '', ''],
        lyrics: null,
      });
      expect(isStub(stub)).toBe(true);
      expect(isComplete(stub)).toBe(false);
      expect(hasYoutube(stub)).toBe(false);
      expect(hasHints(stub)).toBe(false);

      const todoSong = makeSong({ links: { youtube: 'TODO: find' } });
      expect(hasYoutube(todoSong)).toBe(false);
      expect(isComplete(todoSong)).toBe(false);
    });
  });

  describe('localStorage helpers', () => {
    it('saves and loads edits and handles malformed storage safely', () => {
      expect(loadEdits()).toEqual({});

      const edits: Edits = { 'song-1': { title: 'Updated Title' } };
      saveEdits(edits);
      expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(edits));
      expect(loadEdits()).toEqual(edits);

      localStorage.setItem(STORAGE_KEY, '{bad json');
      expect(loadEdits()).toEqual({});
    });
  });

  describe('mergeSong', () => {
    it('returns baseline when unedited and deep-merges links and hints when edited', () => {
      const baseline = makeSong({
        links: { youtube: 'dQw4w9WgXcQ', spotify: 'spotify:track:abc' },
      });
      expect(mergeSong(baseline, {})).toBe(baseline);

      const merged = mergeSong(baseline, {
        'song-1': {
          title: 'Edited',
          links: { youtube: 'oHg5SJYRHA0' },
          hints: ['a', 'b', 'c', 'd', 'e'],
        },
      });
      expect(merged.title).toBe('Edited');
      expect(merged.links).toEqual({
        youtube: 'oHg5SJYRHA0',
        spotify: 'spotify:track:abc',
      });
      expect(merged.hints).toEqual(['a', 'b', 'c', 'd', 'e']);
    });
  });

  describe('filterAndSortSongs, computeReviewStats, and buildStatCards', () => {
    const s1 = makeSong({
      id: 'id-1',
      title: 'Beta',
      artist: 'Zed',
      year: 1990,
      packs: ['Pack B'],
    });
    const s2 = makeSong({
      id: 'id-2',
      title: 'Alpha',
      artist: 'Amy',
      year: 1980,
      packs: ['Pack A'],
      links: { youtube: '' },
      hints: ['', '', '', '', ''],
      lyrics: null,
    });
    const s3 = makeSong({
      id: 'id-3',
      title: 'Gamma',
      artist: 'Mike',
      year: 2000,
      packs: ['Pack A'],
      lyrics: null,
    });
    const list = [s1, s2, s3];
    const edits: Edits = { 'id-3': { title: 'Gamma' } };

    it('filters by pack, status, and search query', () => {
      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'Pack A',
          filterStatus: 'all',
          search: '',
          sortField: 'year',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-2', 'id-3']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'complete',
          search: '',
          sortField: 'year',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-1']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'incomplete',
          search: '',
          sortField: 'year',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-2', 'id-3']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'stub',
          search: '',
          sortField: 'year',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-2']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'modified',
          search: '',
          sortField: 'year',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-3']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'all',
          search: 'id-2',
          sortField: 'year',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-2']);
    });

    it('sorts by year, artist, title, and pack in asc and desc order', () => {
      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'all',
          search: '',
          sortField: 'year',
          sortDir: 'desc',
        }).map((s) => s.id)
      ).toEqual(['id-3', 'id-1', 'id-2']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'all',
          search: '',
          sortField: 'artist',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-2', 'id-3', 'id-1']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'all',
          search: '',
          sortField: 'title',
          sortDir: 'asc',
        }).map((s) => s.id)
      ).toEqual(['id-2', 'id-1', 'id-3']);

      expect(
        filterAndSortSongs(list, {
          edits,
          filterPack: 'all',
          filterStatus: 'all',
          search: '',
          sortField: 'pack',
          sortDir: 'desc',
        }).map((s) => s.id)
      ).toEqual(['id-1', 'id-2', 'id-3']);
    });

    it('computes review stats and builds formatted stat cards', () => {
      const stats = computeReviewStats(list, edits);
      expect(stats).toEqual({
        total: 3,
        complete: 1,
        withYT: 2,
        stubs: 1,
        modified: 1,
      });

      const cards = buildStatCards(stats, new Intl.NumberFormat('en-US'));
      expect(cards).toHaveLength(5);
      expect(cards[0]).toMatchObject({
        labelKey: 'admin.review.statTotal',
        value: '3',
      });
      expect(cards[1]).toMatchObject({
        labelKey: 'admin.review.statComplete',
        value: '1 / 3',
      });
      expect(cards[2]).toMatchObject({
        labelKey: 'admin.review.statYoutube',
        value: '2 / 3',
      });
    });
  });

  describe('JSON export helpers', () => {
    it('triggers download with blob URL and revokes it', () => {
      const createObjectURL = vi.fn(() => 'blob:test-url');
      const revokeObjectURL = vi.fn();
      vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
      const clickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      downloadJson({ ok: true }, 'test.json');
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');

      exportDeltaJson(
        [makeSong({ id: 'a', packs: [] }), makeSong({ id: 'b' })],
        { a: { title: 'Changed' } },
        'Unassigned'
      );
      exportPackJson([makeSong({ packs: ['80s Hits!'] })], '80s Hits!');
      exportAllJson([makeSong()]);

      expect(clickSpy).toHaveBeenCalledTimes(4);
      vi.unstubAllGlobals();
    });
  });
});
