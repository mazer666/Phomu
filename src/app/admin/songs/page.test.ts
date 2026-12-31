/**
 * @vitest-environment jsdom
 *
 * AdminSongsPage unit tests.
 *
 * Verifies catalogue loading, stat cards, song selection/creation, validation
 * error banners (duplicate, hint spoiler, unverifiable hints) + dismissal,
 * JSON export, and inline reset confirmation (open, cancel, confirm).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { AdminSong } from '@/app/admin/songs/_lib/admin-song-model';
import { SONG_STORAGE_KEY } from '@/utils/song-storage';

const mockState = vi.hoisted(() => ({
  records: [] as AdminSong[],
  listProps: null as null | {
    songs: AdminSong[];
    selectedId: string | null;
    onSelect: (id: string) => void;
  },
  editorProps: null as null | {
    song: AdminSong | null;
    onSave: (updated: AdminSong) => void;
    onCancel: () => void;
    onCreate: (draft: AdminSong) => void;
  },
}));

vi.mock('@/hooks/useCatalogueRecords', () => ({
  useCatalogueRecords: () => ({ records: mockState.records }),
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/app/admin/songs/_components/song-list', () => ({
  SongList: (props: NonNullable<typeof mockState.listProps>) => {
    mockState.listProps = props;
    return createElement('div', {
      'data-testid': 'song-list',
      'data-count': String(props.songs.length),
      'data-selected': props.selectedId ?? '',
    });
  },
}));

vi.mock('@/app/admin/songs/_components/song-editor-panel', () => ({
  SongEditorPanel: (props: NonNullable<typeof mockState.editorProps>) => {
    mockState.editorProps = props;
    return createElement('div', {
      'data-testid': 'song-editor',
      'data-selected': props.song?.id ?? '',
    });
  },
}));

import AdminSongsPage from './page';

function makeSong(overrides: Partial<AdminSong> = {}): AdminSong {
  return {
    id: 'song-1',
    title: 'Neon Sky',
    artist: 'The Testers',
    year: 1998,
    country: 'US',
    genre: 'Pop',
    difficulty: 'medium',
    mood: [],
    packs: ['Global Hits 1950-2026'],
    supportedModes: ['timeline'],
    hints: [
      'Released in the late nineties',
      'Recorded in Los Angeles',
      'Features a prominent synth riff',
      'Peaked at number four on the charts',
      'Won a music video award',
    ],
    hintEvidence: [
      'https://example.com/1',
      'https://example.com/2',
      'https://example.com/3',
      'https://example.com/4',
      'https://example.com/5',
    ],
    lyrics: { real: ['Dancing under lights'], fake: ['Walking in rain'] },
    isOneHitWonder: false,
    isQRCompatible: true,
    links: { youtube: 'https://youtube.com/watch?v=valid123' },
    ...overrides,
  };
}

describe('AdminSongsPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    localStorage.clear();
    vi.useFakeTimers();

    mockState.records = [
      makeSong({
        id: 's1',
        title: 'First Song',
        artist: 'Artist A',
        year: 1990,
      }),
      makeSong({
        id: 's2',
        title: 'Second Song',
        artist: 'Artist B',
        year: 2001,
        lyrics: null,
        links: { youtube: '' },
      }),
    ];
    mockState.listProps = null;
    mockState.editorProps = null;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  function renderPage() {
    act(() => {
      root.render(createElement(AdminSongsPage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes(label)
    );
  }

  it('loads catalogue records, renders stats, and toggles song selection', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toContain(
      i18n.t('admin.songs.title')
    );
    expect(mockState.listProps?.songs).toHaveLength(2);
    expect(container.textContent).toContain('1 / 2');

    act(() => {
      mockState.listProps?.onSelect('s1');
    });
    expect(mockState.editorProps?.song?.id).toBe('s1');

    // Second click on same song deselects it
    act(() => {
      mockState.listProps?.onSelect('s1');
    });
    expect(mockState.editorProps?.song).toBeNull();
  });

  it('creates a draft song and saves valid edits to localStorage', () => {
    renderPage();

    const draft = makeSong({
      id: 'draft-1',
      title: 'Fresh Draft',
      artist: 'New Band',
      year: 2022,
    });

    act(() => {
      mockState.editorProps?.onCreate(draft);
    });
    expect(mockState.editorProps?.song?.id).toBe('draft-1');

    act(() => {
      mockState.editorProps?.onSave({ ...draft, title: 'Updated Draft' });
    });

    expect(container.textContent).toContain(
      i18n.t('admin.songs.savedMessage', { title: 'Updated Draft' })
    );
    const stored = JSON.parse(localStorage.getItem(SONG_STORAGE_KEY) || '[]');
    expect(stored).toHaveLength(3);

    act(() => {
      mockState.editorProps?.onCancel();
    });
    expect(mockState.editorProps?.song).toBeNull();

    act(() => {
      vi.advanceTimersByTime(3500);
    });
  });

  it('shows and dismisses validation error banners for duplicate, spoiler, and unverifiable hints', () => {
    renderPage();

    // 1. Duplicate song (same artist + title + year as s1)
    act(() => {
      mockState.editorProps?.onSave(
        makeSong({
          id: 'new-dup',
          title: 'First Song',
          artist: 'Artist A',
          year: 1990,
        })
      );
    });
    let alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(
      i18n.t('admin.songs.duplicateAlert', {
        artist: 'Artist A',
        title: 'First Song',
        year: 1990,
      })
    );

    // Dismiss banner
    act(() => {
      alert?.querySelector('button')?.click();
    });
    expect(container.querySelector('[role="alert"]')).toBeNull();

    // 2. Hint spoiler (hint contains song title)
    act(() => {
      mockState.editorProps?.onSave(
        makeSong({
          id: 's1',
          title: 'First Song',
          artist: 'Artist A',
          year: 1990,
          hints: ['First Song was a huge hit', 'H2', 'H3', 'H4', 'H5'],
        })
      );
    });
    alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(i18n.t('admin.songs.spoilerBlocked'));

    // 3. Unverifiable hints (empty hintEvidence)
    act(() => {
      mockState.editorProps?.onSave(
        makeSong({
          id: 's1',
          title: 'First Song',
          artist: 'Artist A',
          year: 1990,
          hintEvidence: ['', '', '', '', ''],
        })
      );
    });
    alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(i18n.t('admin.songs.evidenceBlocked'));
  });

  it('exports songs as JSON download', () => {
    renderPage();

    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      act(() => {
        findButton(i18n.t('admin.songs.exportButton'))?.click();
      });
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    } finally {
      clickSpy.mockRestore();
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('handles inline reset confirmation (cancel keeps state, confirm clears storage and errors)', () => {
    localStorage.setItem(
      SONG_STORAGE_KEY,
      JSON.stringify([makeSong({ id: 'custom-1', title: 'Custom' })])
    );
    renderPage();
    expect(mockState.listProps?.songs).toHaveLength(1);

    // Open inline reset confirmation and cancel
    act(() => {
      findButton(i18n.t('admin.songs.resetButton'))?.click();
    });
    expect(container.textContent).toContain(i18n.t('admin.songs.resetConfirm'));

    act(() => {
      findButton(i18n.t('common.cancel'))?.click();
    });
    expect(container.textContent).not.toContain(
      i18n.t('admin.songs.resetConfirm')
    );
    expect(mockState.listProps?.songs).toHaveLength(1);

    // Open inline reset confirmation and confirm
    act(() => {
      findButton(i18n.t('admin.songs.resetButton'))?.click();
    });
    act(() => {
      findButton(i18n.t('common.confirm'))?.click();
    });

    expect(localStorage.getItem(SONG_STORAGE_KEY)).toBeNull();
    expect(mockState.listProps?.songs).toHaveLength(2);
    expect(mockState.editorProps?.song).toBeNull();
  });
});
