/**
 * @vitest-environment jsdom
 *
 * BrowsePagination component tests.
 *
 * Verifies null rendering for single-page results, 5-page sliding window
 * calculations, boundary disabled states, and page change callbacks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { BrowsePagination } from './BrowsePagination';

describe('BrowsePagination', () => {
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

  function renderPagination(
    overrides: Partial<Parameters<typeof BrowsePagination>[0]> = {}
  ) {
    const onPageChange = overrides.onPageChange ?? vi.fn();
    act(() => {
      root.render(
        createElement(BrowsePagination, {
          currentPage: 1,
          totalPages: 10,
          onPageChange,
          ...overrides,
        })
      );
    });
    return { onPageChange };
  }

  it('renders nothing when totalPages is 1 or less', () => {
    renderPagination({ totalPages: 1 });
    expect(container.firstChild).toBeNull();

    renderPagination({ totalPages: 0 });
    expect(container.firstChild).toBeNull();
  });

  it('renders all page numbers when totalPages is 5 or less', () => {
    renderPagination({
      currentPage: 2,
      totalPages: 4,
      className: 'custom-cls',
    });

    const rootEl = container.firstElementChild as HTMLElement;
    expect(rootEl.className).toContain('custom-cls');

    const pageButtons = Array.from(container.querySelectorAll('button')).filter(
      (btn) => /^\d+$/.test(btn.textContent?.trim() ?? '')
    );
    expect(pageButtons.map((b) => b.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
  });

  it('computes the 5-page sliding window for start, middle, and end pages', () => {
    renderPagination({ currentPage: 2, totalPages: 12 });
    const startPages = Array.from(container.querySelectorAll('button'))
      .filter((btn) => /^\d+$/.test(btn.textContent?.trim() ?? ''))
      .map((b) => b.textContent?.trim());
    expect(startPages).toEqual(['1', '2', '3', '4', '5']);

    renderPagination({ currentPage: 6, totalPages: 12 });
    const midPages = Array.from(container.querySelectorAll('button'))
      .filter((btn) => /^\d+$/.test(btn.textContent?.trim() ?? ''))
      .map((b) => b.textContent?.trim());
    expect(midPages).toEqual(['4', '5', '6', '7', '8']);

    renderPagination({ currentPage: 11, totalPages: 12 });
    const endPages = Array.from(container.querySelectorAll('button'))
      .filter((btn) => /^\d+$/.test(btn.textContent?.trim() ?? ''))
      .map((b) => b.textContent?.trim());
    expect(endPages).toEqual(['8', '9', '10', '11', '12']);
  });

  it('disables first/previous on page 1 and next/last/+5/+10 on last page', () => {
    renderPagination({ currentPage: 1, totalPages: 12 });

    const firstBtn = container.querySelector(
      `button[title="${i18n.t('browse.pageFirst')}"]`
    ) as HTMLButtonElement;
    const prevBtn = container.querySelector(
      `button[title="${i18n.t('common.previous')}"]`
    ) as HTMLButtonElement;
    const nextBtn = container.querySelector(
      `button[title="${i18n.t('common.next')}"]`
    ) as HTMLButtonElement;
    const lastBtn = container.querySelector(
      `button[title="${i18n.t('browse.pageLast')}"]`
    ) as HTMLButtonElement;

    expect(firstBtn.disabled).toBe(true);
    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);
    expect(lastBtn.disabled).toBe(false);

    renderPagination({ currentPage: 12, totalPages: 12 });
    expect(firstBtn.disabled).toBe(false);
    expect(prevBtn.disabled).toBe(false);
    expect(nextBtn.disabled).toBe(true);
    expect(lastBtn.disabled).toBe(true);

    const plus5 = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '+5'
    ) as HTMLButtonElement;
    const plus10 = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === '+10'
    ) as HTMLButtonElement;
    expect(plus5.disabled).toBe(true);
    expect(plus10.disabled).toBe(true);
  });

  it('invokes onPageChange with expected target pages for all navigation buttons', () => {
    const { onPageChange } = renderPagination({
      currentPage: 5,
      totalPages: 20,
    });

    const findByTitle = (title: string) =>
      container.querySelector(`button[title="${title}"]`) as HTMLButtonElement;
    const findByText = (text: string) =>
      Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === text
      ) as HTMLButtonElement;

    act(() => {
      findByTitle(i18n.t('browse.pageFirst')).click();
      findByTitle(i18n.t('common.previous')).click();
      findByText('6').click();
      findByTitle(i18n.t('common.next')).click();
      findByText('+5').click();
      findByText('+10').click();
      findByTitle(i18n.t('browse.pageLast')).click();
    });

    expect(onPageChange).toHaveBeenNthCalledWith(1, 1);
    expect(onPageChange).toHaveBeenNthCalledWith(2, 4);
    expect(onPageChange).toHaveBeenNthCalledWith(3, 6);
    expect(onPageChange).toHaveBeenNthCalledWith(4, 6);
    expect(onPageChange).toHaveBeenNthCalledWith(5, 10);
    expect(onPageChange).toHaveBeenNthCalledWith(6, 15);
    expect(onPageChange).toHaveBeenNthCalledWith(7, 20);
  });
});
