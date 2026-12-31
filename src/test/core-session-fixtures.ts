/**
 * The fixtures of the session of the core.
 *
 * WHAT: the question and the reveal of a round, as the core hands them
 * over — the shapes that the tests of the session need.
 *
 * WHY a module of their own: the tests of the session of the core grew
 * past the limit of a file, and the fixtures were the part that both of
 * them used. The fixtures live apart now, so that a test file holds the
 * tests and nothing else.
 *
 * WHY the years are on the question: the core owns the timeline of the
 * round and hands it over with the question — the shell draws what the
 * core knows.
 *
 * EXAMPLE: the question of the fixture is a timeline question with three
 * years on the timeline.
 */
import type { RoundQuestion, RoundReveal } from '@/core/types';

/**
 * A question of a round, as the core hands it over.
 *
 * @returns The question of the fixture
 */
export function questionOf(): RoundQuestion {
  return {
    phase: 'question',
    roundNumber: 1,
    mode: 'timeline',
    hints: ['', '', '', '', ''],
    options: [],
    identity: null,
    pointsPossible: 5,
    answersLocked: false,
    songId: 's-a',
    media: {
      youtube: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
      youtubeAlternatives: [],
      spotify: null,
      spotifyFreePreview: null,
      amazonMusic: null,
      amazonPrimePreview: null,
      coverLink: null,
      startSeconds: 0,
      endSeconds: 0,
    },
    context: {
      timelineYears: [1970, 1980, 1990],
      genre: 'Rock',
      pack: null,
    },
  };
}

/**
 * A reveal of a round, as the core hands it over.
 *
 * @returns The reveal of the fixture
 */
export function revealOf(): RoundReveal {
  return {
    phase: 'reveal',
    roundNumber: 1,
    mode: 'timeline',
    title: 'Example Song',
    artist: 'The Example',
    year: 1985,
    isCorrect: false,
    pointsAwarded: 0,
    timelineYears: [1970, 1980, 1990],
    song: null,
  };
}
