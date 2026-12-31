/**
 * @vitest-environment jsdom
 *
 * ThemeSwitcher component tests.
 *
 * Verifies rendering of all available themes, active theme indicator
 * (aria-pressed, border, scale), and setTheme invocation on click.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { PHOMU_CONFIG, type ThemeName } from '@/config/game-config';
import { THEME_COLORS, THEME_LABEL_KEYS } from '@/config/themes';

const mockState = vi.hoisted(() => ({
  theme: 'jackbox' as ThemeName,
  setTheme: vi.fn(),
}));

vi.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({
    theme: mockState.theme,
    setTheme: mockState.setTheme,
  }),
}));

import ThemeSwitcher from './ThemeSwitcher';

describe('ThemeSwitcher', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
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

  function renderSwitcher() {
    act(() => {
      root.render(createElement(ThemeSwitcher));
    });
  }

  it('renders the theme label and one button per available theme', () => {
    renderSwitcher();

    expect(container.textContent).toContain(i18n.t('settings.theme'));

    const buttons = Array.from(container.querySelectorAll('button'));
    expect(buttons).toHaveLength(PHOMU_CONFIG.AVAILABLE_THEMES.length);

    PHOMU_CONFIG.AVAILABLE_THEMES.forEach((themeName, index) => {
      const btn = buttons[index] as HTMLButtonElement;
      const expectedLabel = i18n.t(THEME_LABEL_KEYS[themeName]);
      expect(btn.getAttribute('aria-label')).toBe(expectedLabel);
      expect(btn.getAttribute('title')).toBe(expectedLabel);
      expect(btn.className).toContain('min-w-[44px]');
      expect(btn.className).toContain('min-h-[44px]');
      const swatch = btn.querySelector('span') as HTMLSpanElement;
      expect(swatch).not.toBeNull();
      expect(swatch.getAttribute('aria-hidden')).toBe('true');
      expect(swatch.style.backgroundColor).not.toBe('');
      expect(THEME_COLORS[themeName]).toBeTruthy();
    });
  });

  it('highlights the active theme with aria-pressed and scale(1.15)', () => {
    const secondTheme = PHOMU_CONFIG.AVAILABLE_THEMES[1]!;
    mockState.theme = secondTheme;
    renderSwitcher();

    const buttons = Array.from(container.querySelectorAll('button'));
    PHOMU_CONFIG.AVAILABLE_THEMES.forEach((themeName, index) => {
      const btn = buttons[index] as HTMLButtonElement;
      const isActive = themeName === secondTheme;
      expect(btn.getAttribute('aria-pressed')).toBe(String(isActive));
      const swatch = btn.querySelector('span') as HTMLSpanElement;
      expect(swatch).not.toBeNull();
      expect(swatch.style.transform).toBe(
        isActive ? 'scale(1.15)' : 'scale(1)'
      );
    });
  });

  it('calls setTheme with the selected theme name when clicked', () => {
    renderSwitcher();

    const buttons = Array.from(container.querySelectorAll('button'));
    PHOMU_CONFIG.AVAILABLE_THEMES.forEach((themeName, index) => {
      act(() => {
        (buttons[index] as HTMLButtonElement).click();
      });
      expect(mockState.setTheme).toHaveBeenCalledWith(themeName);
    });

    expect(mockState.setTheme).toHaveBeenCalledTimes(
      PHOMU_CONFIG.AVAILABLE_THEMES.length
    );
  });
});
