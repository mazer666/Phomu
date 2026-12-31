/**
 * @vitest-environment jsdom
 *
 * LanguageSwitcher component tests.
 *
 * Verifies supported language buttons, active state highlighting,
 * aria-pressed attributes, and language switching via i18next.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { PHOMU_CONFIG } from '@/config/game-config';
import LanguageSwitcher from './LanguageSwitcher';

describe('LanguageSwitcher', () => {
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

  function renderSwitcher() {
    act(() => {
      root.render(createElement(LanguageSwitcher));
    });
  }

  it('renders the language label and a button for each supported language', () => {
    renderSwitcher();

    expect(container.textContent).toContain(i18n.t('settings.language'));

    const buttons = Array.from(container.querySelectorAll('button'));
    expect(buttons).toHaveLength(PHOMU_CONFIG.SUPPORTED_LANGUAGES.length);
    expect(buttons.map((b) => b.textContent)).toEqual(['DE', 'EN']);
  });

  it('marks the active language with aria-pressed and primary background', () => {
    renderSwitcher();

    const buttons = Array.from(container.querySelectorAll('button'));
    const deButton = buttons[0] as HTMLButtonElement;
    const enButton = buttons[1] as HTMLButtonElement;

    expect(deButton.getAttribute('aria-pressed')).toBe('false');
    expect(deButton.style.backgroundColor).toBe('transparent');
    expect(enButton.getAttribute('aria-pressed')).toBe('true');
    expect(enButton.style.backgroundColor).toBe('var(--color-primary)');
  });

  it('switches language when clicking another language button', async () => {
    renderSwitcher();

    const deButton = container.querySelectorAll(
      'button'
    )[0] as HTMLButtonElement;
    await act(async () => {
      deButton.click();
    });

    expect(i18n.language).toBe('de');
    expect(deButton.getAttribute('aria-pressed')).toBe('true');

    const enButton = container.querySelectorAll(
      'button'
    )[1] as HTMLButtonElement;
    expect(enButton.getAttribute('aria-pressed')).toBe('false');

    await act(async () => {
      enButton.click();
    });

    expect(i18n.language).toBe('en');
    expect(enButton.getAttribute('aria-pressed')).toBe('true');
  });
});
