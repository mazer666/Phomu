import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { join } from 'node:path';

describe('check-covers CLI script', () => {
  const songsDir = join(process.cwd(), 'src/data/songs');
  const publicDir = join(process.cwd(), 'public');

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports zero broken covers and does not exit when all cover files exist', async () => {
    const songFile = join(songsDir, 'A.json');
    const coverFile = join(publicDir, 'covers/a.jpg');

    vi.doMock('node:fs', () => ({
      existsSync: vi.fn(
        (p: string) => p === songsDir || p === songFile || p === coverFile
      ),
      readdirSync: vi.fn(() => ['A.json', 'README.md']),
      readFileSync: vi.fn(() =>
        JSON.stringify({
          songs: [{ id: 's1', coverUrl: 'covers/a.jpg' }, { id: 's2' }],
        })
      ),
    }));

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);

    await import('./check-covers');

    expect(exitSpy).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith(
      '\ncoverUrl geprueft: 1 | ohne Datei: 0'
    );
  });

  it('logs missing cover files and exits with code 1 when any cover is missing', async () => {
    const songFile = join(songsDir, 'B.json');

    vi.doMock('node:fs', () => ({
      existsSync: vi.fn((p: string) => p === songsDir || p === songFile),
      readdirSync: vi.fn(() => ['B.json']),
      readFileSync: vi.fn(() =>
        JSON.stringify({
          songs: [{ id: 's-missing', coverUrl: 'covers/missing.jpg' }],
        })
      ),
    }));

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);

    await import('./check-covers');

    expect(logSpy).toHaveBeenCalledWith(
      'FEHLER B.json | s-missing | covers/missing.jpg (Datei existiert nicht)'
    );
    expect(logSpy).toHaveBeenCalledWith(
      '\ncoverUrl geprueft: 1 | ohne Datei: 1'
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('handles missing songs directory gracefully', async () => {
    vi.doMock('node:fs', () => ({
      existsSync: vi.fn(() => false),
      readdirSync: vi.fn(() => []),
      readFileSync: vi.fn(),
    }));

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);

    await import('./check-covers');

    expect(exitSpy).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith(
      '\ncoverUrl geprueft: 0 | ohne Datei: 0'
    );
  });
});
