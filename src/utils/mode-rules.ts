/**
 * Mode rules — the pure game logic of the six modes
 *
 * WHY: the rules of a mode (which answer is correct, how many points it is
 * worth) lived inside the React components of `src/components/game/modes/`.
 * A rule that is only reachable through a component cannot be replayed by a
 * second implementation (the Rust core) and cannot be compared with it.
 * This module holds the rules as pure functions; the components call them,
 * so the component and the conformance runner execute the *same* code.
 *
 * The extraction is behaviour-preserving: the functions below are the
 * expressions that were previously inline in the components, with the
 * literals named. See `docs/acceptance/P0-ACCEPTANCE.md` § 2 for the list of
 * the touched files.
 *
 * WHAT: every function here is pure — no store access, no React, no I/O.
 */
import type { GameMode } from '@/config/game-config';
import type { GameConfig } from '@/types/game-state';
import {
  coverConfusionAward,
  coverConfusionVariationAward,
  hintMasterAward,
  lyricsAward,
  lyricsBonusAward,
  survivorAward,
  timelinePoints,
  timelineValidSlots,
  vibeCheckAward,
} from './mode-rules/per-mode';

export {
  CHEAT_PENALTY_HINT_MASTER_MUSIC,
  CHEAT_PENALTY_SURVIVOR,
  CHEAT_PENALTY_TIMELINE_DECADE,
  CHEAT_PENALTY_TIMELINE_JOKER,
  COVER_CONFUSION_POINTS_BY_HINTS,
  COVER_CONFUSION_VARIATION_POINTS,
  LYRICS_BONUS_POINTS,
  LYRICS_POINTS,
  SURVIVOR_POINTS,
  TIMELINE_REMOVAL_THRESHOLD,
  VIBE_CHECK_POINTS,
  VIBE_CHECK_POINTS_CHEATED,
} from './mode-rules/constants';

export {
  coverConfusionAward,
  coverConfusionPoints,
  coverConfusionVariationAward,
  hintMasterAward,
  hintMasterPoints,
  lyricsAward,
  lyricsBonusAward,
  survivorAward,
  timelineAnswerEffect,
  timelineCanonicalSlot,
  timelinePoints,
  timelineValidSlots,
  vibeCheckAward,
} from './mode-rules/per-mode';

// ─── Central scoring ───────────────────────────────────────────────

/** The label that is stored with an answer. */
export function answerLabel(isCorrect: boolean): string {
  return isCorrect ? 'correct' : 'incorrect';
}

/**
 * The time decay of the point value.
 *
 * WHY: a late correct answer is worth less — but never less than
 * `minPointsPerCorrect`.
 *
 * EXAMPLE: 5 points base, 20 s, grace 5 s, step 5 s/point, minimum 1 → 3 points.
 */
export function resolveAnswerPoints(
  basePoints: number,
  isCorrect: boolean,
  answeredInSeconds: number | undefined,
  config: Pick<
    GameConfig,
    | 'timeDecayEnabled'
    | 'timeDecayGraceSeconds'
    | 'timeDecayStepSeconds'
    | 'timeDecayStepPoints'
    | 'minPointsPerCorrect'
  >
): number {
  if (
    !isCorrect ||
    !config.timeDecayEnabled ||
    typeof answeredInSeconds !== 'number'
  ) {
    return basePoints;
  }

  const overtime = Math.max(
    0,
    answeredInSeconds - config.timeDecayGraceSeconds
  );
  const decaySteps = Math.floor(
    overtime / Math.max(1, config.timeDecayStepSeconds)
  );
  const decayPoints = decaySteps * config.timeDecayStepPoints;
  return Math.max(config.minPointsPerCorrect, basePoints - decayPoints);
}

// ─── The mode registry ─────────────────────────────────────────────

/** The song properties a mode rule may read. */
export interface ModeSong {
  id: string;
  year: number;
  mood: string[];
  isOneHitWonder: boolean;
  artist: string;
  links: { coverLink?: string };
}

/** The state a mode rule may read besides the song. */
export interface ModeContext {
  timelineYears: number[];
  config: GameConfig;
}

/** The answer of a player, normalised across the six modes. */
export type ModeAnswer =
  | { kind: 'timeline'; slot: number }
  | {
      kind: 'hint-master';
      level: number;
      knew: 'both' | 'artist' | 'title' | 'none';
    }
  | { kind: 'lyrics'; picked: 'fake' | 'real' }
  | { kind: 'lyrics-bonus'; claimed: boolean }
  | { kind: 'vibe-check'; mood: string; cheatUsed?: boolean }
  | { kind: 'survivor'; guessedOneHit: boolean }
  | {
      kind: 'cover-confusion';
      hintsUsed: number;
      pickedArtist?: string;
      selfAssess?: boolean;
    }
  | { kind: 'cover-confusion-variation'; guessCover: boolean };

/**
 * Evaluates one answer of one mode — the single entry point of the rules.
 *
 * WHY: the conformance runner needs one addressable rule per mode; the
 * components call the same per-mode functions.
 *
 * EXAMPLE: mode "vibe-check", mood "Chill" on a song whose moods are ["Chill"]
 *          → { isCorrect: true, points: 2 }.
 */
export function evaluateModeAnswer(
  mode: GameMode | string,
  answer: ModeAnswer,
  song: ModeSong,
  context: ModeContext
): { isCorrect: boolean; points: number } {
  switch (answer.kind) {
    case 'timeline': {
      const slots = timelineValidSlots(song.year, context.timelineYears);
      const isCorrect = slots.has(answer.slot);
      return {
        isCorrect,
        points: isCorrect
          ? timelinePoints(
              context.timelineYears.length,
              context.config.timelineMaxPoints
            )
          : 0,
      };
    }
    case 'hint-master':
      return hintMasterAward(answer.level, answer.knew);
    case 'lyrics':
      return lyricsAward(answer.picked === 'fake');
    case 'lyrics-bonus':
      return lyricsBonusAward(answer.claimed);
    case 'vibe-check':
      return vibeCheckAward(song.mood, answer.mood, answer.cheatUsed ?? false);
    case 'survivor':
      return survivorAward(song.isOneHitWonder, answer.guessedOneHit);
    case 'cover-confusion': {
      const correct =
        answer.pickedArtist !== undefined
          ? answer.pickedArtist === song.artist
          : (answer.selfAssess ?? false);
      return coverConfusionAward(answer.hintsUsed, correct);
    }
    case 'cover-confusion-variation':
      return coverConfusionVariationAward(
        answer.guessCover,
        Boolean(song.links.coverLink)
      );
    default: {
      // The mode parameter is part of the signature for the callers that
      // dispatch by mode; an unknown answer kind is a programming error.
      const exhaustive: never = answer;
      throw new Error(
        `unknown mode answer: ${JSON.stringify(exhaustive)} (mode ${mode})`
      );
    }
  }
}
