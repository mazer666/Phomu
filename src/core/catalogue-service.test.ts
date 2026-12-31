import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CatalogueRecord } from './catalogue-records';

const wasmMocks = vi.hoisted(() => ({
  phomu_catalog_open: vi.fn(),
  phomu_catalog_packs: vi.fn(),
  phomu_catalog_records: vi.fn(),
  phomu_catalog_year_scale: vi.fn(),
}));

const coreMocks = vi.hoisted(() => ({
  loadCore: vi.fn(),
}));

vi.mock('./generated/phomu_wasm.js', () => wasmMocks);
vi.mock('./phomu-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./phomu-core')>();
  return {
    ...actual,
    loadCore: coreMocks.loadCore,
  };
});

const CATALOGUE_HANDLE = BigInt(77);

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function makeRecord(id: string): CatalogueRecord {
  return {
    id,
    title: 'Sample Track',
    artist: 'Sample Artist',
    year: 1998,
    country: 'UK',
    genre: 'Pop',
    difficulty: 'medium',
    mood: ['Upbeat'],
    packs: ['90s-hits'],
    hints: ['First hint'],
    hintEvidence: null,
    isOneHitWonder: false,
    coverUrl: null,
    coverMode: null,
    previewTimestamp: { start: 10, end: 40 },
    supportedModes: ['timeline'],
    isQRCompatible: true,
    links: {
      youtube: 'https://youtu.be/sample',
      coverLink: null,
      fallbackYoutubeId: null,
      youtubeAlternatives: [],
      spotify: null,
      spotifyFreePreview: null,
      amazonMusic: null,
      amazonPrimePreview: null,
      appleMusic: null,
    },
    lyrics: null,
  };
}

describe('catalogue-service', () => {
  const originalFetch = globalThis.fetch;
  const originalBasePath = process.env.NEXT_PUBLIC_BASE_PATH;

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    globalThis.fetch = originalFetch;
    if (originalBasePath === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
    } else {
      process.env.NEXT_PUBLIC_BASE_PATH = originalBasePath;
    }
  });

  describe('base wrappers', () => {
    it('opens catalogue bytes, reads packs, records, and year scale', async () => {
      const compressed = new Uint8Array([10, 20, 30]);
      const record = makeRecord('song-1');

      wasmMocks.phomu_catalog_open.mockReturnValue(CATALOGUE_HANDLE);
      wasmMocks.phomu_catalog_packs.mockReturnValue(
        JSON.stringify([{ id: '80s' }, { id: '90s-hits' }])
      );
      wasmMocks.phomu_catalog_records.mockReturnValue(JSON.stringify([record]));
      wasmMocks.phomu_catalog_year_scale.mockReturnValue(
        JSON.stringify([1975, 1985, 1998])
      );

      const service = await import('./catalogue-service');

      expect(service.openCatalogueInBase(compressed)).toBe(CATALOGUE_HANDLE);
      expect(wasmMocks.phomu_catalog_open).toHaveBeenCalledWith(compressed);

      expect(service.cataloguePacksOfBase(CATALOGUE_HANDLE)).toEqual([
        '80s',
        '90s-hits',
      ]);
      expect(service.catalogueRecordsOfBase(CATALOGUE_HANDLE)).toEqual([
        record,
      ]);
      expect(service.catalogueYearScaleOfBase(CATALOGUE_HANDLE)).toEqual([
        1975, 1985, 1998,
      ]);
    });

    it('wraps WASM errors via callBridge', async () => {
      wasmMocks.phomu_catalog_open.mockImplementation(() => {
        throw JSON.stringify({
          code: 1201,
          messageKey: 'errors.invalidSongData',
          context: { field: 'gzip' },
        });
      });

      const service = await import('./catalogue-service');

      let caught: unknown;
      try {
        service.openCatalogueInBase(new Uint8Array([1, 2]));
      } catch (err) {
        caught = err;
      }
      expect(caught).toMatchObject({
        name: 'CoreError',
        code: 1201,
        messageKey: 'errors.invalidSongData',
      });
    });
  });

  describe('openCatalogue, catalogueSongs, cataloguePacks', () => {
    it('loads core, fetches catalogue & manifest, verifies SHA-256, zeroes bytes, and caches handle', async () => {
      delete process.env.NEXT_PUBLIC_BASE_PATH;
      const catalogueBytes = new Uint8Array([31, 139, 8, 0, 42]);
      const manifest = {
        schemaVersion: 1,
        songs: 1,
        realLyricLines: 0,
        fakeLyricLines: 0,
        bytes: catalogueBytes.length,
        sha256: sha256Hex(catalogueBytes).toUpperCase(),
      };
      const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));

      const fetchMock = vi.fn(async (url: string) => {
        if (url.endsWith('/data/catalogue.json.gz')) {
          return {
            ok: true,
            arrayBuffer: async () => catalogueBytes.buffer.slice(0),
          };
        }
        if (url.endsWith('/data/catalogue.manifest.json')) {
          return {
            ok: true,
            arrayBuffer: async () => manifestBytes.buffer.slice(0),
          };
        }
        return { ok: false, status: 404 };
      });

      globalThis.fetch = fetchMock as unknown as typeof fetch;
      coreMocks.loadCore.mockResolvedValue(undefined);
      let passedBytesCopy: Uint8Array | null = null;
      wasmMocks.phomu_catalog_open.mockImplementation((bytes: Uint8Array) => {
        passedBytesCopy = bytes;
        return CATALOGUE_HANDLE;
      });
      wasmMocks.phomu_catalog_packs.mockReturnValue(
        JSON.stringify([{ id: '90s-hits' }])
      );
      wasmMocks.phomu_catalog_records.mockReturnValue(
        JSON.stringify([makeRecord('song-1')])
      );

      const service = await import('./catalogue-service');

      const handle1 = await service.openCatalogue();
      const handle2 = await service.openCatalogue();

      expect(handle1).toBe(CATALOGUE_HANDLE);
      expect(handle2).toBe(CATALOGUE_HANDLE);
      expect(coreMocks.loadCore).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock).toHaveBeenCalledWith('/Phomu/data/catalogue.json.gz');
      expect(fetchMock).toHaveBeenCalledWith(
        '/Phomu/data/catalogue.manifest.json'
      );
      // After opening, the shell zeroes out the compressed answer-key buffer.
      expect(passedBytesCopy).not.toBeNull();
      expect(Array.from(passedBytesCopy!)).toEqual([0, 0, 0, 0, 0]);

      const songs = await service.catalogueSongs();
      expect(songs).toHaveLength(1);
      expect(songs[0]).toMatchObject({
        id: 'song-1',
        title: 'Sample Track',
        artist: 'Sample Artist',
        year: 1998,
        genre: 'Pop',
      });

      const packs = await service.cataloguePacks();
      expect(packs).toEqual(['90s-hits']);
    });

    it('rejects when the SHA-256 digest does not match the manifest', async () => {
      const catalogueBytes = new Uint8Array([1, 2, 3]);
      const manifest = {
        schemaVersion: 1,
        songs: 1,
        realLyricLines: 0,
        fakeLyricLines: 0,
        bytes: 3,
        sha256: '0'.repeat(64),
      };
      const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));

      globalThis.fetch = vi.fn(async (url: string) => ({
        ok: true,
        arrayBuffer: async () =>
          url.endsWith('catalogue.json.gz')
            ? catalogueBytes.buffer.slice(0)
            : manifestBytes.buffer.slice(0),
      })) as unknown as typeof fetch;
      coreMocks.loadCore.mockResolvedValue(undefined);

      const service = await import('./catalogue-service');
      await expect(service.openCatalogue()).rejects.toThrow(
        /does not match its manifest/
      );
      expect(wasmMocks.phomu_catalog_open).not.toHaveBeenCalled();
    });

    it('rejects when fetching the catalogue artefact fails', async () => {
      globalThis.fetch = vi.fn(async () => ({
        ok: false,
        status: 503,
      })) as unknown as typeof fetch;
      coreMocks.loadCore.mockResolvedValue(undefined);

      const service = await import('./catalogue-service');
      await expect(service.openCatalogue()).rejects.toThrow(
        /could not be loaded \(503\)/
      );
    });

    it('warns and proceeds when crypto.subtle is unavailable', async () => {
      const catalogueBytes = new Uint8Array([7, 8, 9]);
      const manifest = {
        schemaVersion: 1,
        songs: 1,
        realLyricLines: 0,
        fakeLyricLines: 0,
        bytes: 3,
        sha256: 'deadbeef',
      };
      const manifestBytes = new TextEncoder().encode(JSON.stringify(manifest));

      globalThis.fetch = vi.fn(async (url: string) => ({
        ok: true,
        arrayBuffer: async () =>
          url.endsWith('catalogue.json.gz')
            ? catalogueBytes.buffer.slice(0)
            : manifestBytes.buffer.slice(0),
      })) as unknown as typeof fetch;
      coreMocks.loadCore.mockResolvedValue(undefined);
      wasmMocks.phomu_catalog_open.mockReturnValue(CATALOGUE_HANDLE);

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const cryptoSpy = vi
        .spyOn(globalThis, 'crypto', 'get')
        .mockReturnValue({} as Crypto);

      try {
        const service = await import('./catalogue-service');
        const result = await service.openCatalogue();
        expect(result).toBe(CATALOGUE_HANDLE);
        expect(warnSpy).toHaveBeenCalledWith(
          expect.stringContaining('has no SubtleCrypto')
        );
      } finally {
        cryptoSpy.mockRestore();
        warnSpy.mockRestore();
      }
    });
  });
});
