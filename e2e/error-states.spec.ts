/**
 * The failures of the game are visible — and the game goes on.
 *
 * WHAT: two promises of the shell, measured in the browser.
 *
 *   1. A song that cannot be played shows the error state of the player:
 *      the party reads why the song is silent and gets three ways out
 *      (skip now, alternative player, report missing) instead of a dead
 *      screen. The skip brings the round back — a new song is drawn.
 *
 *   2. The failure of the base itself reaches the player as the banner of
 *      the game, with a reload and a dismiss — and not as a dead button.
 *
 * WHY the player of YouTube is replaced by a stub: a test that waits for a
 * real video to fail would wait for the network of YouTube — and for the
 * region of the runner. The stub answers with the event the player reacts
 * to (`onError`), at the moment the test decides.
 *
 * EXAMPLE: the round of the timeline is silent — the reason of the silence
 * and the three ways out of it are on the screen, and the skip brings the
 * next song of the round.
 */
import { test, expect } from '@playwright/test';

import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';
import { setupGame, startGame } from './support/game';
import {
  countYouTubeStubPlayers,
  installYouTubeStub,
  stopYouTubeStubFailures,
} from './support/youtube-stub';
import { productUrl, warmUpRoutes } from './support/page';

/**
 * The routes the file walks through.
 *
 * WHY the list: the development server compiles a route the first time it is
 * asked for it. The compilation happens while the test waits for an element —
 * and a cold server needs longer than the fifteen seconds of an expectation.
 * The warm-up in `beforeAll` asks for every route before the first test starts,
 * so that the compilation is behind the tests and not inside them.
 */
const ROUTES_OF_THE_FILE = ['/lobby', '/game'];

/**
 * The bounds of the actions of the file.
 *
 * WHY the bounds: Playwright waits for an action **without** a limit of its
 * own — a click on an element that never appears waits until the timeout of
 * the test is over. A test of four minutes that says nothing is worse than a
 * test of ten seconds that names the step that failed. Every action of this
 * file therefore has a limit of its own, and the failure comes with the
 * locator that did not arrive.
 */
test.use({
  actionTimeout: 10_000,
  navigationTimeout: 20_000,
});

test.beforeAll(async ({ browser, baseURL }) => {
  await warmUpRoutes(browser, baseURL, ROUTES_OF_THE_FILE);
});

test('a song that cannot be played shows the error state — and the skip brings the round back', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(30_000);

  // The errors of the page are the evidence: a failure that tears the page
  // down is a silent crash, and the test must not accept one.
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await installYouTubeStub(page);
  await setupGame(page, baseURL, 'timeline', 'en');
  await startGame(page);
  await expect(page.locator('.question-phase')).toBeVisible();

  // The player of the timeline is concealed — the party opens it.
  const handle = page.getByTestId('music-swipe-handle');
  await expect(handle).toBeVisible();
  await handle.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog[open]')).toBeVisible();

  // The failure is on the screen: the reason of the silence and the ways
  // out of it.
  const errorHeading = page.getByRole('heading', { name: 'Blocked or error' });
  await expect(errorHeading).toBeVisible();
  const skipNow = page.getByRole('button', { name: 'SKIP NOW', exact: true });
  await expect(skipNow).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Alternative player/ })
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Report missing', exact: true })
  ).toBeVisible();

  // The game is not dead: the round is still on the screen, and the page
  // raised no error of its own.
  await expect(page.locator('.question-phase')).toBeVisible();
  expect(pageErrors, 'the page raised no uncaught error').toEqual([]);

  // The next song plays — the stub stops failing before the skip.
  const playersBefore = await countYouTubeStubPlayers(page);
  await stopYouTubeStubFailures(page);
  await skipNow.click();

  // The recovery: the round goes on with a new song, and the error state of
  // the broken song is gone.
  await expect(errorHeading).toHaveCount(0);
  await expect(page.locator('.question-phase')).toBeVisible();
  await expect
    .poll(
      async () => countYouTubeStubPlayers(page),
      // WHY eight seconds: the new song is drawn within a second. A poll that
      // waits longer than the test itself would turn a fast failure into a
      // timeout of the test.
      { timeout: 8_000 }
    )
    .toBeGreaterThan(playersBefore);
  await expect(page).toHaveURL(/\/game/);
  expect(pageErrors, 'the page raised no uncaught error').toEqual([]);
});

test('a catalogue that cannot be read reaches the player as the banner of the game', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(30_000);

  // The failure of the base reaches the player as well: the banner of the
  // game — with a reload and a dismiss, not a dead button.
  const context = await browser.newContext();
  const failurePage = await context.newPage();
  await failurePage.addInitScript(
    ({ config }) => {
      localStorage.setItem('i18nextLng', 'en');
      localStorage.setItem(
        'phomu-game-state',
        JSON.stringify({
          state: {
            players: [
              {
                id: 'banner-player',
                name: 'Alex',
                score: 0,
                isPilot: true,
                isEliminated: false,
                isSpectator: false,
                avatar: 'note',
              },
            ],
            teams: [],
            config,
            currentRound: 1,
          },
          version: 0,
        })
      );
    },
    { config: DEFAULT_GAME_CONFIG }
  );
  // The catalogue of the base does not arrive — the base cannot start.
  await failurePage.route('**/data/catalogue.json.gz', (route) =>
    route.abort()
  );
  await failurePage.goto(`${productUrl(baseURL)}/game`);

  const banner = failurePage.getByTestId('game-error-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('The game could not be started.');
  await expect(failurePage.getByTestId('game-error-reload')).toBeVisible();
  await failurePage.getByTestId('game-error-dismiss').click();
  await expect(banner).toHaveCount(0);
  await context.close();
});
