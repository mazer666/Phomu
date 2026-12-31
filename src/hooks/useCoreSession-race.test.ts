/**
 * The race between opening a core session and drawing the first card.
 *
 * WHAT: verifies that `drawCard()` awaits a pending `openSession()` call before
 * invoking `drawRandom()` on the core.
 *
 * WHY the test exists: if a player triggers `drawCard()` while `openSession()`
 * is still in flight, calling `drawRandom()` immediately fails with
 * `"no game is running"`.
 */
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useGameStore } from '@/stores/game-store';
import type { RoundQuestion } from '@/core/types';
import { useCoreRound, type CoreRound } from './useCoreSession';

const core = vi.hoisted(() => ({
  openSession: vi.fn(),
  drawRandom: vi.fn(),
  drawById: vi.fn(),
  reveal: vi.fn(),
  timeout: vi.fn(),
  advance: vi.fn(),
  yearScale: vi.fn(),
  startTimeline: vi.fn(),
}));

vi.mock('@/core/session-service', () => core);

/** The commands of the round, as the last mounted hook returned them. */
let commands: CoreRound | null = null;

/**
 * The probe of the test: it mounts the hook and keeps its commands.
 */
function Probe() {
  const round = useCoreRound();
  useEffect(() => {
    commands = round;
  }, [round]);
  return null;
}

/**
 * A question of a round, as the core hands it over.
 *
 * @returns The question of the fixture
 */
function questionOf(): RoundQuestion {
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
 * Mounts the hook and waits for the session of the core.
 *
 * @param root - The root of the test
 */
async function mountHook(root: Root): Promise<void> {
  await act(async () => {
    root.render(createElement(Probe));
  });
}

describe('the session of the core (openSession race)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;

    vi.clearAllMocks();
    core.yearScale.mockResolvedValue([1970, 1980, 1990, 2000, 2010]);
    core.startTimeline.mockImplementation(async (years: number[]) => years);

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
  });

  it('awaits pending openSession before drawing a card', async () => {
    let resolveSession!: (value: {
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
      drawPromise = commands!.drawCard();
      await Promise.resolve();
    });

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
    expect(useGameStore.getState().timelineYears).toEqual([1970, 1980, 1990]);
    expect(useGameStore.getState().error).toBeNull();
  });
});
