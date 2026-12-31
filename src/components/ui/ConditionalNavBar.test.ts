/**
 * @vitest-environment jsdom
 *
 * ConditionalNavBar component tests.
 *
 * Verifies that NavBar is hidden on /game and /game-over routes
 * (and their sub-paths) and rendered on all other routes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const mockState = vi.hoisted(() => ({
  pathname: '/',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mockState.pathname,
}));

vi.mock('./NavBar', () => ({
  NavBar: () =>
    createElement('nav', { 'data-testid': 'navbar-stub' }, 'NavBar'),
}));

import { ConditionalNavBar } from './ConditionalNavBar';

describe('ConditionalNavBar', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    mockState.pathname = '/';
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

  function renderConditionalNavBar() {
    act(() => {
      root.render(createElement(ConditionalNavBar));
    });
  }

  it.each(['/game', '/game/round-1', '/game-over', '/game-over/summary'])(
    'hides NavBar on %s',
    (path) => {
      mockState.pathname = path;
      renderConditionalNavBar();

      expect(container.querySelector('[data-testid="navbar-stub"]')).toBeNull();
      expect(container.innerHTML).toBe('');
    }
  );

  it.each(['/', '/lobby', '/browse', '/settings', '/admin'])(
    'renders NavBar on %s',
    (path) => {
      mockState.pathname = path;
      renderConditionalNavBar();

      expect(
        container.querySelector('[data-testid="navbar-stub"]')
      ).not.toBeNull();
    }
  );
});
