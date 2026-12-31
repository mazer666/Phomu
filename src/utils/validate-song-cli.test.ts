import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PackValidationResult } from '@/utils/validate-song-data';
import {
  printValidationResult,
  runValidateSongCli,
} from '@/utils/validate-song-cli';

function makeResult(
  overrides: Partial<PackValidationResult> = {}
): PackValidationResult {
  return {
    pack: 'TestPack',
    totalSongs: 2,
    validSongs: 2,
    completeSongs: 2,
    results: [
      {
        songId: 's1',
        title: 'Song One',
        artist: 'Artist One',
        isValid: true,
        isComplete: true,
        errors: [],
        warnings: [],
      },
    ],
    allErrors: [],
    allWarnings: [],
    ...overrides,
  };
}

describe('printValidationResult', () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('prints success summary without details when all songs are valid and complete', () => {
    printValidationResult(makeResult());

    const output = logSpy.mock.calls
      .map((c: unknown[]) => c.join(' '))
      .join('\n');
    expect(output).toContain('TestPack');
    expect(output).toContain('Alle Songs sind gültig!');
    expect(output).not.toContain('Details (Songs mit Problemen)');
  });

  it('prints warning details and warning summary when songs have warnings only', () => {
    const warning = {
      songId: 's2',
      field: 'lyrics',
      message: 'Lyrics missing',
    };
    printValidationResult(
      makeResult({
        completeSongs: 1,
        results: [
          {
            songId: 's2',
            title: 'Song Two',
            artist: 'Artist Two',
            isValid: true,
            isComplete: false,
            errors: [],
            warnings: [warning],
          },
        ],
        allWarnings: [warning],
      })
    );

    const output = logSpy.mock.calls
      .map((c: unknown[]) => c.join(' '))
      .join('\n');
    expect(output).toContain('Details (Songs mit Problemen)');
    expect(output).toContain('Song Two');
    expect(output).toContain('WARN');
    expect(output).toContain('Lyrics missing');
    expect(output).toContain('1 Warnung(en)');
  });

  it('prints error details and failure summary when songs have errors', () => {
    const error = {
      songId: 's3',
      field: 'year',
      message: 'Invalid year',
    };
    printValidationResult(
      makeResult({
        validSongs: 1,
        completeSongs: 1,
        results: [
          {
            songId: 's3',
            title: 'Song Three',
            artist: 'Artist Three',
            isValid: false,
            isComplete: false,
            errors: [error],
            warnings: [],
          },
        ],
        allErrors: [error],
      })
    );

    const output = logSpy.mock.calls
      .map((c: unknown[]) => c.join(' '))
      .join('\n');
    expect(output).toContain('FEHLER');
    expect(output).toContain('Invalid year');
    expect(output).toContain('1 Fehler gefunden');
  });
});

describe('runValidateSongCli', () => {
  const originalArgv = process.argv;
  let tempFiles: string[] = [];

  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.argv = originalArgv;
    for (const file of tempFiles) {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    tempFiles = [];
    vi.restoreAllMocks();
  });

  it('reads the target file from argv, validates it, and does not exit on success', async () => {
    const tmpFile = path.join(os.tmpdir(), `phomu-cli-ok-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify({ songs: [] }), 'utf-8');
    tempFiles.push(tmpFile);
    process.argv = ['node', 'cli', tmpFile];

    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);
    const validateFn = vi.fn().mockReturnValue(makeResult());

    await runValidateSongCli(validateFn);

    expect(validateFn).toHaveBeenCalledWith({ songs: [] });
    expect(exitSpy).not.toHaveBeenCalled();
  });

  it('exits with code 1 when validation returns errors', async () => {
    const tmpFile = path.join(os.tmpdir(), `phomu-cli-err-${Date.now()}.json`);
    fs.writeFileSync(tmpFile, JSON.stringify({ songs: [] }), 'utf-8');
    tempFiles.push(tmpFile);
    process.argv = ['node', 'cli', tmpFile];

    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);
    const validateFn = vi.fn().mockReturnValue(
      makeResult({
        allErrors: [{ songId: 's1', field: 'title', message: 'Missing' }],
      })
    );

    await runValidateSongCli(validateFn);

    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('exits with code 1 when the target file cannot be read or parsed', async () => {
    const missingFile = path.join(
      os.tmpdir(),
      `phomu-cli-missing-${Date.now()}.json`
    );
    process.argv = ['node', 'cli', missingFile];

    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT_1');
    }) as never);
    const validateFn = vi.fn();

    await expect(runValidateSongCli(validateFn)).rejects.toThrow('EXIT_1');
    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(validateFn).not.toHaveBeenCalled();
  });

  it('defaults to src/data/songs/A1.json when no argv[2] is provided', async () => {
    process.argv = ['node', 'cli'];
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);
    const validateFn = vi.fn().mockReturnValue(makeResult());

    await runValidateSongCli(validateFn);

    expect(validateFn).toHaveBeenCalledTimes(1);
    expect(exitSpy).not.toHaveBeenCalled();
  });
});
