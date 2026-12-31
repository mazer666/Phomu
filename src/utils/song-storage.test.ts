import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearStoredSongs,
  readStoredSongs,
  SONG_STORAGE_KEY,
  writeStoredSongs,
} from '@/utils/song-storage';
import type { PhomuSong } from '@/types/song';

function makeSong(id: string): PhomuSong {
  return {
    id,
    title: 'Test Title',
    artist: 'Test Artist',
    year: 1995,
    genre: 'Rock',
    country: 'US',
    difficulty: 'medium',
    links: { youtube: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' },
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: { real: ['Real line'], fake: ['Fake 1', 'Fake 2'] },
    mood: ['energetic'],
    isOneHitWonder: false,
    packs: ['rock'],
    supportedModes: ['timeline'],
    isQRCompatible: true,
  };
}

describe('song-storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('returns null when nothing is stored', () => {
    expect(readStoredSongs()).toBeNull();
  });

  it('writes and reads back stored songs', () => {
    const songs = [makeSong('s1'), makeSong('s2')];
    writeStoredSongs(songs);

    expect(localStorage.getItem(SONG_STORAGE_KEY)).not.toBeNull();
    expect(readStoredSongs()).toEqual(songs);
  });

  it('returns null when stored JSON is corrupted or not an array', () => {
    localStorage.setItem(SONG_STORAGE_KEY, '{not-valid-json');
    expect(readStoredSongs()).toBeNull();

    localStorage.setItem(
      SONG_STORAGE_KEY,
      JSON.stringify({ notAnArray: true })
    );
    expect(readStoredSongs()).toBeNull();
  });

  it('clears stored songs', () => {
    writeStoredSongs([makeSong('s1')]);
    expect(readStoredSongs()).toHaveLength(1);

    clearStoredSongs();
    expect(readStoredSongs()).toBeNull();
  });

  it('swallows localStorage errors gracefully on read, write, and clear', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage disabled');
      },
      setItem: () => {
        throw new Error('quota exceeded');
      },
      removeItem: () => {
        throw new Error('storage disabled');
      },
      clear: () => {},
      key: () => null,
      length: 0,
    });

    expect(readStoredSongs()).toBeNull();
    expect(() => writeStoredSongs([makeSong('s1')])).not.toThrow();
    expect(() => clearStoredSongs()).not.toThrow();
    expect(errorSpy).toHaveBeenCalledTimes(2);
  });
});
