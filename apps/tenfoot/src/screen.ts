/**
 * The screens of the ten-foot shell.
 *
 * WHAT: the screens the shell draws, the phase they belong to and the text
 * of a failure of the base.
 *
 * WHY THE SCREENS ARE A MODULE OF THEIR OWN: the view draws them, the shell
 * moves between them, and both need their shape — a module keeps the files
 * short and the shape in one place.
 *
 * EXAMPLE: `phaseOf({ kind: 'lobby', mode: 'timeline', round: 1 })` returns
 * the phase `{ phase: 'lobby' }`.
 */

import type { RoundQuestion, RoundReveal } from '../../../src/core/types';
import type { TenFootChoice } from './choices';
import type { Translator } from './strings';
import type { TenFootPhase } from './types';

/** A standing of the finished game. */
export interface TenFootStanding {
  /** The identifier of the player, as the base reports it. */
  id: string;
  /** The name of the player. */
  name: string;
  /** The points of the player. */
  score: number;
}

/** The screen the shell draws. */
export type TenFootScreen =
  | { kind: 'loading' }
  | { kind: 'lobby'; mode: string; round: number }
  | {
      kind: 'question';
      question: RoundQuestion;
      choices: TenFootChoice[];
      hints: string[];
      yearScale: number[];
    }
  | {
      kind: 'reveal';
      reveal: RoundReveal;
      points: number;
      isCorrect: boolean;
    }
  | { kind: 'scores'; standings: TenFootStanding[]; winner: string | null }
  | { kind: 'finished'; winner: string | null }
  | { kind: 'error'; message: string };

/**
 * The phase of a screen.
 *
 * @param screen - The screen of the phase.
 * @returns The phase of the shell.
 */
export function phaseOf(screen: TenFootScreen): TenFootPhase {
  switch (screen.kind) {
    case 'loading':
      return { phase: 'loading' };
    case 'lobby':
      return { phase: 'lobby' };
    case 'question':
      return {
        phase: 'question',
        choices: screen.choices.map((choice) => choice.label),
        yearScale: screen.yearScale,
      };
    case 'reveal':
      return {
        phase: 'reveal',
        title: screen.reveal.title,
        artist: screen.reveal.artist,
        points: screen.points,
      };
    case 'scores':
      return { phase: 'scores' };
    case 'finished':
      return { phase: 'finished' };
    case 'error':
      return { phase: 'error', message: screen.message };
  }
}

/**
 * The text of a failure of the base.
 *
 * WHY THE KEY OF THE BASE: the base names its failures with a key of the
 * translation, so that the shell carries no text of its own.
 *
 * @param failure - The failure of the bridge.
 * @param t - The lookup of the texts.
 * @returns The text of the failure.
 */
export function messageFor(failure: unknown, t: Translator): string {
  const key =
    typeof failure === 'object' && failure !== null && 'messageKey' in failure
      ? String((failure as { messageKey: unknown }).messageKey)
      : 'errors.generic';
  if (t.has(key)) {
    return t.t(key);
  }
  return t.t('common.error');
}
