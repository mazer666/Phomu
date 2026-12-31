import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    // The default environment stays 'node' so that the pure logic tests keep
    // the fast path. Component tests opt into the DOM per file with the
    // docblock `// @vitest-environment jsdom` (jsdom is a devDependency).
    environment: 'node',
    setupFiles: ['./src/test/setup-localstorage.ts'],
    // The tools of the conformance gate carry their own tests: the harness
    // replays the vectors against the web shell, and a harness that measures
    // itself instead of the shell would make the gate blind.
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'tools/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      // The denominator is the whole application source tree. It used to be
      // 'src/utils/**' only, which produced a figure for 12 of 93 source
      // files and left the store and the mode components out of the report
      // entirely (QA-TST-001, remediation backlog 1.7).
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        // The tests themselves are not measured.
        'src/**/*.test.ts',
        'src/**/*.test.tsx',
        // Catalogue data, not application logic.
        'src/data/**',
        // Generated files: the type declarations and the locale catalogues
        // are produced by scripts, they carry no logic worth measuring.
        'src/i18n/types.ts',
        'src/i18n/locales/**',
        'src/i18n/variant-keys.ts',
      ],
      // Measured: 79.76 % | 74.02 % | 76.10 % | 80.72 %:
      //   thresholds ratcheted to 75 / 70 / 72 / 77.
      // Thresholds sit safely below the measured values so ordinary
      // development does not trip the gate while preventing regression.
      thresholds: {
        statements: 75,
        branches: 70,
        functions: 72,
        lines: 77,
      },
    },
  },
  resolve: {
    // Alias as in tsconfig.json ("@/*" -> "./src/*"), so that the tests use
    // the same import paths as the application code.
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
