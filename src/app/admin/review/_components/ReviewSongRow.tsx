'use client';

import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { PhomuSong } from '@/types/song';
import { hasHints, hasYoutube, isComplete, isStub } from '../_lib/review-model';

// ─── Sub-components ───────────────────────────────────────────────────────────

export function StatusDot({ ok }: { ok: boolean }) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${ok ? 'bg-green-500' : 'bg-gray-300'}`}
      title={ok ? t('admin.review.present') : t('admin.review.missing')}
    />
  );
}

export function Badge({
  children,
  color,
}: {
  children: ReactNode;
  color: 'green' | 'yellow' | 'blue' | 'gray' | 'orange';
}) {
  const cls = {
    green: 'bg-green-100 text-green-800',
    yellow: 'bg-yellow-100 text-yellow-800',
    blue: 'bg-blue-100 text-blue-800',
    gray: 'bg-gray-100 text-gray-500',
    orange: 'bg-orange-100 text-orange-700',
  }[color];
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${cls}`}
    >
      {children}
    </span>
  );
}

// ─── Inline editor for a single row ───────────────────────────────────────────

export function InlineEditor({
  song,
  onSave,
  onClose,
}: {
  song: PhomuSong;
  onSave: (id: string, delta: Partial<PhomuSong>) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [youtube, setYoutube] = useState(song.links.youtube ?? '');
  const [difficulty, setDifficulty] = useState<PhomuSong['difficulty']>(
    song.difficulty
  );
  const [isOneHitWonder, setIsOneHitWonder] = useState(song.isOneHitWonder);
  const [country, setCountry] = useState(song.country);
  const [genre, setGenre] = useState(song.genre);
  const [hints, setHints] = useState<string[]>([...song.hints]);

  function handleSave() {
    const delta: Partial<PhomuSong> = {
      difficulty,
      isOneHitWonder,
      country,
      genre,
      links: { ...song.links, youtube },
      hints: hints as PhomuSong['hints'],
    };
    onSave(song.id, delta);
    onClose();
  }

  return (
    <tr className="bg-blue-50 border-b-2 border-blue-200">
      <td colSpan={7} className="px-4 py-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
          {/* YouTube */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              {t('admin.review.fieldYoutube')}
            </label>
            <input
              value={youtube}
              onChange={(e) => setYoutube(e.target.value)}
              placeholder={t('admin.review.youtubePlaceholder')}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm font-mono focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            />
          </div>
          {/* Country */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              {t('admin.review.fieldCountry')}
            </label>
            <input
              value={country}
              onChange={(e) => setCountry(e.target.value.toUpperCase())}
              maxLength={3}
              placeholder="US"
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm font-mono uppercase focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            />
          </div>
          {/* Genre */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              {t('admin.review.fieldGenre')}
            </label>
            <input
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            />
          </div>
          {/* Difficulty */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              {t('admin.review.fieldDifficulty')}
            </label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as PhomuSong['difficulty'])
              }
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <option value="easy">{t('admin.review.difficultyEasy')}</option>
              <option value="medium">
                {t('admin.review.difficultyMedium')}
              </option>
              <option value="hard">{t('admin.review.difficultyHard')}</option>
            </select>
          </div>
          {/* OneHitWonder */}
          <div className="flex items-center gap-2 sm:col-span-2">
            <input
              type="checkbox"
              id={`ohw-${song.id}`}
              checked={isOneHitWonder}
              onChange={(e) => setIsOneHitWonder(e.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            <label htmlFor={`ohw-${song.id}`} className="text-sm text-gray-700">
              {t('admin.review.fieldOneHitWonder')}
            </label>
          </div>
          {/* Hints */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              {t('admin.review.fieldHints')}
            </label>
            <div className="space-y-1">
              {hints.map((h, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-xs text-gray-600 w-6 shrink-0">
                    {t('admin.review.hintPlaceholder', { level: i + 1 })}
                  </span>
                  <input
                    value={h}
                    onChange={(e) => {
                      const next = [...hints];
                      next[i] = e.target.value;
                      setHints(next);
                    }}
                    aria-label={t('admin.review.hintPlaceholder', {
                      level: i + 1,
                    })}
                    placeholder={t('admin.review.hintPlaceholder', {
                      level: i + 1,
                    })}
                    className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={handleSave}
            className="min-h-[44px] px-4 py-1.5 bg-blue-600 text-white text-sm rounded font-semibold hover:bg-blue-700"
          >
            {t('common.save')}
          </button>
          <button
            onClick={onClose}
            className="min-h-[44px] px-4 py-1.5 border border-gray-300 text-gray-600 text-sm rounded hover:bg-gray-50"
          >
            {t('common.cancel')}
          </button>
        </div>
      </td>
    </tr>
  );
}

// ─── Table row ────────────────────────────────────────────────────────────────

export function SongRow({
  song,
  isModified,
  isEditing,
  onEdit,
  onSave,
  onClose,
  onClearEdit,
}: {
  song: PhomuSong;
  isModified: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onSave: (id: string, delta: Partial<PhomuSong>) => void;
  onClose: () => void;
  onClearEdit: () => void;
}) {
  const { t } = useTranslation();
  const complete = isComplete(song);
  const yt = hasYoutube(song);
  const hints = hasHints(song);
  const stub = isStub(song);

  return (
    <>
      <tr
        className={`border-b border-gray-100 hover:bg-gray-50 transition-colors text-sm ${
          isEditing ? 'bg-blue-50' : isModified ? 'bg-amber-50' : ''
        }`}
      >
        <td className="px-3 py-2 text-gray-500 tabular-nums">{song.year}</td>
        <td className="px-3 py-2 font-medium text-gray-900 max-w-[160px] truncate">
          {song.artist}
        </td>
        <td
          className="px-3 py-2 text-gray-700 max-w-[220px] truncate"
          title={song.title}
        >
          {song.title}
        </td>
        <td
          className="px-3 py-2 text-gray-500 text-xs max-w-[120px] truncate"
          title={song.packs.join(', ')}
        >
          {song.packs[0]}
          {song.packs.length > 1 &&
            ` ${t('admin.review.additionalPacks', { count: song.packs.length - 1 })}`}
        </td>
        <td className="px-3 py-2">
          <div className="flex gap-2 items-center">
            <span title={t('admin.review.columnYoutube')}>
              <StatusDot ok={yt} />
            </span>
            <span title={t('admin.review.columnHints')}>
              <StatusDot ok={hints} />
            </span>
            <span title={t('admin.review.columnLyrics')}>
              <StatusDot ok={song.lyrics !== null} />
            </span>
          </div>
        </td>
        <td className="px-3 py-2">
          {complete ? (
            <Badge color="green">{t('admin.review.statusComplete')}</Badge>
          ) : stub ? (
            <Badge color="orange">{t('admin.review.statusStub')}</Badge>
          ) : (
            <Badge color="yellow">{t('admin.review.statusIncomplete')}</Badge>
          )}
          {isModified && (
            <span className="ml-1">
              <Badge color="blue">{t('admin.review.statusModified')}</Badge>
            </span>
          )}
        </td>
        <td className="px-3 py-1.5">
          <div className="flex gap-1">
            <button
              onClick={onEdit}
              className="min-h-[44px] px-2.5 py-1 text-xs border border-blue-300 text-blue-700 rounded hover:bg-blue-50"
            >
              {isEditing ? t('common.close') : t('admin.review.edit')}
            </button>
            {isModified && (
              <button
                onClick={onClearEdit}
                aria-label={t('admin.review.resetEditTitle')}
                className="min-h-[44px] min-w-[44px] px-2 py-1 text-xs border border-gray-300 text-gray-500 rounded hover:bg-gray-50"
                title={t('admin.review.resetEditTitle')}
              >
                ×
              </button>
            )}
          </div>
        </td>
      </tr>
      {isEditing && (
        <InlineEditor song={song} onSave={onSave} onClose={onClose} />
      )}
    </>
  );
}
