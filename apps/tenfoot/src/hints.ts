/**
 * The hints of a round, as the ten-foot shell shows them.
 *
 * WHAT: the hints of the question that the shell puts on the screen.
 *
 * WHY THE TIMELINE HAS NO HINT: the hints of the base describe the song and
 * mention the year of the release — and the year is the answer of the
 * Timeline mode. A shell that shows them puts the solution on the screen
 * before the reveal (`docs/spec/REQUIREMENTS-PLATFORM.md`, `CORE-106`). The
 * web shell answers the same problem with the hints of the decade
 * (`src/components/game/modes/timeline-hints.ts`); the ten-foot shell shows
 * no hint in that mode.
 *
 * WHY THE OTHER MODES KEEP THEIR HINTS: the hints of the base are censored
 * by the base — the artist and the title are replaced — and they carry no
 * answer of the mode.
 *
 * EXAMPLE: `hintsFor(question)` returns the hints of the question.
 */

import type { RoundQuestion } from '../../../src/core/types';

/**
 * The hints of the round, as the shell shows them.
 *
 * @param question - The question of the round.
 * @returns The hints of the round.
 */
export function hintsFor(question: RoundQuestion): string[] {
  if (question.mode === 'timeline') {
    return [];
  }
  return question.hints;
}
