/**
 * The stub of the player of YouTube.
 *
 * WHY a stub and not the real API: the failure of a video is the event the
 * test needs, and the real API would make the failure depend on the network
 * and on the region of the runner. The stub fails every player it builds
 * while `erroring` is true — the test turns it off before the skip, so the
 * new song plays.
 *
 * WHY the state is on the window: the test has to switch the failures off
 * and has to count the players that were built.
 */
import type { Page } from '@playwright/test';

/** The script of the stub, as the browser receives it. */
const YOUTUBE_STUB_SOURCE = `
(() => {
  const stub = { erroring: true, failures: 0, videoIds: [] };
  window.__phomuYouTubeStub = stub;
  function Player(element, options) {
    const events = (options && options.events) || {};
    const videoId = (options && options.videoId) || null;
    stub.videoIds.push(videoId);
    const instance = {
      setVolume() {},
      unMute() {},
      mute() {},
      playVideo() {},
      pauseVideo() {},
      getCurrentTime() { return 0; },
      getPlayerState() { return -1; },
      getIframe() { return null; },
      destroy() {},
    };
    if (stub.erroring) {
      window.setTimeout(() => {
        stub.failures += 1;
        if (typeof events.onError === 'function') {
          events.onError({ target: instance, data: 100 });
        }
      }, 0);
    }
    return instance;
  }
  window.YT = {
    Player,
    PlayerState: {
      UNSTARTED: -1,
      PLAYING: 1,
      PAUSED: 2,
      BUFFERING: 3,
      CUED: 5,
      ENDED: 0,
    },
  };
})();
`;

declare global {
  interface Window {
    __phomuYouTubeStub: {
      erroring: boolean;
      failures: number;
      videoIds: (string | null)[];
    };
  }
}

/**
 * Puts the stub of the player of YouTube in front of the product.
 *
 * WHY an init script: the stub has to be there before the bundle of the
 * shell asks for the API of YouTube — a stub that arrives later is a stub
 * that never sees the player.
 *
 * @param page - The page of the test
 */
export async function installYouTubeStub(page: Page): Promise<void> {
  await page.addInitScript(YOUTUBE_STUB_SOURCE);
}

/**
 * Stops the stub from failing the players it builds.
 *
 * WHY: a song that cannot be played is the state the test measures — but the
 * song that follows the skip has to play, otherwise the recovery would prove
 * nothing but a second failure.
 *
 * @param page - The page of the test
 */
export async function stopYouTubeStubFailures(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.__phomuYouTubeStub.erroring = false;
  });
}

/**
 * The number of players the stub has built.
 *
 * @param page - The page of the test
 * @returns The number of the players the stub has built
 */
export async function countYouTubeStubPlayers(page: Page): Promise<number> {
  return page.evaluate(() => window.__phomuYouTubeStub.videoIds.length);
}
