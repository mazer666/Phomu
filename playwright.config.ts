/**
 * Playwright configuration
 *
 * WHY the timeout is 120 seconds and not the usual 30: the smoke test boots
 * the Next.js development server, which on a slow or network-backed file
 * system needs considerably longer than a warmed-up production build. With
 * 30 seconds the test failed intermittently although the application was
 * fine — a flaky gate teaches people to ignore gates. The value is measured
 * in `docs/acceptance/M0-ACCEPTANCE.md`, limitation L5.
 */
const playwrightConfig = {
  testDir: './e2e',
  timeout: 120_000,
  // WHY the expectation timeout is fifteen seconds: the default of five
  // seconds measures the *expectation*, not the application. A development
  // server that has to compile a route for the first time needs longer than
  // that — and a test that fails on a slow runner teaches people to ignore
  // the gate instead of fixing the application.
  expect: {
    timeout: 15_000,
  },
  // WHY two workers on the runner: the development server of the test needs
  // a core of its own, and the suite of the repository has seventy-four
  // tests. With one worker it needs about fifteen minutes. Two workers
  // halve that, and the runner has four cores. Locally the default of
  // Playwright applies, because a laptop that compiles the shell at the
  // same time is the slower machine.
  workers: process.env.CI ? 2 : undefined,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    // WHY the cache of the bundler is cleared before the server starts: the
    // persistent storage of Turbopack survives the process that wrote it. A
    // cache that was written by another state of the repository can hold a
    // task that no longer exists, and the bundler then panics ("task is
    // missing in memory or persistent storage") and aborts the server with
    // SIGABRT. A dead server makes the tests fail with a timeout and a
    // refused connection — a symptom that has nothing to do with the
    // promise of the test. The cache is a build artefact, not a state of
    // the product, so clearing it costs a compilation and nothing else.
    command: 'rm -rf .next/cache && npm run dev',
    port: 3000,
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
    // WHY the empty base path: the test walks through the pages of the
    // product — without the base path they stand at the root, and the
    // routes of the test are the routes of the product.
    env: { NEXT_PUBLIC_BASE_PATH: '' },
  },
};

export default playwrightConfig;
