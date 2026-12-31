/**
 * @vitest-environment jsdom
 *
 * GuidePage unit tests.
 *
 * Verifies header, quick-flow steps, mode cards, selection tips,
 * back navigation (history.back vs fallback push to '/'), and footer links.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const mockState = vi.hoisted(() => ({
  router: {
    push: vi.fn(),
    back: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({
  useRouter: () => mockState.router,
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
    article: ({
      children,
      ...rest
    }: {
      children?: ReactNode;
      [key: string]: unknown;
    }) =>
      createElement(
        'article',
        { className: rest.className as string | undefined },
        children
      ),
  },
}));

vi.mock('@/components/art/Icon', () => ({
  Icon: ({ name }: { name: string }) =>
    createElement('span', { 'data-icon': name }),
}));

vi.mock('@/components/art/ModeArt', () => ({
  ModeArt: ({ mode }: { mode: string }) =>
    createElement('span', { 'data-mode-art': mode }),
}));

import GuidePage from './page';

describe('GuidePage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let originalHistoryLengthDescriptor: PropertyDescriptor | undefined;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockReset();
    mockState.router.back.mockReset();
    originalHistoryLengthDescriptor = Object.getOwnPropertyDescriptor(
      window.history,
      'length'
    );

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    if (originalHistoryLengthDescriptor) {
      Object.defineProperty(
        window.history,
        'length',
        originalHistoryLengthDescriptor
      );
    }
    act(() => root.unmount());
    container.remove();
  });

  function renderPage() {
    act(() => {
      root.render(createElement(GuidePage));
    });
  }

  function setHistoryLength(length: number) {
    Object.defineProperty(window.history, 'length', {
      value: length,
      configurable: true,
    });
  }

  it('renders guide title, flow steps, all 7 mode cards, tips, and footer links', () => {
    renderPage();

    expect(container.querySelector('h1')?.textContent).toContain(
      i18n.t('guide.title')
    );
    expect(container.textContent).toContain(i18n.t('guide.intro'));
    expect(container.textContent).toContain(
      i18n.t('guide.stepLabel', { step: '1' })
    );
    expect(container.textContent).toContain(i18n.t('guide.flow.step4Title'));
    expect(container.textContent).toContain(i18n.t('guide.modesOverview'));
    expect(container.querySelectorAll('article')).toHaveLength(7);
    expect(container.textContent).toContain(i18n.t('guide.selectionHelpTitle'));
    expect(container.textContent).toContain(
      i18n.t('guide.tips.partyMode', { count: 3 })
    );

    const links = Array.from(container.querySelectorAll('a')).map((link) => ({
      href: link.getAttribute('href'),
      text: link.textContent,
    }));
    expect(links).toEqual([
      { href: '/', text: i18n.t('landing.quickStart') },
      { href: '/settings/audio', text: i18n.t('guide.audioLink') },
    ]);
  });

  it('calls router.back() when browser history has entries', () => {
    setHistoryLength(3);
    renderPage();

    const backButton = container.querySelector('button');
    expect(backButton?.textContent).toBe(i18n.t('common.back'));

    act(() => {
      backButton!.click();
    });

    expect(mockState.router.back).toHaveBeenCalledTimes(1);
    expect(mockState.router.push).not.toHaveBeenCalled();
  });

  it('falls back to router.push("/") when browser history length is <= 1', () => {
    setHistoryLength(1);
    renderPage();

    const backButton = container.querySelector('button');
    act(() => {
      backButton!.click();
    });

    expect(mockState.router.push).toHaveBeenCalledWith('/');
    expect(mockState.router.back).not.toHaveBeenCalled();
  });
});
