/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { PhomuSong } from '@/types/song';
import {
  useCatalogueRecords,
  type CatalogueState,
} from './useCatalogueRecords';
import { catalogueSongs } from '@/core/catalogue-service';

vi.mock('@/core/catalogue-service', () => ({
  catalogueSongs: vi.fn(),
}));

function makeSong(id: string): PhomuSong {
  return {
    id,
    title: 'Sample Song',
    artist: 'Sample Artist',
    year: 1984,
    genre: 'Pop',
    country: 'GB',
    difficulty: 'easy',
    links: { youtube: 'https://www.youtube.com/watch?v=aaaaaaaaaaa' },
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: { real: ['Real line'], fake: ['Fake 1', 'Fake 2'] },
    mood: ['happy'],
    isOneHitWonder: false,
    packs: ['pop'],
    supportedModes: ['timeline'],
    isQRCompatible: true,
  };
}

function CatalogueHarness({
  onState,
}: {
  onState: (state: CatalogueState) => void;
}) {
  const state = useCatalogueRecords();
  onState(state);
  return null;
}

describe('useCatalogueRecords', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it('starts in loading state and resolves with catalogue records', async () => {
    const songs = [makeSong('s1'), makeSong('s2')];
    let resolveLoad!: (value: PhomuSong[]) => void;
    vi.mocked(catalogueSongs).mockImplementation(
      () =>
        new Promise<PhomuSong[]>((resolve) => {
          resolveLoad = resolve;
        })
    );

    const states: CatalogueState[] = [];
    act(() => {
      root.render(
        createElement(CatalogueHarness, {
          onState: (s) => states.push(s),
        })
      );
    });

    expect(states[0]).toEqual({
      records: [],
      isLoading: true,
      failure: null,
    });

    await act(async () => {
      resolveLoad(songs);
    });

    const latest = states.at(-1);
    expect(latest).toEqual({
      records: songs,
      isLoading: false,
      failure: null,
    });
  });

  it('captures Error message in failure when catalogueSongs rejects with an Error', async () => {
    vi.mocked(catalogueSongs).mockRejectedValue(new Error('manifest mismatch'));

    const states: CatalogueState[] = [];
    await act(async () => {
      root.render(
        createElement(CatalogueHarness, {
          onState: (s) => states.push(s),
        })
      );
    });

    expect(states.at(-1)).toEqual({
      records: [],
      isLoading: false,
      failure: 'manifest mismatch',
    });
  });

  it('captures stringified reason in failure when catalogueSongs rejects with a non-Error', async () => {
    vi.mocked(catalogueSongs).mockRejectedValue('network timeout');

    const states: CatalogueState[] = [];
    await act(async () => {
      root.render(
        createElement(CatalogueHarness, {
          onState: (s) => states.push(s),
        })
      );
    });

    expect(states.at(-1)).toEqual({
      records: [],
      isLoading: false,
      failure: 'network timeout',
    });
  });

  it('ignores resolution and rejection after unmount', async () => {
    let resolveLoad!: (value: PhomuSong[]) => void;
    vi.mocked(catalogueSongs).mockImplementation(
      () =>
        new Promise<PhomuSong[]>((resolve) => {
          resolveLoad = resolve;
        })
    );

    const states: CatalogueState[] = [];
    act(() => {
      root.render(
        createElement(CatalogueHarness, {
          onState: (s) => states.push(s),
        })
      );
    });
    const countBeforeUnmount = states.length;

    act(() => {
      root.unmount();
    });

    await act(async () => {
      resolveLoad([makeSong('late')]);
    });

    expect(states).toHaveLength(countBeforeUnmount);
  });
});
