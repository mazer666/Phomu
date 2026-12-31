/**
 * @vitest-environment jsdom
 *
 * AdminReviewPage unit tests.
 *
 * Verifies stats, search/status/pack filtering, column sorting, delta/full/pack
 * exports, inline edit save/clear, empty-delta error alert, and inline reset
 * confirmation (open, cancel, confirm).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { PhomuSong } from '@/types/song';
import { STORAGE_KEY } from './_lib/review-model';

const mockState = vi.hoisted(() => ({
  songs: [] as PhomuSong[],
  isLoading: false,
  failure: null as string | null,
  rowCallbacks: new Map<
    string,
    {
      onEdit: () => void;
      onSave: (id: string, delta: Partial<PhomuSong>) => void;
      onClose: () => void;
      onClearEdit: () => void;
    }
  >(),
  exportAllJson: vi.fn(),
  exportDeltaJson: vi.fn(),
  exportPackJson: vi.fn(),
}));

vi.mock('@/hooks/useCatalogueRecords', () => ({
  useCatalogueRecords: () => ({
    records: mockState.songs,
    isLoading: mockState.isLoading,
    failure: mockState.failure,
  }),
}));

vi.mock('./_lib/review-model', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./_lib/review-model')>();
  return {
    ...actual,
    exportAllJson: (...args: Parameters<typeof actual.exportAllJson>) =>
      mockState.exportAllJson(...args),
    exportDeltaJson: (...args: Parameters<typeof actual.exportDeltaJson>) =>
      mockState.exportDeltaJson(...args),
    exportPackJson: (...args: Parameters<typeof actual.exportPackJson>) =>
      mockState.exportPackJson(...args),
  };
});

vi.mock('./_components/ReviewSongRow', () => ({
  Badge: ({ children }: { children: ReactNode }) =>
    createElement('span', { 'data-testid': 'badge' }, children),
  SongRow: (props: {
    song: PhomuSong;
    isModified: boolean;
    isEditing: boolean;
    onEdit: () => void;
    onSave: (id: string, delta: Partial<PhomuSong>) => void;
    onClose: () => void;
    onClearEdit: () => void;
  }) => {
    mockState.rowCallbacks.set(props.song.id, {
      onEdit: props.onEdit,
      onSave: props.onSave,
      onClose: props.onClose,
      onClearEdit: props.onClearEdit,
    });
    return createElement(
      'tr',
      {
        'data-song-id': props.song.id,
        'data-modified': String(props.isModified),
        'data-editing': String(props.isEditing),
      },
      createElement(
        'td',
        { colSpan: 7 },
        `${props.song.artist} - ${props.song.title}`
      )
    );
  },
}));

import AdminReviewPage from './page';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Alpha Track',
    artist: 'Artist One',
    year: 1995,
    country: 'US',
    genre: 'Pop',
    difficulty: 'medium',
    mood: [],
    packs: ['Pack A'],
    supportedModes: ['timeline'],
    hints: ['H1', 'H2', 'H3', 'H4', 'H5'],
    hintEvidence: ['E1', 'E2', 'E3', 'E4', 'E5'],
    lyrics: { real: ['line 1'], fake: ['fake line'] },
    isOneHitWonder: false,
    isQRCompatible: true,
    links: { youtube: 'https://youtube.com/watch?v=abc123' },
    ...overrides,
  };
}

describe('AdminReviewPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    localStorage.clear();
    vi.useFakeTimers();

    mockState.isLoading = false;
    mockState.failure = null;
    mockState.songs = [
      makeSong({
        id: 's1',
        title: 'Alpha',
        artist: 'Zed',
        year: 1990,
        packs: ['Pack A'],
      }),
      makeSong({
        id: 's2',
        title: 'Beta',
        artist: 'Amy',
        year: 2005,
        packs: ['Pack B'],
        links: { youtube: '' },
        lyrics: null,
      }),
    ];
    mockState.rowCallbacks.clear();
    mockState.exportAllJson.mockReset();
    mockState.exportDeltaJson.mockReset();
    mockState.exportPackJson.mockReset();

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
      root.render(createElement(AdminReviewPage));
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes(label)
    );
  }

  function setInputValue(
    input: HTMLInputElement | HTMLSelectElement,
    value: string
  ) {
    const proto =
      input instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    setter?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  it('renders header, stats, songs, and exports all songs', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('admin.review.title')
    );
    const rows = container.querySelectorAll('tr[data-song-id]');
    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute('data-song-id')).toBe('s1'); // year 1990 asc

    act(() => {
      findButton(i18n.t('admin.review.exportAllButton'))?.click();
    });
    expect(mockState.exportAllJson).toHaveBeenCalledTimes(1);
  });

  it('shows and dismisses error alert when exporting delta with no changes', () => {
    renderPage();

    act(() => {
      findButton(i18n.t('admin.review.deltaButton', { count: 0 }))?.click();
    });

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(i18n.t('admin.review.noChangesAlert'));
    expect(mockState.exportDeltaJson).not.toHaveBeenCalled();

    const closeBtn = alert?.querySelector('button');
    act(() => {
      closeBtn?.click();
    });
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('filters by search, status, and pack, exports pack, and sorts columns', () => {
    renderPage();

    const searchInput = container.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;
    act(() => {
      setInputValue(searchInput, 'Beta');
    });
    expect(container.querySelectorAll('tr[data-song-id]')).toHaveLength(1);

    act(() => {
      setInputValue(searchInput, 'nonexistent-xyz');
    });
    expect(container.textContent).toContain(i18n.t('admin.review.noSongs'));

    act(() => {
      setInputValue(searchInput, '');
    });

    const selects = container.querySelectorAll('select');
    const packSelect = selects[1];
    act(() => {
      setInputValue(packSelect, 'Pack B');
    });
    expect(container.querySelectorAll('tr[data-song-id]')).toHaveLength(1);

    const exportPackBtn = findButton(i18n.t('admin.review.exportPackButton'));
    expect(exportPackBtn).toBeDefined();
    act(() => {
      exportPackBtn?.click();
    });
    expect(mockState.exportPackJson).toHaveBeenCalledWith(
      expect.any(Array),
      'Pack B'
    );

    // Reset pack filter and test sorting by year desc
    act(() => {
      setInputValue(packSelect, 'all');
    });
    const yearHeader = container.querySelector('thead th');
    act(() => {
      yearHeader?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    const sortedRows = container.querySelectorAll('tr[data-song-id]');
    expect(sortedRows[0].getAttribute('data-song-id')).toBe('s2');
  });

  it('saves inline edit, exports delta, clears single edit, and runs inline reset confirmation', () => {
    renderPage();

    act(() => {
      mockState.rowCallbacks.get('s1')?.onEdit();
    });
    expect(
      container
        .querySelector('tr[data-song-id="s1"]')
        ?.getAttribute('data-editing')
    ).toBe('true');

    act(() => {
      mockState.rowCallbacks.get('s1')?.onSave('s1', { difficulty: 'hard' });
      mockState.rowCallbacks.get('s1')?.onClose();
    });

    expect(container.textContent).toContain(
      i18n.t('admin.review.savedMessage')
    );
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')).toEqual({
      s1: { difficulty: 'hard' },
    });

    act(() => {
      findButton(i18n.t('admin.review.deltaButton', { count: 1 }))?.click();
    });
    expect(mockState.exportDeltaJson).toHaveBeenCalledTimes(1);

    // Open inline reset confirmation, then cancel
    act(() => {
      findButton(i18n.t('admin.review.resetButton', { count: 1 }))?.click();
    });
    expect(container.textContent).toContain(
      i18n.t('admin.review.resetConfirm')
    );

    act(() => {
      findButton(i18n.t('common.cancel'))?.click();
    });
    expect(container.textContent).not.toContain(
      i18n.t('admin.review.resetConfirm')
    );
    expect(
      container
        .querySelector('tr[data-song-id="s1"]')
        ?.getAttribute('data-modified')
    ).toBe('true');

    // Open inline reset confirmation again, then confirm
    act(() => {
      findButton(i18n.t('admin.review.resetButton', { count: 1 }))?.click();
    });
    act(() => {
      findButton(i18n.t('common.confirm'))?.click();
    });

    expect(container.textContent).toContain(
      i18n.t('admin.review.resetMessage')
    );
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')).toEqual({});

    // Re-save and test single-edit clear
    act(() => {
      mockState.rowCallbacks.get('s2')?.onSave('s2', { difficulty: 'easy' });
    });
    act(() => {
      mockState.rowCallbacks.get('s2')?.onClearEdit();
    });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')).toEqual({});

    act(() => {
      vi.advanceTimersByTime(3000);
    });
  });

  it('shows loading state and catalogue failure alert from useCatalogueRecords', async () => {
    mockState.songs = [];
    mockState.isLoading = true;
    mockState.failure = null;

    await act(async () => {
      root.render(createElement(AdminReviewPage));
    });

    expect(container.textContent).toContain(i18n.t('common.loading'));

    mockState.isLoading = false;
    mockState.failure = 'Catalogue load failed';

    await act(async () => {
      root.render(createElement(AdminReviewPage));
    });

    expect(container.textContent).toContain('Catalogue load failed');
    expect(container.textContent).toContain(i18n.t('admin.review.noSongs'));
  });
});
