/**
 * Per-mode pure rule functions for the six game modes.
 *
 * Extracted from `src/utils/mode-rules.ts` and re-exported there so all
 * callers keep their existing import path.
 */
import { PHOMU_CONFIG } from '@/config/game-config';
import {
  COVER_CONFUSION_POINTS_BY_HINTS,
  COVER_CONFUSION_VARIATION_POINTS,
  LYRICS_BONUS_POINTS,
  LYRICS_POINTS,
  SURVIVOR_POINTS,
  TIMELINE_REMOVAL_THRESHOLD,
  VIBE_CHECK_POINTS,
  VIBE_CHECK_POINTS_CHEATED,
} from './constants';

// ─── Timeline ──────────────────────────────────────────────────────

/**
 * Returns all accepted slot indexes for a song year.
 *
 * WHY: the canonical slot is the first index whose year is greater than the
 * song year. If the year already occurs on the timeline, the slot before and
 * after the duplicate are accepted as well.
 */
export function timelineValidSlots(
  songYear: number,
  sortedYears: number[]
): Set<number> {
  const slots = new Set<number>();

  let canonical = sortedYears.length;
  for (let i = 0; i < sortedYears.length; i++) {
    if (songYear < sortedYears[i]!) {
      canonical = i;
      break;
    }
  }
  slots.add(canonical);

  for (let i = 0; i < sortedYears.length; i++) {
    if (sortedYears[i] === songYear) {
      slots.add(i);
      slots.add(i + 1);
    }
  }

  return slots;
}

/**
 * The canonical slot of a song year — the slot the timeline highlights.
 *
 * EXAMPLE: years [1970, 1980, 1990], song year 1985 → 1.
 */
export function timelineCanonicalSlot(
  songYear: number,
  sortedYears: number[]
): number {
  for (let i = 0; i < sortedYears.length; i++) {
    if (songYear < sortedYears[i]!) return i;
  }
  return sortedYears.length;
}

/**
 * Timeline points: the longer the timeline, the more points — capped.
 *
 * EXAMPLE: 3 years on the timeline, maximum 5 → 4 points.
 */
export function timelinePoints(yearCount: number, maxPoints: number): number {
  return Math.min(yearCount + 1, maxPoints);
}

/**
 * The effect of a correct timeline answer on the timeline itself.
 *
 * WHY: a duplicate year is added and removed again immediately; from more
 * than ten years on the player is offered the removal of one year.
 */
export function timelineAnswerEffect(
  years: number[],
  songYear: number
): { isDuplicate: boolean; removalOffered: boolean } {
  const isDuplicate = years.includes(songYear);
  return {
    isDuplicate,
    removalOffered:
      !isDuplicate && years.length + 1 > TIMELINE_REMOVAL_THRESHOLD,
  };
}

// ─── Hint-Master ───────────────────────────────────────────────────

/**
 * The point value of a hint level (1 → 5 points, 5 → 1 point).
 *
 * EXAMPLE: level 3 → 3 points.
 */
export function hintMasterPoints(level: number): number {
  return PHOMU_CONFIG.HINT_MASTER_POINTS[level - 1] ?? 1;
}

/**
 * The result of the Hint-Master self-assessment.
 *
 * WHY: "both" gives the full amount, "artist" and "title" half (rounded up),
 * "nothing" gives nothing.
 *
 * EXAMPLE: level 4, "artist" → { isCorrect: true, points: 1 }.
 */
export function hintMasterAward(
  level: number,
  knew: 'both' | 'artist' | 'title' | 'none'
): { isCorrect: boolean; points: number } {
  const points = hintMasterPoints(level);
  return {
    isCorrect: knew !== 'none',
    points:
      knew === 'both' ? points : knew === 'none' ? 0 : Math.ceil(points / 2),
  };
}

// ─── Lyrics Labyrinth ───────────────────────────────────────────────

/**
 * The result of the Lyrics Labyrinth answer.
 *
 * EXAMPLE: the fake line was picked → { isCorrect: true, points: 4 }.
 */
export function lyricsAward(isFake: boolean): {
  isCorrect: boolean;
  points: number;
} {
  return { isCorrect: isFake, points: isFake ? LYRICS_POINTS : 0 };
}

/**
 * The result of the Lyrics Labyrinth bonus round (song without lyrics).
 *
 * EXAMPLE: claimed → { isCorrect: true, points: 2 }.
 */
export function lyricsBonusAward(claimed: boolean): {
  isCorrect: boolean;
  points: number;
} {
  return { isCorrect: claimed, points: claimed ? LYRICS_BONUS_POINTS : 0 };
}

// ─── Vibe-Check ─────────────────────────────────────────────────────

/**
 * The result of a Vibe-Check answer.
 *
 * EXAMPLE: mood "Dance Floor" is not in the song's moods → 0 points.
 */
export function vibeCheckAward(
  songMoods: string[],
  mood: string,
  cheatUsed: boolean
): { isCorrect: boolean; points: number } {
  const isCorrect = songMoods.includes(mood);
  return {
    isCorrect,
    points: isCorrect
      ? cheatUsed
        ? VIBE_CHECK_POINTS_CHEATED
        : VIBE_CHECK_POINTS
      : 0,
  };
}

// ─── Survivor ──────────────────────────────────────────────────────

/**
 * The result of a Survivor answer.
 *
 * EXAMPLE: guessed "one-hit wonder", the song is not one → 0 points.
 */
export function survivorAward(
  isOneHitWonder: boolean,
  guessedOneHit: boolean
): { isCorrect: boolean; points: number } {
  const isCorrect = guessedOneHit === isOneHitWonder;
  return { isCorrect, points: isCorrect ? SURVIVOR_POINTS : 0 };
}

// ─── Cover Confusion ────────────────────────────────────────────────

/**
 * The point value of the Cover Confusion mode by the number of hints used.
 *
 * EXAMPLE: two hints used → 3 points.
 */
export function coverConfusionPoints(hintsUsed: number): number {
  return COVER_CONFUSION_POINTS_BY_HINTS[
    Math.min(hintsUsed, COVER_CONFUSION_POINTS_BY_HINTS.length - 1)
  ]!;
}

/**
 * The result of a Cover Confusion answer (self-assessment or artist choice).
 *
 * EXAMPLE: three hints used and correct → { isCorrect: true, points: 2 }.
 */
export function coverConfusionAward(
  hintsUsed: number,
  correct: boolean
): { isCorrect: boolean; points: number } {
  return {
    isCorrect: correct,
    points: correct ? coverConfusionPoints(hintsUsed) : 0,
  };
}

/**
 * The result of the Cover Confusion variation "cover or original?".
 *
 * EXAMPLE: the song has a cover link and the player answered "cover" → 3 points.
 */
export function coverConfusionVariationAward(
  guessCover: boolean,
  actuallyCover: boolean
): { isCorrect: boolean; points: number } {
  const isCorrect = guessCover === actuallyCover;
  return {
    isCorrect,
    points: isCorrect ? COVER_CONFUSION_VARIATION_POINTS : 0,
  };
}
