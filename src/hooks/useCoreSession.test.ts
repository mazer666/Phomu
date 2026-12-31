/**
 * The commands of the round of the core.
 *
 * WHAT: the test of the commands of the round — the skip of a broken song,
 * the round that ends without an answer, the closing of a round and the
 * wait for the session of the core.
 *
 * WHY the test exists: the core owns the round. A command of the shell
 * that runs before the core is ready asks the base for a song while the
 * base has no session, and the round ends in a failure the player sees.
 * The order of the steps is the rule of the hook, and only a test can hold
 * it in place.
 *
 * WHY the base is mocked: the base is the Rust part of the product. The
 * test of the shell must be able to make it fail on purpose.
 *
 * EXAMPLE: the core refuses to skip a broken song — the state holds
 * `game.error.drawFailed`, and the round stays in the question phase.
 */
// @vitest-environment jsdom
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useGameStore } from '@/stores/game-store';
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

describe('the commands of the round', () => {
  let container: HTMLDivElement;
  let root: Root;

  /**
   * The action of the store that sets the mode of the round.
   *
   * WHY the original is kept: the tests below replace the action with a
   * spy — the action belongs to the store, and the store keeps it for the
   * whole file.
   */
  const originalSetCurrentMode = useGameStore.getState().setCurrentMode;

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

    useGameStore.getState().initSession();

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    // WHY: a spy of the action must not survive into the next test — the
    // store is the state of the whole file.
    useGameStore.setState({ setCurrentMode: originalSetCurrentMode });
  });

  it('asks the core before the shell moves the round on', async () => {
    await mountHook(root);
    await run(() => commandsOf().drawCard());
    expect(useGameStore.getState().roundPhase).toBe('question');

    await run(() => commandsOf().skipBrokenSong());

    // WHY: the base holds the phase of the round. A shell that skips on
    // its own leaves the core in the question phase, and the core refuses
    // the next song (GAME-013).
    expect(core.skipBrokenSong).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().roundPhase).toBe('drawing');
    expect(useGameStore.getState().currentQuestion).toBeNull();
    expect(useGameStore.getState().error).toBeNull();
  });

  it('takes the mode of the round from the core', async () => {
    core.skipBrokenSong.mockResolvedValue(drawingOf(2, 'lyrics', true));

    await mountHook(root);
    await run(() => commandsOf().skipBrokenSong());

    // WHY: the core draws the mode of every round — the shell only shows
    // it.
    expect(useGameStore.getState().currentMode).toBe('lyrics');
  });

  it('keeps the mode of the round when the core names none', async () => {
    core.skipBrokenSong.mockResolvedValue({ ...drawingOf(2), mode: null });

    await mountHook(root);
    // WHY: the start of the session sets the mode of the round — the test
    // changes it afterwards, so that the skip is the only thing that could
    // change it.
    useGameStore.setState({ currentMode: 'lyrics' });
    await run(() => commandsOf().skipBrokenSong());

    // WHY: a view without a mode is not an order — the round keeps the
    // mode it had.
    expect(useGameStore.getState().currentMode).toBe('lyrics');
  });

  it('reports a broken song that cannot be skipped', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    core.skipBrokenSong.mockRejectedValue(
      new Error('CoreError: skip refused')
    );

    await mountHook(root);
    await run(() => commandsOf().drawCard());
    await run(() => commandsOf().skipBrokenSong());

    // WHY: the player sees the failure — the round stays in the phase it
    // stands in, because the core refused the skip.
    expect(useGameStore.getState().error).toBe('game.error.drawFailed');
    expect(useGameStore.getState().roundPhase).toBe('question');
    consoleError.mockRestore();
  });

  it('closes a round without an answer with the timeout of the core', async () => {
    await mountHook(root);
    await run(() => commandsOf().endRoundWithoutAnswer());

    // WHY: the core refuses to release the solution while the answers are
    // not locked in — the timeout locks the round and releases the
    // solution in one go (C-3).
    expect(core.timeout).toHaveBeenCalledTimes(1);
    expect(core.reveal).not.toHaveBeenCalled();
    expect(useGameStore.getState().currentReveal).not.toBeNull();
    expect(useGameStore.getState().error).toBeNull();
  });

  it('reports a round without an answer that cannot be closed', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    core.timeout.mockRejectedValue(new Error('CoreError: timeout refused'));

    await mountHook(root);
    await run(() => commandsOf().endRoundWithoutAnswer());

    expect(useGameStore.getState().error).toBe('game.error.revealFailed');
    expect(useGameStore.getState().currentReveal).toBeNull();
    consoleError.mockRestore();
  });

  it('takes the mode of the core when the round is in the drawing phase', async () => {
    const setCurrentMode = vi.fn();
    useGameStore.setState({ setCurrentMode });
    core.advance.mockResolvedValue({
      phase: 'drawing',
      roundNumber: 2,
      mode: 'lyrics',
      autoDraw: false,
    });

    await mountHook(root);
    // WHY the reset: the start of the session sets the mode as well — the
    // test measures the closing of the round alone.
    setCurrentMode.mockClear();
    await run(() => commandsOf().closeRound());

    expect(setCurrentMode).toHaveBeenCalledWith('lyrics');
  });

  it('leaves the mode of the round alone when the core is not in the drawing phase', async () => {
    const setCurrentMode = vi.fn();
    useGameStore.setState({ setCurrentMode });
    core.advance.mockResolvedValue({
      phase: 'reveal',
      roundNumber: 2,
      mode: 'lyrics',
      title: 'Example Song',
      artist: 'The Example',
      year: 1985,
      isCorrect: false,
      pointsAwarded: 0,
      timelineYears: [],
      song: null,
    });

    await mountHook(root);
    setCurrentMode.mockClear();
    await run(() => commandsOf().closeRound());

    // WHY: the guard keeps the mode of the round when the core does not
    // stand in the drawing phase — the shell does not invent a mode for a
    // round that the core has not prepared.
    expect(setCurrentMode).not.toHaveBeenCalled();
  });

  it('waits for the session of the core before it draws a card', async () => {
    let resolveSession!: (view: {
      phase: 'drawing';
      roundNumber: number;
      mode: 'timeline';
      autoDraw: boolean;
    }) => void;
    const pendingSession = new Promise<{
      phase: 'drawing';
      roundNumber: number;
      mode: 'timeline';
      autoDraw: boolean;
    }>((resolve) => {
      resolveSession = resolve;
    });
    let sessionOpened = false;
    core.openSession.mockImplementation(() =>
      pendingSession.then((view) => {
        sessionOpened = true;
        return view;
      })
    );
    core.drawRandom.mockImplementation(async () => {
      if (!sessionOpened) {
        throw new Error('no game is running');
      }
      return questionOf();
    });

    await mountHook(root);

    let drawPromise!: Promise<void>;
    await act(async () => {
      drawPromise = commandsOf().drawCard();
      await Promise.resolve();
    });

    // WHY: the core has no session yet — a card that is drawn now would
    // fail with "no game is running".
    expect(core.drawRandom).not.toHaveBeenCalled();

    await act(async () => {
      resolveSession({
        phase: 'drawing',
        roundNumber: 1,
        mode: 'timeline',
        autoDraw: false,
      });
      await drawPromise;
    });

    expect(core.drawRandom).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().currentQuestion).not.toBeNull();
    expect(useGameStore.getState().error).toBeNull();
  });
});
