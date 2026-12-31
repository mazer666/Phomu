/**
 * The settings of the player, as the callbacks of the API read them.
 *
 * WHY this module exists: the callbacks of the player of YouTube are bound
 * to the player that exists. A state value would be frozen in the closure
 * of the old player, and the player would have to be built again for every
 * change — which restarts the song in the middle of the round.
 *
 * The rule: the settings are read through refs, and the refs are written in
 * an effect — a ref that is written during the rendering is a value that the
 * next rendering may read before it is written.
 */
import { useEffect, useRef, type RefObject } from 'react';

/** The settings of the player that the callbacks of the API read. */
export interface PlayerSettings {
  /** Whether the music is switched on. */
  musicEnabled: boolean;
  /** The volume of the music, from zero to one. */
  musicVolume: number;
  /** The phase of the player. */
  playerState: 'loading' | 'playing' | 'error' | 'paused';
}

/**
 * Keeps the settings of the player readable for the callbacks of the API.
 *
 * WHY a ref: the callbacks of the API are bound to the player that exists.
 * They have to read the values of the moment they run — not the values of
 * the rendering that built the player. A state value in the dependency
 * list of the effect that builds the player would rebuild the player for
 * every change, and that restarts the song in the middle of the round.
 *
 * @param settings The settings of the player as they are right now.
 * @returns The settings as the callbacks read them.
 */
export function usePlayerSettings(
  settings: PlayerSettings
): RefObject<PlayerSettings> {
  const { musicEnabled, musicVolume, playerState } = settings;
  const ref = useRef(settings);
  useEffect(() => {
    ref.current = { musicEnabled, musicVolume, playerState };
  }, [musicEnabled, musicVolume, playerState]);
  return ref;
}
