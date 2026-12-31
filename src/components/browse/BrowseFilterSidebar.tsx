'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art/Icon';
import type {
  BrowseFilters,
  BrowseSortBy,
  BrowseSortOrder,
} from '@/components/browse/browse-filters';

interface BrowseFilterSidebarProps {
  showFilters: boolean;
  sortBy: BrowseSortBy;
  sortOrder: BrowseSortOrder;
  filters: BrowseFilters;
  showHints: boolean;
  decades: number[];
  moods: string[];
  genres: string[];
  onSortByChange: (sortBy: BrowseSortBy) => void;
  onToggleSortOrder: () => void;
  onFiltersChange: (updater: (prev: BrowseFilters) => BrowseFilters) => void;
  onToggleShowHints: () => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS = [
  { id: 'year', labelKey: 'browse.sortByYear' },
  { id: 'title', labelKey: 'browse.sortByTitle' },
  { id: 'artist', labelKey: 'browse.sortByArtist' },
] as const satisfies ReadonlyArray<{ id: BrowseSortBy; labelKey: string }>;

export function BrowseFilterSidebar({
  showFilters,
  sortBy,
  sortOrder,
  filters,
  showHints,
  decades,
  moods,
  genres,
  onSortByChange,
  onToggleSortOrder,
  onFiltersChange,
  onToggleShowHints,
  onResetFilters,
}: BrowseFilterSidebarProps) {
  const { t } = useTranslation();
  const isVisible =
    showFilters || (typeof window !== 'undefined' && window.innerWidth >= 768);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.aside
          id="browse-filters"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="browse-sidebar w-full md:w-72 shrink-0 min-h-0 space-y-10 overflow-y-auto"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-[10px] font-black opacity-30 uppercase tracking-[0.2em]">
                {t('browse.sorting')}
              </h4>
              <button
                onClick={onToggleSortOrder}
                className="text-[10px] font-black text-blue-500 hover:underline min-h-[44px] px-2"
              >
                {sortOrder === 'asc'
                  ? t('browse.sortAscending')
                  : t('browse.sortDescending')}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  onClick={() => onSortByChange(option.id)}
                  className={`flex items-center justify-between px-5 py-3 min-h-[44px] rounded-2xl text-[11px] font-black transition-all border ${
                    sortBy === option.id
                      ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-600/20'
                      : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
                  }`}
                >
                  <span>{t(option.labelKey)}</span>
                  {sortBy === option.id && <Icon name="star" size={20} />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <h4 className="text-[10px] font-black opacity-30 uppercase tracking-[0.2em] mb-4">
              {t('browse.filterOptions')}
            </h4>

            <div className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="browse-filter-decade"
                  className="text-[9px] font-black text-white/20 uppercase tracking-widest ml-1"
                >
                  {t('browse.releaseLabel')}
                </label>
                <select
                  id="browse-filter-decade"
                  value={filters.decade}
                  onChange={(e) =>
                    onFiltersChange((p) => ({ ...p, decade: e.target.value }))
                  }
                  className="w-full min-h-[44px] bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus:border-blue-500/50 appearance-none cursor-pointer"
                >
                  <option value="">{t('browse.allDecades')}</option>
                  {decades.map((d) => (
                    <option key={d} value={String(d)}>
                      {t('browse.decade', { decade: d })}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="browse-filter-mood"
                  className="text-[9px] font-black text-white/20 uppercase tracking-widest ml-1"
                >
                  {t('browse.moodLabel')}
                </label>
                <select
                  id="browse-filter-mood"
                  value={filters.mood}
                  onChange={(e) =>
                    onFiltersChange((p) => ({ ...p, mood: e.target.value }))
                  }
                  className="w-full min-h-[44px] bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus:border-blue-500/50 appearance-none cursor-pointer"
                >
                  <option value="">{t('browse.anyMood')}</option>
                  {moods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="browse-filter-genre"
                  className="text-[9px] font-black text-white/20 uppercase tracking-widest ml-1"
                >
                  {t('browse.genreLabel')}
                </label>
                <select
                  id="browse-filter-genre"
                  value={filters.genre}
                  onChange={(e) =>
                    onFiltersChange((p) => ({ ...p, genre: e.target.value }))
                  }
                  className="w-full min-h-[44px] bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus:border-blue-500/50 appearance-none cursor-pointer"
                >
                  <option value="">{t('browse.allGenres')}</option>
                  {genres.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-6 flex flex-col gap-3">
              <FilterToggle
                label={t('browse.filterQr')}
                active={filters.onlyQR}
                onClick={() =>
                  onFiltersChange((p) => ({ ...p, onlyQR: !p.onlyQR }))
                }
              />
              <FilterToggle
                label={t('browse.filterOneHit')}
                active={filters.onlyOneHitWonders}
                onClick={() =>
                  onFiltersChange((p) => ({
                    ...p,
                    onlyOneHitWonders: !p.onlyOneHitWonders,
                  }))
                }
              />
              <FilterToggle
                label={t('browse.filterLyrics')}
                active={filters.onlyWithLyrics}
                onClick={() =>
                  onFiltersChange((p) => ({
                    ...p,
                    onlyWithLyrics: !p.onlyWithLyrics,
                  }))
                }
              />
              <FilterToggle
                label={t('browse.filterHints')}
                active={showHints}
                onClick={onToggleShowHints}
              />
            </div>

            <button
              onClick={onResetFilters}
              className="w-full min-h-[44px] py-4 text-[10px] font-black text-white/20 hover:text-white transition-colors border-t border-white/5 pt-6"
            >
              {t('browse.resetFilters')}
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function FilterToggle({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-between min-h-[44px] px-5 py-3 rounded-2xl border transition-all ${
        active
          ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
          : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'
      }`}
    >
      <span className="text-[10px] font-black uppercase tracking-widest">
        {label}
      </span>
      <div
        className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
          active
            ? 'border-blue-400 bg-blue-400 text-black shadow-lg shadow-blue-400/20'
            : 'border-white/10'
        }`}
      >
        {active && <Icon name="check" size={16} />}
      </div>
    </button>
  );
}
