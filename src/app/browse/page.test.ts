/**
 * @vitest-environment jsdom
 *
 * BrowsePage unit tests.
 *
 * Verifies catalogue loading & localStorage override, search/filter reset,
 * pagination & page-size switching, quick-play navigation, and admin-mode
 * local song creation/editing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { PhomuSong } from '@/types/song';
import {
  DEFAULT_BROWSE_FILTERS,
  readStoredSongs,
} from '@/components/browse/browse-filters';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
    replace: vi.fn(),
  },
  startQuickGame: vi.fn(),
  records: [] as PhomuSong[],
  sidebarProps: null as null | {
    onResetFilters: () => void;
    onToggleShowHints: () => void;
  },
  paginationProps: null as null | {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [k: string]: unknown;
    }) =>
      createElement(
        'div',
        { className: rest.className as string | undefined },
        children
      ),
    span: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [k: string]: unknown;
    }) =>
      createElement(
        'span',
        { className: rest.className as string | undefined },
        children
      ),
    button: ({
      children,
      onClick,
      className,
    }: {
      children?: ReactNode;
      onClick?: () => void;
      className?: string;
    }) => createElement('button', { onClick, className }, children),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));

vi.mock('@/stores/game-store', () => ({
  useGameStore: (
    selector?: (s: {
      startQuickGame: typeof mockState.startQuickGame;
    }) => unknown
  ) => {
    const state = { startQuickGame: mockState.startQuickGame };
    return selector ? selector(state) : state;
  },
}));

vi.mock('@/hooks/useCatalogueRecords', () => ({
  useCatalogueRecords: () => ({ records: mockState.records }),
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/components/browse/BrowseFilterSidebar', () => ({
  BrowseFilterSidebar: (props: NonNullable<typeof mockState.sidebarProps>) => {
    mockState.sidebarProps = props;
    return createElement('aside', { 'data-testid': 'filter-sidebar' });
  },
}));

vi.mock('@/components/browse/BrowsePagination', () => ({
  BrowsePagination: (props: NonNullable<typeof mockState.paginationProps>) => {
    mockState.paginationProps = props;
    return createElement('div', {
      'data-testid': 'pagination',
      'data-page': String(props.currentPage),
      'data-total-pages': String(props.totalPages),
    });
  },
}));

vi.mock('@/components/browse/SongCard', () => ({
  SongCard: ({
    song,
    isAdmin,
    onEdit,
    onPlay,
  }: {
    song: PhomuSong;
    isAdmin: boolean;
    onEdit: (s: PhomuSong) => void;
    onPlay: (s: PhomuSong) => void;
  }) =>
    createElement(
      'div',
      { 'data-testid': `song-card-${song.id}` },
      createElement('span', null, song.title),
      createElement(
        'button',
        { 'data-action': `play-${song.id}`, onClick: () => onPlay(song) },
        'Play'
      ),
      isAdmin
        ? createElement(
            'button',
            { 'data-action': `edit-${song.id}`, onClick: () => onEdit(song) },
            'Edit'
          )
        : null
    ),
}));

vi.mock('@/components/admin/SongEditor', () => ({
  SongEditor: ({
    song,
    onSave,
    onCancel,
  }: {
    song: PhomuSong;
    onSave: (s: PhomuSong) => void;
    onCancel: () => void;
  }) =>
    createElement(
      'div',
      { 'data-testid': 'song-editor' },
      createElement(
        'button',
        {
          'data-action': 'save-song',
          onClick: () => onSave({ ...song, title: 'Updated Song Title' }),
        },
        'Save'
      ),
      createElement(
        'button',
        { 'data-action': 'cancel-song', onClick: onCancel },
        'Cancel'
      )
    ),
}));

import BrowsePage from './page';

function makeSong(index: number): PhomuSong {
  return {
    id: `song-${index}`,
    title: `Track ${index}`,
    artist: `Artist ${index}`,
    year: 1990 + (index % 30),
    country: 'US',
    genre: 'Rock',
    difficulty: 'medium',
    mood: ['Neon Night'],
    packs: ['all'],
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: null,
    isOneHitWonder: false,
    supportedModes: ['guess-title'],
    isQRCompatible: true,
    links: { youtube: `https://www.youtube.com/watch?v=yt${index}` },
  };
}

describe('BrowsePage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    localStorage.clear();

    mockState.router.push.mockClear();
    mockState.startQuickGame.mockClear();
    mockState.records = Array.from({ length: 30 }, (_, i) => makeSong(i + 1));

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  function findButton(label: string) {
    return Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label)
    );
  }

  it('paginates 30 records across 2 pages and supports switching pageSize to all', async () => {
    await act(async () => {
      root.render(createElement(BrowsePage));
    });

    expect(
      container.querySelectorAll('[data-testid^="song-card-"]')
    ).toHaveLength(24);
    expect(
      container
        .querySelector('[data-testid="pagination"]')
        ?.getAttribute('data-total-pages')
    ).toBe('2');

    await act(async () => {
      mockState.paginationProps?.onPageChange(2);
    });
    expect(
      container.querySelectorAll('[data-testid^="song-card-"]')
    ).toHaveLength(6);

    const allBtn = findButton(i18n.t('common.all'));
    expect(allBtn).toBeDefined();
    await act(async () => {
      allBtn?.click();
    });
    expect(
      container.querySelectorAll('[data-testid^="song-card-"]')
    ).toHaveLength(30);
    expect(container.querySelector('[data-testid="pagination"]')).toBeNull();
  });

  it('filters songs by search query and resets filters', async () => {
    await act(async () => {
      root.render(createElement(BrowsePage));
    });

    const searchInput = container.querySelector(
      'input[type="search"]'
    ) as HTMLInputElement;
    expect(searchInput).not.toBeNull();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      )?.set;
      setter?.call(searchInput, 'Track 17');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      searchInput.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(
      container.querySelectorAll('[data-testid^="song-card-"]')
    ).toHaveLength(1);
    expect(
      container.querySelector('[data-testid="song-card-song-17"]')
    ).not.toBeNull();

    await act(async () => {
      mockState.sidebarProps?.onResetFilters();
    });
    expect(DEFAULT_BROWSE_FILTERS.search).toBe('');
    expect(
      container.querySelectorAll('[data-testid^="song-card-"]')
    ).toHaveLength(24);
  });

  it('starts quick game on play and navigates to /lobby on lobby button click', async () => {
    await act(async () => {
      root.render(createElement(BrowsePage));
    });

    const playBtn = container.querySelector(
      '[data-action="play-song-29"]'
    ) as HTMLButtonElement;
    expect(playBtn).not.toBeNull();

    await act(async () => {
      playBtn.click();
    });
    expect(mockState.startQuickGame).toHaveBeenCalledWith('song-29');
    expect(mockState.router.push).toHaveBeenCalledWith('/game');

    const lobbyBtn = findButton(i18n.t('browse.lobbyButton'));
    await act(async () => {
      lobbyBtn?.click();
    });
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby');
  });

  it('toggles admin mode and persists edited songs to localStorage', async () => {
    await act(async () => {
      root.render(createElement(BrowsePage));
    });

    const adminToggle = findButton(i18n.t('browse.adminOff'));
    expect(adminToggle).toBeDefined();

    await act(async () => {
      adminToggle?.click();
    });
    expect(container.textContent).toContain(i18n.t('browse.adminBadge'));

    const editBtn = container.querySelector(
      '[data-action="edit-song-29"]'
    ) as HTMLButtonElement;
    expect(editBtn).not.toBeNull();
    await act(async () => {
      editBtn.click();
    });
    expect(
      container.querySelector('[data-testid="song-editor"]')
    ).not.toBeNull();

    const saveBtn = container.querySelector(
      '[data-action="save-song"]'
    ) as HTMLButtonElement;
    await act(async () => {
      saveBtn.click();
    });

    expect(container.querySelector('[data-testid="song-editor"]')).toBeNull();
    const stored = readStoredSongs();
    expect(stored?.find((s) => s.id === 'song-29')?.title).toBe(
      'Updated Song Title'
    );
  });
});
