/**
 * Game-over page — winner screen
 *
 * Shows the final result with a podium (places 1–3) and the full standings
 * table for places 4+. Supports both individual and team modes.
 *
 * All visible texts come from `src/i18n/locales/{de,en}.json`.
 */
'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { Icon } from '@/components/art/Icon';
import {
  PodiumView,
  type StandingEntry,
} from '@/components/game-over/PodiumView';

const SPARKLES = [
  { id: 'tl', x: -54, y: -26, size: 16, delay: 0.1 },
  { id: 'tr', x: 54, y: -22, size: 18, delay: 0.25 },
  { id: 'bl', x: -48, y: 24, size: 14, delay: 0.4 },
  { id: 'br', x: 50, y: 28, size: 15, delay: 0.55 },
] as const;

export default function GameOverPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const reduceMotion = Boolean(useReducedMotion());
  const winnerHeadingRef = useRef<HTMLHeadingElement>(null);
  const {
    players,
    teams,
    config,
    winnerId,
    currentRound,
    totalXP,
    initSession,
    startGame,
    resetScores,
  } = useGameStore();

  const numberFormat = useMemo(
    () => new Intl.NumberFormat(i18n.language),
    [i18n.language]
  );

  const sessionXP = players.reduce((sum, p) => sum + p.score, 0);
  const previousTotalXP = Math.max(0, totalXP - sessionXP);
  const currentLevel = Math.floor(totalXP / 100) + 1;
  const previousLevel = Math.floor(previousTotalXP / 100) + 1;
  const didLevelUp = currentLevel > previousLevel;
  const isTeamMode = config.teamMode !== 'individual' && teams.length > 0;

  const sorted: StandingEntry[] = useMemo(() => {
    const entries = isTeamMode ? teams : players;
    return [...entries]
      .sort((a, b) => b.score - a.score)
      .map((item) => ({
        id: item.id,
        name: item.name,
        score: item.score,
        color: item.color,
        avatar: 'avatar' in item ? item.avatar : undefined,
        isTeam: isTeamMode,
      }));
  }, [isTeamMode, teams, players]);

  useEffect(() => {
    if (players.length === 0) {
      router.replace('/lobby');
      return;
    }
    winnerHeadingRef.current?.focus();
  }, [players.length, router]);

  if (players.length === 0) return null;

  const winner = sorted.find((entry) => entry.id === winnerId) ?? sorted[0];
  const cardStyle = {
    backgroundColor: 'var(--color-bg-card)',
    borderColor: 'var(--color-border)',
  };

  return (
    <main className="game-over-screen flex-1 min-h-0 flex flex-col items-center justify-start px-4 py-6 pb-24 overflow-y-auto">
      {/* Winner hero with crisp SVG trophy & sparkle celebration */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.45 }}
        className="text-center mb-8"
      >
        <div className="relative inline-flex items-center justify-center my-2">
          <Icon
            name="trophy"
            size={88}
            className="text-[var(--color-accent)]"
          />
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={
              reduceMotion
                ? undefined
                : { duration: 12, repeat: Infinity, ease: 'linear' }
            }
            className="absolute inset-0 border-4 border-dashed border-[var(--color-accent)] rounded-full opacity-25 scale-150 pointer-events-none"
          />
          {SPARKLES.map((s) => (
            <motion.span
              key={s.id}
              aria-hidden="true"
              className="absolute pointer-events-none text-[var(--color-secondary)]"
              style={{
                left: `calc(50% + ${s.x}px)`,
                top: `calc(50% + ${s.y}px)`,
              }}
              initial={
                reduceMotion ? { opacity: 0.85 } : { opacity: 0, scale: 0.5 }
              }
              animate={
                reduceMotion
                  ? { opacity: 0.85, scale: 1 }
                  : { opacity: [0.35, 1, 0.35], scale: [0.8, 1.15, 0.8] }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      duration: 2.2,
                      delay: s.delay,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
              }
            >
              <svg
                width={s.size}
                height={s.size}
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
              </svg>
            </motion.span>
          ))}
        </div>

        <h1
          ref={winnerHeadingRef}
          tabIndex={-1}
          className="text-4xl font-black mt-6 focus:outline-none"
          style={{ color: 'var(--color-secondary)' }}
        >
          {t('gameover.winner', { winner: winner?.name ?? '' })}
        </h1>
        <p
          className="font-bold uppercase tracking-tight text-xs mt-2"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('gameover.summary', {
            count: Math.max(0, currentRound - 1),
            xp: numberFormat.format(sessionXP),
          })}
        </p>
      </motion.div>

      {/* XP / progression progress bar */}
      <motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { delay: 0.25 }}
        className="w-full max-w-sm p-6 rounded-3xl border mb-8 space-y-4"
        style={cardStyle}
      >
        <div className="flex justify-between items-end">
          <h2
            className="text-xs font-black uppercase tracking-wider"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('gameover.level', { level: numberFormat.format(currentLevel) })}
          </h2>
          <p className="text-2xl font-black font-mono">
            {t('gameover.xpGained', { xp: numberFormat.format(sessionXP) })}
          </p>
        </div>

        <div
          role="progressbar"
          aria-valuenow={totalXP % 100}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('gameover.level', {
            level: numberFormat.format(currentLevel),
          })}
          className="h-4 rounded-full border overflow-hidden"
          style={{
            backgroundColor: 'var(--color-bg-secondary)',
            borderColor: 'var(--color-border)',
          }}
        >
          <motion.div
            initial={{ width: `${previousTotalXP % 100}%` }}
            animate={{ width: `${totalXP % 100}%` }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.6 }}
            className="h-full rounded-full"
            style={{ backgroundColor: 'var(--color-accent)' }}
          />
        </div>

        <AnimatePresence>
          {didLevelUp && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              transition={reduceMotion ? { duration: 0 } : undefined}
              className="p-3 rounded-xl border text-center"
              style={{
                backgroundColor: 'var(--color-bg-secondary)',
                borderColor: 'var(--color-accent)',
              }}
            >
              <p className="text-[var(--color-accent)] font-black text-xs uppercase tracking-wide">
                {t('gameover.levelUp')}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      <PodiumView
        sorted={sorted}
        numberFormat={numberFormat}
        reduceMotion={reduceMotion}
      />

      {/* Action buttons */}
      <div className="flex flex-col gap-3 w-full max-w-sm">
        <button
          onClick={() => {
            resetScores();
            startGame();
            router.push('/game');
          }}
          className="w-full min-h-[48px] py-4 rounded-3xl text-xl font-black bg-[var(--color-accent)] hover:scale-105 active:scale-95 transition-all shadow-xl cursor-pointer"
          style={{ color: 'var(--color-on-primary)' }}
        >
          {t('gameover.playAgain')}
        </button>

        <button
          onClick={() => {
            initSession();
            router.push('/lobby');
          }}
          className="w-full min-h-[44px] py-3.5 rounded-3xl text-sm font-black border hover:opacity-90 transition-opacity cursor-pointer"
          style={{ ...cardStyle, color: 'var(--color-text)' }}
        >
          {t('gameover.newLobby')}
        </button>

        <button
          onClick={() => router.push('/')}
          className="min-h-[44px] inline-flex items-center justify-center px-4 text-xs uppercase font-black hover:underline transition-colors text-center mt-2 tracking-widest cursor-pointer"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('gameover.backToMenu')}
        </button>
      </div>
    </main>
  );
}
