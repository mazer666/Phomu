/**
 * The skip of a broken song.
 *
 * WHAT: the test of the module that skips a song the table cannot play —
 * the core moves the round, the shell follows.
 *
 * WHY the test exists: the core owns the phase of the round. A shell that
 * skips a song on its own leaves the core in the question phase, and the
 * core refuses the next song — the round is stuck with an error on the
 * screen (GAME-013). The order of the two steps is therefore the rule of
 * the module, and a test that does not measure the order measures
 * nothing.
 *
 * WHY a failure is not swallowed: a song that cannot be skipped leaves the
 * round in the phase it stands in, and the caller has to report it. A
 * module that hides the failure would move the shell on its own — the very
 * thing the core does not allow.
 *
 * EXAMPLE: the core refuses the skip — the shell keeps the question of the
 * round and the failure reaches the caller.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useGameStore } from '@/stores/game-store';
import type { RoundQuestion } from '@/core/types';
import { skipBrokenSong } from './skip-song';

// The base of the product is replaced by a spy — the test makes it fail on
// purpose.
const core = vi.hoisted(() => ({
  skipBrokenSong: vi.fn(),
}));

vi.mock('@/core/session-service', () => core);

/**
 * A question of a round, as the core hands it over.
 *
 * WHY the question carries no solution: the question of a running round is
 * the question of the base, and the base knows no answer before the
 * answers are locked in.
 *
 * @returns The question of the fixture
 */
function questionOf(): RoundQuestion {
  return {
    phase: 'question',
    roundNumber: 1,
    mode: 'timeline',
    hints: [],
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
 * The action of the store that skips the song of the round.
 *
 * WHY the original is kept: the store owns the action for the whole file,
 * and the test only observes it.
 */
const originalSkipBrokenSong = useGameStore.getState().skipBrokenSong;

describe('the skip of a broken song', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    core.skipBrokenSong.mockResolvedValue({
      phase: 'drawing',
      roundNumber: 2,
      mode: 'timeline',
      autoDraw: true,
    });

    useGameStore.getState().initSession();
    useGameStore.setState({
      roundPhase: 'question',
      currentQuestion: questionOf(),
      currentReveal: null,
      currentSongSource: 'random',
      autoDrawIntent: false,
    });
  });

  afterEach(() => {
    // WHY: a spy of the action must not survive into the next test — the
    // store is the state of the whole file.
    useGameStore.setState({ skipBrokenSong: originalSkipBrokenSong });
  });

  it('asks the core before the shell moves the round on', async () => {
    const order: string[] = [];
    core.skipBrokenSong.mockImplementation(async () => {
      order.push('core');
      return {
        phase: 'drawing',
        roundNumber: 2,
        mode: 'timeline',
        autoDraw: true,
      };
    });
    useGameStore.setState({
      skipBrokenSong: (() => {
        order.push('shell');
        originalSkipBrokenSong();
      }) as typeof originalSkipBrokenSong,
    });

    await skipBrokenSong();

    // WHY: the core moves the round, the shell follows. A shell that
    // moves first would draw a song while the core still stands in the
    // question phase — and the core would refuse it.
    expect(order).toEqual(['core', 'shell']);
  });

  it('draws the next song when the broken song was drawn', async () => {
    await skipBrokenSong();

    // WHY: a song that was drawn is replaced — the shell draws the next
    // one on its own.
    expect(useGameStore.getState().roundPhase).toBe('drawing');
    expect(useGameStore.getState().currentQuestion).toBeNull();
    expect(useGameStore.getState().currentReveal).toBeNull();
    expect(useGameStore.getState().autoDrawIntent).toBe(true);
  });

  it('keeps the song when the broken song was scanned', async () => {
    useGameStore.setState({ currentSongSource: 'qr' });

    await skipBrokenSong();

    // WHY: a scanned card is the choice of the player — the round waits
    // for a new card instead of drawing a song on its own.
    expect(useGameStore.getState().roundPhase).toBe('drawing');
    expect(useGameStore.getState().currentQuestion).not.toBeNull();
    expect(useGameStore.getState().autoDrawIntent).toBe(false);
  });

  it('reports a song that cannot be skipped', async () => {
    const shellSkip = vi.fn();
    core.skipBrokenSong.mockRejectedValue(
      new Error('CoreError: skip refused')
    );
    useGameStore.setState({
      skipBrokenSong: shellSkip as unknown as typeof originalSkipBrokenSong,
    });

    await expect(skipBrokenSong()).rejects.toThrow('skip refused');

    // WHY: the shell does not move the round on its own — the core holds
    // the phase, and the round stays where the core left it.
    expect(shellSkip).not.toHaveBeenCalled();
    expect(useGameStore.getState().roundPhase).toBe('question');
    expect(useGameStore.getState().currentQuestion).not.toBeNull();
  });
});
