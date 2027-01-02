/**
 * The vitest configuration of the Tizen package.
 *
 * WHAT: the configuration of the tests of the Tizen package — the journey with
 * the remote, the negative test of the spoiler guarantee and the test of the
 * package.
 *
 * WHY THE PACKAGE HAS ITS OWN CONFIGURATION
 *   The configuration of the repository collects the tests of `src/` and of
 *   `tools/` (`vitest.config.ts`). The tests of a television package live in
 *   `apps/<platform>/tests/` and are run with this configuration:
 *
 *       npx vitest run --config apps/tizen/vitest.config.ts
 *
 *   The configuration of the repository is not changed by this file — the
 *   package does not own it.
 *
 * WHY THE ENVIRONMENT IS THE DOM
 *   The shell draws into the DOM and the test reads the DOM — the negative
 *   test of the spoiler guarantee is a test of the DOM.
 */

import path from 'node:path';
import { defineConfig } from 'vitest/config';

const REPO_ROOT = path.resolve(__dirname, '..', '..');

export default defineConfig({
  test: {
    name: 'tizen',
    environment: 'jsdom',
    include: ['apps/tizen/tests/**/*.spec.ts'],
    // The same setup as the repository: the shell writes into the storage of
    // the browser, and the storage of Node is not always there.
    setupFiles: [path.join(REPO_ROOT, 'src', 'test', 'setup-localstorage.ts')],
  },
  resolve: {
    // The alias of the repository ("@/*" -> "./src/*"), so that the shell and
    // the core find the same modules as the application.
    alias: {
      '@': path.join(REPO_ROOT, 'src'),
    },
  },
});
