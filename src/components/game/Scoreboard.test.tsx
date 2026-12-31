/**
 * @vitest-environment jsdom
 *
 * Scoreboard component tests.
 *
 * Verifies the modal behaviour of the scoreboard: the dialog attributes,
 * the initial focus on the close button, the Escape key, the restoration
 * of the focus after closing, and the rendering of the players and of the
 * teams (UI-013).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { Player, Team } from '@/types/player';

vi.mock('framer-motion', () => {
  /**
   * Renders the element of the motion without the animation.
   *
   * WHY the width of the animated value: the progress bar of the list
   * carries its width in `animate`, and the guard against a win condition
   * of zero has to be visible in the DOM.
   */
  const render = (tag: 'div' | 'aside') =>
    function MotionElement(props: Record<string, unknown>) {
      const { initial, animate, exit, style, children, ...rest } = props;
      const width =
        animate && typeof animate === 'object'
          ? (animate as { width?: unknown }).width
          : undefined;
      return createElement(
        tag,
        {
          ...rest,
          style: width === undefined ? style : { ...(style as object), width },
        },
        children as ReactNode
      );
    };

  return {
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    motion: {
      div: render('div'),
      aside: render('aside'),
    },
  };
});

import { Scoreboard } from './Scoreboard';

function createPlayer(overrides: Partial<Player> & { id: string }): Player {
  return {
    name: `Player ${overrides.id}`,
    score: 0,
    isEliminated: false,
    isSpectator: false,
    isPilot: false,
    ...overrides,
  };
}

describe('Scoreboard', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onClose: ReturnType<typeof vi.fn<() => void>>;
  let triggerButton: HTMLButtonElement;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    onClose = vi.fn();
    triggerButton = document.createElement('button');
    triggerButton.textContent = 'open scoreboard';
    document.body.appendChild(triggerButton);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    triggerButton.remove();
  });

  function renderScoreboard(
    overrides: Partial<Parameters<typeof Scoreboard>[0]> = {}
  ) {
    act(() => {
      root.render(
        createElement(Scoreboard, {
          players: [createPlayer({ id: 'p1', name: 'Alex', score: 3 })],
          teams: [],
          teamMode: 'individual',
          winCondition: 10,
          isOpen: true,
          onClose,
          ...overrides,
        })
      );
    });
  }

  function dialog(): HTMLElement | null {
    return container.querySelector('[data-phomu-dialog="scoreboard"]');
  }

  function closeButton(): HTMLButtonElement | null {
    return container.querySelector<HTMLButtonElement>(
      `button[aria-label="${i18n.t('game.scoreboard.closeAriaLabel')}"]`
    );
  }

  it('renders nothing while it is closed', () => {
    renderScoreboard({ isOpen: false });

    expect(dialog()).toBeNull();
  });

  it('renders an accessible dialog with the title of the scoreboard', () => {
    renderScoreboard();

    const panel = dialog();
    expect(panel).not.toBeNull();
    expect(panel!.getAttribute('role')).toBe('dialog');
    expect(panel!.getAttribute('aria-modal')).toBe('true');
    expect(panel!.getAttribute('aria-label')).toBe(
      i18n.t('game.scoreboard.title')
    );
  });

  it('puts the focus on the close button when it opens', () => {
    renderScoreboard();

    expect(document.activeElement).toBe(closeButton());
  });

  it('closes on the Escape key', () => {
    renderScoreboard();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on the close button', () => {
    renderScoreboard();

    act(() => {
      closeButton()!.click();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('restores the focus on the element that opened it', () => {
    act(() => {
      triggerButton.focus();
    });
    expect(document.activeElement).toBe(triggerButton);

    renderScoreboard();
    expect(document.activeElement).toBe(closeButton());

    renderScoreboard({ isOpen: false });

    expect(document.activeElement).toBe(triggerButton);
  });

  it('renders the players with their points, the best one first', () => {
    renderScoreboard({
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 3 }),
        createPlayer({ id: 'p2', name: 'Bea', score: 7 }),
      ],
    });

    const names = Array.from(container.querySelectorAll('li span')).map(
      (element) => element.textContent
    );
    expect(names).toContain('Bea');
    expect(names).toContain('Alex');

    // The best player stands first.
    const firstEntry = container.querySelector('li');
    expect(firstEntry!.textContent).toContain('Bea');
    expect(firstEntry!.textContent).not.toContain('Alex');
  });

  it('renders the teams with their members in the team mode', () => {
    // WHY the variable: the name of the team is a test value, not a text
    // of the interface — it stays out of the catalogue of the UI texts.
    const teamName = 'Rockers';
    const teams: Team[] = [
      {
        id: 't1',
        name: teamName,
        playerIds: ['p1'],
        score: 4,
        color: '#ff6b35',
      },
    ];

    renderScoreboard({
      teamMode: 'fixed',
      teams,
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 4, teamId: 't1' }),
      ],
    });

    expect(container.textContent).toContain(teamName);
    expect(container.textContent).toContain('Alex');
  });

  it('shows no broken progress bar when the win condition is zero', () => {
    // WHY the scores: a score above zero would jump to 100 % without the
    // guard, a score of zero would show "NaN %" — both are wrong.
    renderScoreboard({
      winCondition: 0,
      players: [
        createPlayer({ id: 'p1', name: 'Alex', score: 3 }),
        createPlayer({ id: 'p2', name: 'Bea', score: 0 }),
      ],
    });

    const widths = Array.from(
      container.querySelectorAll<HTMLElement>('li div[style]')
    )
      .map((element) => element.style.width)
      .filter((width) => width.length > 0);

    expect(widths.length).toBeGreaterThan(0);
    for (const width of widths) {
      expect(width).not.toContain('NaN');
      expect(width).not.toContain('Infinity');
      expect(width).toBe('0%');
    }
  });
});
