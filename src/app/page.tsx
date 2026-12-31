'use client';

/**
 * Landing Page
 *
 * The first thing users see when they open Phomu.
 * Shows the Phomu branding, language/theme switchers,
 * and the two main entry points: Quick Start and Customize.
 */
import { useTranslation } from 'react-i18next';
import { motion, useReducedMotion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useGameStore } from '@/stores/game-store';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import { PHOMU_CONFIG } from '@/config/game-config';
import {
  PLAYER_COLORS,
  PLAYER_STICKERS,
} from '@/components/lobby/lobby-options';

export default function HomePage() {
  const { t } = useTranslation();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { players, setConfig, addPlayer } = useGameStore();

  const handleQuickStart = () => {
    setConfig(DEFAULT_GAME_CONFIG);
    for (
      let index = players.length;
      index < PHOMU_CONFIG.MIN_PLAYERS;
      index += 1
    ) {
      addPlayer(
        t('lobby.defaultPlayerName', { count: index + 1 }),
        PLAYER_STICKERS[index % PLAYER_STICKERS.length],
        PLAYER_COLORS[index % PLAYER_COLORS.length]
      );
    }
    router.push('/lobby?quick=1');
  };

  return (
    <main
      className="home-screen flex flex-1 min-h-0 flex-col items-center justify-center px-4 overflow-y-auto"
      style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text)' }}
    >
      {/* Hero section with animated entrance */}
      <motion.div
        className="flex flex-col items-center text-center"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.6, ease: 'easeOut' }
        }
      >
        {/* Logo / Title */}
        <h1
          className="text-7xl font-black tracking-tight sm:text-8xl"
          style={{ color: 'var(--color-primary)' }}
        >
          {t('app.title')}
        </h1>
        <p
          className="mt-3 text-lg sm:text-xl"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('app.subtitle')}
        </p>
      </motion.div>

      {/* Action buttons */}
      <motion.div
        className="mt-12 flex flex-col gap-4 sm:flex-row sm:gap-6"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.6, delay: 0.3, ease: 'easeOut' }
        }
      >
        {/* Quick Start button */}
        <button
          onClick={handleQuickStart}
          className="group relative min-w-[220px] min-h-[44px] cursor-pointer rounded-xl px-8 py-4 text-lg font-bold shadow-lg transition-transform hover:scale-105 active:scale-95"
          style={{
            backgroundColor: 'var(--color-primary)',
            color: 'var(--color-on-primary)',
          }}
        >
          <span className="block text-xl">{t('landing.quickStart')}</span>
          <span className="block text-sm font-normal opacity-90">
            {t('landing.quickStartDesc')}
          </span>
        </button>

        {/* Customize button */}
        <button
          onClick={() => router.push('/lobby')}
          className="group relative min-w-[220px] min-h-[44px] cursor-pointer rounded-xl px-8 py-4 text-lg font-bold shadow-lg transition-transform hover:scale-105 active:scale-95"
          style={{
            backgroundColor: 'var(--color-bg-card)',
            color: 'var(--color-text)',
            border: '2px solid var(--color-border)',
          }}
        >
          <span className="block text-xl">{t('landing.customize')}</span>
          <span
            className="block text-sm font-normal"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('landing.customizeDesc')}
          </span>
        </button>
      </motion.div>

      {/* Footer hint */}
      <motion.div
        className="mt-16 max-w-full text-sm text-center space-y-2"
        style={{ color: 'var(--color-text-secondary)' }}
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={
          prefersReducedMotion ? { duration: 0 } : { duration: 0.6, delay: 0.6 }
        }
      >
        <p>{t('landing.footerTagline')}</p>
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs">
          <Link
            href="/guide"
            className="min-h-[44px] inline-flex items-center px-2 underline hover:opacity-100"
          >
            {t('landing.footerGuide')}
          </Link>
          <span aria-hidden="true">&middot;</span>
          <Link
            href="/privacy"
            className="min-h-[44px] inline-flex items-center px-2 underline hover:opacity-100"
          >
            {t('common.privacyNotice')}
          </Link>
          <span aria-hidden="true">&middot;</span>
          <Link
            href="/terms"
            className="min-h-[44px] inline-flex items-center px-2 underline hover:opacity-100"
          >
            {t('landing.footerTerms')}
          </Link>
        </p>
      </motion.div>
    </main>
  );
}
