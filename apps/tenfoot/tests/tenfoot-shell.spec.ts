/**
 * The pure parts of the ten-foot shell.
 *
 * WHAT: the test of the parts of the shell that decide nothing about the
 * game — the lookup of the texts, the keys of the remote, the choices of a
 * round and the hints of a round.
 *
 * WHY THE TEST EXISTS: the journey test
 * (`apps/webos/tests/remote_journey.spec.ts`) plays the game with the real
 * base. It exercises the Timeline mode. The modes whose answer is a picked
 * option and the rules of the text lookup need a test of their own.
 *
 * EXAMPLE: `npx vitest run --config apps/tenfoot/vitest.config.ts`.
 */

import { describe, expect, it } from 'vitest';
import type { RoundQuestion } from '../../../src/core/types';
import { choicesFor } from '../src/choices';
import { hintsFor } from '../src/hints';
import {
  KEY_BACK,
  KEY_DOWN,
  KEY_LEFT,
  KEY_OK,
  KEY_RIGHT,
  KEY_UP,
  isNavigationKey,
} from '../src/keys';
import { createTranslator, modeKey } from '../src/strings';

/**
 * The question of a round, as the base would hand it over.
 *
 * @param overrides The parts of the question that the test changes.
 * @returns The question of a round.
 */
function questionOf(overrides: Partial<RoundQuestion> = {}): RoundQuestion {
  return {
    phase: 'question',
    roundNumber: 1,
    mode: 'timeline',
    hints: ['a hint of the song'],
    options: [],
    identity: null,
    pointsPossible: 5,
    answersLocked: false,
    songId: 'song-1',
    media: {
      youtube: 'https://www.youtube.com/watch?v=abc',
      youtubeAlternatives: [],
      spotify: null,
      spotifyFreePreview: null,
      amazonMusic: null,
      amazonPrimePreview: null,
      coverLink: null,
      startSeconds: 0,
      endSeconds: 30,
    },
    context: { timelineYears: [1970, 1980], genre: 'pop', pack: null },
    ...overrides,
  };
}

/**
 * The translator of the test — the same lookup the shell uses.
 */
const t = createTranslator({
  'common.appName': 'Phomu',
  'common.error': 'Error',
  'modes.timeline.slotLabel':
    'Position {{position}}: between {{before}} and {{after}}',
  'modes.timeline.beginning': 'the beginning',
  'modes.timeline.end': 'the end',
});

describe('the ten-foot shell', () => {
  it('fills the placeholders of a text and shows the key of a missing text', () => {
    expect(t.t('modes.timeline.slotLabel', { position: 1 })).toBe(
      'Position 1: between {{before}} and {{after}}'
    );
    expect(t.t('common.appName')).toBe('Phomu');
    expect(t.t('a.key.that.does.not.exist')).toBe('a.key.that.does.not.exist');
    expect(t.has('common.appName')).toBe(true);
    expect(t.has('a.key.that.does.not.exist')).toBe(false);
  });

  it('knows the navigation keys and nothing else', () => {
    expect(isNavigationKey(KEY_UP)).toBe(true);
    expect(isNavigationKey(KEY_DOWN)).toBe(true);
    expect(isNavigationKey(KEY_LEFT)).toBe(true);
    expect(isNavigationKey(KEY_RIGHT)).toBe(true);
    expect(isNavigationKey(KEY_OK)).toBe(false);
    expect(isNavigationKey(KEY_BACK)).toBe(false);
  });

  it('derives the key of the label of a mode from the name of the base', () => {
    expect(modeKey('timeline')).toBe('timeline');
    expect(modeKey('hint-master')).toBe('hintMaster');
    expect(modeKey('vibe-check')).toBe('vibeCheck');
    expect(modeKey('cover-confusion')).toBe('coverConfusion');
  });

  it('offers one position per gap of the timeline', () => {
    const choices = choicesFor(questionOf(), t);

    expect(choices).toHaveLength(3);
    expect(choices[0].label).toBe('Position 1: between the beginning and 1970');
    expect(choices[1].label).toBe('Position 2: between 1970 and 1980');
    expect(choices[2].label).toBe('Position 3: between 1980 and the end');
    expect(choices.map((choice) => choice.id)).toEqual([
      'choice-0',
      'choice-1',
      'choice-2',
    ]);
    expect(choices[1].answer).toEqual({ kind: 'timeline', slot: 1 });
  });

  it('answers a picked option with the kind of the mode of the round', () => {
    const lyrics = choicesFor(
      questionOf({
        mode: 'lyrics',
        options: ['a real line', 'an invented line'],
      }),
      t
    );
    expect(lyrics[1].answer).toEqual({
      kind: 'lyrics',
      line: 'an invented line',
    });

    const vibe = choicesFor(
      questionOf({ mode: 'vibe-check', options: ['happy'] }),
      t
    );
    expect(vibe[0].answer).toEqual({
      kind: 'vibe-check',
      mood: 'happy',
      cheatUsed: false,
    });

    const cover = choicesFor(
      questionOf({ mode: 'cover-confusion', options: ['an artist'] }),
      t
    );
    expect(cover[0].answer).toEqual({
      kind: 'cover-confusion',
      hintsUsed: 0,
      pickedArtist: 'an artist',
    });
  });

  it('offers no choice for a mode that needs an answer of its own', () => {
    expect(choicesFor(questionOf({ mode: 'survivor' }), t)).toHaveLength(0);
    expect(choicesFor(questionOf({ mode: 'hint-master' }), t)).toHaveLength(0);
  });

  it('keeps the hints of the song out of the timeline', () => {
    expect(hintsFor(questionOf())).toHaveLength(0);
    expect(hintsFor(questionOf({ mode: 'lyrics' }))).toEqual([
      'a hint of the song',
    ]);
  });
});
