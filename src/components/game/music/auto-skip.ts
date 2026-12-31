/**
 * The countdown that skips a song nobody can hear.
 *
 * WHY this module exists: a provider that cannot play — no network, a
 * blocked region, a video that may not be embedded — must not stop the
 * party. The player counts down and skips the song, so that the round goes
 * on with the next one (GAME-013).
 *
 * WHY the skip belongs to the core: the countdown only decides **when** the
 * song is skipped. The core decides **what** happens to the round — the
 * helper `skip-song.ts` asks it.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

/** The number of seconds the countdown gives the player before the skip. */
const AUTO_SKIP_SECONDS = 10;

/**
 * Counts down and skips the song when the provider cannot play it.
 *
 * @param onSkip The action that skips the song.
 * @returns The seconds that are left, and the action that starts the count.
 */
export function useAutoSkip(onSkip: () => void): {
  secondsLeft: number | null;
  startCountdown: () => void;
  stopCountdown: () => void;
} {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onSkipRef = useRef(onSkip);

  useEffect(() => {
    onSkipRef.current = onSkip;
  }, [onSkip]);

  const stopCountdown = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setSecondsLeft(null);
  }, []);

  const startCountdown = useCallback(() => {
    setSecondsLeft(AUTO_SKIP_SECONDS);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null || prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          onSkipRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // WHY the timer is cleared when the component goes: a countdown that runs
  // on a page that is no longer there skips a song in a game that is over.
  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
    },
    []
  );

  return { secondsLeft, startCountdown, stopCountdown };
}
