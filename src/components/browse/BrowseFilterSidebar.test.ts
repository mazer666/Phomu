/**
 * @vitest-environment jsdom
 *
 * BrowseFilterSidebar component tests.
 *
 * Verifies responsive visibility, sort option & order controls,
 * decade/mood/genre select filters, boolean toggles, and reset callback.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { TranslationKey } from '@/i18n/types';
import { DEFAULT_BROWSE_FILTERS, type BrowseFilters } from './browse-filters';
import { BrowseFilterSidebar } from './BrowseFilterSidebar';

describe('BrowseFilterSidebar', () => {
  let container: HTMLDivElement;
  let root: Root;

  const defaultFilters: BrowseFilters = DEFAULT_BROWSE_FILTERS;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderSidebar(
    overrides: Partial<Parameters<typeof BrowseFilterSidebar>[0]> = {}
  ) {
    const onSortByChange = overrides.onSortByChange ?? vi.fn();
    const onToggleSortOrder = overrides.onToggleSortOrder ?? vi.fn();
    const onFiltersChange = overrides.onFiltersChange ?? vi.fn();
    const onToggleShowHints = overrides.onToggleShowHints ?? vi.fn();
    const onResetFilters = overrides.onResetFilters ?? vi.fn();

    act(() => {
      root.render(
        createElement(BrowseFilterSidebar, {
          showFilters: true,
          sortBy: 'year',
          sortOrder: 'asc',
          filters: defaultFilters,
          showHints: false,
          decades: [1980, 1990],
          moods: ['Dance Floor', 'Heartbreak'],
          genres: ['Pop', 'Rock'],
          onSortByChange,
          onToggleSortOrder,
          onFiltersChange,
          onToggleShowHints,
          onResetFilters,
          ...overrides,
        })
      );
    });

    return {
      onSortByChange,
      onToggleSortOrder,
      onFiltersChange,
      onToggleShowHints,
      onResetFilters,
    };
  }

  it('hides sidebar on narrow screens when showFilters is false', () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 360,
    });

    renderSidebar({ showFilters: false });
    expect(container.querySelector('#browse-filters')).toBeNull();
  });

  it('renders sorting controls and invokes callbacks for sortBy and sortOrder', () => {
    const { onSortByChange, onToggleSortOrder } = renderSidebar({
      sortBy: 'year',
      sortOrder: 'asc',
    });

    const sortOrderBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === i18n.t('browse.sortAscending')
    );
    expect(sortOrderBtn).toBeDefined();

    act(() => {
      sortOrderBtn?.click();
    });
    expect(onToggleSortOrder).toHaveBeenCalledTimes(1);

    const titleBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('browse.sortByTitle'))
    );
    const artistBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('browse.sortByArtist'))
    );

    act(() => {
      titleBtn?.click();
      artistBtn?.click();
    });
    expect(onSortByChange).toHaveBeenNthCalledWith(1, 'title');
    expect(onSortByChange).toHaveBeenNthCalledWith(2, 'artist');

    renderSidebar({ sortOrder: 'desc' });
    expect(container.textContent).toContain(i18n.t('browse.sortDescending'));
  });

  it('updates decade, mood, and genre filters via select elements', () => {
    let latestFilters = { ...defaultFilters };
    const onFiltersChange = vi.fn(
      (updater: (prev: BrowseFilters) => BrowseFilters) => {
        latestFilters = updater(latestFilters);
      }
    );
    renderSidebar({ onFiltersChange });

    const selects = Array.from(container.querySelectorAll('select'));
    expect(selects).toHaveLength(3);

    const triggerChange = (select: HTMLSelectElement, value: string) => {
      const descriptor = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        'value'
      );
      descriptor?.set?.call(select, value);
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };

    act(() => {
      triggerChange(selects[0], '1980');
      triggerChange(selects[1], 'Dance Floor');
      triggerChange(selects[2], 'Rock');
    });

    expect(onFiltersChange).toHaveBeenCalledTimes(3);
    expect(latestFilters).toEqual({
      ...defaultFilters,
      decade: '1980',
      mood: 'Dance Floor',
      genre: 'Rock',
    });
  });

  it('toggles boolean filters, hints visibility, and resets filters', () => {
    let latestFilters = { ...defaultFilters, onlyQR: true };
    const onFiltersChange = vi.fn(
      (updater: (prev: BrowseFilters) => BrowseFilters) => {
        latestFilters = updater(latestFilters);
      }
    );
    const { onToggleShowHints, onResetFilters } = renderSidebar({
      filters: latestFilters,
      showHints: true,
      onFiltersChange,
    });

    const findBtn = (labelKey: TranslationKey) =>
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(i18n.t(labelKey))
      );

    act(() => {
      findBtn('browse.filterQr')?.click();
      findBtn('browse.filterOneHit')?.click();
      findBtn('browse.filterLyrics')?.click();
      findBtn('browse.filterHints')?.click();
      findBtn('browse.resetFilters')?.click();
    });

    expect(onFiltersChange).toHaveBeenCalledTimes(3);
    expect(latestFilters.onlyQR).toBe(false);
    expect(latestFilters.onlyOneHitWonders).toBe(true);
    expect(latestFilters.onlyWithLyrics).toBe(true);
    expect(onToggleShowHints).toHaveBeenCalledTimes(1);
    expect(onResetFilters).toHaveBeenCalledTimes(1);
  });
});
