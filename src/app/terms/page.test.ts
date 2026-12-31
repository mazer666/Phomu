/**
 * @vitest-environment jsdom
 *
 * TermsPage unit tests.
 *
 * Verifies bilingual sections, inline markdown (**bold**, `code`) rendering,
 * localized update date formatting, repository links, and back-home navigation.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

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

vi.mock('framer-motion', () => ({
  motion: {
    div: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [key: string]: unknown;
    }) =>
      createElement(
        'div',
        { className: rest.className as string | undefined },
        children
      ),
  },
}));

import TermsPage from './page';

describe('TermsPage', () => {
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

  function renderPage() {
    act(() => {
      root.render(createElement(TermsPage));
    });
  }

  it('renders terms header, localized date, all 5 bilingual sections, and inline formatting', () => {
    renderPage();

    const expectedDate = new Intl.DateTimeFormat('en', {
      dateStyle: 'long',
    }).format(new Date('2026-04-03T12:00:00Z'));

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('legal.terms.title')
    );
    expect(container.textContent).toContain(
      i18n.t('legal.terms.subtitle', { date: expectedDate })
    );

    for (const section of [1, 2, 3, 4, 5] as const) {
      expect(container.textContent).toContain(
        i18n.t(`legal.terms.section${section}.title`)
      );
      expect(container.textContent).toContain(
        i18n.t(`legal.terms.section${section}.titleAlt`)
      );
    }

    expect(container.querySelectorAll('strong').length).toBeGreaterThan(0);
    expect(container.textContent).toContain(
      i18n.t('legal.terms.section5.body').replaceAll('**', '')
    );
  });

  it('renders repository links, back-home footer link, and legal version', () => {
    renderPage();

    const links = Array.from(container.querySelectorAll('a')).map((link) => ({
      href: link.getAttribute('href'),
      text: link.textContent,
    }));

    expect(links).toEqual([
      {
        href: 'https://github.com/mazer666/Phomu',
        text: i18n.t('legal.footer.repoLabel'),
      },
      {
        href: 'https://github.com/mazer666/Phomu',
        text: i18n.t('legal.footer.repoLabel'),
      },
      {
        href: '/',
        text: i18n.t('legal.footer.backHome'),
      },
    ]);
    expect(container.textContent).toContain(
      i18n.t('legal.footer.legalVersion')
    );
  });

  it('updates localized date and headings when language changes to German', async () => {
    await i18n.changeLanguage('de');
    renderPage();

    const expectedDate = new Intl.DateTimeFormat('de', {
      dateStyle: 'long',
    }).format(new Date('2026-04-03T12:00:00Z'));

    expect(container.querySelector('h1')?.textContent).toBe(
      i18n.t('legal.terms.title')
    );
    expect(container.textContent).toContain(
      i18n.t('legal.terms.subtitle', { date: expectedDate })
    );
  });
});
