/**
 * The skip of a broken song.
 *
 * WHY this module exists: the core owns the phase of the round. A shell
 * that skips a song on its own leaves the core in the question phase, and
 * the core refuses the next song — the round is stuck with an error on the
 * screen (GAME-013). The skip therefore asks the core first and moves the
 * state of the shell afterwards.
 *
 * The rule in one sentence: **the core moves the round, the shell follows.**
 */

import { skipBrokenSong as skipBrokenSongInBase } from '@/core/session-service';
import { useGameStore } from '@/stores/game-store';

/**
 * Skips a broken song: the core returns the round to the drawing phase, and
 * the shell follows with its own state.
 *
 * WHY the order: the shell sets the intent to draw the next song. If the
 * shell set that intent before the core was asked, the shell would draw a
 * song while the core still stands in the question phase — and the core
 * would refuse it.
 *
 * WHY a failure is not swallowed: a song that cannot be skipped leaves the
 * round in the phase it stands in. The caller reports it.
 */
export async function skipBrokenSong(): Promise<void> {
  await skipBrokenSongInBase();
  useGameStore.getState().skipBrokenSong();
}
