/** Hook managing rate-limited reporting of missing or broken song sources. */
import { useCallback, useState } from 'react';
import type { MusicProvider } from '@/config/game-config';
import {
  EMPTY_REPORT_STORAGE,
  HOUR_MS,
  buildMissingReportPayload,
  evaluateMissingReport,
  missingReportBody,
  missingReportTitle,
  type ReportStatus,
} from './missing-report';

interface UseMissingReportOptions {
  songId?: string;
  songTitle?: string;
  songArtist?: string;
  songPack?: string;
  preferredMusicProvider: MusicProvider;
  youtubeLink: string;
  spotifyLink?: string;
  spotifyFreePreview?: string;
  amazonMusicLink?: string;
  amazonPrimePreview?: string;
}

const DEVICE_KEY = 'phomu-device-id';
const REPORT_KEY = 'phomu-missing-report-state-v1';

export function useMissingReport({
  songId,
  songTitle,
  songArtist,
  songPack,
  preferredMusicProvider,
  youtubeLink,
  spotifyLink,
  spotifyFreePreview,
  amazonMusicLink,
  amazonPrimePreview,
}: UseMissingReportOptions) {
  const [reportStatus, setReportStatus] = useState<ReportStatus>('idle');

  const handleReportMissing = useCallback(() => {
    if (typeof window === 'undefined' || !songId) return;

    const deviceId = localStorage.getItem(DEVICE_KEY) ?? crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, deviceId);

    const now = Date.now();
    const raw = localStorage.getItem(REPORT_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as {
          timestamps: number[];
          songs: Record<string, number>;
        })
      : EMPTY_REPORT_STORAGE;

    const decision = evaluateMissingReport(parsed, songId, now);
    if (decision.kind === 'duplicate') {
      setReportStatus('duplicate');
      return;
    }
    if (decision.kind === 'rate-limited') {
      setReportStatus('rate-limited');
      return;
    }

    const region = (
      navigator.language.split('-')[1] ?? 'unknown'
    ).toUpperCase();
    const issuePayload = buildMissingReportPayload({
      songId,
      songTitle,
      songArtist,
      songPack,
      preferredMusicProvider,
      hasYoutube: !!youtubeLink,
      hasSpotify: !!spotifyLink,
      hasSpotifyFreePreview: !!spotifyFreePreview,
      hasAmazonMusic: !!amazonMusicLink,
      hasAmazonPrimePreview: !!amazonPrimePreview,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: navigator.language,
      region,
      deviceId,
      now,
    });

    const issueUrlBase = process.env.NEXT_PUBLIC_GITHUB_ISSUE_URL;
    if (issueUrlBase) {
      const issueUrl = new URL(issueUrlBase);
      issueUrl.searchParams.set('title', missingReportTitle(issuePayload));
      issueUrl.searchParams.set('body', missingReportBody(issuePayload));
      window.open(issueUrl.toString(), '_blank', 'noopener,noreferrer');
    } else {
      void navigator.clipboard?.writeText(
        JSON.stringify(issuePayload, null, 2)
      );
    }

    const recent = parsed.timestamps.filter((ts) => now - ts < HOUR_MS);
    localStorage.setItem(
      REPORT_KEY,
      JSON.stringify({
        timestamps: [...recent, now],
        songs: { ...parsed.songs, [songId]: now },
      })
    );
    setReportStatus('sent');
  }, [
    amazonMusicLink,
    amazonPrimePreview,
    preferredMusicProvider,
    songArtist,
    songId,
    songPack,
    songTitle,
    spotifyFreePreview,
    spotifyLink,
    youtubeLink,
  ]);

  return { reportStatus, handleReportMissing };
}
