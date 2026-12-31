/**
 * Projector mode — /projector
 *
 * Spoiler-free projector view for large screens.
 * Shows: current mode, player scoreboard, active player, timer.
 * No artist, no title, no album art — nothing that gives the question away.
 *
 * Open this tab on the projector while the game runs on the phone.
 * Both read from the same state (localStorage via Zustand persist).
 *
 * All visible texts come from
 * `src/i18n/locales/parts/projector.{de,en}.json` and `modes.{de,en}.json`.
 */
'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { ModeArt } from '@/components/art/ModeArt';
import type { GameMode } from '@/config/game-config';
import { Icon } from '@/components/art/Icon';
import {
  FALLBACK_META,
  getModeTexts,
  getPhaseLabel,
  MODE_META,
} from '@/components/projector/projector-meta';
import { ProjectorScoreboard } from '@/components/projector/ProjectorScoreboard';
import { ProjectorSidebar } from '@/components/projector/ProjectorSidebar';

export default function ProjectorPage() {
  const { t, i18n } = useTranslation();
  const {
    players,
    teams,
    currentMode,
    currentRound,
    config,
    roundPhase,
    turnOrder,
    currentTurnIndex,
  } = useGameStore();

  const [tick, setTick] = useState(0);

  // Number format of the active locale
  const numberFormat = useMemo(
    () => new Intl.NumberFormat(i18n.language),
    [i18n.language]
  );

  // Re-render every 2 seconds so that score changes from the phone arrive
  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 2000);
    return () => clearInterval(interval);
  }, []);

  const modeMeta = MODE_META[currentMode] ?? FALLBACK_META;
  const modeTexts = getModeTexts(currentMode, t);

  const isTeamMode = teams.length > 0;
  const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
  const sortedTeams = [...teams].sort((a, b) => b.score - a.score);

  const activePilot = players.find((p) => p.id === turnOrder[currentTurnIndex]);

  if (currentRound === 0) {
    return (
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center bg-black text-white gap-8 p-12">
        <Icon name="controller" size={80} className="opacity-80" />
        <h1 className="text-4xl font-black uppercase tracking-widest opacity-60">
          {t('projector.noGameActive')}
        </h1>
        <p className="text-xl opacity-30 font-bold">
          {t('projector.noGameHint')}
        </p>
      </div>
    );
  }

  return (
    <div
      className="flex-1 min-h-0 flex flex-col bg-black text-white overflow-hidden"
      style={{ fontFamily: 'system-ui, sans-serif' }}
    >
      {/* ── Top Bar ──────────────────────────────────────────────── */}
      <header className="flex items-center justify-between px-12 py-6 border-b border-white/5">
        {/* Logo */}
        <div className="flex items-center gap-4">
          <span className="text-3xl font-black tracking-tighter opacity-60">
            PHOMU
          </span>
          <span className="text-xs font-black uppercase tracking-[0.3em] opacity-20 border border-white/10 px-2 py-1 rounded-lg">
            {t('projector.badge')}
          </span>
        </div>

        {/* Mode badge */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentMode}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="flex items-center gap-3 px-6 py-3 rounded-2xl border"
            style={{
              borderColor: `${modeMeta.color}40`,
              background: `${modeMeta.color}10`,
            }}
          >
            <ModeArt
              mode={
                (currentMode in MODE_META
                  ? currentMode
                  : 'timeline') as GameMode
              }
              size={34}
            />
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-40">
                {t('projector.modeLabel')}
              </p>
              <p
                className="text-xl font-black"
                style={{ color: modeMeta.color }}
              >
                {modeTexts.name}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Round + phase */}
        <div className="text-right">
          <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-30">
            {t('projector.roundLabel')}
          </p>
          <p className="text-3xl font-black tabular-nums">
            {numberFormat.format(currentRound)}
            {config.endingCondition === 'rounds' && (
              <span className="text-lg opacity-30">
                {' '}
                / {numberFormat.format(config.targetRounds)}
              </span>
            )}
          </p>
          <p className="text-xs font-bold opacity-30 uppercase tracking-widest mt-0.5">
            {getPhaseLabel(roundPhase, t)}
          </p>
        </div>
      </header>

      {/* ── Main Content ─────────────────────────────────────────── */}
      <main className="flex-1 flex gap-0">
        <ProjectorScoreboard
          isTeamMode={isTeamMode}
          sortedTeams={sortedTeams}
          sortedPlayers={sortedPlayers}
          numberFormat={numberFormat}
        />

        {/* Divider */}
        <div className="w-px bg-white/5 my-8" />

        <ProjectorSidebar
          activePilot={activePilot}
          roundPhase={roundPhase}
          currentMode={currentMode}
          modeMeta={modeMeta}
          modeTexts={modeTexts}
          config={config}
          leadingPlayer={sortedPlayers[0]}
          numberFormat={numberFormat}
        />
      </main>

      {/* ── Footer ───────────────────────────────────────────────── */}
      <footer className="px-12 py-4 border-t border-white/5 flex items-center justify-between">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-20">
          {t('projector.footer')}
        </p>
        <p className="text-[10px] opacity-10 tabular-nums">
          {t('projector.syncCounter', { tick: numberFormat.format(tick) })}
        </p>
      </footer>
    </div>
  );
}
