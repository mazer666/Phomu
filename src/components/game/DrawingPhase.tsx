/**
 * DrawingPhase
 *
 * The "card drawing" phase at the beginning of every round.
 * Shows the active game mode and a large button
 * that draws a random game card (song) and starts the round.
 */
'use client';

import { GameAction } from './GameAction';

import { useState, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import type { GameMode } from '@/config/game-config';
import {
  DRAW_LABEL_KEYS,
  PILOT_LABEL_KEYS,
  type TranslationKey,
} from '@/i18n/variant-keys';
import { CardBack } from '@/components/art/CardBack';
import { ModeArt } from '@/components/art/ModeArt';
import { Icon } from '@/components/art/Icon';

// ─── Juicy text variants ─────────────────────────────────────────
// The variants are typed key lists (see `src/i18n/variant-keys.ts`).
// The number of variants is therefore contained in the list and is not maintained
// in two places.

// ─── Mode metadata ──────────────────────────────────────────────

const MODE_META: Record<
  GameMode,
  { art: GameMode; titleKey: TranslationKey; instructionKey: TranslationKey }
> = {
  'mix-tape': { art: 'mix-tape', titleKey: 'game.drawing.modeTitle.mixTape', instructionKey: 'game.drawing.modeInstruction.mixTape' },
  timeline: {
    art: 'timeline' as const,
    titleKey: 'game.drawing.modeTitle.timeline',
    instructionKey: 'game.drawing.modeInstruction.timeline',
  },
  'hint-master': {
    art: 'hint-master' as const,
    titleKey: 'game.drawing.modeTitle.hintMaster',
    instructionKey: 'game.drawing.modeInstruction.hintMaster',
  },
  lyrics: {
    art: 'lyrics' as const,
    titleKey: 'game.drawing.modeTitle.lyrics',
    instructionKey: 'game.drawing.modeInstruction.lyrics',
  },
  'vibe-check': {
    art: 'vibe-check' as const,
    titleKey: 'game.drawing.modeTitle.vibeCheck',
    instructionKey: 'game.drawing.modeInstruction.vibeCheck',
  },
  survivor: {
    art: 'survivor' as const,
    titleKey: 'game.drawing.modeTitle.survivor',
    instructionKey: 'game.drawing.modeInstruction.survivor',
  },
  'cover-confusion': {
    art: 'cover-confusion' as const,
    titleKey: 'game.drawing.modeTitle.coverConfusion',
    instructionKey: 'game.drawing.modeInstruction.coverConfusion',
  },
};

function deterministicIndex(seed: string, length: number): number {
  if (length <= 1) return 0;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % length;
}

// ─── Props ────────────────────────────────────────────────────────

interface DrawingPhaseProps {
  currentMode: GameMode;
  playedSongIds: string[];
  pilotName?: string;
  pilotColor?: string;
  nextPilotName?: string;
  nextPilotColor?: string;
  /** Called when a card has been drawn */
  onDraw: () => void;
}

// ─── Component ───────────────────────────────────────────────────

export function DrawingPhase({
  currentMode,
  playedSongIds,
  pilotName,
  pilotColor,
  nextPilotName,
  nextPilotColor,
  onDraw,
}: DrawingPhaseProps) {
  const meta = MODE_META[currentMode];
  const { t } = useTranslation();
  const { autoDrawIntent } = useGameStore();
  const [isDrawing, setIsDrawing] = useState(false);
  const [error, setError] = useState('');

  const drawLabel = useMemo(() => {
    const seed = `${currentMode}:${playedSongIds.length}`;
    const index = deterministicIndex(seed, DRAW_LABEL_KEYS.length);
    return t(DRAW_LABEL_KEYS[index]!);
  }, [currentMode, playedSongIds.length, t]);

  const pilotLabel = useMemo(() => {
    const seed = `${pilotName ?? 'pilot'}:${currentMode}`;
    const index = deterministicIndex(seed, PILOT_LABEL_KEYS.length);
    return t(PILOT_LABEL_KEYS[index]!, { name: pilotName ?? '' });
  }, [pilotName, currentMode, t]);

  const handleDraw = useCallback(() => {
    if (isDrawing) return;
    setIsDrawing(true);
    setError('');

    // Short delay for the animation, then let the core draw the song. The
    // core owns the catalogue — the shell never holds it
    // (docs/qa/QA-02-SPOILER-FREENESS.md, QA-SPO-001).
    setTimeout(() => {
      onDraw();
      setIsDrawing(false);
    }, 600);
  }, [isDrawing, onDraw]);

  // AUTO-DRAW: if we arrive here after a skip, draw automatically
  useEffect(() => {
    if (!autoDrawIntent || isDrawing) return;

    const timer = setTimeout(() => {
      handleDraw();
    }, 0);

    return () => clearTimeout(timer);
  }, [autoDrawIntent, isDrawing, handleDraw]);

  return (
    <div className="drawing-phase flex flex-col items-center justify-center px-6 text-center">
      {/* Mode icon with pulse animation */}
      <motion.div
        initial={{ scale: 0, rotate: -10 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="flex items-center justify-center gap-4 mb-6 select-none"
        aria-hidden
      >
        <CardBack className="drawing-card" />
        <ModeArt mode={meta.art} size={64} className="shrink-0" />
      </motion.div>

      {/* Mode name */}
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="text-3xl font-black mb-3"
      >
        {t(meta.titleKey)}
      </motion.h2>

      {/* Game instruction */}
      <motion.p
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="text-base opacity-70 max-w-sm mb-2"
      >
        {t(meta.instructionKey)}
      </motion.p>

      {/* Pilot info */}
      {pilotName && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.35 }}
          className="flex flex-col items-center gap-1 mb-10"
        >
          <p
            className="text-sm font-black"
            style={{ color: pilotColor ?? 'inherit' }}
          >
            {pilotLabel}
          </p>
          {nextPilotName && (
            <p className="text-xs opacity-40">
              {t('game.drawing.nextPilotLabel')}{' '}
              <span style={{ color: nextPilotColor ?? 'inherit' }}>
                {nextPilotName}
              </span>
            </p>
          )}
        </motion.div>
      )}

      {/* Card drawing button */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.4 }}
        className="min-h-[68px] flex items-center justify-center"
      >
        <AnimatePresence mode="wait">
          {!isDrawing ? (
            <GameAction phase="drawing" compactLabel={t('game.page.drawButton')}>
            <motion.button
              data-testid="draw-card"
              key="draw"
              onClick={handleDraw}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="px-10 py-5 min-h-[68px] rounded-2xl text-xl font-black shadow-xl transition-colors"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
              }}
            >
              {drawLabel}
            </motion.button>
            </GameAction>
          ) : (
            <motion.div
              key="loading"
              data-testid="draw-loading"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="px-10 py-5 min-h-[68px] rounded-2xl flex items-center justify-center text-4xl"
            >
              <Icon name="card" size={22} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Error message */}
      {error && (
        <p className="mt-4 text-sm" style={{ color: 'var(--color-error)' }}>
          {error}
        </p>
      )}
    </div>
  );
}
