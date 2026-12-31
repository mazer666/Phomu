/**
 * The helpers that read the page and address the product.
 *
 * WHY a module of its own: every spec of the suite asks the same three
 * questions — where does the product live, what does the player read, and
 * what does a screen reader announce. The answers belong to one place, so a
 * spec file holds its own promise and not the plumbing of the product.
 */
import type { Browser, Page } from '@playwright/test';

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
export function productUrl(baseURL: string | undefined): string {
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
 * WHY `innerText`: it holds the text the player reads — the text of an
 * element that is not on the screen is not part of the promise.
 *
 * @param page - The page of the test
 * @returns The visible text of the page
 */
export async function visibleTextOf(page: Page): Promise<string> {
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
export async function accessibleNamesOf(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-label]')).map(
      (element) => element.getAttribute('aria-label') ?? ''
    )
  );
}

/**
 * Asks the server for every route of a spec before its first test starts.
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
 *
 * @param browser - The browser of the test
 * @param baseURL - The address of the product
 * @param routes - The routes the spec walks through
 */
export async function warmUpRoutes(
  browser: Browser,
  baseURL: string | undefined,
  routes: string[]
): Promise<void> {
  const warm = await browser.newContext();
  const page = await warm.newPage();
  const url = productUrl(baseURL);
  for (const route of routes) {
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
}
