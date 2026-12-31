'use client';

/**
 * Admin tool: song review & delta export (route: /admin/review).
 * Shows all songs, supports inline editing with localStorage tracking, and exports delta/full JSON.
 */

import { useState, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { PhomuSong } from '@/types/song';
import { useCatalogueRecords } from '@/hooks/useCatalogueRecords';
import {
  type Edits,
  type FilterStatus,
  LEGEND_ITEMS,
  SORT_COLUMNS,
  STATUS_FILTER_OPTIONS,
  type SortDir,
  type SortField,
  buildStatCards,
  computeReviewStats,
  exportAllJson,
  exportDeltaJson,
  exportPackJson,
  filterAndSortSongs,
  loadEdits,
  mergeSong,
  saveEdits,
} from './_lib/review-model';
import { Badge, SongRow } from './_components/ReviewSongRow';

function SortIcon({
  field,
  sortField,
  sortDir,
}: {
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
}) {
  if (sortField !== field) return <span className="opacity-60">↕</span>;
  return <span>{sortDir === 'asc' ? '↑' : '↓'}</span>;
}

export default function AdminReviewPage() {
  const { t, i18n } = useTranslation();
  const { records, isLoading, failure } = useCatalogueRecords();
  const [edits, setEdits] = useState<Edits>(() =>
    typeof window === 'undefined' ? {} : loadEdits()
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('year');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [filterPack, setFilterPack] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const availablePacks = useMemo(() => {
    const packs = new Set<string>();
    for (const song of records) {
      for (const pack of song.packs) {
        packs.add(pack);
      }
    }
    return [...packs].sort();
  }, [records]);

  const mergedSongs = useMemo(
    () => records.map((s) => mergeSong(s, edits)),
    [records, edits]
  );

  const displaySongs = useMemo(
    () =>
      filterAndSortSongs(mergedSongs, {
        edits,
        filterPack,
        filterStatus,
        search,
        sortField,
        sortDir,
      }),
    [mergedSongs, edits, filterPack, filterStatus, search, sortField, sortDir]
  );

  const stats = useMemo(
    () => computeReviewStats(mergedSongs, edits),
    [mergedSongs, edits]
  );

  const handleSave = useCallback(
    (id: string, delta: Partial<PhomuSong>) => {
      setEdits((prev) => {
        const next = { ...prev, [id]: delta };
        saveEdits(next);
        return next;
      });
      setSavedMsg(t('admin.review.savedMessage'));
      setTimeout(() => setSavedMsg(''), 2500);
    },
    [t]
  );

  const handleClearEdit = useCallback((id: string) => {
    setEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      saveEdits(next);
      return next;
    });
  }, []);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  }

  function handleExportDelta() {
    if (Object.keys(edits).length === 0) {
      setErrorMsg(t('admin.review.noChangesAlert'));
      return;
    }
    setErrorMsg('');
    exportDeltaJson(mergedSongs, edits, t('admin.review.unassigned'));
  }

  function handleResetAllConfirm() {
    setEdits({});
    saveEdits({});
    setConfirmReset(false);
    setErrorMsg('');
    setSavedMsg(t('admin.review.resetMessage'));
    setTimeout(() => setSavedMsg(''), 2500);
  }

  const numberFormat = new Intl.NumberFormat(i18n.language);

  return (
    <div className="admin-page flex-1 min-h-0 overflow-auto bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 sticky top-0 z-10">
        <div className="max-w-screen-xl mx-auto flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {t('admin.review.title')}
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {t('admin.review.subtitle')}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            {savedMsg && (
              <span className="text-sm text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-lg">
                {savedMsg}
              </span>
            )}
            {stats.modified > 0 &&
              (confirmReset ? (
                <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
                  <span className="text-sm text-amber-900">
                    {t('admin.review.resetConfirm')}
                  </span>
                  <button
                    onClick={handleResetAllConfirm}
                    className="min-h-[44px] px-2.5 py-1 text-xs bg-red-600 text-white rounded font-semibold hover:bg-red-700"
                  >
                    {t('common.confirm')}
                  </button>
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] px-2.5 py-1 text-xs border border-gray-300 bg-white text-gray-700 rounded hover:bg-gray-50"
                  >
                    {t('common.cancel')}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[44px] px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  {t('admin.review.resetButton', { count: stats.modified })}
                </button>
              ))}
            <button
              onClick={handleExportDelta}
              className={`min-h-[44px] px-3 py-1.5 text-sm rounded-lg font-semibold transition-colors ${
                stats.modified > 0
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : 'bg-gray-100 text-gray-600 cursor-not-allowed'
              }`}
              title={t('admin.review.exportDeltaTitle')}
            >
              {t('admin.review.deltaButton', { count: stats.modified })}
            </button>
            <button
              onClick={() => exportAllJson(mergedSongs)}
              className="min-h-[44px] px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors"
              title={t('admin.review.exportAllTitle')}
            >
              {t('admin.review.exportAllButton')}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-screen-xl mx-auto px-4 py-6">
        {failure && (
          <div
            role="alert"
            className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl text-sm"
          >
            {failure}
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl text-sm"
          >
            <span>{errorMsg}</span>
            <button
              onClick={() => setErrorMsg('')}
              aria-label={t('common.close')}
              className="min-h-[44px] min-w-[44px] text-red-700 hover:text-red-900 font-semibold"
            >
              ×
            </button>
          </div>
        )}
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
          {buildStatCards(stats, numberFormat).map((stat) => (
            <div
              key={stat.labelKey}
              className="bg-white rounded-xl border border-gray-200 p-4"
            >
              <p className="text-xs text-gray-500 uppercase font-semibold">
                {t(stat.labelKey)}
              </p>
              <p className={`text-2xl font-bold mt-1 ${stat.color}`}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap gap-3 mb-4">
          <input
            type="search"
            aria-label={t('admin.review.searchPlaceholder')}
            placeholder={t('admin.review.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[200px] border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          />
          <select
            aria-label={t('admin.review.columnStatus')}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as FilterStatus)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {STATUS_FILTER_OPTIONS.map(([value, labelKey]) => (
              <option key={value} value={value}>
                {t(labelKey)}
              </option>
            ))}
          </select>
          <select
            aria-label={t('admin.review.columnPack')}
            value={filterPack}
            onChange={(e) => setFilterPack(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 max-w-[260px]"
          >
            <option value="all">{t('admin.review.filterAllPacks')}</option>
            {availablePacks.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {filterPack !== 'all' && (
            <button
              onClick={() => exportPackJson(mergedSongs, filterPack)}
              className="min-h-[44px] px-3 py-2 text-sm bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
              title={t('admin.review.exportPackTitle', { pack: filterPack })}
            >
              {t('admin.review.exportPackButton')}
            </button>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500 uppercase">
              <tr>
                {SORT_COLUMNS.map(([field, labelKey]) => (
                  <th
                    key={field}
                    className="px-3 py-2 cursor-pointer hover:text-gray-800 select-none"
                    onClick={() => handleSort(field)}
                  >
                    {t(labelKey)}{' '}
                    <SortIcon
                      field={field}
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </th>
                ))}
                <th className="px-3 py-2">
                  <span title={t('admin.review.columnYoutube')}>
                    {t('admin.review.columnMedia')}
                  </span>
                </th>
                <th className="px-3 py-2">{t('admin.review.columnStatus')}</th>
                <th className="px-3 py-2">{t('admin.review.columnAction')}</th>
              </tr>
            </thead>
            <tbody>
              {displaySongs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-gray-600 text-sm"
                  >
                    {isLoading
                      ? t('common.loading')
                      : t('admin.review.noSongs')}
                  </td>
                </tr>
              ) : (
                displaySongs.map((song) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    isModified={!!edits[song.id]}
                    isEditing={editingId === song.id}
                    onEdit={() =>
                      setEditingId(editingId === song.id ? null : song.id)
                    }
                    onSave={handleSave}
                    onClose={() => setEditingId(null)}
                    onClearEdit={() => handleClearEdit(song.id)}
                  />
                ))
              )}
            </tbody>
          </table>
          <div className="px-4 py-2 border-t border-gray-100 text-xs text-gray-600 flex items-center justify-between">
            <span>
              {t('admin.review.songCount', {
                count: displaySongs.length,
                shown: displaySongs.length,
                total: mergedSongs.length,
              })}
            </span>
            <span className="flex gap-4">
              <span>
                <span className="inline-block w-2 h-2 rounded-full bg-green-500 mr-1" />
                {t('admin.review.present')}
              </span>
              <span>
                <span className="inline-block w-2 h-2 rounded-full bg-gray-300 mr-1" />
                {t('admin.review.missing')}
              </span>
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap gap-3 text-xs text-gray-500">
          {LEGEND_ITEMS.map(([color, badgeKey, textKey]) => (
            <span key={badgeKey} className="flex items-center gap-1">
              <Badge color={color}>{t(badgeKey)}</Badge> {t(textKey)}
            </span>
          ))}
          <span className="ml-auto">
            <strong>{t('admin.review.legendExportLabel')}</strong>{' '}
            {t('admin.review.legendExport')}
          </span>
        </div>
      </div>
    </div>
  );
}
