/**
 * ProjectorSidebar — active player, spoiler-free question placeholder, and goal progress.
 */
'use client';

import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ModeArt } from '@/components/art/ModeArt';
import { PlayerSticker } from '@/components/art/PlayerSticker';
import type { GameMode } from '@/config/game-config';
import type { GameConfig } from '@/types/game-state';
import type { Player } from '@/types/player';
import { MODE_META } from './projector-meta';

interface ProjectorSidebarProps {
  activePilot: Player | undefined;
  roundPhase: string;
  currentMode: string;
  modeMeta: { color: string };
  modeTexts: { name: string; description: string };
  config: GameConfig;
  leadingPlayer: Player | undefined;
  numberFormat: Intl.NumberFormat;
}

export function ProjectorSidebar({
  activePilot,
  roundPhase,
  currentMode,
  modeMeta,
  modeTexts,
  config,
  leadingPlayer,
  numberFormat,
}: ProjectorSidebarProps) {
  const { t } = useTranslation();

  return (
    <section className="w-80 px-8 py-10 flex flex-col gap-8">
      {/* Active player / pioneer */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-30 mb-3">
          {t('projector.currentPioneer')}
        </p>
        {activePilot ? (
          <div className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center text-2xl shrink-0"
              style={{
                backgroundColor: activePilot.color,
                boxShadow: `0 0 20px ${activePilot.color}40`,
              }}
            >
              <PlayerSticker kind={activePilot.avatar} size={34} />
            </div>
            <div>
              <p
                className="font-black text-lg"
                style={{ color: activePilot.color }}
              >
                {activePilot.name}
              </p>
              <p className="text-sm opacity-40 font-bold">
                {numberFormat.format(activePilot.score)} {t('projector.points')}
              </p>
            </div>
          </div>
        ) : (
          <p className="opacity-20 font-bold">—</p>
        )}
      </div>

      {/* Spoiler-free placeholder during the question */}
      {roundPhase === 'question' && (
        <div
          className="flex-1 flex flex-col items-center justify-center rounded-3xl border p-8 text-center gap-4"
          style={{
            borderColor: `${modeMeta.color}30`,
            background: `${modeMeta.color}08`,
          }}
        >
          <motion.div
            animate={{ rotate: [0, 5, -5, 0], scale: [1, 1.05, 1] }}
            transition={{
              repeat: Infinity,
              duration: 3,
              ease: 'easeInOut',
            }}
            className="text-6xl"
          >
            <ModeArt
              mode={
                (currentMode in MODE_META
                  ? currentMode
                  : 'timeline') as GameMode
              }
              size={44}
            />
          </motion.div>
          <p
            className="font-black text-lg uppercase tracking-widest"
            style={{ color: modeMeta.color }}
          >
            {modeTexts.name}
          </p>
          <p className="text-sm opacity-40 font-bold">
            {t('projector.questionRunning')}
          </p>
          {modeTexts.description && (
            <p className="text-xs opacity-40 font-bold leading-relaxed max-w-[16rem]">
              {modeTexts.description}
            </p>
          )}
          <div className="flex gap-1 mt-2">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: modeMeta.color }}
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{
                  repeat: Infinity,
                  duration: 1.2,
                  delay: i * 0.4,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Win-condition progress */}
      {config.endingCondition === 'points' && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] opacity-30 mb-2">
            {t('projector.goalLabel')}
          </p>
          <p className="font-black text-2xl">
            {numberFormat.format(config.targetPoints)}{' '}
            <span className="text-sm opacity-40">{t('projector.points')}</span>
          </p>
          {/* Progress bar: leading player */}
          {leadingPlayer && (
            <div className="mt-2 h-2 bg-white/10 rounded-full overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: leadingPlayer.color }}
                animate={{
                  width: `${Math.min(100, (leadingPlayer.score / config.targetPoints) * 100)}%`,
                }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
