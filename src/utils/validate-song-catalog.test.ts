import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhomuSong } from '@/types/song';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: overrides.id ?? 'song-1',
    title: overrides.title ?? 'Song One',
    artist: overrides.artist ?? 'Artist One',
    year: overrides.year ?? 1950,
    genre: overrides.genre ?? 'Rock',
    country: overrides.country ?? 'US',
    difficulty: overrides.difficulty ?? 'easy',
    links: overrides.links ?? {
      youtube: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
    },
    hints: overrides.hints ?? ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: overrides.lyrics ?? {
      real: ['Real lyric line'],
      fake: ['Fake one', 'Fake two'],
    },
    mood: overrides.mood ?? ['happy'],
    isOneHitWonder: overrides.isOneHitWonder ?? false,
    packs: overrides.packs ?? ['rock'],
    supportedModes: overrides.supportedModes ?? ['timeline'],
    isQRCompatible: overrides.isQRCompatible ?? true,
  };
}

interface MockFsOptions {
  packs?: Record<string, PhomuSong[]>;
  baseline?: {
    schemaErrors: number;
    duplicateGroups: number;
    missingYears: number;
  } | null;
  allowlist?: string[] | null;
  validateErrors?: number;
  validateWarnings?: number;
}

async function runCatalogScript(argv: string[], options: MockFsOptions = {}) {
  vi.resetModules();

  const currentYear = new Date().getFullYear();
  const fullYearRangeSongs: PhomuSong[] = [];
  for (let y = 1950; y <= currentYear; y++) {
    fullYearRangeSongs.push(
      makeSong({
        id: `y-${y}`,
        title: `Title ${y}`,
        artist: `Artist ${y}`,
        year: y,
      })
    );
  }

  const packs = options.packs ?? { 'pack-a.json': fullYearRangeSongs };
  const packsDir = path.resolve(process.cwd(), 'src/data/songs');
  const baselinePath = path.resolve(
    process.cwd(),
    'specifications/quality-baseline.json'
  );
  const allowlistPath = path.resolve(
    process.cwd(),
    'specifications/duplicate-allowlist.json'
  );

  const writeFileSync = vi.fn();
  const existsSync = vi.fn((target: string) => {
    if (target === baselinePath) return Boolean(options.baseline);
    if (target === allowlistPath) return Boolean(options.allowlist);
    return false;
  });
  const readdirSync = vi.fn((dir: string) => {
    if (dir === packsDir) {
      return [...Object.keys(packs), 'packs.json', 'README.md'];
    }
    return [];
  });
  const readFileSync = vi.fn((target: string) => {
    if (target === baselinePath && options.baseline) {
      return JSON.stringify(options.baseline);
    }
    if (target === allowlistPath && options.allowlist) {
      return JSON.stringify({ allowedDuplicateKeys: options.allowlist });
    }
    for (const [file, songs] of Object.entries(packs)) {
      if (target === path.join(packsDir, file)) {
        return JSON.stringify({ songs });
      }
    }
    throw new Error(`Unexpected readFileSync: ${target}`);
  });

  vi.doMock('node:fs', () => ({
    default: {
      existsSync,
      readdirSync,
      readFileSync,
      writeFileSync,
    },
  }));

  vi.doMock('@/utils/validate-song-data', () => ({
    validatePack: vi.fn(() => ({
      allErrors: Array.from(
        { length: options.validateErrors ?? 0 },
        (_, i) => `err-${i}`
      ),
      allWarnings: Array.from(
        { length: options.validateWarnings ?? 0 },
        (_, i) => `warn-${i}`
      ),
    })),
  }));

  const originalArgv = process.argv;
  process.argv = ['node', 'validate-song-catalog.ts', ...argv];

  const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
    throw new Error('PROCESS_EXIT');
  }) as never);

  try {
    await import('@/utils/validate-song-catalog');
    return { exited: false, logSpy, exitSpy, writeFileSync };
  } catch (error) {
    if (error instanceof Error && error.message === 'PROCESS_EXIT') {
      return { exited: true, logSpy, exitSpy, writeFileSync };
    }
    throw error;
  } finally {
    process.argv = originalArgv;
  }
}

describe('validate-song-catalog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes in strict mode when all years are covered and no errors or duplicates exist', async () => {
    const result = await runCatalogScript(['--strict'], {
      baseline: null,
      allowlist: null,
    });

    expect(result.exited).toBe(false);
    expect(result.logSpy).toHaveBeenCalledWith(
      '\n✅ Katalog-Gate bestanden (strict).'
    );
  });

  it('exits with code 1 in strict mode when years are missing or schema errors occur', async () => {
    const result = await runCatalogScript(['--strict'], {
      packs: {
        'pack-a.json': [makeSong({ id: 'only-1950', year: 1950 })],
      },
      baseline: null,
      allowlist: null,
      validateErrors: 1,
    });

    expect(result.exited).toBe(true);
    expect(result.exitSpy).toHaveBeenCalledWith(1);
  });

  it('detects normalized duplicates, respects allowlist, and fails on regression against baseline', async () => {
    const dupA = makeSong({
      id: 'dup-a',
      artist: 'The Beatles',
      title: 'Hey Jude (Remastered)',
      year: 1968,
    });
    const dupB = makeSong({
      id: 'dup-b',
      artist: 'The Beatles',
      title: 'Hey Jude (Radio Mix)',
      year: 1968,
    });

    // Without allowlist -> 1 duplicate group > baseline 0 -> exits 1
    const regressed = await runCatalogScript(['--coverage-end-year=1968'], {
      packs: {
        'pack-a.json': [
          ...Array.from({ length: 19 }, (_, i) =>
            makeSong({
              id: `y-${1950 + i}`,
              title: `Unique ${i}`,
              artist: `Artist ${i}`,
              year: 1950 + i,
            })
          ),
          dupA,
          dupB,
        ],
      },
      baseline: { schemaErrors: 0, duplicateGroups: 0, missingYears: 0 },
      allowlist: [],
    });

    expect(regressed.exited).toBe(true);
    expect(regressed.exitSpy).toHaveBeenCalledWith(1);

    // With allowlist -> duplicate is allowed -> passes against baseline
    const allowed = await runCatalogScript(['--coverage-end-year=1968'], {
      packs: {
        'pack-a.json': [
          ...Array.from({ length: 19 }, (_, i) =>
            makeSong({
              id: `y-${1950 + i}`,
              title: `Unique ${i}`,
              artist: `Artist ${i}`,
              year: 1950 + i,
            })
          ),
          dupA,
          dupB,
        ],
      },
      baseline: { schemaErrors: 0, duplicateGroups: 0, missingYears: 0 },
      allowlist: ['the beatles::hey jude::1968'],
    });

    expect(allowed.exited).toBe(false);
    expect(allowed.logSpy).toHaveBeenCalledWith(
      '\n✅ Katalog-Gate bestanden (keine Regression gegen Baseline).'
    );
  });

  it('writes a JSON report when --write-report and --report-path are provided', async () => {
    const result = await runCatalogScript(
      ['--write-report', '--report-path=tmp/test-report.json'],
      {
        baseline: { schemaErrors: 0, duplicateGroups: 0, missingYears: 0 },
        allowlist: null,
      }
    );

    expect(result.exited).toBe(false);
    expect(result.writeFileSync).toHaveBeenCalledTimes(1);
    const [writtenPath, writtenJson] = result.writeFileSync.mock.calls[0]!;
    expect(writtenPath).toBe(
      path.resolve(process.cwd(), 'tmp/test-report.json')
    );
    const parsed = JSON.parse(writtenJson as string) as {
      packs: number;
      schemaErrors: number;
      duplicateGroups: number;
    };
    expect(parsed.packs).toBe(1);
    expect(parsed.schemaErrors).toBe(0);
    expect(parsed.duplicateGroups).toBe(0);
  });

  it('throws on invalid --coverage-end-year argument', async () => {
    await expect(
      runCatalogScript(['--coverage-end-year=not-a-year'])
    ).rejects.toThrow('Ungültiger Wert für --coverage-end-year');
  });
});
