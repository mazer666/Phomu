/**
 * The failures of the game are visible — and the game goes on.
 *
 * WHAT: two promises of the shell, measured in the browser.
 *
 *   1. A song that cannot be played shows the error state of the player:
 *      the party reads why the song is silent and gets three ways out
 *      (skip now, alternative player, report missing) instead of a dead
 *      screen. The skip brings the round back — a new song is drawn.
 *      The failure of the base itself reaches the player as the banner of
 *      the game, with a reload and a dismiss.
 *
 *   2. The projector shows the scoreboard of the running game and never the
 *      song of the round: the second screen of the party must not give the
 *      answer away, and it must not overflow.
 *
 * WHY the player of YouTube is replaced by a stub: a test that waits for a
 * real video to fail would wait for the network of YouTube — and for the
 * region of the runner. The stub answers with the event the player reacts
 * to (`onError`), at the moment the test decides.
 *
 * WHY the song of the projector is a fixture and not a random draw: the
 * test has to know which song is on the table — otherwise it cannot name
 * the strings that must not appear on the second screen.
 *
 * EXAMPLE: the timeline mode draws "Can I Kick It?" — the projector shows
 * the names and the points of the players, and neither the title, nor the
 * artist, nor the year 1990.
 */
import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

import en from '../src/i18n/locales/en.json';
import { DEFAULT_GAME_CONFIG } from '../src/config/default-game-config';
import { setupGame, startGame } from './support/game';

/** A song of the catalogue, as the built catalogue holds it. */
interface CatalogueSong {
  id: string;
  title: string;
  artist: string;
  year: number;
  packs: string[];
  supportedModes: string[];
  links: {
    youtube?: string;
    youtubeAlternatives?: string[];
  };
}

/**
 * The pack that provides the eras of the timeline.
 *
 * WHY a narrow pack: the eras of the timeline are the years of the songs of
 * the pack — a pack of the nineties carries no song of 1985. The year of
 * the song of the fixture can therefore not be an era.
 */
const ERA_PACK = '90s Unplugged';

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
const YOUTUBE_STUB = `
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
 * Reads the catalogue the core plays with — the built file.
 *
 * @returns The songs of the catalogue
 */
function readCatalogue(): CatalogueSong[] {
  const file = path.resolve(
    __dirname,
    '..',
    'public',
    'data',
    'catalogue.json.gz'
  );
  const raw = zlib.gunzipSync(fs.readFileSync(file)).toString('utf8');
  return (JSON.parse(raw) as { songs: CatalogueSong[] }).songs;
}

/**
 * Reads the text of the interface of the product.
 *
 * WHY the text matters: a title that is a word of the interface would be
 * found on the screen for a reason that has nothing to do with the song —
 * the test would report a leak that is not one.
 *
 * @returns The translated texts of the product
 */
function readInterfaceText(): string {
  const locales = path.resolve(__dirname, '..', 'src', 'i18n', 'locales');
  return ['en.json', 'de.json']
    .map((file) => fs.readFileSync(path.join(locales, file), 'utf8'))
    .join('\n');
}

/**
 * Picks the song of the fixture of the projector.
 *
 * WHY the rules: the song has to support the timeline mode, its year must
 * not be one of the eras of the pack, its title has to be unique in the
 * catalogue (the search of the library finds exactly one card), and title,
 * artist and year must not be words of the interface.
 *
 * @returns The song of the fixture
 */
function pickProjectorSong(): CatalogueSong {
  const catalogue = readCatalogue();
  const eraYears = new Set(
    catalogue
      .filter((song) => song.packs.includes(ERA_PACK))
      .map((song) => song.year)
  );
  const interfaceText = readInterfaceText();
  const titleCount = new Map<string, number>();
  for (const song of catalogue) {
    titleCount.set(song.title, (titleCount.get(song.title) ?? 0) + 1);
  }
  const song = catalogue.find(
    (candidate) =>
      candidate.supportedModes.includes('timeline') &&
      !eraYears.has(candidate.year) &&
      (candidate.links?.youtube ?? '') !== '' &&
      titleCount.get(candidate.title) === 1 &&
      candidate.title.length >= 9 &&
      candidate.artist.length >= 9 &&
      !interfaceText.includes(candidate.title) &&
      !interfaceText.includes(candidate.artist) &&
      !interfaceText.includes(String(candidate.year))
  );
  if (!song) {
    throw new Error(
      'the catalogue holds no song that fits the projector fixture'
    );
  }
  return song;
}

/**
 * The routes the file walks through.
 *
 * WHY the list: the development server compiles a route the first time it is
 * asked for it. The compilation happens while the test waits for an element —
 * and a cold server needs longer than the fifteen seconds of an expectation.
 * The warm-up in `beforeAll` asks for every route before the first test starts,
 * so that the compilation is behind the tests and not inside them.
 */
const ROUTES_OF_THE_FILE = ['/lobby', '/browse', '/game', '/projector'];

/**
 * The address of the product.
 *
 * WHY the address of Playwright and not a constant: the address of the
 * product carries the port of the server and — with a deployment that lives
 * under a prefix — the base path (`/Phomu`). A constant in the test would
 * point at a server that does not answer, and the test would fail with a
 * timeout instead of a finding.
 *
 * WHY no fallback: a fallback would hide the missing address behind a
 * default that answers on another port. The address of Playwright is the
 * single source of truth — the same one the other files of the suite use.
 *
 * @param baseURL - The address the test runs against
 * @returns The address without a trailing slash
 */
function productUrl(baseURL: string | undefined): string {
  if (!baseURL) {
    throw new Error(
      'the Playwright configuration holds no baseURL — the test cannot address the product'
    );
  }
  return baseURL.replace(/\/$/, '');
}

/**
 * The visible text of the page.
 *
 * @param page - The page of the test
 * @returns The visible text of the page
 */
async function visibleTextOf(page: Page): Promise<string> {
  return page.evaluate(() => document.body.innerText);
}

/**
 * The accessible names of the page.
 *
 * WHY the names: a screen reader reads the name of an element — a song in
 * an aria-label is a leak for every player who cannot see the screen.
 *
 * @param page - The page of the test
 * @returns The accessible names of the page
 */
async function accessibleNamesOf(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-label]')).map(
      (element) => element.getAttribute('aria-label') ?? ''
    )
  );
}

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

/**
 * Asks the server for every route of the file before the first test starts.
 *
 * WHY the warm-up: the development server compiles a route the first time it
 * is asked for it — the compilation of the server and the compilation of the
 * bundle of the browser. A test that meets a cold server waits for the
 * compilation inside its own budget, and a budget of thirty seconds is not
 * enough for it. The warm-up spends the time where it does not hurt: in the
 * hook, which has its own budget, and it leaves the tests with a server that
 * answers at once.
 *
 * WHY a context of its own: the warm-up must not write the state of a game
 * into the storage of the test — the test seeds its own state.
 */
test.beforeAll(async ({ browser, baseURL }) => {
  const warm = await browser.newContext();
  const page = await warm.newPage();
  const url = productUrl(baseURL);
  for (const route of ROUTES_OF_THE_FILE) {
    await page.goto(`${url}${route}`);
    // The bundle of the browser is only compiled when it is loaded — the
    // text of the page proves that it arrived.
    await page.waitForFunction(
      () => document.body.innerText.trim().length > 0,
      undefined,
      { timeout: 60_000 }
    );
  }
  await warm.close();
});

test('a song that cannot be played shows the error state — and the skip brings the round back', async ({
  page,
  baseURL,
  browser,
}) => {
  test.setTimeout(30_000);

  // The errors of the page are the evidence: a failure that tears the page
  // down is a silent crash, and the test must not accept one.
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.addInitScript(YOUTUBE_STUB);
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
  const playersBefore = await page.evaluate(
    () => window.__phomuYouTubeStub.videoIds.length
  );
  await page.evaluate(() => {
    window.__phomuYouTubeStub.erroring = false;
  });
  await skipNow.click();

  // The recovery: the round goes on with a new song, and the error state of
  // the broken song is gone.
  await expect(errorHeading).toHaveCount(0);
  await expect(page.locator('.question-phase')).toBeVisible();
  await expect
    .poll(
      async () =>
        page.evaluate(() => window.__phomuYouTubeStub.videoIds.length),
      // WHY eight seconds: the new song is drawn within a second. A poll that
      // waits longer than the test itself would turn a fast failure into a
      // timeout of the test.
      { timeout: 8_000 }
    )
    .toBeGreaterThan(playersBefore);
  await expect(page).toHaveURL(/\/game/);
  expect(pageErrors, 'the page raised no uncaught error').toEqual([]);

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

test('the projector shows the live scoreboard — and never the song of the round', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(30_000);

  const song = pickProjectorSong();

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
