/**
 * Accessible Tap-to-Play fallback when browser autoplay is blocked.
 *
 * WHY this test exists: on iPadOS Safari, programmatic `playVideo()` inside
 * `onReady` is blocked by autoplay policy. When the concealed `<dialog>` is
 * `inert`, any fallback control inside it would be unreachable. The
 * Tap-to-Play overlay must render OUTSIDE the `inert` `<dialog>`, meet the
 * 44 px minimum touch-target height, trigger `playVideo()` on tap, and hide
 * itself without revealing the concealed video.
 */
import { test, expect } from '@playwright/test';
import { setupGame, startGame } from './support/game';

test('tap-to-play overlay appears outside inert dialog when autoplay is blocked', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000);

  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.addInitScript(() => {
    const win = window as unknown as {
      __ytPlayVideoCalls?: number;
      YT?: unknown;
    };
    win.__ytPlayVideoCalls = 0;

    const PlayerState = {
      UNSTARTED: -1,
      ENDED: 0,
      PLAYING: 1,
      PAUSED: 2,
      BUFFERING: 3,
      CUED: 5,
    };

    class StubPlayer {
      constructor(
        element: HTMLElement | string,
        options: {
          events?: {
            onReady?: (e: { target: StubPlayer; data: number }) => void;
          };
        }
      ) {
        if (typeof element !== 'string' && element.parentNode) {
          const iframe = document.createElement('iframe');
          iframe.setAttribute('title', 'YouTube Stub');
          element.replaceWith(iframe);
        }
        setTimeout(() => {
          options.events?.onReady?.({ target: this, data: 0 });
        }, 0);
      }

      playVideo() {
        win.__ytPlayVideoCalls = (win.__ytPlayVideoCalls ?? 0) + 1;
      }

      pauseVideo() {}
      setVolume() {}
      mute() {}
      unMute() {}
      getCurrentTime() {
        return 0;
      }
      getPlayerState() {
        return PlayerState.UNSTARTED;
      }
      getIframe() {
        return null;
      }
      destroy() {}
    }

    win.YT = {
      PlayerState,
      Player: StubPlayer,
    };
  });

  await setupGame(page, baseURL, 'timeline', 'de');
  await startGame(page, 'de');
  await expect(page.locator('.question-phase')).toBeVisible();

  const dialog = page.locator('.music-player-shell dialog');
  await expect(dialog).toBeAttached();
  const isInertBefore = await dialog.evaluate(
    (el) => (el as HTMLElement).inert
  );
  expect(isInertBefore, 'concealed player dialog is inert').toBe(true);

  const tapButton = page.locator('[data-testid="music-tap-to-play"]');
  await expect(tapButton).toBeVisible({ timeout: 5_000 });
  await expect(tapButton).toContainText(/Tippen zum Abspielen|Tap to play/);

  const isOutsideDialog = await tapButton.evaluate(
    (el) => el.closest('dialog') === null
  );
  expect(
    isOutsideDialog,
    'tap-to-play button is outside the inert dialog'
  ).toBe(true);

  const box = await tapButton.boundingBox();
  expect(box, 'tap-to-play button has a layout box').not.toBeNull();
  expect(box!.height, 'touch target height >= 44px').toBeGreaterThanOrEqual(44);

  const callsBeforeTap = await page.evaluate(
    () =>
      (window as unknown as { __ytPlayVideoCalls: number }).__ytPlayVideoCalls
  );
  expect(callsBeforeTap).toBeGreaterThanOrEqual(1);

  await tapButton.click();

  await expect(
    page.locator('[data-testid="music-autoplay-overlay"]')
  ).toHaveCount(0);

  const callsAfterTap = await page.evaluate(
    () =>
      (window as unknown as { __ytPlayVideoCalls: number }).__ytPlayVideoCalls
  );
  expect(callsAfterTap).toBe(callsBeforeTap + 1);

  const isInertAfter = await dialog.evaluate((el) => (el as HTMLElement).inert);
  expect(isInertAfter, 'video remains concealed (dialog still inert)').toBe(
    true
  );
  expect(errors, 'the page raised no error').toEqual([]);
});
