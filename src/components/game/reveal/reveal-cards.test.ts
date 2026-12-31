/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { RevealSong } from '@/core/types';
import {
  COVER_HEADLINE_KEYS,
  HINT_SUBLINE_KEYS,
  LYRICS_FAKE_LABEL_KEYS,
  SURVIVOR_NO_KEYS,
  SURVIVOR_YES_KEYS,
  VIBE_HEADLINE_KEYS,
} from '@/i18n/variant-keys';
import { buildTimelineHeadlineKeys, pickVariantIndex } from './reveal-logic';
import {
  CoverConfusionReveal,
  HintMasterReveal,
  LyricsReveal,
  SongAttribution,
  SurvivorReveal,
  TimelineReveal,
  VibeCheckReveal,
} from './reveal-cards';

function makeSong(overrides: Partial<RevealSong> = {}): RevealSong {
  return {
    id: 'song-42',
    title: 'Neon Horizon',
    artist: 'The Synthetics',
    year: 1995,
    genre: 'Synthpop',
    mood: ['Energetic', 'Nostalgic'],
    hints: ['Released in the mid-90s'],
    lyrics: {
      real: ['Dancing through the static night'],
      fake: ['Eating tacos on the satellite'],
    },
    isOneHitWonder: false,
    links: {
      youtube: 'https://youtu.be/example',
      coverLink: null,
    },
    ...overrides,
  };
}

describe('reveal-cards', () => {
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

  it('TimelineReveal formats year without grouping and renders headline and attribution', () => {
    const song = makeSong({ year: 1995 });
    act(() => {
      root.render(createElement(TimelineReveal, { song }));
    });

    const keys = buildTimelineHeadlineKeys(song.year);
    const expectedHeadline = i18n.t(
      keys[pickVariantIndex(`timeline:${song.id}`, keys.length)]!,
      { year: song.year }
    );

    expect(container.textContent).toContain(
      i18n.t('game.reveal.timeline.label')
    );
    expect(container.textContent).toContain('1995');
    expect(container.textContent).not.toContain('1,995');
    expect(container.textContent).toContain(expectedHeadline);
    expect(container.textContent).toContain('Neon Horizon · The Synthetics');
  });

  it('HintMasterReveal renders title, artist, subline, and decade without grouping', () => {
    const song = makeSong({ year: 1995 });
    act(() => {
      root.render(createElement(HintMasterReveal, { song }));
    });

    const expectedSubline = i18n.t(
      HINT_SUBLINE_KEYS[
        pickVariantIndex(`hint:${song.id}`, HINT_SUBLINE_KEYS.length)
      ]!
    );

    expect(container.textContent).toContain(expectedSubline);
    expect(container.textContent).toContain('Neon Horizon');
    expect(container.textContent).toContain('The Synthetics');
    expect(container.textContent).toContain(
      i18n.t('game.reveal.decadeSuffix', { decade: '1990' })
    );
  });

  it('LyricsReveal renders the fake lyric line when lyrics exist and falls back cleanly when null', () => {
    const songWithLyrics = makeSong();
    act(() => {
      root.render(createElement(LyricsReveal, { song: songWithLyrics }));
    });

    const expectedLabel = i18n.t(
      LYRICS_FAKE_LABEL_KEYS[
        pickVariantIndex(
          `lyrics:${songWithLyrics.id}`,
          LYRICS_FAKE_LABEL_KEYS.length
        )
      ]!
    );

    expect(container.textContent).toContain(expectedLabel);
    expect(container.textContent).toContain('Eating tacos on the satellite');
    expect(container.textContent).toContain(
      i18n.t('game.reveal.lyrics.othersReal')
    );
    expect(container.textContent).toContain('Neon Horizon · The Synthetics');

    const songWithoutLyrics = makeSong({ lyrics: null });
    act(() => {
      root.render(createElement(LyricsReveal, { song: songWithoutLyrics }));
    });

    expect(container.textContent).toContain('Neon Horizon');
    expect(container.textContent).toContain('The Synthetics');
    expect(container.textContent).not.toContain(
      i18n.t('game.reveal.lyrics.othersReal')
    );
  });

  it('VibeCheckReveal renders all mood badges, headline, and attribution', () => {
    const song = makeSong({ mood: ['Dreamy', 'Melancholic'] });
    act(() => {
      root.render(createElement(VibeCheckReveal, { song }));
    });

    const expectedHeadline = i18n.t(
      VIBE_HEADLINE_KEYS[
        pickVariantIndex(`cover:${song.id}`, VIBE_HEADLINE_KEYS.length)
      ]!
    );

    expect(container.textContent).toContain(expectedHeadline);
    expect(container.textContent).toContain('Dreamy');
    expect(container.textContent).toContain('Melancholic');
    expect(container.textContent).toContain('Neon Horizon · The Synthetics');
  });

  it('SurvivorReveal distinguishes one-hit wonders from multi-hit artists', () => {
    const ohwSong = makeSong({ isOneHitWonder: true });
    act(() => {
      root.render(createElement(SurvivorReveal, { song: ohwSong }));
    });

    const yesHeadline = i18n.t(
      SURVIVOR_YES_KEYS[
        pickVariantIndex(`survivor:${ohwSong.id}:yes`, SURVIVOR_YES_KEYS.length)
      ]!,
      { artist: ohwSong.artist }
    );
    expect(container.textContent).toContain(
      i18n.t('game.reveal.survivor.label')
    );
    expect(container.textContent).toContain(yesHeadline);

    const multiHitSong = makeSong({ isOneHitWonder: false });
    act(() => {
      root.render(createElement(SurvivorReveal, { song: multiHitSong }));
    });

    const noHeadline = i18n.t(
      SURVIVOR_NO_KEYS[
        pickVariantIndex(
          `survivor:${multiHitSong.id}:no`,
          SURVIVOR_NO_KEYS.length
        )
      ]!,
      { artist: multiHitSong.artist }
    );
    expect(container.textContent).toContain(noHeadline);
    expect(container.textContent).toContain('Neon Horizon · The Synthetics');
  });

  it('CoverConfusionReveal renders artist, title, and optional coverVersionHeard notice', () => {
    const songWithCover = makeSong({
      links: {
        youtube: 'https://youtu.be/original',
        coverLink: 'https://youtu.be/cover',
      },
    });
    act(() => {
      root.render(createElement(CoverConfusionReveal, { song: songWithCover }));
    });

    const expectedHeadline = i18n.t(
      COVER_HEADLINE_KEYS[
        pickVariantIndex(
          `cover:${songWithCover.id}`,
          COVER_HEADLINE_KEYS.length
        )
      ]!
    );

    expect(container.textContent).toContain(expectedHeadline);
    expect(container.textContent).toContain('The Synthetics');
    expect(container.textContent).toContain('Neon Horizon');
    expect(container.textContent).toContain(
      i18n.t('game.reveal.cover.coverVersionHeard')
    );

    const songWithoutCover = makeSong({
      links: {
        youtube: 'https://youtu.be/original',
        coverLink: null,
      },
    });
    act(() => {
      root.render(
        createElement(CoverConfusionReveal, { song: songWithoutCover })
      );
    });

    expect(container.textContent).not.toContain(
      i18n.t('game.reveal.cover.coverVersionHeard')
    );
  });

  it('SongAttribution renders title and artist separated by a middot', () => {
    const song = makeSong({ title: 'Alpha', artist: 'Beta' });
    act(() => {
      root.render(createElement(SongAttribution, { song }));
    });
    expect(container.textContent).toBe('Alpha · Beta');
  });
});
