/**
 * The harness of the tests of the session of the core.
 *
 * WHAT: the probe that mounts the hook of the core and keeps the commands
 * of the round, plus the two helpers that run them.
 *
 * WHY a module of its own: the tests of the session of the core grew past
 * the limit of a file, and both of them mount the same hook. The mounting
 * lives apart now, so that a test file holds the tests and nothing else.
 *
 * WHY the commands are held in the module: the hook returns its commands
 * as it renders — the probe keeps the last of them, and the tests call
 * them.
 *
 * EXAMPLE: the test runs `commandsOf().drawCard()` and waits for the card.
 */
import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useCoreRound, type CoreRound } from '@/hooks/useCoreSession';

/** The commands of the round, as the last mounted hook returned them. */
let commands: CoreRound | null = null;

/**
 * The probe of the test: it mounts the hook and keeps its commands.
 */
export function Probe() {
  const round = useCoreRound();
  useEffect(() => {
    commands = round;
  }, [round]);
  return null;
}

/**
 * The commands of the round, as the last mounted hook returned them.
 *
 * @returns The commands of the round
 */
export function commandsOf(): CoreRound {
  if (!commands) {
    throw new Error('the hook of the core is not mounted');
  }
  return commands;
}

/**
 * Mounts the hook and waits for the session of the core.
 *
 * @param root - The root of the test
 */
export async function mountHook(root: Root): Promise<void> {
  await act(async () => {
    root.render(createElement(Probe));
  });
}

/**
 * Runs a command of the round and waits for it.
 *
 * @param command - The command of the round
 */
export async function run(command: () => Promise<void>): Promise<void> {
  await act(async () => {
    await command();
  });
}
