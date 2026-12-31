/**
 * The anti-spoiler promise, measured in the browser.
 *
 * WHAT: the test that looks at the page of a running round and asks the one
 * question the product stands or falls with: **does the question phase give
 * away the answer?** The title, the artist and the year of the drawn song
 * must not be in the visible text, not in an accessible name and not in the
 * state the shell saves.
 *
 * WHY the song is a fixture and not a random draw: the test has to know
 * which song is on the table — otherwise it cannot name the strings that
 * must not appear. The song is played from the library, exactly as a table
 * that scans a card plays it.
 *
 * WHY the era of the timeline comes from a narrow pack: the core builds the
 * eras of the timeline from the years of the songs of the selected pack
 * (core/phomu-core/src/session/timeline_setup.rs). A year of the song that
 * is also an era of the timeline would appear on the board — and the board
 * is the game, not a leak. The pack of the eras therefore carries no song
 * of the year of the fixture, and the year of the song cannot be an era.
 *
 * WHY the reveal is part of the test: the test proves that the round that
 * stayed silent is the round of the song of the fixture. Without the
 * reveal, a silently wrong song would pass the test.
 *
 * EXAMPLE: the Timeline mode draws "We Don't Talk About Bruno" — the
 * question phase names neither the title, nor the artist, nor the year
 * 2021, and the reveal names all three.
 */
import { test, expect, type Page } from '@playwright/test';

import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';
import en from '../src/i18n/locales/en.json';
import {
  ERA_PACK,
  pickTimelineFixtureSong,
  type CatalogueSong,
} from './support/catalogue';
import { setupGame, startGame } from './support/game';
import {
  accessibleNamesOf,
  productUrl,
  visibleTextOf,
  warmUpRoutes,
} from './support/page';

/**
 * The routes this file walks through.
 *
 * WHY the warm-up: the development server compiles a route the first time
 * it is asked for it. The compilation of the library and of the game belongs
 * to the hook, which has its own budget — a cold route inside the budget of
 * a test would eat the time the test needs for its own promise.
 */
const ROUTES_OF_THE_FILE = ['/browse', '/game', '/lobby'];

test.beforeAll(async ({ browser, baseURL }) => {
  await warmUpRoutes(browser, baseURL, ROUTES_OF_THE_FILE);
});

/**
 * Plays the song of the fixture: the library starts the round with it.
 *
 * @param page - The page of the test
 * @param baseURL - The address of the product
 * @param song - The song of the fixture
 */
async function playSongOfFixture(
  page: Page,
  baseURL: string | undefined,
  song: CatalogueSong
): Promise<void> {
  await page.addInitScript(
    ({ config, language }) => {
      localStorage.setItem('i18nextLng', language);
      localStorage.setItem(
        'phomu-game-state',
        JSON.stringify({
          state: {
            players: [
              {
                id: 'anti-spoiler-player',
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
            currentRound: 0,
          },
          version: 0,
        })
      );
    },
    {
      config: {
        ...DEFAULT_GAME_CONFIG,
        selectedModes: ['timeline'],
        selectedPacks: [ERA_PACK],
      },
      language: 'en',
    }
  );
  await page.goto(`${productUrl(baseURL)}/browse`);
  // The development toolbar is not part of the product under test.
  await page.addStyleTag({
    content: 'nextjs-portal { display:none !important; }',
  });
  await page.getByPlaceholder(en.browse.searchPlaceholder).fill(song.title);
  await page
    .getByRole('button', { name: en.browse.playNowTitle, exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/game/);
  await page.locator('[data-testid="draw-card"]').click();
  await expect(page.locator('.question-phase')).toBeVisible();
}

/**
 * Folds the case of a text, so that texts can be compared.
 *
 * WHY the case has to go: `innerText` holds the text the player *reads*,
 * and the browser applies the `text-transform` of the stylesheet to it — the
 * attribution of the reveal is set in capitals ("WE DON'T TALK ABOUT
 * BRUNO"). A comparison that ignores the case sees the song on the screen
 * and a comparison that honours it does not — the song is the same text
 * either way. Folding the case on both sides therefore measures what the
 * promise is about: the title and the artist are on the screen, or they are
 * not.
 *
 * @param text - The text of the page or of the fixture
 * @returns The text in lower case
 */
function foldCase(text: string): string {
  return text.toLocaleLowerCase();
}

/**
 * Whether a text names a song.
 *
 * @param text - The text of the page
 * @param song - The song of the fixture
 * @returns `true` when the text names the song
 */
function namesSong(text: string, song: CatalogueSong): boolean {
  const folded = foldCase(text);
  return (
    folded.includes(foldCase(song.title)) ||
    folded.includes(foldCase(song.artist))
  );
}

test('the question phase of the round does not name the song that is on the table', async ({
  page,
  baseURL,
}) => {
  const song = pickTimelineFixtureSong();
  await playSongOfFixture(page, baseURL, song);

  const visibleText = await visibleTextOf(page);
  const accessibleNames = await accessibleNamesOf(page);
  const storedState = await page.evaluate(() =>
    localStorage.getItem('phomu-game-state')
  );

  // WHY the three channels: the screen, the screen reader and the state
  // that survives a reload are the three ways the answer can leave the
  // base before the players have answered.
  //
  // WHY the case is folded: a leak that is set in capitals is a leak. The
  // comparison has to see the text the player reads, not the text of the
  // source.
  expect(namesSong(visibleText, song), 'the visible text names the song').toBe(
    false
  );
  expect(
    visibleText.toLocaleLowerCase(),
    'the title of the song'
  ).not.toContain(foldCase(song.title));
  expect(
    visibleText.toLocaleLowerCase(),
    'the artist of the song'
  ).not.toContain(foldCase(song.artist));
  expect(visibleText.toLocaleLowerCase(), 'the year of the song').not.toContain(
    String(song.year)
  );
  for (const name of accessibleNames) {
    expect(foldCase(name), 'an accessible name').not.toContain(
      foldCase(song.title)
    );
    expect(foldCase(name), 'an accessible name').not.toContain(
      foldCase(song.artist)
    );
    expect(foldCase(name), 'an accessible name').not.toContain(
      String(song.year)
    );
  }
  expect(
    foldCase(storedState ?? ''),
    'the saved state of the shell'
  ).not.toContain(foldCase(song.title));
  expect(
    foldCase(storedState ?? ''),
    'the saved state of the shell'
  ).not.toContain(foldCase(song.artist));
  expect(
    foldCase(storedState ?? ''),
    'the saved state of the shell'
  ).not.toContain(String(song.year));

  // WHY the reveal: the round that stayed silent has to be the round of
  // the song of the fixture — otherwise the test measured another song.
  await page.locator('[data-slot="0"]').click();
  await page.locator('.phomu-primary-action').click();
  await expect(page.locator('.phomu-primary-action')).toHaveText(/continue/i);
  await page.locator('.phomu-primary-action').click();
  await expect(page.locator('.reveal-phase')).toBeVisible();
  const revealText = await visibleTextOf(page);
  expect(
    namesSong(revealText, song),
    'the reveal names the song of the fixture'
  ).toBe(true);
});

test('the shortcuts of the couch open the scoreboard and close the confirmation', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setupGame(page, baseURL);
  await startGame(page);

  const scoreboard = page.locator('[data-phomu-dialog="scoreboard"]');
  await expect(scoreboard).toHaveCount(0);

  // WHY the shortcut: the couch and the projector are driven with a
  // remote — the scoreboard has to open without a finger on the screen.
  await page.keyboard.press('s');
  await expect(scoreboard).toBeVisible();
  await page.keyboard.press('s');
  await expect(scoreboard).toBeHidden();

  // WHY the confirmation: the exit of the round asks before it leaves, and
  // Escape is the way back for a player who did not mean to leave.
  const confirmation = page.locator('[aria-labelledby="exit-confirm-title"]');
  await page.getByRole('button', { name: 'Leave game' }).click();
  await expect(confirmation).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirmation).toBeHidden();
  await expect(page).toHaveURL(/\/game/);
});
