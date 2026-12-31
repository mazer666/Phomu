/**
 * @vitest-environment jsdom
 *
 * SongCard component tests.
 *
 * Verifies public metadata rendering, cover/fallback display, difficulty &
 * one-hit badges, YouTube URL building, play/edit actions, hint expansion,
 * anti-spoiler lyrics omission, and hover preview iframe timing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { PhomuSong } from '@/types/song';

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) =>
    createElement('img', {
      src: props.src as string,
      alt: props.alt as string,
      className: props.className as string,
    }),
}));

import { SongCard } from './SongCard';

function makeSong(overrides: Partial<PhomuSong> = {}): PhomuSong {
  return {
    id: 'song-1',
    title: 'Take On Me',
    artist: 'a-ha',
    year: 1985,
    country: 'NO',
    genre: 'Synth-Pop',
    coverUrl: '/covers/take-on-me.jpg',
    difficulty: 'easy',
    mood: ['Neon Night', 'Dance Floor'],
    packs: ['Global Hits'],
    hints: [
      'Released by a Norwegian trio',
      'Features iconic pencil-sketch animation',
      'Reached #1 on the Billboard Hot 100',
    ],
    lyrics: {
      real: ['Talking away, I do not know what to say'],
      fake: ['Walking away in the neon rain'],
    },
    isOneHitWonder: false,
    supportedModes: ['timeline', 'hint-master'],
    isQRCompatible: true,
    links: {
      youtube: 'djV11Xbc914',
    },
    ...overrides,
  };
}

describe('SongCard', () => {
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
    vi.useRealTimers();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  function renderCard(overrides: Partial<Parameters<typeof SongCard>[0]> = {}) {
    act(() => {
      root.render(
        createElement(SongCard, {
          song: makeSong(),
          ...overrides,
        })
      );
    });
  }

  it('renders song metadata, badges, and cover image without leaking lyrics', () => {
    renderCard({
      song: makeSong({ isOneHitWonder: true, difficulty: 'hard' }),
    });

    expect(container.textContent).toContain('Take On Me');
    expect(container.textContent).toContain('a-ha');
    expect(container.textContent).toContain('1985');
    expect(container.textContent).toContain(
      i18n.t('browse.decade', { decade: 1980 })
    );
    expect(container.textContent).toContain('Synth-Pop');
    expect(container.textContent).toContain('NO');
    expect(container.textContent).toContain('Neon Night');
    expect(container.textContent).toContain('Dance Floor');
    expect(container.textContent).toContain(i18n.t('browse.difficultyHard'));
    expect(container.textContent).toContain(i18n.t('browse.oneHitBadge'));

    // Anti-spoiler: lyrics text must never appear in the card DOM
    expect(container.textContent).not.toContain('Talking away');
    expect(container.textContent).not.toContain('Walking away');

    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('alt')).toBe('Take On Me');
  });

  it('renders no-cover fallback and medium difficulty when coverUrl is omitted', () => {
    renderCard({
      song: makeSong({
        coverUrl: undefined,
        difficulty: 'medium',
        lyrics: null,
        isQRCompatible: false,
      }),
    });

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain(i18n.t('browse.noCover'));
    expect(container.textContent).toContain(i18n.t('browse.difficultyMedium'));
  });

  it('builds YouTube links properly and omits invalid/TODO links', () => {
    renderCard({ song: makeSong({ links: { youtube: 'djV11Xbc914' } }) });
    const link1 = container.querySelector('a') as HTMLAnchorElement;
    expect(link1.getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=djV11Xbc914'
    );

    renderCard({
      song: makeSong({
        links: { youtube: 'https://youtu.be/djV11Xbc914' },
      }),
    });
    const link2 = container.querySelector('a') as HTMLAnchorElement;
    expect(link2.getAttribute('href')).toBe('https://youtu.be/djV11Xbc914');

    renderCard({ song: makeSong({ links: { youtube: 'TODO:missing' } }) });
    expect(container.querySelector('a')).toBeNull();
  });

  it('triggers onPlay and admin-only onEdit callbacks', () => {
    const onPlay = vi.fn();
    const onEdit = vi.fn();
    const song = makeSong();

    renderCard({ song, onPlay, onEdit, isAdmin: false });

    const playBtn = container.querySelector(
      `button[title="${i18n.t('browse.playNowTitle')}"]`
    ) as HTMLButtonElement;
    expect(playBtn).not.toBeNull();
    expect(
      container.querySelector(
        `button[title="${i18n.t('browse.editSongTitle')}"]`
      )
    ).toBeNull();

    act(() => {
      playBtn.click();
    });
    expect(onPlay).toHaveBeenCalledWith(song);

    renderCard({ song, onPlay, onEdit, isAdmin: true });
    const editBtn = container.querySelector(
      `button[title="${i18n.t('browse.editSongTitle')}"]`
    ) as HTMLButtonElement;
    expect(editBtn).not.toBeNull();

    act(() => {
      editBtn.click();
    });
    expect(onEdit).toHaveBeenCalledWith(song);
  });

  it('shows formatted hints only when showHints is true', () => {
    renderCard({ showHints: false });
    expect(container.textContent).not.toContain('Released by a Norwegian trio');

    renderCard({ showHints: true });
    expect(container.textContent).toContain('03');
    expect(container.textContent).toContain('02');
    expect(container.textContent).toContain('01');
    expect(container.textContent).toContain('Released by a Norwegian trio');
  });

  it('renders hover preview iframe after 400ms and removes it on mouse leave', () => {
    vi.useFakeTimers();
    renderCard({
      song: makeSong({ previewTimestamp: { start: 45, end: 75 } }),
    });

    const card = container.firstElementChild as HTMLElement;
    expect(container.querySelector('iframe')).toBeNull();

    act(() => {
      card.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      vi.advanceTimersByTime(399);
    });
    expect(container.querySelector('iframe')).toBeNull();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    const iframe = container.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('src')).toContain('start=45');

    act(() => {
      card.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
    });
    expect(container.querySelector('iframe')).toBeNull();
  });
});
