/**
 * @vitest-environment jsdom
 *
 * PlayerCard component tests.
 *
 * Verifies player name rendering, pilot badge visibility, colour styling,
 * accessible remove button label, and remove callback invocation.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { PlayerCard } from './PlayerCard';

describe('PlayerCard', () => {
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
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderCard(
    overrides: Partial<Parameters<typeof PlayerCard>[0]> = {}
  ) {
    const onRemove = overrides.onRemove ?? vi.fn();
    act(() => {
      root.render(
        createElement(PlayerCard, {
          name: 'Alex',
          avatar: 'guitar',
          color: '#FF6B35',
          isPilot: false,
          onRemove,
          ...overrides,
        })
      );
    });
    return { onRemove };
  }

  it('renders the player name and accessible remove button', () => {
    const { onRemove } = renderCard({ name: 'Mina' });

    expect(container.textContent).toContain('Mina');
    expect(container.textContent).not.toContain('Pilot');

    const removeButton = container.querySelector('button');
    expect(removeButton).not.toBeNull();
    expect(removeButton?.getAttribute('aria-label')).toBe('Mina entfernen');
    expect(removeButton?.getAttribute('title')).toBe('Mina entfernen');

    act(() => {
      removeButton?.click();
    });
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('shows the pilot badge when isPilot is true', () => {
    renderCard({ name: 'Sam', isPilot: true });

    expect(container.textContent).toContain('Sam');
    expect(container.textContent).toContain('Pilot');
  });

  it('uses fallback styling when color and avatar are omitted', () => {
    renderCard({ name: 'Chris', avatar: undefined, color: undefined });

    const nameParagraph = container.querySelector('p');
    expect(nameParagraph?.style.color).toBe('var(--color-text)');
    expect(container.querySelector('svg')).not.toBeNull();
  });
});
