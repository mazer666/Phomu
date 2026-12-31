import { test, expect } from '@playwright/test';

test('smoke flow: home -> lobby -> game -> game-over -> browse -> settings', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/lobby');
  await expect(page).toHaveURL(/\/lobby$/);

  await page.goto('/game');
  await expect(page).toHaveURL(/\/game$/);

  await page.goto('/game-over');
  await expect(page).toHaveURL(/\/game-over$/);

  await page.goto('/browse');
  await expect(page).toHaveURL(/\/browse$/);

  await page.goto('/settings');
  await expect(page).toHaveURL(/\/settings$/);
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
