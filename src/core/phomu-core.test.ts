import { beforeEach, describe, expect, it, vi } from 'vitest';

const wasmMocks = vi.hoisted(() => ({
  init: vi.fn(),
  phomu_abi_version: vi.fn(),
}));

vi.mock('./generated/phomu_wasm.js', () => ({
  default: wasmMocks.init,
  phomu_abi_version: wasmMocks.phomu_abi_version,
}));

describe('phomu-core loader & ABI bracket', () => {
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

  it('loads the wasm binary from the default base path, checks ABI version, and caches the promise', async () => {
    delete process.env.NEXT_PUBLIC_BASE_PATH;
    const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: vi.fn().mockResolvedValue(bytes),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    wasmMocks.init.mockResolvedValue(undefined);
    wasmMocks.phomu_abi_version.mockReturnValue('1.2.3');

    const { loadCore } = await import('./phomu-core');
    await loadCore();
    await loadCore();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/Phomu/wasm/phomu_core_bg.wasm');
    expect(wasmMocks.init).toHaveBeenCalledWith({ module_or_path: bytes });
    expect(wasmMocks.phomu_abi_version).toHaveBeenCalledTimes(1);
  });

  it('uses NEXT_PUBLIC_BASE_PATH when configured', async () => {
    process.env.NEXT_PUBLIC_BASE_PATH = '/custom-base';
    const bytes = new Uint8Array([9]).buffer;
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: vi.fn().mockResolvedValue(bytes),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    wasmMocks.init.mockResolvedValue(undefined);
    wasmMocks.phomu_abi_version.mockReturnValue('1.0.0');

    const { loadCore } = await import('./phomu-core');
    await loadCore();

    expect(fetchMock).toHaveBeenCalledWith(
      '/custom-base/wasm/phomu_core_bg.wasm'
    );
  });

  it('throws CoreError 1203 when fetching the wasm binary fails', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { loadCore, CoreError } = await import('./phomu-core');
    await expect(loadCore()).rejects.toThrow(CoreError);
    await expect(loadCore()).rejects.toMatchObject({
      code: 1203,
      messageKey: 'errors.invalidSongData',
    });
  });

  it('throws CoreError when the base ABI version is below the accepted bracket', async () => {
    const bytes = new Uint8Array([1]).buffer;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: vi.fn().mockResolvedValue(bytes),
    }) as unknown as typeof fetch;
    wasmMocks.init.mockResolvedValue(undefined);
    wasmMocks.phomu_abi_version.mockReturnValue('0.9.9');

    const { loadCore, CoreError } = await import('./phomu-core');
    await expect(loadCore()).rejects.toThrow(CoreError);
    await expect(loadCore()).rejects.toMatchObject({
      code: 0,
      messageKey: 'errors.invalidConfiguration',
    });
  });

  it('throws CoreError when the base ABI version is above the accepted bracket', async () => {
    const bytes = new Uint8Array([1]).buffer;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: vi.fn().mockResolvedValue(bytes),
    }) as unknown as typeof fetch;
    wasmMocks.init.mockResolvedValue(undefined);
    wasmMocks.phomu_abi_version.mockReturnValue('2.0.0');

    const { loadCore } = await import('./phomu-core');
    await expect(loadCore()).rejects.toMatchObject({
      code: 0,
      messageKey: 'errors.invalidConfiguration',
    });
  });
});
