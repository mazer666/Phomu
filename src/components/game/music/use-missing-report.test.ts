/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HOUR_MS, MAX_REPORTS_PER_HOUR } from './missing-report';
import { useMissingReport } from './use-missing-report';

const DEVICE_KEY = 'phomu-device-id';
const REPORT_KEY = 'phomu-missing-report-state-v1';

describe('useMissingReport', () => {
  let container: HTMLDivElement;
  let root: Root;
  const originalIssueUrl = process.env.NEXT_PUBLIC_GITHUB_ISSUE_URL;

  function mountHook(
    overrides: Partial<Parameters<typeof useMissingReport>[0]> = {}
  ) {
    function Harness() {
      const { reportStatus, handleReportMissing } = useMissingReport({
        songId: 'song-1',
        songTitle: 'Song One',
        songArtist: 'Artist One',
        songPack: 'Pack A',
        preferredMusicProvider: 'youtube',
        youtubeLink: 'https://youtu.be/abc',
        ...overrides,
      });
      return createElement('button', {
        type: 'button',
        'data-testid': 'report-trigger',
        'data-status': reportStatus,
        onClick: handleReportMissing,
      });
    }

    act(() => {
      root.render(createElement(Harness));
    });
  }

  function getStatus(): string | null {
    return (
      container
        .querySelector('[data-testid="report-trigger"]')
        ?.getAttribute('data-status') ?? null
    );
  }

  function triggerReport() {
    act(() => {
      container
        .querySelector<HTMLButtonElement>('[data-testid="report-trigger"]')!
        .click();
    });
  }

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    delete process.env.NEXT_PUBLIC_GITHUB_ISSUE_URL;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    if (originalIssueUrl === undefined) {
      delete process.env.NEXT_PUBLIC_GITHUB_ISSUE_URL;
    } else {
      process.env.NEXT_PUBLIC_GITHUB_ISSUE_URL = originalIssueUrl;
    }
    vi.restoreAllMocks();
  });

  it('starts with idle status and ignores calls when songId is missing', () => {
    mountHook({ songId: undefined });
    expect(getStatus()).toBe('idle');

    triggerReport();
    expect(getStatus()).toBe('idle');
    expect(localStorage.getItem(DEVICE_KEY)).toBeNull();
    expect(localStorage.getItem(REPORT_KEY)).toBeNull();
  });

  it('copies payload to clipboard when NEXT_PUBLIC_GITHUB_ISSUE_URL is unset and marks sent', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    Object.defineProperty(navigator, 'language', {
      configurable: true,
      value: 'de',
    });

    mountHook({
      spotifyLink: 'https://open.spotify.com/track/123',
      amazonPrimePreview: 'https://example.com/preview.mp3',
    });

    triggerReport();

    expect(getStatus()).toBe('sent');
    expect(localStorage.getItem(DEVICE_KEY)).toBeTruthy();
    expect(writeText).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(writeText.mock.calls[0][0] as string) as Record<
      string,
      unknown
    >;
    expect(payload.songId).toBe('song-1');
    expect(payload.region).toBe('UNKNOWN');
    expect(payload.hasYoutube).toBe(true);
    expect(payload.hasSpotify).toBe(true);
    expect(payload.hasAmazonPrimePreview).toBe(true);
  });

  it('opens GitHub issue URL with title and body when NEXT_PUBLIC_GITHUB_ISSUE_URL is set', () => {
    process.env.NEXT_PUBLIC_GITHUB_ISSUE_URL =
      'https://github.com/example/phomu/issues/new';
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    Object.defineProperty(navigator, 'language', {
      configurable: true,
      value: 'en-US',
    });
    localStorage.setItem(DEVICE_KEY, 'existing-device-id');

    mountHook();
    triggerReport();

    expect(getStatus()).toBe('sent');
    expect(openSpy).toHaveBeenCalledTimes(1);
    const [url, target, features] = openSpy.mock.calls[0];
    const parsed = new URL(url as string);
    expect(parsed.origin + parsed.pathname).toBe(
      'https://github.com/example/phomu/issues/new'
    );
    expect(parsed.searchParams.get('title')).toContain('Song One');
    expect(parsed.searchParams.get('body')).toContain('existing-device-id');
    expect(target).toBe('_blank');
    expect(features).toBe('noopener,noreferrer');
  });

  it('marks duplicate when the same songId is reported twice', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    mountHook();
    triggerReport();
    expect(getStatus()).toBe('sent');

    triggerReport();
    expect(getStatus()).toBe('duplicate');
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('enforces hourly rate limit and prunes expired timestamps', () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const now = Date.now();
    localStorage.setItem(
      REPORT_KEY,
      JSON.stringify({
        timestamps: Array.from(
          { length: MAX_REPORTS_PER_HOUR },
          (_, i) => now - i * 1000
        ),
        songs: {},
      })
    );

    mountHook({ songId: 'song-rate-limited' });
    triggerReport();
    expect(getStatus()).toBe('rate-limited');
    expect(writeText).not.toHaveBeenCalled();

    // Expired timestamps (> HOUR_MS ago) should not block reporting.
    localStorage.setItem(
      REPORT_KEY,
      JSON.stringify({
        timestamps: Array.from(
          { length: MAX_REPORTS_PER_HOUR },
          (_, i) => now - HOUR_MS - 1000 - i
        ),
        songs: {},
      })
    );
    triggerReport();
    expect(getStatus()).toBe('sent');
    expect(writeText).toHaveBeenCalledTimes(1);
    const stored = JSON.parse(localStorage.getItem(REPORT_KEY)!) as {
      timestamps: number[];
      songs: Record<string, number>;
    };
    expect(stored.timestamps).toHaveLength(1);
    expect(stored.songs['song-rate-limited']).toBeTypeOf('number');
  });
});
