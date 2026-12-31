/**
 * @vitest-environment jsdom
 *
 * PlayersStep component tests.
 *
 * Verifies player counter, name input & Enter key handling, add/remove/scan
 * callbacks, and max-player boundary disabling.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { PHOMU_CONFIG } from '@/config/game-config';
import type { Player } from '@/types/player';
import { PlayersStep } from './PlayersStep';

function makePlayer(index: number, overrides: Partial<Player> = {}): Player {
  return {
    id: `p-${index}`,
    name: `Player ${index}`,
    score: 0,
    isEliminated: false,
    isSpectator: false,
    isPilot: index === 1,
    color: '#FF6B35',
    avatar: 'guitar',
    ...overrides,
  };
}

describe('PlayersStep', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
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

  function renderStep(
    overrides: Partial<Parameters<typeof PlayersStep>[0]> = {}
  ) {
    const onNameInputChange = overrides.onNameInputChange ?? vi.fn();
    const onAddPlayer = overrides.onAddPlayer ?? vi.fn();
    const onRemovePlayer = overrides.onRemovePlayer ?? vi.fn();
    const onOpenScanner = overrides.onOpenScanner ?? vi.fn();

    act(() => {
      root.render(
        createElement(PlayersStep, {
          players: [makePlayer(1), makePlayer(2)],
          nameInput: '',
          onNameInputChange,
          onAddPlayer,
          onRemovePlayer,
          onOpenScanner,
          ...overrides,
        })
      );
    });

    return {
      onNameInputChange,
      onAddPlayer,
      onRemovePlayer,
      onOpenScanner,
    };
  }

  it('renders player count, input, and triggers add/scan/remove callbacks', () => {
    const { onNameInputChange, onAddPlayer, onRemovePlayer, onOpenScanner } =
      renderStep({ nameInput: 'Mina' });

    expect(container.textContent).toContain(`2/${PHOMU_CONFIG.MAX_PLAYERS}`);
    expect(container.textContent).toContain('Player 1');
    expect(container.textContent).toContain('Player 2');

    const input = container.querySelector('input') as HTMLInputElement;
    expect(input.value).toBe('Mina');

    act(() => {
      const descriptor = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value'
      );
      descriptor?.set?.call(input, 'Alex');
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onNameInputChange).toHaveBeenCalledWith('Alex');

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
      );
    });
    expect(onAddPlayer).toHaveBeenCalledTimes(1);

    const addBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '+'
    ) as HTMLButtonElement;
    act(() => {
      addBtn.click();
    });
    expect(onAddPlayer).toHaveBeenCalledTimes(2);

    const scanBtn = container.querySelector(
      `button[aria-label="${i18n.t('lobby.step1.scanCardTooltip')}"]`
    ) as HTMLButtonElement;
    act(() => {
      scanBtn.click();
    });
    expect(onOpenScanner).toHaveBeenCalledTimes(1);

    const removeBtn = container.querySelector(
      `button[aria-label="${i18n.t('lobby.player.removeAria', { name: 'Player 2' })}"]`
    ) as HTMLButtonElement;
    act(() => {
      removeBtn.click();
    });
    expect(onRemovePlayer).toHaveBeenCalledWith('p-2');
  });

  it('disables input and add button at MAX_PLAYERS and ignores Enter key', () => {
    const maxPlayers = Array.from(
      { length: PHOMU_CONFIG.MAX_PLAYERS },
      (_, idx) => makePlayer(idx + 1)
    );
    const { onAddPlayer } = renderStep({ players: maxPlayers });

    expect(container.textContent).toContain(
      `${PHOMU_CONFIG.MAX_PLAYERS}/${PHOMU_CONFIG.MAX_PLAYERS}`
    );

    const input = container.querySelector('input') as HTMLInputElement;
    const addBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '+'
    ) as HTMLButtonElement;

    expect(input.disabled).toBe(true);
    expect(addBtn.disabled).toBe(true);
    expect(addBtn.getAttribute('aria-disabled')).toBe('true');

    act(() => {
      input.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })
      );
    });
    expect(onAddPlayer).not.toHaveBeenCalled();
  });

  it('exposes accessible name on add button, aria-live="polite" on count badge, and opacity-75 contrast', () => {
    const { onAddPlayer } = renderStep({ nameInput: 'Sam' });

    const addBtn = container.querySelector(
      `button[aria-label="${i18n.t('lobby.step1.addPlayerTooltip')}"]`
    ) as HTMLButtonElement | null;
    expect(addBtn).not.toBeNull();
    expect(addBtn?.textContent?.trim()).toBe('+');

    const countBadge = container.querySelector(
      'span[aria-live="polite"]'
    ) as HTMLSpanElement | null;
    expect(countBadge).not.toBeNull();
    expect(countBadge?.textContent?.trim()).toBe(
      `2/${PHOMU_CONFIG.MAX_PLAYERS}`
    );
    expect(countBadge?.className).toContain('opacity-75');

    const description = container.querySelector('p');
    expect(description?.className).toContain('opacity-75');

    act(() => {
      addBtn?.click();
    });
    expect(onAddPlayer).toHaveBeenCalledTimes(1);

    renderStep({
      players: [makePlayer(1), makePlayer(2), makePlayer(3, { name: 'Sam' })],
      nameInput: '',
    });
    expect(countBadge?.textContent?.trim()).toBe(
      `3/${PHOMU_CONFIG.MAX_PLAYERS}`
    );
    expect(container.textContent).toContain('Sam');
  });
});
