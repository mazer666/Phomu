/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PackSelector } from './PackSelector';
import { PHOMU_CONFIG } from '@/config/game-config';
import i18n from '@/i18n/config';
import type { PhomuSong } from '@/types/song';

const mockCatalogueState = vi.hoisted(() => ({
  records: [] as PhomuSong[],
  isLoading: false,
  failure: null as string | null,
}));

vi.mock('@/hooks/useCatalogueRecords', () => ({
  useCatalogueRecords: () => mockCatalogueState,
}));

const ALL_PACKS = PHOMU_CONFIG.SONG_PACKS;

describe('PackSelector', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('de');
    mockCatalogueState.records = Array.from({ length: 42 }, (_, index) => ({
      id: `song-${index}`,
    })) as PhomuSong[];
    mockCatalogueState.isLoading = false;
    mockCatalogueState.failure = null;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderSelector(
    selectedPacks: string[],
    onChange = vi.fn<(packs: string[]) => void>()
  ) {
    act(() => {
      root.render(
        <PackSelector selectedPacks={selectedPacks} onChange={onChange} />
      );
    });
    return onChange;
  }

  function getPackButtons(): HTMLButtonElement[] {
    // First button is the select-all / deselect-all header button; remaining are pack cards
    const buttons = Array.from(container.querySelectorAll('button'));
    return buttons.slice(1);
  }

  it('renders all configured song packs', () => {
    renderSelector([ALL_PACKS[0]!.id]);

    const packButtons = getPackButtons();
    expect(packButtons.length).toBe(ALL_PACKS.length);
  });

  it('does not deselect the last remaining pack', () => {
    const onChange = renderSelector([ALL_PACKS[0]!.id]);

    const packButtons = getPackButtons();
    act(() => {
      packButtons[0]!.click();
    });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('adds an unselected pack and removes a selected pack when multiple are active', () => {
    const firstId = ALL_PACKS[0]!.id;
    const secondId = ALL_PACKS[1]!.id;

    const onChangeAdd = renderSelector([firstId]);
    act(() => {
      getPackButtons()[1]!.click();
    });
    expect(onChangeAdd).toHaveBeenCalledWith([firstId, secondId]);

    const onChangeRemove = renderSelector([firstId, secondId]);
    act(() => {
      getPackButtons()[0]!.click();
    });
    expect(onChangeRemove).toHaveBeenCalledWith([secondId]);
  });

  it('selects all packs and resets to the first pack when all are selected', () => {
    const onChangeAll = renderSelector([ALL_PACKS[0]!.id]);
    const headerBtn = container.querySelector('button');
    expect(headerBtn).not.toBeNull();

    act(() => {
      headerBtn!.click();
    });
    expect(onChangeAll).toHaveBeenCalledWith(ALL_PACKS.map((p) => p.id));

    const onChangeReset = renderSelector(ALL_PACKS.map((p) => p.id));
    const resetBtn = container.querySelector('button');
    act(() => {
      resetBtn!.click();
    });
    expect(onChangeReset).toHaveBeenCalledWith([ALL_PACKS[0]!.id]);
  });

  it('renders the dynamic catalogue song count in the footer badge', () => {
    mockCatalogueState.records = Array.from({ length: 42 }, (_, index) => ({
      id: `song-${index}`,
    })) as PhomuSong[];

    renderSelector([ALL_PACKS[0]!.id]);

    expect(container.textContent).toContain('Über 42 Songs bereit zum Spielen');
  });

  it('omits the footer badge while the catalogue has zero loaded records', () => {
    mockCatalogueState.records = [];
    mockCatalogueState.isLoading = true;

    renderSelector([ALL_PACKS[0]!.id]);

    expect(container.textContent).not.toContain('Songs bereit zum Spielen');
  });

  it('applies keyboard focus-visible ring classes to pack cards', () => {
    renderSelector([ALL_PACKS[0]!.id]);

    const packButton = getPackButtons()[0]!;
    expect(packButton.className).toContain('focus-visible:ring-2');
    expect(packButton.className).toContain(
      'focus-visible:ring-[var(--color-accent)]'
    );
    expect(packButton.className).toContain('focus-visible:ring-offset-2');
    expect(packButton.className).toContain(
      'focus-visible:ring-offset-[var(--color-bg)]'
    );
  });
});
