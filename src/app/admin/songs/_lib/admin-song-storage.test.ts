/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SONG_STORAGE_KEY } from '@/utils/song-storage';
import { EMPTY_SONG, type AdminSong } from './admin-song-model';
import {
  clearAdminSongs,
  loadSongsFromStorage,
  saveSongsToStorage,
} from './admin-song-storage';

function makeSong(id: string): AdminSong {
  return {
    ...EMPTY_SONG,
    id,
    title: `Title ${id}`,
    artist: `Artist ${id}`,
  };
}

describe('admin-song-storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loadSongsFromStorage returns source when localStorage is empty', () => {
    const source = [makeSong('base-1')];
    expect(loadSongsFromStorage(source)).toEqual(source);
  });

  it('loadSongsFromStorage returns stored overlay when present', () => {
    const source = [makeSong('base-1')];
    const overlay = [makeSong('edit-1'), makeSong('edit-2')];
    localStorage.setItem(SONG_STORAGE_KEY, JSON.stringify(overlay));

    expect(loadSongsFromStorage(source)).toEqual(overlay);
  });

  it('loadSongsFromStorage falls back to source on corrupted JSON or storage error', () => {
    const source = [makeSong('base-1')];
    localStorage.setItem(SONG_STORAGE_KEY, '{not-valid-json');
    expect(loadSongsFromStorage(source)).toEqual(source);

    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    expect(loadSongsFromStorage(source)).toEqual(source);
  });

  it('saveSongsToStorage writes JSON to localStorage and logs on error', () => {
    const songs = [makeSong('saved-1')];
    saveSongsToStorage(songs);
    expect(localStorage.getItem(SONG_STORAGE_KEY)).toBe(JSON.stringify(songs));

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    saveSongsToStorage(songs);
    expect(errorSpy).toHaveBeenCalledWith(
      '[Admin] Konnte nicht in localStorage speichern.'
    );
  });

  it('clearAdminSongs removes the overlay key from localStorage', () => {
    localStorage.setItem(SONG_STORAGE_KEY, JSON.stringify([makeSong('x')]));
    clearAdminSongs();
    expect(localStorage.getItem(SONG_STORAGE_KEY)).toBeNull();
  });
});
