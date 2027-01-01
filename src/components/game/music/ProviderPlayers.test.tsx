/**
 * @vitest-environment jsdom
 *
 * ProviderPlayers component tests.
 *
 * Verifies that the link to Amazon Music is only rendered as a link when
 * it is an HTTPS link and that it opens in a new tab without handing the
 * target window a reference back to the page (SEC-005).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import { ProviderPlayers } from './ProviderPlayers';

describe('ProviderPlayers', () => {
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

  function renderAmazonPreview(amazonMusicLink?: string) {
    act(() => {
      root.render(
        createElement(ProviderPlayers, {
          concealed: false,
          spotifyTrackId: null,
          amazonPrimePreview: '/preview.mp3',
          amazonTrackId: null,
          amazonMusicLink,
          spotifyAudioRef: { current: null },
          amazonAudioRef: { current: null },
          useSpotifyFree: false,
          useAmazonPreview: true,
          useSpotifyPremium: false,
          useAmazonEmbed: false,
        })
      );
    });
  }

  function amazonLink(): HTMLAnchorElement | null {
    return container.querySelector<HTMLAnchorElement>(
      `a[href^="https://music.amazon.com"]`
    );
  }

  it('renders an HTTPS link with noopener and noreferrer', () => {
    renderAmazonPreview('https://music.amazon.com/tracks/B073M9NBFP');

    const link = amazonLink();
    expect(link).not.toBeNull();
    expect(link!.getAttribute('href')).toBe(
      'https://music.amazon.com/tracks/B073M9NBFP'
    );
    expect(link!.getAttribute('target')).toBe('_blank');
    expect(link!.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders no link when the link of the catalogue is not an HTTPS link', () => {
    renderAmazonPreview('javascript:alert(document.cookie)');

    expect(container.querySelector('a')).toBeNull();
    expect(amazonLink()).toBeNull();
  });

  it('renders no link for a data: URL of the catalogue', () => {
    renderAmazonPreview('data:text/html,<script>alert(1)</script>');

    expect(container.querySelector('a')).toBeNull();
  });

  it('renders no link for a relative link of the catalogue', () => {
    renderAmazonPreview('/tracks/B073M9NBFP');

    expect(container.querySelector('a')).toBeNull();
  });

  it('renders no link when the catalogue carries no link', () => {
    renderAmazonPreview(undefined);

    expect(container.querySelector('a')).toBeNull();
  });

  it('renders the Amazon Music widget over /embed/{asin}/ and not over /embed/track/{asin}', () => {
    // WHY the negative part: /embed/track/{asin} answers with HTTP 404 and
    // leaves an empty frame in the game (verified 2027-01-01).
    act(() => {
      root.render(
        createElement(ProviderPlayers, {
          concealed: false,
          spotifyTrackId: null,
          amazonTrackId: 'B0F3SFFFLQ',
          spotifyAudioRef: { current: null },
          amazonAudioRef: { current: null },
          useSpotifyFree: false,
          useAmazonPreview: false,
          useSpotifyPremium: false,
          useAmazonEmbed: true,
        })
      );
    });

    const frame = container.querySelector<HTMLIFrameElement>('iframe');
    expect(frame).not.toBeNull();
    expect(frame!.getAttribute('src')).toBe(
      'https://music.amazon.com/embed/B0F3SFFFLQ/?marketplaceId=A1PA6795UKMFR9&musicTerritory=DE'
    );
    expect(frame!.getAttribute('src')).not.toContain('/embed/track/');
  });
});
