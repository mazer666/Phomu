/**
 * @vitest-environment jsdom
 *
 * RevealPowerMenu unit tests.
 *
 * The two actions of the menu work (the round verdict can be overridden),
 * so they stay. The governance label does not work: `overrideGovernance`
 * is not enforced anywhere (GAP-019), therefore the menu must not name a
 * governance mode. The negative test below pins that down.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

import { RevealPowerMenu } from './RevealPowerMenu';

describe('RevealPowerMenu', () => {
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
    act(() => root.unmount());
    container.remove();
  });

  function renderMenu(
    handlers: {
      onOverrideCorrect?: () => void;
      onOverrideRedraw?: () => void;
    } = {}
  ) {
    act(() => {
      root.render(
        <RevealPowerMenu
          isLandscape={false}
          onOverrideCorrect={handlers.onOverrideCorrect}
          onOverrideRedraw={handlers.onOverrideRedraw}
        />
      );
    });
  }

  function findButton(label: string): HTMLButtonElement | undefined {
    return Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === label
    );
  }

  function openMenu() {
    const trigger = container.querySelector<HTMLButtonElement>(
      '[aria-haspopup="menu"]'
    );
    expect(trigger).not.toBeNull();
    act(() => {
      trigger?.click();
    });
  }

  it('keeps the menu closed until the trigger is used', () => {
    renderMenu();

    const trigger = container.querySelector<HTMLButtonElement>(
      '[aria-haspopup="menu"]'
    );
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[role="menu"]')).toBeNull();
  });

  it('offers both round-verdict actions and reports them to the caller', () => {
    const onOverrideCorrect = vi.fn();
    const onOverrideRedraw = vi.fn();
    renderMenu({ onOverrideCorrect, onOverrideRedraw });

    openMenu();

    const correct = findButton(i18n.t('game.reveal.overrideCorrect'));
    const redraw = findButton(i18n.t('game.reveal.overrideRedraw'));
    expect(correct).toBeDefined();
    expect(redraw).toBeDefined();

    act(() => {
      correct?.click();
    });
    expect(onOverrideCorrect).toHaveBeenCalledTimes(1);

    openMenu();
    act(() => {
      findButton(i18n.t('game.reveal.overrideRedraw'))?.click();
    });
    expect(onOverrideRedraw).toHaveBeenCalledTimes(1);
  });

  it('names no governance mode, because no governance is enforced (GAP-019)', () => {
    renderMenu();

    openMenu();

    // The menu used to print "Power user · Governance: Host / Co-host /
    // Majority". The setting is not enforced, so the label is gone — and
    // with it the translation that named the mode. The open menu carries
    // exactly the two round-verdict actions; a governance mode could not
    // slip in unnoticed.
    const menu = container.querySelector('[role="menu"]');
    expect(menu).not.toBeNull();

    const menuItems = Array.from(
      menu?.querySelectorAll('[role="menuitem"]') ?? []
    );
    expect(menuItems.map((item) => item.textContent?.trim())).toEqual([
      i18n.t('game.reveal.overrideCorrect'),
      i18n.t('game.reveal.overrideRedraw'),
    ]);

    // The whole text of the menu is the text of its items — no label
    // without an item, no governance mode.
    const withoutWhitespace = (text: string | null | undefined) =>
      (text ?? '').replace(/\s+/g, '');
    expect(withoutWhitespace(menu?.textContent)).toBe(
      withoutWhitespace(
        menuItems.map((item) => item.textContent ?? '').join('')
      )
    );
  });
});
