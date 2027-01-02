/**
 * @vitest-environment jsdom
 *
 * DownloadsPage (the download area of the television packages) unit tests.
 *
 * Verifies that a published package is rendered with its version label, its
 * checksum and its links, that the empty state of the manifest is shown
 * honestly, and that every visible text comes from the translation.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

vi.mock('next/link', () => ({
  default: ({
    children,
    ...rest
  }: {
    children?: React.ReactNode;
    [key: string]: unknown;
  }) => createElement('a', rest, children),
}));

import DownloadsPage from './page';

/** A manifest with one published package. */
const PUBLISHED_MANIFEST = {
  pending: ['tv-webos', 'tv-tizen'],
  releases: [
    {
      version: '0.1.0-alpha.1',
      publishedAt: '2027-01-01',
      tag: 'tv-v0.1.0-alpha.1',
      packages: [
        {
          platform: 'tv-android',
          label: 'Android TV, Google TV, Fire TV',
          file: 'phomu-tv-0.1.0+0.9.0.tv.apk',
          format: 'apk',
          versionLabel: '0.1.0+0.9.0.tv.apk',
          size: 12_345_678,
          sha256: 'a'.repeat(64),
          downloadUrl:
            'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-tv-0.1.0+0.9.0.tv.apk',
          sourceUrl:
            'https://github.com/mazer666/Phomu/archive/refs/tags/tv-v0.1.0-alpha.1.tar.gz',
          signature: 'apksigner verify --print-certs',
          installation:
            'docs/guides/INSTALL-SMART-TV.md#2-android-tv--google-tv--fire-tv-apk',
        },
      ],
    },
  ],
};

/** The manifest of the empty state: nothing is published yet. */
const EMPTY_MANIFEST = {
  pending: ['tv-android', 'tv-webos', 'tv-tizen'],
  releases: [],
};

describe('DownloadsPage', () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  /** Answers the manifest request with the given manifest. */
  function mockManifest(manifest: unknown) {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => manifest,
    });
  }

  /** Renders the page and waits for the manifest. */
  async function renderPage() {
    await act(async () => {
      root.render(createElement(DownloadsPage));
    });
    await act(async () => {
      await Promise.resolve();
    });
  }

  /** All links of the page, with their target. */
  function links(): Array<{ href: string | null; text: string }> {
    return Array.from(container.querySelectorAll('a')).map((link) => ({
      href: link.getAttribute('href'),
      text: link.textContent ?? '',
    }));
  }

  it('renders a published package with version, checksum and links', async () => {
    mockManifest(PUBLISHED_MANIFEST);
    await renderPage();

    expect(container.textContent).toContain('Android TV, Google TV, Fire TV');
    expect(container.textContent).toContain('0.1.0+0.9.0.tv.apk');
    expect(container.textContent).toContain('a'.repeat(64));

    const targets = links().map((link) => link.href);
    expect(targets).toContain(
      PUBLISHED_MANIFEST.releases[0].packages[0].downloadUrl
    );
    expect(targets).toContain(
      PUBLISHED_MANIFEST.releases[0].packages[0].sourceUrl
    );
    expect(targets).toContain(
      'https://github.com/mazer666/Phomu/blob/main/docs/guides/INSTALL-SMART-TV.md#2-android-tv--google-tv--fire-tv-apk'
    );
    expect(targets).toContain(
      'https://github.com/mazer666/Phomu/releases/tag/tv-v0.1.0-alpha.1'
    );

    // The size is formatted for the reader, not shown as a raw byte count.
    expect(container.textContent).not.toContain('12345678');
  });

  it('shows the empty state of the manifest and offers no download', async () => {
    mockManifest(EMPTY_MANIFEST);
    await renderPage();

    expect(container.textContent).toContain(i18n.t('downloads.noReleaseTitle'));
    expect(container.textContent).toContain(
      i18n.t('downloads.noReleaseDescription')
    );
    expect(
      links().some((link) => link.text === i18n.t('downloads.download'))
    ).toBe(false);
    expect(
      links().some((link) => (link.href ?? '').includes('/releases/download/'))
    ).toBe(false);
  });

  it('takes every visible text from the translation', async () => {
    mockManifest(EMPTY_MANIFEST);
    await i18n.changeLanguage('de');
    await renderPage();

    expect(container.textContent).toContain(i18n.t('downloads.title'));
    expect(container.textContent).toContain(i18n.t('downloads.subtitle'));
    // The English texts of the other language must not show up.
    expect(container.textContent).not.toContain(
      'The television packages of Phomu'
    );
    expect(container.textContent).not.toContain('No television release yet');
  });
});
