/**
 * The projector is the second screen of the party.
 *
 * WHAT: the projector of a running game shows the scoreboard of the party —
 * the names and the points of the players — and never the song of the round:
 * the second screen must not give the answer away, and it must not overflow.
 *
 * WHY the song of the projector is a fixture and not a random draw: the test
 * has to know which song is on the table — otherwise it cannot name the
 * strings that must not appear on the second screen.
 *
 * WHY the projector reads the saved state: it hydrates once, when it opens,
 * and it never reads the storage again. The test therefore waits until the
 * round is in the storage, before the second screen opens — otherwise it
 * would measure a projector that opened before the round was saved.
 *
 * EXAMPLE: the timeline mode draws "Can I Kick It?" — the projector shows
 * the names and the points of the players, and neither the title, nor the
 * artist, nor the year 1990.
 */
import { test, expect } from '@playwright/test';

import en from '../src/i18n/locales/en.json';
import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';
import { ERA_PACK, pickTimelineFixtureSong } from './support/catalogue';
import {
  accessibleNamesOf,
  productUrl,
  visibleTextOf,
  warmUpRoutes,
} from './support/page';

/**
 * The marker of the seed of the state of the game.
 *
 * WHY a marker: the script of the initialisation runs again with every
 * document of the page. A development server that compiles a route reloads
 * the open pages — and a seed that runs again would throw the state of the
 * running game away. The marker keeps the seed to the first document.
 */
const SEED_MARKER = 'phomu-e2e-projector-seeded';

/** The players of the fixture of the projector — names and points. */
const PROJECTOR_PLAYERS = [
  { id: 'projector-alex', name: 'Alex', score: 420, color: '#FF6B35' },
  { id: 'projector-beatrice', name: 'Beatrice', score: 310, color: '#4ECDC4' },
  { id: 'projector-cleo', name: 'Cleo', score: 205, color: '#A78BFA' },
];

/**
 * The routes the file walks through.
 *
 * WHY the list: the development server compiles a route the first time it is
 * asked for it. The compilation happens while the test waits for an element —
 * and a cold server needs longer than the fifteen seconds of an expectation.
 * The warm-up in `beforeAll` asks for every route before the first test starts,
 * so that the compilation is behind the tests and not inside them.
 */
const ROUTES_OF_THE_FILE = ['/browse', '/game', '/projector'];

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

test('the projector shows the live scoreboard — and never the song of the round', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(30_000);

  const song = pickTimelineFixtureSong();

  // The session of the game lives in the local storage — the projector reads
  // the same state as the phone of the table.
  //
  // WHY the seed runs only once: the script of the initialisation runs again
  // with every document of the page. A development server that compiles a
  // route reloads the open pages — and a seed that runs again would throw the
  // state of the running game away and put the round back to zero. The
  // marker tells the seed that it has done its work; the language stays set
  // with every document, because it belongs to the page and not to the game.
  //
  // WHY the marker travels with the argument: the script of the
  // initialisation runs in the browser, and it cannot see the constants of
  // the test file — a reference to one throws a ReferenceError, and the seed
  // never happens.
  await page.addInitScript(
    ({ config, players, marker }) => {
      localStorage.setItem('i18nextLng', 'en');
      if (localStorage.getItem(marker)) return;
      localStorage.setItem(marker, 'true');
      localStorage.setItem(
        'phomu-game-state',
        JSON.stringify({
          state: {
            players,
            teams: [],
            config,
            currentRound: 0,
          },
          version: 0,
        })
      );
    },
    {
      marker: SEED_MARKER,
      config: {
        ...DEFAULT_GAME_CONFIG,
        selectedModes: ['timeline'],
        selectedPacks: [ERA_PACK],
      },
      players: PROJECTOR_PLAYERS.map((player) => ({
        ...player,
        isPilot: player.id === PROJECTOR_PLAYERS[0]!.id,
        isEliminated: false,
        isSpectator: false,
        avatar: 'note',
      })),
    }
  );

  // The song of the fixture goes on the table — the library starts the
  // round with it.
  await page.goto(`${productUrl(baseURL)}/browse`);
  await page.addStyleTag({
    content: 'nextjs-portal { display:none !important; }',
  });
  await page
    .getByPlaceholder(en.browse.searchPlaceholder)
    .fill(song.title);
  await page
    .getByRole('button', { name: en.browse.playNowTitle, exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/game/);
  await page.locator('[data-testid="draw-card"]').click();
  await expect(page.locator('.question-phase')).toBeVisible();

  // The projector reads the **saved** state of the shell: it hydrates once,
  // when it opens, and it never reads the storage again. A projector that
  // opens before the round is saved shows a game that has not started yet —
  // and it keeps showing it. The test therefore waits until the round is in
  // the storage, before the second screen opens.
  //
  // WHY the players are checked as well: a session that runs without the
  // three players of the party would still carry a round number — and the
  // scoreboard of the second screen would show one player instead of three.
  // The saved session must hold the players and their points, and the round
  // must run.
  const expectedPlayers = PROJECTOR_PLAYERS.map((player) => ({
    id: player.id,
    score: player.score,
  }));
  await page.waitForFunction(
    (expected) => {
      const raw = localStorage.getItem('phomu-game-state');
      if (!raw) return false;
      const saved = JSON.parse(raw) as {
        state?: {
          currentRound?: number;
          players?: { id: string; score: number }[];
        };
      };
      const state = saved.state;
      if (!state) return false;
      if ((state.currentRound ?? 0) <= 0) return false;
      const players = (state.players ?? []).map((player) => ({
        id: player.id,
        score: player.score,
      }));
      return JSON.stringify(players) === JSON.stringify(expected);
    },
    expectedPlayers,
    { timeout: 8_000 }
  );

  // The session that the projector will read is the session of the party:
  // three players, three scores, a running round.
  const savedSession = await page.evaluate(() => {
    const raw = localStorage.getItem('phomu-game-state');
    const saved = raw
      ? (JSON.parse(raw) as {
          state?: {
            currentRound?: number;
            players?: { id: string; name: string; score: number }[];
          };
        })
      : null;
    return {
      currentRound: saved?.state?.currentRound ?? 0,
      players: saved?.state?.players ?? [],
    };
  });
  expect(savedSession.currentRound).toBeGreaterThan(0);
  // The saved players carry more than the name and the points — the colour
  // and the flags of the shell belong to them as well.
  expect(savedSession.players).toMatchObject(
    expectedPlayers.map((player) => ({
      ...player,
      name: PROJECTOR_PLAYERS.find((entry) => entry.id === player.id)!.name,
    }))
  );

  // The projector is the second screen of the party — it opens in a second
  // tab of the same browser and reads the same state.
  const projector = await context.newPage();
  await projector.setViewportSize({ width: 1920, height: 1080 });
  await projector.goto(`${productUrl(baseURL)}/projector`);

  const scoreboard = projector.locator('section', {
    hasText: en.projector.playerScoreboard,
  });

  // The projector reads the state once, when it opens. A second screen that
  // opens in the wrong moment shows the game that has not started yet — and
  // it keeps showing it. The projector therefore reads the storage again when
  // it is reloaded, and it reloads itself until the scoreboard of the running
  // game is on the screen. The number of attempts is small: a projector that
  // never shows the scoreboard is a failure of the product, not a slow
  // machine.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (await scoreboard.isVisible().catch(() => false)) break;
    await projector.reload();
    await projector.waitForLoadState('domcontentloaded');
  }
  await expect(scoreboard).toBeVisible();

  // The names and the points of the players are on the screen — sorted by
  // the points, the leader first.
  const rows = scoreboard.locator('div.space-y-3 > div');
  await expect(rows).toHaveCount(PROJECTOR_PLAYERS.length);
  await expect(rows.nth(0)).toContainText('Alex');
  await expect(rows.nth(0)).toContainText('420');
  await expect(rows.nth(1)).toContainText('Beatrice');
  await expect(rows.nth(1)).toContainText('310');
  await expect(rows.nth(2)).toContainText('Cleo');
  await expect(rows.nth(2)).toContainText('205');

  // The screen of the projector fits on the screen.
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1280, height: 800 },
  ]) {
    await projector.setViewportSize(viewport);
    await expect
      .poll(
        async () =>
          projector.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth + 1
          ),
        { timeout: 15_000 }
      )
      .toBe(true);
  }

  // The spoiler: neither the title, nor the artist, nor the year of the
  // song on the table is on the second screen.
  const visibleText = (await visibleTextOf(projector)).toLocaleLowerCase();
  const accessibleNames = (
    await accessibleNamesOf(projector)
  ).join(' ').toLocaleLowerCase();
  for (const secret of [song.title, song.artist, String(song.year)]) {
    expect(visibleText, 'the visible text names the song').not.toContain(
      secret.toLocaleLowerCase()
    );
    expect(accessibleNames, 'an accessible name names the song').not.toContain(
      secret.toLocaleLowerCase()
    );
  }
  // The projector carries no player of the song either.
  await expect(projector.locator('iframe')).toHaveCount(0);
});
