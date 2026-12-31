import { describe, expect, it } from 'vitest';
import {
  EMPTY_SONG,
  duplicateKey,
  hasHintSpoiler,
  hasVerifiableHints,
  isSongComplete,
  type AdminSong,
} from './admin-song-model';

function makeCompleteSong(overrides: Partial<AdminSong> = {}): AdminSong {
  return {
    ...EMPTY_SONG,
    id: 'song-001',
    title: 'Purple Rain',
    artist: 'Prince',
    year: 1984,
    hints: [
      'Released in 1984',
      'Accompanied a musical drama film',
      'Recorded in Minneapolis',
      'Features a famous guitar solo',
      'Peaked at number two on the Billboard Hot 100',
    ],
    hintEvidence: [
      'https://example.com/1',
      'https://example.com/2',
      'https://example.com/3',
      'https://example.com/4',
      'https://example.com/5',
    ],
    lyrics: {
      real: ['I only wanted to see you'],
      fake: ['Fake one', 'Fake two', 'Fake three'],
    },
    links: {
      ...EMPTY_SONG.links,
      youtube: 'https://www.youtube.com/watch?v=TvnYmWpD_T8',
    },
    ...overrides,
  };
}

describe('EMPTY_SONG', () => {
  it('provides expected template defaults', () => {
    expect(EMPTY_SONG.id).toBe('');
    expect(EMPTY_SONG.hints).toHaveLength(5);
    expect(EMPTY_SONG.hintEvidence).toHaveLength(5);
    expect(EMPTY_SONG.lyrics).toBeNull();
    expect(EMPTY_SONG.supportedModes).toHaveLength(6);
    expect(EMPTY_SONG.isQRCompatible).toBe(true);
  });
});

describe('isSongComplete', () => {
  it('returns true when all required fields are present', () => {
    expect(isSongComplete(makeCompleteSong())).toBe(true);
  });

  it('returns false when id, title, or artist is missing', () => {
    expect(isSongComplete(makeCompleteSong({ id: '' }))).toBe(false);
    expect(isSongComplete(makeCompleteSong({ title: '' }))).toBe(false);
    expect(isSongComplete(makeCompleteSong({ artist: '' }))).toBe(false);
  });

  it('returns false when youtube link is missing or a TODO placeholder', () => {
    expect(
      isSongComplete(
        makeCompleteSong({ links: { ...EMPTY_SONG.links, youtube: '' } })
      )
    ).toBe(false);
    expect(
      isSongComplete(
        makeCompleteSong({
          links: { ...EMPTY_SONG.links, youtube: 'TODO: add link' },
        })
      )
    ).toBe(false);
  });

  it('returns false when lyrics is null', () => {
    expect(isSongComplete(makeCompleteSong({ lyrics: null }))).toBe(false);
  });

  it('returns false when any hint is empty or whitespace-only', () => {
    expect(
      isSongComplete(
        makeCompleteSong({ hints: ['One', 'Two', '   ', 'Four', 'Five'] })
      )
    ).toBe(false);
  });
});

describe('duplicateKey', () => {
  it('normalizes diacritics, case, parentheses, and version markers', () => {
    const a = makeCompleteSong({
      artist: 'Björk feat. Someone',
      title: 'Army of Me (Radio Mix) - Remastered',
      year: 1995,
    });
    const b = makeCompleteSong({
      artist: 'Bjork Someone',
      title: 'Army of Me',
      year: 1995,
    });
    expect(duplicateKey(a)).toBe(duplicateKey(b));
    expect(duplicateKey(a)).toBe('bjork someone::army of me::1995');
  });

  it('distinguishes songs with different years', () => {
    const orig = makeCompleteSong({ year: 1984 });
    const rerelease = makeCompleteSong({ year: 2016 });
    expect(duplicateKey(orig)).not.toBe(duplicateKey(rerelease));
  });
});

describe('hasHintSpoiler', () => {
  it('detects title or artist tokens of length >= 4 in hints', () => {
    const withTitleSpoiler = makeCompleteSong({
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      hints: ['A six-minute rhapsody suite', 'H2', 'H3', 'H4', 'H5'],
    });
    expect(hasHintSpoiler(withTitleSpoiler)).toBe(true);

    const withArtistSpoiler = makeCompleteSong({
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      hints: ['H1', 'Fronted by the queen of rock', 'H3', 'H4', 'H5'],
    });
    expect(hasHintSpoiler(withArtistSpoiler)).toBe(true);
  });

  it('ignores short tokens (< 4 chars) and returns false when hints are clean', () => {
    const clean = makeCompleteSong({
      title: 'In the Air',
      artist: 'A-ha',
      hints: [
        'Released in the eighties',
        'Famous drum fill',
        'Synth pop classic',
        'Charted worldwide',
        'Featured in a film',
      ],
    });
    expect(hasHintSpoiler(clean)).toBe(false);
  });
});

describe('hasVerifiableHints', () => {
  it('returns true when all 5 hintEvidence entries are http/https URLs', () => {
    expect(hasVerifiableHints(makeCompleteSong())).toBe(true);
  });

  it('returns false when hintEvidence is missing or has wrong length', () => {
    expect(
      hasVerifiableHints(makeCompleteSong({ hintEvidence: undefined }))
    ).toBe(false);
    expect(
      hasVerifiableHints(
        makeCompleteSong({ hintEvidence: ['https://example.com'] })
      )
    ).toBe(false);
  });

  it('returns false when any evidence entry is not an http/https URL', () => {
    expect(
      hasVerifiableHints(
        makeCompleteSong({
          hintEvidence: [
            'https://example.com/1',
            'ftp://example.com/2',
            'https://example.com/3',
            'https://example.com/4',
            'https://example.com/5',
          ],
        })
      )
    ).toBe(false);
  });
});
