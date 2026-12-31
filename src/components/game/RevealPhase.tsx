/**
 * RevealPhase
 *
 * Shows exclusively the resolution relevant for the respective game mode.
 * No generic song dump — every mode answer gets its own visual language.
 *
 * WHAT: the phase that releases the solution. It shows the quip of the
 * round, the card of the mode, the points of the table and the buttons that
 * end the round.
 *
 * WHY the cards live apart: the card of a mode is the presentation of the
 * solution, and the six cards are the biggest part of the phase. They live
 * in `reveal/reveal-cards.tsx`, and the rules of the phase live in
 * `reveal/reveal-logic.ts`.
 */
'use client';

import { GameAction } from './GameAction';

import { motion, useReducedMotion } from 'framer-motion';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { RevealSong } from '@/core/types';
import type { PlayerAnswer } from '@/types/game-state';
import type { Player, Team } from '@/types/player';
import type { GameMode } from '@/config/game-config';
import {
  CORRECT_MESSAGES,
  WRONG_MESSAGES,
  getSpicyColor,
  hashSeed,
} from '@/utils/feedback-messages';
import {
  FEEDBACK_CORRECT_KEYS,
  FEEDBACK_WRONG_KEYS,
  NEXT_ROUND_KEYS,
  SCORING_HEADER_KEYS,
} from '@/i18n/variant-keys';
import { RevealPowerMenu } from './RevealPowerMenu';
import {
  CoverConfusionReveal,
  HintMasterReveal,
  LyricsReveal,
  SurvivorReveal,
  TimelineReveal,
  VibeCheckReveal,
} from './reveal/reveal-cards';
import {
  pickVariantIndex,
  pointsOfRound,
  resolveWinner,
} from './reveal/reveal-logic';
import { PlayerSticker } from '@/components/art/PlayerSticker';
import { useOrientation } from '@/hooks/useOrientation';

// ─── Props ────────────────────────────────────────────────────────

interface RevealPhaseProps {
  song: RevealSong;
  currentMode: GameMode;
  answers: PlayerAnswer[];
  players: Player[];
  teams: Team[];
  winCondition: number;
  endingCondition: 'rounds' | 'points' | 'time';
  isGameOver: boolean;
  onNextRound: () => void;
  onEndGame: () => void;
  onOverrideCorrect?: () => void;
  onOverrideRedraw?: () => void;
  overrideGovernance?: 'host' | 'co-host' | 'majority';
}

// ─── Main component ─────────────────────────────────────────────

export function RevealPhase({
  song,
  currentMode,
  answers,
  players,
  teams,
  winCondition,
  endingCondition,
  isGameOver,
  onNextRound,
  onEndGame,
  onOverrideCorrect,
  onOverrideRedraw,
  overrideGovernance = 'host',
}: RevealPhaseProps) {
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  // WHY the orientation: the landscape sets the solution and the points
  // next to each other; the portrait sets them under each other.
  const { isLandscape } = useOrientation();

  // Format points and ranks with the active locale (Intl)
  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(i18n.language),
    [i18n.language]
  );

  const scoringHeader = useMemo(() => {
    const index = pickVariantIndex(
      `score:${song.id}:${currentMode}`,
      SCORING_HEADER_KEYS.length
    );
    return t(SCORING_HEADER_KEYS[index]!);
  }, [song.id, currentMode, t]);

  const nextRoundLabel = useMemo(() => {
    const index = pickVariantIndex(
      `next:${song.id}:${answers.length}`,
      NEXT_ROUND_KEYS.length
    );
    return t(NEXT_ROUND_KEYS[index]!);
  }, [song.id, answers.length, t]);

  // Winner logic
  const winner = resolveWinner({
    players,
    teams,
    winCondition,
    endingCondition,
    isGameOver,
  });
  const showWinUI = winner.showWinUI;
  const winnerTitle =
    winner.kind === 'team'
      ? t('game.reveal.teamWinner', { name: winner.name ?? '' })
      : winner.kind === 'player'
        ? t('game.reveal.playerWinner', { name: winner.name ?? '' })
        : null;

  // Spicy feedback for the round (based on the latest answer so host overrides update it)
  const latestAnswer = answers[answers.length - 1];
  const spicyMessage = useMemo(() => {
    if (!latestAnswer) return null;
    const pool = latestAnswer.isCorrect ? CORRECT_MESSAGES : WRONG_MESSAGES;
    const keys = latestAnswer.isCorrect
      ? FEEDBACK_CORRECT_KEYS
      : FEEDBACK_WRONG_KEYS;
    const index = hashSeed(song.id) % pool.length;
    // The quip comes from the translation, the original text is only a fallback.
    return t(keys[index] ?? keys[0]!, {
      defaultValue: pool[index]!,
    });
  }, [latestAnswer, song.id, t]);
  const spicyColor = latestAnswer
    ? getSpicyColor(latestAnswer.isCorrect, song.id)
    : 'var(--color-text)';

  return (
    <div
      className={[
        'reveal-phase mx-auto px-6 flex flex-col flex-1 min-h-0 overflow-hidden gap-4',
        // WHY the width: the landscape has the whole width of the phase
        // column for the solution and the points — side by side they fit on
        // the screen without scrolling.
        isLandscape ? 'max-w-none py-4' : 'max-w-lg py-6',
      ].join(' ')}
    >
      <div className="reveal-content flex-1 min-h-0 overflow-y-auto">
        {/* ── Spicy Feedback Header ──────────────────────────────── */}
        {spicyMessage && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? { duration: 0 } : undefined}
            className="text-center mb-2"
          >
            <div className="inline-block px-4 py-1 rounded-full border border-[var(--color-border)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] mb-3 text-[10px] font-black uppercase tracking-[0.2em]">
              {t('game.reveal.roundVerdict')}
            </div>
            <h2
              className="text-3xl font-black uppercase italic tracking-tighter drop-shadow-lg"
              style={{ color: spicyColor }}
            >
              {spicyMessage}
            </h2>
            <p className="text-sm font-bold text-[var(--color-text-secondary)] mt-1 uppercase tracking-widest">
              {latestAnswer?.isCorrect
                ? t('game.reveal.fullHit')
                : t('game.reveal.noHit')}
            </p>
          </motion.div>
        )}

        {/* Im Querformat stehen die Lösung und die Punkte nebeneinander — so
          passt die Auflösung auf den Bildschirm, ohne zu scrollen. */}
        <div
          className={
            isLandscape
              ? 'grid grid-cols-2 gap-6 items-start'
              : 'flex flex-col gap-6'
          }
        >
          {/* ── Mode-specific resolution ───────────────────────── */}
          {currentMode === 'timeline' && <TimelineReveal song={song} />}
          {currentMode === 'hint-master' && <HintMasterReveal song={song} />}
          {currentMode === 'lyrics' && <LyricsReveal song={song} />}
          {currentMode === 'vibe-check' && <VibeCheckReveal song={song} />}
          {currentMode === 'survivor' && <SurvivorReveal song={song} />}
          {currentMode === 'cover-confusion' && (
            <CoverConfusionReveal song={song} />
          )}

          {/* ── Points summary ────────────────────────────── */}
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion ? { duration: 0 } : { delay: 0.35 }
            }
            className="rounded-2xl overflow-hidden bg-[var(--color-bg-card)] border border-[var(--color-border)]"
          >
            <div className="px-4 pt-4 pb-2">
              <p className="text-xs font-black uppercase tracking-widest text-[var(--color-text-secondary)]">
                {scoringHeader}
              </p>
            </div>
            <div className="divide-y divide-white/5">
              {[...players]
                .sort((a, b) => b.score - a.score)
                .map((player, rank) => {
                  const earned = pointsOfRound(answers, player.id);
                  const isTop = rank === 0;
                  return (
                    <div
                      key={player.id}
                      className="flex items-center gap-3 px-4 py-3"
                      style={
                        isTop ? { background: 'rgba(255,255,255,0.03)' } : {}
                      }
                    >
                      {/* Rang */}
                      <span className="text-[10px] font-black text-[var(--color-text-secondary)] w-4 tabular-nums text-right shrink-0">
                        {numberFormatter.format(rank + 1)}
                      </span>
                      {/* Avatar */}
                      <span className="text-lg shrink-0" aria-hidden>
                        <PlayerSticker
                          kind={player.avatar}
                          color={player.color}
                          size={26}
                        />
                      </span>
                      {/* Name */}
                      <span
                        className="flex-1 font-bold text-sm truncate"
                        style={{ color: player.color }}
                      >
                        {player.name}
                      </span>
                      {/* This-round delta */}
                      {earned > 0 && (
                        <motion.span
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0, y: -12, scale: 1.4 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : {
                                  type: 'spring',
                                  stiffness: 500,
                                  damping: 20,
                                  delay: 0.5 + rank * 0.07,
                                }
                          }
                          className="font-black text-sm px-2 py-0.5 rounded-lg"
                          style={{
                            color: 'var(--color-success)',
                            backgroundColor: 'rgba(34,197,94,0.12)',
                          }}
                        >
                          {t('game.reveal.pointsAwarded', { count: earned })}
                        </motion.span>
                      )}
                      {/* Total points */}
                      <span className="font-black text-sm tabular-nums opacity-80 w-10 text-right shrink-0">
                        {numberFormatter.format(player.score)}
                      </span>
                    </div>
                  );
                })}
            </div>
          </motion.div>

          {/* ── Power-user menu ───────────────────────────────────── */}
          <RevealPowerMenu
            isLandscape={isLandscape}
            overrideGovernance={overrideGovernance}
            onOverrideCorrect={onOverrideCorrect}
            onOverrideRedraw={onOverrideRedraw}
          />
        </div>
      </div>
      {/* ── Action buttons ───────────────────────────────────── */}
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { delay: 0.4 }}
        className="flex flex-col gap-3 mt-2"
      >
        {showWinUI ? (
          <>
            <p
              role="status"
              aria-live="polite"
              className="text-center font-black text-2xl"
              style={{ color: 'var(--color-secondary)' }}
            >
              {winnerTitle}
            </p>
            <GameAction
              phase="reveal"
              compactLabel={t('game.page.resultsButton')}
            >
              <button
                onClick={onEndGame}
                className="w-full py-4 rounded-2xl text-xl font-black shadow-lg"
                style={{
                  backgroundColor: 'var(--color-secondary)',
                  color: '#000',
                }}
              >
                {t('game.reveal.toWinnerScreen')}
              </button>
            </GameAction>
          </>
        ) : (
          <GameAction
            phase="reveal"
            compactLabel={t('game.page.continueButton')}
          >
            <button
              onClick={onNextRound}
              data-testid="next-round"
              className="w-full py-4 rounded-2xl text-xl font-black shadow-lg hover:opacity-90 transition-opacity"
              style={{
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-on-primary)',
              }}
            >
              {nextRoundLabel}
            </button>
          </GameAction>
        )}
      </motion.div>
    </div>
  );
}
