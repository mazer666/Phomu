/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ModeSelector } from './ModeSelector';
import { LOBBY_MODES } from './lobby-options';
import type { GameMode } from '@/config/game-config';
import i18n from '@/i18n/config';

const { mockUseReducedMotion } = vi.hoisted(() => ({
  mockUseReducedMotion: vi.fn(() => false),
}));

vi.mock('framer-motion', async (importOriginal) => {
  const actual = await importOriginal<typeof import('framer-motion')>();
  return {
    ...actual,
    useReducedMotion: mockUseReducedMotion,
  };
});

const PRIMARY_COUNT = LOBBY_MODES.filter(
  (m) => !['vibe-check', 'survivor', 'cover-confusion'].includes(m.id)
).length;

describe('ModeSelector', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('de');

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    mockUseReducedMotion.mockReturnValue(false);
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderSelector(
    selectedModes: GameMode[],
    onChange = vi.fn<(modes: GameMode[]) => void>()
  ) {
    act(() => {
      root.render(
        <ModeSelector selectedModes={selectedModes} onChange={onChange} />
      );
    });
    return onChange;
  }

  it('renders primary modes initially and reveals extra modes on expand', () => {
    renderSelector(['timeline']);

    const modeButtonsBefore = container.querySelectorAll(
      'button[aria-pressed]'
    );
    expect(modeButtonsBefore.length).toBe(PRIMARY_COUNT);

    const moreBtn = container.querySelector<HTMLButtonElement>(
      'button.mode-more-button'
    );
    expect(moreBtn).not.toBeNull();
    expect(moreBtn!.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      moreBtn!.click();
    });

    const modeButtonsAfter = container.querySelectorAll('button[aria-pressed]');
    expect(modeButtonsAfter.length).toBe(LOBBY_MODES.length);
    expect(moreBtn!.getAttribute('aria-expanded')).toBe('true');
  });

  it('does not deselect the last remaining mode', () => {
    const onChange = renderSelector(['timeline']);

    const selectedBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-pressed="true"]'
    );
    expect(selectedBtn).not.toBeNull();

    act(() => {
      selectedBtn!.click();
    });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('toggles modes on and off when multiple modes are selected', () => {
    const onChangeAdd = renderSelector(['timeline']);
    const unselectedBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-pressed="false"]'
    );
    expect(unselectedBtn).not.toBeNull();

    act(() => {
      unselectedBtn!.click();
    });
    expect(onChangeAdd).toHaveBeenCalledTimes(1);
    expect(onChangeAdd.mock.calls[0]![0]).toContain('timeline');
    expect(onChangeAdd.mock.calls[0]![0].length).toBe(2);

    const onChangeRemove = renderSelector(['timeline', 'lyrics']);
    const firstSelected = container.querySelector<HTMLButtonElement>(
      'button[aria-pressed="true"]'
    );
    act(() => {
      firstSelected!.click();
    });
    expect(onChangeRemove).toHaveBeenCalledTimes(1);
    expect(onChangeRemove.mock.calls[0]![0]).toEqual(['lyrics']);
  });

  it('selects all primary modes and resets to timeline when all are selected', () => {
    const onChangeAll = renderSelector(['timeline']);
    const toggleAllBtn = container.querySelector<HTMLButtonElement>(
      'button:not([aria-pressed]):not(.mode-more-button)'
    );
    expect(toggleAllBtn).not.toBeNull();

    act(() => {
      toggleAllBtn!.click();
    });
    expect(onChangeAll).toHaveBeenCalledTimes(1);
    expect(onChangeAll.mock.calls[0]![0].length).toBe(PRIMARY_COUNT);

    const primaryIds = LOBBY_MODES.filter(
      (m) => !['vibe-check', 'survivor', 'cover-confusion'].includes(m.id)
    ).map((m) => m.id);
    const onChangeNone = renderSelector(primaryIds);
    const deselectBtn = container.querySelector<HTMLButtonElement>(
      'button:not([aria-pressed]):not(.mode-more-button)'
    );

    act(() => {
      deselectBtn!.click();
    });
    expect(onChangeNone).toHaveBeenCalledWith(['timeline']);
  });

  it('includes focus-visible ring classes on mode cards and min-h-[44px] on the more button', () => {
    renderSelector(['timeline']);

    const modeButtons = container.querySelectorAll<HTMLButtonElement>(
      'button[aria-pressed]'
    );
    expect(modeButtons.length).toBeGreaterThan(0);
    for (const button of modeButtons) {
      expect(button.className).toContain('focus-visible:ring-2');
      expect(button.className).toContain('focus-visible:ring-offset-2');
    }

    const moreBtn = container.querySelector<HTMLButtonElement>(
      'button.mode-more-button'
    );
    expect(moreBtn).not.toBeNull();
    expect(moreBtn!.className).toContain('min-h-[44px]');

    const toggleAllBtn = container.querySelector<HTMLButtonElement>(
      'button:not([aria-pressed]):not(.mode-more-button)'
    );
    expect(toggleAllBtn).not.toBeNull();
    expect(toggleAllBtn!.getAttribute('type')).toBe('button');
  });

  it('skips entrance offsets and icon spring scaling when reduced motion is preferred', () => {
    mockUseReducedMotion.mockReturnValue(true);

    renderSelector(['timeline']);

    const modeButtons = container.querySelectorAll<HTMLButtonElement>(
      'button[aria-pressed]'
    );
    expect(modeButtons.length).toBeGreaterThan(0);
    for (const button of modeButtons) {
      expect(button.style.opacity).not.toBe('0');
      expect(button.style.transform).not.toContain('-16px');
    }

    const selectedBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-pressed="true"]'
    );
    const iconWrapper =
      selectedBtn?.querySelector<HTMLSpanElement>('span.shrink-0');
    expect(iconWrapper).not.toBeNull();
    expect(iconWrapper!.style.transform).not.toContain('1.12');
  });
});
