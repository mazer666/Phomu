/**
 * @vitest-environment jsdom
 *
 * MusicPlayerDialog component tests.
 *
 * Verifies that the link to the provider is only rendered as a link when it
 * is an HTTPS link. A link with another scheme would run in the page of the
 * game as soon as somebody clicks it, so it is not rendered at all (SEC-005).
 */
/* eslint-disable react/no-children-prop --
 * WHY: the dialog declares its children as a required prop, so the children
 * cannot be handed over as the third argument of `createElement` — the type
 * of the component would not be satisfied.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { MusicPlayerDialog } from './MusicPlayerDialog';

describe('MusicPlayerDialog', () => {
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

  function renderDialog(providerUrl?: string) {
    act(() => {
      root.render(
        createElement(MusicPlayerDialog, {
          revealed: true,
          onShow: () => {},
          onHide: () => {},
          provider: 'YouTube',
          providerUrl,
          concealed: false,
          children: createElement('div', { id: 'player-content' }),
        })
      );
    });
  }

  function providerLink(): HTMLAnchorElement | null {
    return container.querySelector<HTMLAnchorElement>('a[rel="noopener noreferrer"]');
  }

  it('renders the provider link of an HTTPS link', () => {
    renderDialog('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    const link = providerLink();
    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    );
    expect(link!.getAttribute('target')).toBe('_blank');
    expect(link!.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders no link for a javascript: URL of the catalogue', () => {
    renderDialog('javascript:alert(document.cookie)');

    expect(container.querySelector('a')).toBeNull();
    expect(providerLink()).toBeNull();
  });

  it('renders no link for a data: URL of the catalogue', () => {
    renderDialog('data:text/html,<script>alert(1)</script>');

    expect(container.querySelector('a')).toBeNull();
  });

  it('renders no link for a plain HTTP link of the catalogue', () => {
    renderDialog('http://www.youtube.com/watch?v=dQw4w9WgXcQ');

    expect(container.querySelector('a')).toBeNull();
  });

  it('renders no link for a relative link of the catalogue', () => {
    renderDialog('/watch?v=dQw4w9WgXcQ');

    expect(container.querySelector('a')).toBeNull();
  });

  it('renders no link when the catalogue carries no link', () => {
    renderDialog(undefined);

    expect(container.querySelector('a')).toBeNull();
  });

  it('keeps the rest of the dialog when the link is refused', () => {
    renderDialog('javascript:alert(1)');

    const dialog = container.querySelector('dialog');
    expect(dialog).not.toBeNull();
    expect(
      dialog!.getAttribute('aria-label')
    ).toBe(i18n.t('game.music.playerTitle', { provider: 'YouTube' }));
    expect(container.querySelector('#player-content')).not.toBeNull();
  });
});
