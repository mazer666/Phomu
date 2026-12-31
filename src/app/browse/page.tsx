'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { PhomuSong } from '@/types/song';
import { SongCard } from '@/components/browse/SongCard';
import { SongEditor } from '@/components/admin/SongEditor';
import { useGameStore } from '@/stores/game-store';
import { useCatalogueRecords } from '@/hooks/useCatalogueRecords';
import { Icon } from '@/components/art/Icon';
import { BrowseFilterSidebar } from '@/components/browse/BrowseFilterSidebar';
import { BrowsePagination } from '@/components/browse/BrowsePagination';
import {
  DEFAULT_BROWSE_FILTERS,
  PAGE_SIZE_OPTIONS,
  createNewDraftSong,
  filterAndSortSongs,
  getDecades,
  getGenres,
  getMoods,
  paginateSongs,
  readStoredSongs,
  writeStoredSongs,
  type BrowseFilters,
  type BrowseSortBy,
  type BrowseSortOrder,
  type PageSizeOption,
} from '@/components/browse/browse-filters';

export default function BrowsePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const startQuickGame = useGameStore((state) => state.startQuickGame);

  // The catalogue comes from the base: it is the answer key of the game and
  // it must not be part of the bundle (docs/qa/QA-02-SPOILER-FREENESS.md,
  // QA-SPO-001).
  const { records } = useCatalogueRecords();
  const [editedSongs, setEditedSongs] = useState<PhomuSong[] | null>(null);
  // The list is filled when the records of the base arrive. The edits of the
  // browser win over the catalogue — they are the newer state.
  const allSongs = useMemo(
    () =>
      editedSongs ?? (records.length > 0 ? (readStoredSongs() ?? records) : []),
    [editedSongs, records]
  );
  const [adminMode, setAdminMode] = useState(false);
  const [editingSong, setEditingSong] = useState<PhomuSong | null>(null);
  const [showHints, setShowHints] = useState(false);
  const [sortBy, setSortBy] = useState<BrowseSortBy>('year');
  const [sortOrder, setSortOrder] = useState<BrowseSortOrder>('desc');
  const [filters, setFilters] = useState<BrowseFilters>(DEFAULT_BROWSE_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(24);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setCurrentPage(1);
    });
    return () => {
      cancelled = true;
    };
  }, [filters, sortBy, sortOrder, pageSize, adminMode]);

  const genres = useMemo(() => getGenres(allSongs), [allSongs]);
  const decades = useMemo(() => getDecades(allSongs), [allSongs]);
  const moods = useMemo(() => getMoods(allSongs), [allSongs]);

  const filteredSongs = useMemo(
    () => filterAndSortSongs(allSongs, filters, sortBy, sortOrder),
    [allSongs, filters, sortBy, sortOrder]
  );

  const { items: paginatedSongs, totalPages } = useMemo(
    () => paginateSongs(filteredSongs, pageSize, currentPage, adminMode),
    [filteredSongs, pageSize, currentPage, adminMode]
  );

  const handleSaveSong = useCallback(
    (updated: PhomuSong) => {
      setEditedSongs((prev) => {
        const base = prev ?? allSongs;
        const isExisting = base.some((s) => s.id === updated.id);
        const next = isExisting
          ? base.map((s) => (s.id === updated.id ? updated : s))
          : [...base, updated];
        writeStoredSongs(next);
        return next;
      });
      setEditingSong(null);
    },
    [allSongs]
  );

  const handlePlaySong = useCallback(
    (song: PhomuSong) => {
      startQuickGame(song.id);
      router.push('/game');
    },
    [startQuickGame, router]
  );

  const handleResetFilters = useCallback(() => {
    setFilters(DEFAULT_BROWSE_FILTERS);
    setCurrentPage(1);
  }, []);

  return (
    <div className="flex-1 min-h-0 overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)] flex flex-col">
      <header className="browse-header shrink-0 sticky top-0 z-50 bg-[var(--color-bg)] backdrop-blur-2xl border-b border-white/5 py-4 px-8">
        <div className="max-w-[1800px] mx-auto flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="hidden lg:flex items-center gap-6">
            <div
              onClick={() => router.push('/')}
              className="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-500/20 cursor-pointer hover:scale-105 transition-transform"
            >
              <Icon name="star" size={20} />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-xl font-black uppercase tracking-tighter flex items-center gap-2">
                {t('browse.title')}
                {adminMode && (
                  <motion.span
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="bg-red-500 text-[9px] px-2 py-0.5 rounded-full"
                  >
                    {t('browse.adminBadge')}
                  </motion.span>
                )}
              </h1>
              <p className="text-[10px] font-black opacity-30 uppercase tracking-[0.2em]">
                {t('browse.subtitle', { count: allSongs.length })}
              </p>
            </div>
          </div>

          <div className="flex-1 min-w-0 flex flex-col sm:flex-row items-stretch gap-3">
            <div className="relative flex-1 min-w-0 group">
              <input
                type="search"
                placeholder={t('browse.searchPlaceholder')}
                value={filters.search}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, search: e.target.value }))
                }
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:bg-white/10 transition-all placeholder:text-white/20"
              />
              <span className="absolute right-5 top-1/2 -translate-y-1/2 opacity-20 group-focus-within:opacity-50 transition-opacity">
                <Icon name="search" size={18} />
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setAdminMode(!adminMode)}
                className={`px-4 h-12 rounded-2xl flex items-center justify-center gap-2 transition-all border text-[10px] font-black uppercase tracking-wider ${
                  adminMode
                    ? 'bg-red-500/10 border-red-500 text-red-400'
                    : 'bg-white/5 border-white/5 text-white/50 hover:bg-white/10'
                }`}
                title={t('browse.adminModeTitle')}
              >
                <Icon name={adminMode ? 'unlock' : 'lock'} size={16} />
                <span>
                  {adminMode ? t('browse.adminOn') : t('browse.adminOff')}
                </span>
              </button>
              <button
                onClick={() => router.push('/lobby')}
                className="px-6 h-12 bg-white text-black rounded-2xl font-black text-xs hover:scale-105 active:scale-95 transition-all shadow-xl shadow-white/5"
              >
                {t('browse.lobbyButton')}
              </button>
              <button
                aria-label={t('browse.filterOptions')}
                aria-expanded={showFilters}
                aria-controls="browse-filters"
                onClick={() => setShowFilters(!showFilters)}
                className="md:hidden w-12 h-12 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-xl transition-all"
              >
                <Icon name={showFilters ? 'close' : 'settings'} size={22} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="browse-layout flex-1 min-h-0 overflow-hidden max-w-[1800px] mx-auto w-full flex flex-col md:flex-row p-4 md:p-8 gap-8 relative">
        <BrowseFilterSidebar
          showFilters={showFilters}
          sortBy={sortBy}
          sortOrder={sortOrder}
          filters={filters}
          showHints={showHints}
          decades={decades}
          moods={moods}
          genres={genres}
          onSortByChange={setSortBy}
          onToggleSortOrder={() =>
            setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))
          }
          onFiltersChange={setFilters}
          onToggleShowHints={() => setShowHints((s) => !s)}
          onResetFilters={handleResetFilters}
        />

        <main
          className="browse-results flex-1 min-w-0 min-h-0 overflow-y-auto"
          tabIndex={0}
          aria-label={t('browse.resultsLabel', { count: filteredSongs.length })}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
            <div>
              <h2 className="text-2xl font-black uppercase">
                {filteredSongs.length}{' '}
                <span className="text-blue-500">
                  {t('browse.resultsLabel', { count: filteredSongs.length })}
                </span>
              </h2>
              <p className="text-[10px] font-black opacity-30 uppercase tracking-[0.2em]">
                {t('browse.collection')}
              </p>
            </div>
            <div className="flex items-center bg-white/5 p-1 rounded-xl border border-white/10">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <button
                  key={size}
                  onClick={() => setPageSize(size)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all min-h-[44px] ${
                    pageSize === size
                      ? 'bg-blue-600 text-white shadow-lg'
                      : 'text-white/40 hover:text-white'
                  }`}
                >
                  {size === 'all' ? t('common.all') : size}
                </button>
              ))}
            </div>
          </div>

          {pageSize !== 'all' && (
            <BrowsePagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              className="mb-8"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-8 pb-32">
            {adminMode && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setEditingSong(createNewDraftSong())}
                className="aspect-[4/5] rounded-[2rem] border-2 border-dashed border-white/10 flex flex-col items-center justify-center gap-4 text-white/20 hover:text-blue-400 hover:border-blue-400/50 hover:bg-blue-400/5 transition-all group"
              >
                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-blue-400/20 group-hover:scale-110 transition-all">
                  <span className="text-3xl">+</span>
                </div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em]">
                  {t('browse.addNew')}
                </p>
              </motion.button>
            )}

            {paginatedSongs.length === 0 ? (
              <div className="col-span-full py-32 flex flex-col items-center justify-center text-center opacity-20">
                <Icon name="note" size={64} className="opacity-20 mb-6" />
                <p className="text-xl font-black uppercase tracking-widest">
                  {t('browse.noSongsFound')}
                </p>
                <p className="text-sm mt-2">{t('browse.noSongsHint')}</p>
              </div>
            ) : (
              paginatedSongs.map((song) => (
                <SongCard
                  key={song.id}
                  song={song}
                  showHints={showHints}
                  isAdmin={adminMode}
                  onEdit={setEditingSong}
                  onPlay={handlePlaySong}
                />
              ))
            )}
          </div>

          {pageSize !== 'all' && (
            <BrowsePagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              className="mt-8"
            />
          )}
        </main>
      </div>

      <AnimatePresence>
        {editingSong && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-3xl bg-black/80"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-2xl bg-[#121215] rounded-[3rem] border border-white/10 shadow-2xl p-8 max-h-[90vh] overflow-y-auto"
            >
              <SongEditor
                key={editingSong.id}
                song={editingSong}
                onSave={handleSaveSong}
                onCancel={() => setEditingSong(null)}
                variant="inline"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
