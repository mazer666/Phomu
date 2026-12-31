/**
 * The failure of the core reaches the player.
 *
 * WHAT: the test of the hook that starts the session of the core — a
 * failure of the base has to land in the state of the session, and a
 * success has to clear it again.
 *
 * WHY the test exists: the hook used to write every failure into the
 * console. The player saw a button that did nothing and got no hint. The
 * two failures that were found in production (a catalogue that could not be
 * verified, a rejected queue strategy) had the same effect — nothing.
 *
 * WHY the base is mocked: the base is the Rust part of the product. The
 * test of the shell must be able to make it fail on purpose.
 *
 * WHY the file is a file of its own: the commands of the round have their
 * own file — `useCoreSession.test.ts`. Together the two files held more
 * lines than the gate of the file size allows, and the session of the
 * core and the commands of the round are two responsibilities.
 *
 * EXAMPLE: the base refuses to draw a card — the state holds
 * `game.error.drawFailed`, and the next successful draw clears it.
 */
// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useGameStore } from '@/stores/game-store';
import { CoreError } from '@/core/errors';
import { questionOf, revealOf } from '@/test/core-session-fixtures';
import { commandsOf, mountHook, Probe, run } from '@/test/core-session-harness';

// The base of the product is replaced by spies — the test makes it fail on
// purpose.
const core = vi.hoisted(() => ({
  openSession: vi.fn(),
  drawRandom: vi.fn(),
  drawById: vi.fn(),
  reveal: vi.fn(),
  timeout: vi.fn(),
  advance: vi.fn(),
  skipBrokenSong: vi.fn(),
  yearScale: vi.fn(),
  startTimeline: vi.fn(),
}));

vi.mock('@/core/session-service', () => core);

/**
 * The drawing view of the base — the state of a round that waits for a
 * song.
 *
 * @param roundNumber - The number of the round
 * @param mode - The mode of the round
 * @param autoDraw - Whether the round draws a song on its own
 * @returns The drawing view of the fixture
 */
function drawingOf(
  roundNumber: number,
  mode: 'timeline' | 'lyrics' = 'timeline',
  autoDraw = false
) {
  return { phase: 'drawing', roundNumber, mode, autoDraw };
}

describe('the session of the core', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;

    vi.clearAllMocks();
    core.openSession.mockResolvedValue(drawingOf(1));
    core.drawRandom.mockResolvedValue(questionOf());
    core.drawById.mockResolvedValue(questionOf());
    core.reveal.mockResolvedValue(revealOf());
    core.timeout.mockResolvedValue(revealOf());
    core.advance.mockResolvedValue(drawingOf(2));
    core.skipBrokenSong.mockResolvedValue(drawingOf(2, 'timeline', true));
    core.yearScale.mockResolvedValue([1970, 1980, 1990, 2000, 2010]);
    core.startTimeline.mockImplementation(async (years: number[]) => years);

    useGameStore.getState().initSession();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    // WHY: a mounted hook would hear every change of the store — the next
    // test would change it outside of `act`.
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('writes the failure of the core into the state', async () => {
    core.openSession.mockRejectedValue(new Error('CoreError: session refused'));

    await mountHook(root);

    // The player sees the failure — it is in the state of the session.
    expect(useGameStore.getState().error).toBe('game.error.coreUnavailable');
  });

  it('keeps the technical text of the failure in the console', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    core.openSession.mockRejectedValue(new Error('CoreError: session refused'));

    await mountHook(root);

    // WHY: the developer reads the trace in the console — the player reads
    // the sentence on the screen. Neither of them gets the text of the
    // other.
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('writes the failure of a card that could not be drawn into the state', async () => {
    core.openSession.mockResolvedValue({
      phase: 'drawing',
      roundNumber: 1,
      mode: 'timeline',
      autoDraw: false,
    });
    core.drawRandom.mockRejectedValue(new Error('CoreError: draw refused'));

    await mountHook(root);
    await run(() => commandsOf().drawCard());

    expect(useGameStore.getState().error).toBe('game.error.drawFailed');
  });

  it('writes the failure of a solution that could not be released into the state', async () => {
    core.openSession.mockResolvedValue({
      phase: 'drawing',
      roundNumber: 1,
      mode: 'timeline',
      autoDraw: false,
    });
    core.reveal.mockRejectedValue(new Error('CoreError: reveal refused'));

    await mountHook(root);
    await run(() => commandsOf().releaseSolution());

    expect(useGameStore.getState().error).toBe('game.error.revealFailed');
  });

  it('writes the failure of a round that could not be closed into the state', async () => {
    core.openSession.mockResolvedValue({
      phase: 'drawing',
      roundNumber: 1,
      mode: 'timeline',
      autoDraw: false,
    });
    core.advance.mockRejectedValue(new Error('CoreError: advance refused'));

    await mountHook(root);
    await run(() => commandsOf().closeRound());

    expect(useGameStore.getState().error).toBe('game.error.roundFailed');
  });

  it('clears the failure when the next step works', async () => {
    core.openSession.mockRejectedValue(new Error('CoreError: session refused'));

    await mountHook(root);
    expect(useGameStore.getState().error).toBe('game.error.coreUnavailable');

    // The core works again — the old failure must not stay on the screen.
    core.drawRandom.mockResolvedValue(questionOf());
    await run(() => commandsOf().drawCard());

    expect(useGameStore.getState().error).toBeNull();
  });

  it('keeps the failure of the core when a draw fails after it', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    core.openSession.mockRejectedValue(new Error('CoreError: session refused'));
    core.drawRandom.mockRejectedValue(
      new Error('CoreError: no game is running')
    );

    await mountHook(root);
    await run(() => commandsOf().drawCard());

    // WHY: the session is missing — the draw cannot work. The player sees
    // the cause of the failure and not the symptom of the draw.
    expect(useGameStore.getState().error).toBe('game.error.coreUnavailable');
    consoleError.mockRestore();
  });

  it('does not persist the failure of the session', async () => {
    core.openSession.mockRejectedValue(new Error('CoreError: session refused'));

    await mountHook(root);

    // WHY: a failure belongs to the running session, not to the progress.
    // The stored state of the shell must not carry it.
    const stored = window.localStorage.getItem('phomu-game-state');
    expect(stored).not.toContain('game.error.coreUnavailable');
  });

  it('uses the pack-aware timeline returned with the question', async () => {
    await mountHook(root);
    expect(useGameStore.getState().timelineYears).toEqual([]);
    await run(() => commandsOf().drawCard());
    expect(useGameStore.getState().timelineYears).toEqual(
      questionOf().context.timelineYears
    );
    expect(core.yearScale).not.toHaveBeenCalled();
    expect(core.startTimeline).not.toHaveBeenCalled();
  });

  it('throws away the years of the last game before drawing', async () => {
    useGameStore.setState({ timelineYears: [1700, 1800, 1900] });
    await mountHook(root);
    expect(useGameStore.getState().timelineYears).toEqual([]);
    await run(() => commandsOf().drawCard());
    expect(useGameStore.getState().timelineYears).toEqual([1970, 1980, 1990]);
  });

  it('keeps the growing timeline synchronized on subsequent draws', async () => {
    await mountHook(root);
    await run(() => commandsOf().drawCard());
    const next = questionOf();
    next.context.timelineYears = [1970, 1980, 1985, 1990];
    core.drawRandom.mockResolvedValue(next);
    await run(() => commandsOf().drawCard());
    expect(useGameStore.getState().timelineYears).toEqual(
      next.context.timelineYears
    );
    expect(core.startTimeline).not.toHaveBeenCalled();
  });

  it('closes a round without an answer with the timeout of the core', async () => {
    core.reveal.mockRejectedValue(
      new CoreError(1102, 'errors.answersNotLocked', 'phase=question')
    );

    await mountHook(root);
    await run(() => commandsOf().releaseSolution());

    // WHY: the base releases the solution only after the answers are locked
    // in. A round that nobody answered is closed with the timeout.
    expect(core.timeout).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().currentReveal).not.toBeNull();
    expect(useGameStore.getState().error).toBeNull();
  });

  it('reports a timeout of the core that fails as well', async () => {
    core.reveal.mockRejectedValue(
      new CoreError(1102, 'errors.answersNotLocked', 'phase=question')
    );
    core.timeout.mockRejectedValue(new Error('CoreError: timeout refused'));

    await mountHook(root);
    await run(() => commandsOf().releaseSolution());

    expect(useGameStore.getState().error).toBe('game.error.revealFailed');
  });

  it('draws the song the player chose in the library', async () => {
    useGameStore.setState({ quickSongId: 's-42' });

    await mountHook(root);
    await run(() => commandsOf().drawCard());

    // WHY: the core owns the catalogue — it draws a song by its identifier.
    expect(core.drawById).toHaveBeenCalledWith('s-42');
    expect(core.drawRandom).not.toHaveBeenCalled();
  });

  it('draws a song from the catalogue when the chosen one is unknown', async () => {
    useGameStore.setState({ quickSongId: 's-unknown' });
    core.drawById.mockRejectedValue(
      new CoreError(1204, 'errors.unknownSong', 'songId=s-unknown')
    );

    await mountHook(root);
    await run(() => commandsOf().drawCard());

    // WHY: a song that the player added or changed in the library is not in
    // the catalogue of the core. The round draws a song from the catalogue
    // instead of ending in a dead screen.
    expect(core.drawRandom).toHaveBeenCalled();
    expect(useGameStore.getState().error).toBeNull();
  });
});
