/**
 * @vitest-environment jsdom
 *
 * ReviewSongRow unit tests.
 *
 * Verifies StatusDot, Badge, SongRow status badges/actions, and InlineEditor
 * field editing, save delta payload, and cancel behavior.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { PhomuSong } from '@/types/song';
import { Badge, SongRow, StatusDot } from './ReviewSongRow';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Take On Me',
    artist: 'a-ha',
    year: 1985,
    country: 'NO',
    genre: 'Synth-pop',
    mood: ['upbeat'],
    difficulty: 'easy',
    isOneHitWonder: false,
    isQRCompatible: true,
    supportedModes: ['timeline'],
    packs: ['80s Classics', 'Global Hits'],
    links: { youtube: 'https://youtu.be/djV11Xbc914' },
    hints: ['Norway', '1985', 'Sketch video', 'Falsetto'],
    lyrics: { real: ['Take on me'], fake: ['Take me on'] },
    ...overrides,
  };
}

describe('ReviewSongRow', () => {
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

  function renderInTable(props: Parameters<typeof SongRow>[0]) {
    act(() => {
      root.render(
        createElement(
          'table',
          null,
          createElement('tbody', null, createElement(SongRow, props))
        )
      );
    });
  }

  function setInputValue(
    element: HTMLInputElement | HTMLSelectElement,
    value: string
  ) {
    const proto =
      element instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    act(() => {
      setter?.call(element, value);
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  it('renders StatusDot and Badge variants', () => {
    act(() => {
      root.render(
        createElement(
          'div',
          null,
          createElement(StatusDot, { ok: true }),
          createElement(StatusDot, { ok: false }),
          createElement(
            Badge,
            { color: 'green' } as Parameters<typeof Badge>[0],
            'Complete'
          ),
          createElement(
            Badge,
            { color: 'orange' } as Parameters<typeof Badge>[0],
            'Stub'
          ),
          createElement(
            Badge,
            { color: 'gray' } as Parameters<typeof Badge>[0],
            'Gray'
          )
        )
      );
    });

    const dots = container.querySelectorAll('span.rounded-full');
    expect(dots).toHaveLength(2);
    expect(dots[0].className).toContain('bg-green-500');
    expect(dots[0].getAttribute('title')).toBe(i18n.t('admin.review.present'));
    expect(dots[1].className).toContain('bg-gray-300');
    expect(dots[1].getAttribute('title')).toBe(i18n.t('admin.review.missing'));
    expect(container.textContent).toContain('Complete');
    expect(container.textContent).toContain('Stub');
    expect(container.textContent).toContain('Gray');
  });

  it('renders complete song row with additional pack count and triggers onEdit', () => {
    const onEdit = vi.fn();
    renderInTable({
      song: makeSong(),
      isModified: false,
      isEditing: false,
      onEdit,
      onSave: vi.fn(),
      onClose: vi.fn(),
      onClearEdit: vi.fn(),
    });

    expect(container.textContent).toContain('1985');
    expect(container.textContent).toContain('a-ha');
    expect(container.textContent).toContain('Take On Me');
    expect(container.textContent).toContain(
      i18n.t('admin.review.additionalPacks', { count: 1 })
    );
    expect(container.textContent).toContain(
      i18n.t('admin.review.statusComplete')
    );

    const editBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === i18n.t('admin.review.edit')
    );
    act(() => {
      editBtn?.click();
    });
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('renders stub, incomplete, and modified badges with reset action', () => {
    const onClearEdit = vi.fn();
    renderInTable({
      song: makeSong({
        links: { youtube: '' },
        hints: ['', '', '', ''],
        lyrics: null,
      }),
      isModified: true,
      isEditing: false,
      onEdit: vi.fn(),
      onSave: vi.fn(),
      onClose: vi.fn(),
      onClearEdit,
    });

    expect(container.textContent).toContain(i18n.t('admin.review.statusStub'));
    expect(container.textContent).toContain(
      i18n.t('admin.review.statusModified')
    );
    expect(container.querySelector('tr')?.className).toContain('bg-amber-50');

    const resetBtn = container.querySelector(
      `button[title="${i18n.t('admin.review.resetEditTitle')}"]`
    ) as HTMLButtonElement | null;
    expect(resetBtn).not.toBeNull();
    act(() => {
      resetBtn?.click();
    });
    expect(onClearEdit).toHaveBeenCalledTimes(1);

    renderInTable({
      song: makeSong({ lyrics: null }),
      isModified: false,
      isEditing: false,
      onEdit: vi.fn(),
      onSave: vi.fn(),
      onClose: vi.fn(),
      onClearEdit,
    });
    expect(container.textContent).toContain(
      i18n.t('admin.review.statusIncomplete')
    );
  });

  it('edits fields in InlineEditor, saves delta, and supports cancel', () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    renderInTable({
      song: makeSong(),
      isModified: false,
      isEditing: true,
      onEdit: vi.fn(),
      onSave,
      onClose,
      onClearEdit: vi.fn(),
    });

    const closeBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === i18n.t('common.close')
    );
    expect(closeBtn).toBeDefined();

    const inputs = Array.from(
      container.querySelectorAll('input')
    ) as HTMLInputElement[];
    // 0: youtube, 1: country, 2: genre, 3: checkbox (oneHitWonder), 4..7: hints
    expect(inputs).toHaveLength(8);
    setInputValue(inputs[0], 'https://youtu.be/updated');
    setInputValue(inputs[1], 'gb');
    setInputValue(inputs[2], 'New Wave');
    act(() => {
      inputs[3].click();
    });
    setInputValue(inputs[4], 'Updated Hint 1');

    const select = container.querySelector('select') as HTMLSelectElement;
    setInputValue(select, 'hard');

    const saveBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === i18n.t('common.save')
    );
    act(() => {
      saveBtn?.click();
    });

    expect(onSave).toHaveBeenCalledWith('song-1', {
      difficulty: 'hard',
      isOneHitWonder: true,
      country: 'GB',
      genre: 'New Wave',
      links: { youtube: 'https://youtu.be/updated' },
      hints: ['Updated Hint 1', '1985', 'Sketch video', 'Falsetto'],
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    const cancelBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent?.trim() === i18n.t('common.cancel')
    );
    act(() => {
      cancelBtn?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
