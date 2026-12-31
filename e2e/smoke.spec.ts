import { test, expect } from '@playwright/test';

test('smoke flow: home -> lobby -> game -> game-over -> browse -> settings', async ({
  page,
}) => {
  const pageErrors: Error[] = [];
  page.on('pageerror', (error) => {
    pageErrors.push(error);
  });

  // 1. Home: verify heading, primary CTA buttons, and interactive navigation to /lobby
  const homeResponse = await page.goto('/');
  expect(homeResponse?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('main.home-screen')).toBeVisible();
  await expect(page.locator('h1')).toContainText(/\S+/);
  const homeButtons = page.locator('main.home-screen button:visible');
  await expect(homeButtons).toHaveCount(2);

  // Click the second CTA ("Customize" -> /lobby) to verify interactive routing
  await homeButtons.nth(1).click();
  await expect(page).toHaveURL(/\/lobby$/);
  await expect(page.locator('main.lobby-wizard')).toBeVisible();
  await expect(page.locator('h1')).toContainText(/\S+/);
  await expect(page.locator('main.lobby-wizard button:visible').first()).toBeVisible();

  // 2. /game without an active session redirects cleanly to /lobby with rendered content
  const gameResponse = await page.goto('/game');
  expect(gameResponse?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/lobby$/);
  await expect(page.locator('main.lobby-wizard')).toBeVisible();
  await expect(page.locator('h1')).toContainText(/\S+/);

  // 3. /game-over without a finished session redirects cleanly to /lobby with rendered content
  const gameOverResponse = await page.goto('/game-over');
  expect(gameOverResponse?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/lobby$/);
  await expect(page.locator('main.lobby-wizard')).toBeVisible();
  await expect(page.locator('h1')).toContainText(/\S+/);

  // 4. /browse renders heading, main landmark, and interactive controls
  const browseResponse = await page.goto('/browse');
  expect(browseResponse?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/browse$/);
  await expect(page.locator('main:visible').first()).toBeVisible();
  await expect(page.locator('h1:visible').first()).toContainText(/\S+/);
  await expect(page.locator('button:visible').first()).toBeVisible();

  // 5. /settings renders heading, main landmark, and interactive controls
  const settingsResponse = await page.goto('/settings');
  expect(settingsResponse?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator('main:visible').first()).toBeVisible();
  await expect(page.locator('h1:visible').first()).toContainText(/\S+/);
  await expect(page.locator('button:visible').first()).toBeVisible();

  expect(pageErrors, 'smoke flow should have zero pageerrors').toEqual([]);
});

const STATIC_ROUTES = [
  '/guide',
  '/privacy',
  '/terms',
  '/projector',
  '/settings/account',
  '/settings/audio',
  '/settings/game-rules',
  '/settings/governance',
  '/settings/profile',
  '/admin/review',
  '/admin/songs',
] as const;

test.describe('static route smoke checks', () => {
  for (const route of STATIC_ROUTES) {
    test(`renders ${route} without errors or horizontal overflow`, async ({
      page,
    }) => {
      const pageErrors: Error[] = [];
      page.on('pageerror', (error) => {
        pageErrors.push(error);
      });

      const response = await page.goto(route);
      expect(
        response,
        `${route} should return an HTTP response`
      ).not.toBeNull();
      expect(
        response!.status(),
        `${route} should return HTTP < 400`
      ).toBeLessThan(400);

      await expect(
        page.locator('h1:visible, main:visible').first(),
        `${route} should render a visible h1 or main landmark`
      ).toBeVisible();

      const hasNoHorizontalOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1
      );
      expect(
        hasNoHorizontalOverflow,
        `${route} should have zero horizontal overflow`
      ).toBe(true);

      expect(pageErrors, `${route} should have zero pageerrors`).toEqual([]);
    });
  }
});
