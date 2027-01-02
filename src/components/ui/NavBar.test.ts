/**
 * @vitest-environment jsdom
 *
 * NavBar component tests.
 *
 * Verifies navigation links, active route highlighting, document title/lang
 * synchronization, settings panel toggle, language switching, and theme switching.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { ThemeName } from '@/config/game-config';
import { THEME_LABEL_KEYS } from '@/config/themes';

const mockState = vi.hoisted(() => ({
  pathname: '/lobby',
  theme: 'jackbox' as ThemeName,
  setTheme: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => mockState.pathname,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => createElement('a', { href, ...rest }, children),
}));

vi.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({
    theme: mockState.theme,
    setTheme: mockState.setTheme,
  }),
}));

import { NavBar } from './NavBar';

describe('NavBar', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    mockState.pathname = '/lobby';
    mockState.theme = 'jackbox';
    mockState.setTheme.mockClear();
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

  function renderNavBar() {
    act(() => {
      root.render(createElement(NavBar));
    });
  }

  it('renders logo and nav links and highlights active route', () => {
    mockState.pathname = '/browse/rock';
    renderNavBar();

    const links = Array.from(container.querySelectorAll('a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/lobby',
      '/browse',
      '/downloads',
    ]);

    const lobbyLink = links[1] as HTMLAnchorElement;
    const browseLink = links[2] as HTMLAnchorElement;
    expect(lobbyLink.style.color).toBe('var(--color-text-secondary)');
    expect(browseLink.style.color).toBe('var(--color-accent)');
  });

  it('synchronizes document.title and html lang with i18n language changes', async () => {
    renderNavBar();

    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toContain(i18n.t('app.title'));

    await act(async () => {
      await i18n.changeLanguage('de');
    });

    expect(document.documentElement.lang).toBe('de');
    expect(document.title).toBe(
      `${i18n.t('app.title')} – ${i18n.t('app.subtitle')}`
    );
  });

  it('toggles settings panel and supports language, theme, and admin link', async () => {
    renderNavBar();

    const settingsBtn = container.querySelector(
      `button[aria-label="${i18n.t('common.settings')}"]`
    ) as HTMLButtonElement;
    expect(settingsBtn).not.toBeNull();
    expect(settingsBtn.getAttribute('aria-expanded')).toBe('false');

    act(() => {
      settingsBtn.click();
    });

    expect(settingsBtn.getAttribute('aria-expanded')).toBe('true');

    const deButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'DE'
    ) as HTMLButtonElement;
    expect(deButton).toBeDefined();

    await act(async () => {
      deButton.click();
    });
    expect(i18n.language).toBe('de');

    const spotifyTitle = i18n.t(THEME_LABEL_KEYS.spotify);
    const spotifyBtn = container.querySelector(
      `button[title="${spotifyTitle}"]`
    ) as HTMLButtonElement;
    expect(spotifyBtn).not.toBeNull();

    act(() => {
      spotifyBtn.click();
    });
    expect(mockState.setTheme).toHaveBeenCalledWith('spotify');

    const adminLink = container.querySelector(
      'a[href="/admin/songs"]'
    ) as HTMLAnchorElement;
    expect(adminLink).not.toBeNull();

    act(() => {
      adminLink.click();
    });
    expect(settingsBtn.getAttribute('aria-expanded')).toBe('false');
  });
});
