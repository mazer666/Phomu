import { test, expect, type BrowserContext } from '@playwright/test';

const ROUTES = ['/', '/lobby'] as const;

const STRICT_BUDGET_MS = {
  fcp: 1500,
  lcp: 2500,
};

interface RouteTiming {
  route: string;
  fcpMs: number;
  lcpMs: number;
  domInteractiveMs: number;
  loadEventEndMs: number;
}

declare global {
  interface Window {
    __phomuStartMetrics?: {
      fcp: number | null;
      lcp: number | null;
    };
  }
}

function roundMs(value: number): number {
  return Math.round(value * 100) / 100;
}

async function measureRoute(
  context: BrowserContext,
  rootUrl: string,
  route: string
): Promise<RouteTiming> {
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text();
      // Next.js dev server triggers a React dev-only CSP eval() notice; production builds never use eval().
      if (text.includes('React requires eval() in development mode')) {
        return;
      }
      consoleErrors.push(text);
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  await page.addInitScript(() => {
    const metrics = { fcp: null as number | null, lcp: null as number | null };
    window.__phomuStartMetrics = metrics;

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'first-contentful-paint') {
            metrics.fcp = entry.startTime;
          }
        }
      }).observe({ type: 'paint', buffered: true });
    } catch {
      // Fallback handled via performance.getEntriesByType('paint')
    }

    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length > 0) {
          metrics.lcp = entries[entries.length - 1].startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {
      // Browser does not support largest-contentful-paint observer
    }
  });

  const response = await page.goto(`${rootUrl}${route}`, {
    waitUntil: 'load',
  });
  expect(response, `Expected response for ${route}`).not.toBeNull();
  expect(response!.status(), `Expected HTTP < 400 for ${route}`).toBeLessThan(
    400
  );

  await expect(page.locator('body')).toBeVisible();
  await expect
    .poll(async () => (await page.locator('body').innerText()).trim().length)
    .toBeGreaterThan(0);

  await page
    .waitForFunction(
      () =>
        window.__phomuStartMetrics?.fcp !== null &&
        window.__phomuStartMetrics?.lcp !== null,
      undefined,
      { timeout: 5_000 }
    )
    .catch(() => {});

  const raw = await page.evaluate(() => {
    const paintEntries = performance.getEntriesByType('paint');
    const fcpEntry = paintEntries.find(
      (entry) => entry.name === 'first-contentful-paint'
    );
    const navEntry = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined;

    return {
      fcp: window.__phomuStartMetrics?.fcp ?? fcpEntry?.startTime ?? null,
      lcp: window.__phomuStartMetrics?.lcp ?? null,
      domInteractive: navEntry?.domInteractive ?? null,
      loadEventEnd: navEntry?.loadEventEnd ?? null,
    };
  });

  expect(consoleErrors, `Console errors on ${route}`).toEqual([]);
  expect(pageErrors, `Page errors on ${route}`).toEqual([]);

  expect(raw.fcp, `Missing FCP on ${route}`).not.toBeNull();
  expect(raw.lcp, `Missing LCP on ${route}`).not.toBeNull();
  expect(
    raw.domInteractive,
    `Missing domInteractive on ${route}`
  ).not.toBeNull();
  expect(raw.loadEventEnd, `Missing loadEventEnd on ${route}`).not.toBeNull();

  const result: RouteTiming = {
    route,
    fcpMs: roundMs(raw.fcp!),
    lcpMs: roundMs(raw.lcp!),
    domInteractiveMs: roundMs(raw.domInteractive!),
    loadEventEndMs: roundMs(raw.loadEventEnd!),
  };

  for (const metric of [
    result.fcpMs,
    result.lcpMs,
    result.domInteractiveMs,
    result.loadEventEndMs,
  ]) {
    expect(Number.isFinite(metric) && metric > 0).toBe(true);
  }

  return result;
}

test('measures FCP, LCP, domInteractive, and loadEventEnd on / and /lobby', async ({
  browser,
  baseURL,
}, testInfo) => {
  const rootUrl = (baseURL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  const results: RouteTiming[] = [];

  for (const route of ROUTES) {
    const context = await browser.newContext();
    try {
      const timing = await measureRoute(context, rootUrl, route);
      results.push(timing);
    } finally {
      await context.close();
    }
  }

  const summary = {
    strictPerf: process.env.PHOMU_STRICT_PERF === '1',
    routes: results,
  };

  await testInfo.attach('start-time.json', {
    body: JSON.stringify(summary, null, 2),
    contentType: 'application/json',
  });

  console.log('[start-time]', JSON.stringify(summary));

  if (process.env.PHOMU_STRICT_PERF === '1') {
    for (const timing of results) {
      expect(
        timing.fcpMs,
        `FCP budget exceeded on ${timing.route}`
      ).toBeLessThan(STRICT_BUDGET_MS.fcp);
      expect(
        timing.lcpMs,
        `LCP budget exceeded on ${timing.route}`
      ).toBeLessThan(STRICT_BUDGET_MS.lcp);
    }
  }
});
