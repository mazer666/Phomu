/**
 * @vitest-environment jsdom
 *
 * SongEditor component tests.
 *
 * Verifies modal and inline variants, initial field population, editing of
 * metadata/links/hints/lyrics/QR compatibility/hint evidence, and save/cancel callbacks.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { PhomuSong } from '@/types/song';
import { SongEditor } from './SongEditor';

function setControlValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Take On Me',
    artist: 'a-ha',
    year: 1985,
    country: 'NO',
    genre: 'Synth-Pop',
    coverUrl: 'https://example.com/cover.jpg',
    difficulty: 'easy',
    mood: ['Upbeat', '80s'],
    packs: ['80s Classics', 'Global Hits'],
    hints: ['Hint 1', 'Hint 2', 'Hint 3', 'Hint 4', 'Hint 5'],
    hintEvidence: ['ev1', 'ev2', 'ev3', 'ev4', 'ev5'],
    lyrics: {
      real: ['Talking away', "I don't know what", "I'm to say"],
      fake: 'Dancing in the dark',
    },
    links: {
      youtube: 'https://youtube.com/watch?v=djV11Xbc914',
      spotify: 'https://open.spotify.com/track/2WfaOiMkCvy7F5fcp2zZ8L',
      spotifyFreePreview: 'https://p.scdn.co/mp3-preview/123',
      amazonMusic: 'https://music.amazon.com/tracks/123',
      amazonPrimePreview: 'https://amazon.com/preview/123',
    },
    isQRCompatible: true,
    isOneHitWonder: false,
    supportedModes: ['timeline', 'hint-master'],
    ...overrides,
  };
}

describe('SongEditor', () => {
  let container: HTMLDivElement;
  let root: Root;
  let onSave: ReturnType<typeof vi.fn<(updated: PhomuSong) => void>>;
  let onCancel: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    onSave = vi.fn();
    onCancel = vi.fn();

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

  function renderEditor(song: PhomuSong, variant?: 'modal' | 'inline') {
    act(() => {
      root.render(
        createElement(SongEditor, {
          song,
          onSave,
          onCancel,
          variant,
        })
      );
    });
  }

  it('renders modal wrapper by default and inline wrapper when variant="inline"', () => {
    renderEditor(makeSong());
    expect(container.firstElementChild?.className).toContain('fixed inset-0');
    const modalPanel = container.firstElementChild?.firstElementChild;
    expect(modalPanel?.className).toContain('max-h-[90vh]');
    expect(modalPanel?.className).toContain('overflow-y-auto');

    renderEditor(makeSong(), 'inline');
    expect(container.firstElementChild?.className).toBe('w-full');
    const inlinePanel = container.firstElementChild?.firstElementChild;
    expect(inlinePanel?.className).not.toContain('max-h-[90vh]');
    expect(inlinePanel?.className).not.toContain('overflow-y-auto');
  });

  it('populates initial values and saves edited metadata, hints, lyrics, and QR state', () => {
    const song = makeSong();
    renderEditor(song);

    const inputs = Array.from(container.querySelectorAll('input'));
    const textareas = Array.from(container.querySelectorAll('textarea'));

    // 13 metadata inputs + 4 lyrics inputs + 1 supportedModes input = 18 inputs
    expect(inputs).toHaveLength(18);
    // 5 hint textareas + 1 hintEvidence textarea = 6 textareas
    expect(textareas).toHaveLength(6);

    // Edit title, year (valid & invalid), country (lowercased -> uppercased), spotify (cleared -> undefined)
    act(() => {
      setControlValue(inputs[1]!, 'Take On Me (Remastered)');
      setControlValue(inputs[3]!, '1984');
      setControlValue(inputs[4]!, 'se');
      setControlValue(inputs[7]!, '');
      setControlValue(inputs[12]!, ' Synthwave , Retro , ');
      setControlValue(inputs[17]!, 'timeline, lyrics');
      setControlValue(textareas[0]!, 'Updated Hint 1');
    });

    // Toggle QR compatibility off
    const qrButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === i18n.t('admin.editor.qrCompatibleOn')
    )!;
    act(() => {
      qrButton.click();
    });
    expect(qrButton.textContent).toBe(i18n.t('admin.editor.qrCompatibleOff'));

    // Click Save
    const saveButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('common.save'))
    )!;
    act(() => {
      saveButton.click();
    });

    expect(onSave).toHaveBeenCalledTimes(1);
    const saved = onSave.mock.calls[0]![0];
    expect(saved.title).toBe('Take On Me (Remastered)');
    expect(saved.year).toBe(1984);
    expect(saved.country).toBe('SE');
    expect(saved.links.spotify).toBeUndefined();
    expect(saved.packs).toEqual(['Synthwave', 'Retro']);
    expect(saved.supportedModes).toEqual(['timeline', 'lyrics']);
    expect(saved.hints[0]).toBe('Updated Hint 1');
    expect(saved.isQRCompatible).toBe(false);
    expect(saved.hintEvidence).toEqual(['ev1', 'ev2', 'ev3', 'ev4', 'ev5']);
    expect(saved.lyrics).toEqual({
      real: ['Talking away', "I don't know what", "I'm to say"],
      fake: 'Dancing in the dark',
    });
  });

  it('sets lyrics to null when all lyric fields are empty and omits hintEvidence when fewer than 5 lines', () => {
    const song = makeSong({
      lyrics: null,
      hintEvidence: undefined,
      coverUrl: undefined,
      links: { youtube: 'https://youtube.com/watch?v=abc' },
      isQRCompatible: false,
    });
    renderEditor(song);

    const textareas = Array.from(container.querySelectorAll('textarea'));
    act(() => {
      setControlValue(textareas[5]!, 'only one\nonly two');
    });

    const saveButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('common.save'))
    )!;
    act(() => {
      saveButton.click();
    });

    const saved = onSave.mock.calls[0]![0];
    expect(saved.lyrics).toBeNull();
    expect(saved.hintEvidence).toBeUndefined();
    expect(saved.isQRCompatible).toBe(false);
  });

  it('calls onCancel when clicking header close button or footer cancel button', () => {
    renderEditor(makeSong());

    const buttons = Array.from(container.querySelectorAll('button'));
    const headerCloseBtn = buttons[0]!;
    const footerCancelBtn = buttons.find((b) =>
      b.textContent?.includes(i18n.t('common.cancel'))
    )!;

    act(() => {
      headerCloseBtn.click();
      footerCancelBtn.click();
    });

    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
