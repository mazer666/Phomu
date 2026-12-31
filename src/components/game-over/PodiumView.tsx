/**
 * Podium and full standings view for the game-over screen.
 *
 * Renders places 1–3 on a staggered podium with scores and places 4+
 * in an ordered standings list below.
 */
'use client';

import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/art/Icon';
import { PlayerSticker } from '@/components/art/PlayerSticker';

export interface StandingEntry {
  id: string;
  name: string;
  score: number;
  color?: string;
  avatar?: string;
  isTeam: boolean;
}

const PODEST_CONFIG = [
  { rank: 1, icon: 'trophy', minHeightPx: 132, order: 1 },
  { rank: 2, icon: 'medal', minHeightPx: 104, order: 0 },
  { rank: 3, icon: 'medal', minHeightPx: 88, order: 2 },
] as const;

function EntryAvatar({
  entry,
  size,
  className = '',
}: {
  entry: StandingEntry;
  size: number;
  className?: string;
}) {
  if (entry.isTeam) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full shrink-0 ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          backgroundColor: entry.color ?? 'var(--color-bg-secondary)',
          color: 'var(--color-on-primary)',
        }}
      >
        <Icon name="users" size={Math.round(size * 0.56)} />
      </span>
    );
  }
  return (
    <PlayerSticker
      kind={entry.avatar}
      color={entry.color}
      size={size}
      className={className}
    />
  );
}

interface PodiumViewProps {
  sorted: StandingEntry[];
  numberFormat: Intl.NumberFormat;
  reduceMotion: boolean;
}

export function PodiumView({
  sorted,
  numberFormat,
  reduceMotion,
}: PodiumViewProps) {
  const { t } = useTranslation();
  const remainingStandings = sorted.slice(3);
  const cardStyle = {
    backgroundColor: 'var(--color-bg-card)',
    borderColor: 'var(--color-border)',
  };

  return (
    <>
      {/* Podium (places 1–3) */}
      <section
        aria-label={t('game.scoreboard.title')}
        className="flex items-end justify-center gap-3 mt-4 mb-8 w-full max-w-md min-h-[180px]"
      >
        {PODEST_CONFIG.map(({ rank, icon, minHeightPx, order }) => {
          const entry = sorted[rank - 1];
          if (!entry) return null;
          const borderColor =
            rank === 1 ? 'var(--color-accent)' : 'var(--color-border)';
          return (
            <motion.div
              key={entry.id}
              style={{
                order,
                minHeight: `${minHeightPx}px`,
                backgroundColor: 'var(--color-bg-card)',
                borderColor,
              }}
              initial={
                reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.45,
                      delay: 0.15 * (3 - rank) + 0.15,
                      ease: 'easeOut',
                    }
              }
              className="flex-1 min-w-0 rounded-t-2xl border-2 flex flex-col items-center justify-end relative px-2 pt-8 pb-3"
            >
              <span
                className="absolute -top-5 flex items-center justify-center rounded-full p-1.5 border"
                style={{ backgroundColor: 'var(--color-bg-card)', borderColor }}
                aria-hidden="true"
              >
                <Icon
                  name={icon}
                  size={24}
                  className={
                    rank === 1
                      ? 'text-[var(--color-accent)]'
                      : 'text-[var(--color-text-secondary)]'
                  }
                />
              </span>
              <span
                className="text-xs font-black font-mono mb-1"
                style={{
                  color:
                    rank === 1
                      ? 'var(--color-accent)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {rank}.
              </span>
              <EntryAvatar entry={entry} size={32} className="mb-1.5" />
              <p
                className="text-xs font-black uppercase text-center truncate w-full"
                style={{ color: entry.color ?? 'var(--color-text)' }}
                title={entry.name}
              >
                {entry.name}
              </p>
              <p
                className="text-xs font-mono font-bold mt-0.5"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {numberFormat.format(entry.score)}{' '}
                {t('common.points', { count: entry.score })}
              </p>
            </motion.div>
          );
        })}
      </section>

      {/* Full standings table for places 4+ */}
      {remainingStandings.length > 0 && (
        <section
          aria-label={t('gameover.standings')}
          className="w-full max-w-sm mb-8"
        >
          <h2
            className="text-xs font-black uppercase tracking-wider mb-3 px-1"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('gameover.standings')}
          </h2>
          <ol className="space-y-2">
            {remainingStandings.map((entry, idx) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border"
                style={cardStyle}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="text-sm font-black font-mono w-6 shrink-0"
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {idx + 4}.
                  </span>
                  <EntryAvatar entry={entry} size={28} />
                  <span
                    className="text-sm font-bold truncate"
                    style={{ color: entry.color ?? 'var(--color-text)' }}
                  >
                    {entry.name}
                  </span>
                </div>
                <span
                  className="text-sm font-mono font-bold shrink-0"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {numberFormat.format(entry.score)}{' '}
                  {t('common.points', { count: entry.score })}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
