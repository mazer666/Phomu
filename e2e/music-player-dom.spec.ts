/**
 * The player of YouTube must not take the page of the game down.
 *
 * WHY this test exists: the API of YouTube replaces the element it is
 * given with an iframe. When React owned that element, React owned a child
 * that was no longer in the document, and the next removal threw
 * "removeChild" — which tore down the whole page of the game. The player
 * is not the only thing that died with it: the round could not be played
 * any further.
 *
 * The rule the test checks: **React owns the host, the API owns the
 * target.** The host stays in the document and holds the iframe; the API
 * never touches the node that React owns.
 */
import { test, expect } from '@playwright/test';
import { setupGame, startGame } from './support/game';

test('the host of the player stays with the page of the game', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000);

  // The errors of the page are the evidence: the failure of the removal is
  // an uncaught error, and an uncaught error in React tears down the tree.
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await setupGame(page, baseURL, 'timeline', 'de');
  await startGame(page, 'de');
  await expect(page.locator('.question-phase')).toBeVisible();

  // The host is the element that React owns. It is captured before the
  // player is built — after the build, the API has already replaced its
  // target, and the element that React owns may be gone.
  const host = page.locator('.music-player-shell div.w-full.h-full').last();
  await expect(host).toBeAttached();
  const held = await host.elementHandle();
  expect(held, 'the host of the player is in the page').not.toBeNull();

  // The player builds itself: the API puts its iframe into the host.
  await expect(host.locator('iframe')).toHaveCount(1, { timeout: 30_000 });

  // The host that React owns is still in the document — and the iframe
  // lives INSIDE it. Before the fix, the API replaced the host itself, the
  // element that React owned was gone, and the next removal threw.
  const state = await held!.evaluate((el) => ({
    connected: el.isConnected,
    iframes: el.querySelectorAll('iframe').length,
    tag: el.tagName,
  }));
  expect(state.connected, 'the host of the player is still in the page').toBe(
    true
  );
  expect(state.iframes, 'the iframe lives inside the host').toBe(1);

  // The page is still the page of the game, not the error page of the
  // framework.
  await expect(page.locator('.question-phase')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /couldn.t load/i })
  ).toHaveCount(0);
  expect(errors, 'the page raised no error').toEqual([]);
});
