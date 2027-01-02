/**
 * The choices of a round, as the ten-foot shell offers them.
 *
 * WHAT: the list the player picks from — the options the base offers, or the
 * positions of the timeline — together with the answer the bridge expects.
 *
 * WHY the mapping of the mode is here: the bridge names the kind of an
 * answer by the mode of the round and reads the field that the mode needs
 * (`platform/phomu-wasm/src/answer.rs`). The mapping is the wire contract of
 * the answer — the shell decides no correctness, no points and no mode
 * (`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`). The native shell
 * carries the same mapping (`apps/android/.../ModeAnswerInput.kt`).
 *
 * WHY the positions of the timeline are counted here: the base puts the
 * years on the timeline and the shell has to draw a position for every gap
 * between them. The number of the positions is the number of the gaps, and
 * the base decides which position is the right one
 * (`core/phomu-core/src/session/rounds.rs`). The number carries no answer.
 *
 * EXAMPLE: the question of a timeline round with the years `[1970, 1980]`
 * offers three positions — before 1970, between 1970 and 1980 and after 1980.
 */

import type { AnswerChoice, RoundQuestion } from '../../../src/core/types';
import type { Translator } from './strings';

/** One choice of the player. */
export interface TenFootChoice {
  /** The id of the choice — the element of the focus path. */
  id: string;
  /** The text of the choice. */
  label: string;
  /** The answer the bridge expects. */
  answer: AnswerChoice;
}

/**
 * The choices of the round, in the order the player sees them.
 *
 * @param question - The question of the round.
 * @param t - The lookup of the texts.
 * @returns The choices of the round — empty when the mode needs an answer
 *   that the shell cannot offer.
 */
export function choicesFor(
  question: RoundQuestion,
  t: Translator
): TenFootChoice[] {
  if (question.options.length > 0) {
    const choices: TenFootChoice[] = [];
    question.options.forEach((option, index) => {
      const answer = answerForOption(question.mode, option);
      if (answer !== null) {
        choices.push({ id: `choice-${index}`, label: option, answer });
      }
    });
    return choices;
  }

  if (question.mode === 'timeline') {
    return timelineChoices(question.context.timelineYears, t);
  }

  return [];
}

/**
 * The positions of a timeline, as the player picks one of them.
 *
 * @param years - The years that are on the timeline.
 * @param t - The lookup of the texts.
 * @returns The positions of the timeline.
 */
function timelineChoices(years: number[], t: Translator): TenFootChoice[] {
  const choices: TenFootChoice[] = [];
  for (let slot = 0; slot <= years.length; slot += 1) {
    choices.push({
      id: `choice-${slot}`,
      label: t.t('modes.timeline.slotLabel', {
        position: slot + 1,
        before: years[slot - 1] ?? t.t('modes.timeline.beginning'),
        after: years[slot] ?? t.t('modes.timeline.end'),
      }),
      answer: { kind: 'timeline', slot },
    });
  }
  return choices;
}

/**
 * The answer of a picked option.
 *
 * WHY the modes are named here: the bridge reads the field of the answer
 * that the mode of the round needs. A mode the shell cannot answer has no
 * answer — the round is closed without an answer instead.
 *
 * @param mode - The mode of the round, as the base reports it.
 * @param option - The option the player picked.
 * @returns The answer, or `null` when the mode needs an answer of its own.
 */
function answerForOption(mode: string, option: string): AnswerChoice | null {
  switch (mode) {
    case 'lyrics':
      return { kind: 'lyrics', line: option };
    case 'vibe-check':
      return { kind: 'vibe-check', mood: option, cheatUsed: false };
    case 'cover-confusion':
      return { kind: 'cover-confusion', hintsUsed: 0, pickedArtist: option };
    default:
      return null;
  }
}
