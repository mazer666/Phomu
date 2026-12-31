/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PHOMU_CONFIG, type ThemeName } from '@/config/game-config';
import { ThemeProvider, useTheme } from './ThemeContext';

const STORAGE_KEY = 'phomu-theme';

describe('ThemeContext', () => {
  let container: HTMLDivElement;
  let root: Root;

  function ThemeConsumer({ nextTheme }: { nextTheme?: ThemeName }) {
    const { theme, setTheme } = useTheme();
    return createElement(
      'button',
      {
        type: 'button',
        'data-testid': 'theme-consumer',
        'data-theme-value': theme,
        onClick: () => {
          if (nextTheme) setTheme(nextTheme);
        },
      },
      theme
    );
  }

  function getRenderedTheme(): string | null {
    return (
      container
        .querySelector('[data-testid="theme-consumer"]')
        ?.getAttribute('data-theme-value') ?? null
    );
  }

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('throws when useTheme is called outside ThemeProvider', () => {
    expect(() => {
      act(() => {
        root.render(createElement(ThemeConsumer));
      });
    }).toThrow('useTheme must be used within a ThemeProvider');
  });

  it('defaults to PHOMU_CONFIG.DEFAULT_THEME and syncs DOM and localStorage', () => {
    act(() => {
      root.render(
        createElement(ThemeProvider, null, createElement(ThemeConsumer))
      );
    });

    expect(getRenderedTheme()).toBe(PHOMU_CONFIG.DEFAULT_THEME);
    expect(document.documentElement.getAttribute('data-theme')).toBe(
      PHOMU_CONFIG.DEFAULT_THEME
    );
    expect(localStorage.getItem(STORAGE_KEY)).toBe(PHOMU_CONFIG.DEFAULT_THEME);
  });

  it('restores a valid saved theme from localStorage', () => {
    localStorage.setItem(STORAGE_KEY, 'spotify');

    act(() => {
      root.render(
        createElement(ThemeProvider, null, createElement(ThemeConsumer))
      );
    });

    expect(getRenderedTheme()).toBe('spotify');
    expect(document.documentElement.getAttribute('data-theme')).toBe('spotify');
  });

  it('falls back to DEFAULT_THEME when localStorage contains an invalid theme', () => {
    localStorage.setItem(STORAGE_KEY, 'nonexistent-theme');

    act(() => {
      root.render(
        createElement(ThemeProvider, null, createElement(ThemeConsumer))
      );
    });

    expect(getRenderedTheme()).toBe(PHOMU_CONFIG.DEFAULT_THEME);
  });

  it('updates theme, html data-theme attribute, and localStorage when setTheme is called', () => {
    act(() => {
      root.render(
        createElement(
          ThemeProvider,
          null,
          createElement(ThemeConsumer, { nextTheme: 'youtube' })
        )
      );
    });

    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="theme-consumer"]')!
        .click();
    });

    expect(getRenderedTheme()).toBe('youtube');
    expect(document.documentElement.getAttribute('data-theme')).toBe('youtube');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('youtube');
  });
});
