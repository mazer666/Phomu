/** Provider playback, source fallback and deliberate reveal in a responsive dialog. */
'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/game-store';
import { skipBrokenSong as skipBrokenSongInCore } from './music/skip-song';
import { usePlayerSettings } from './music/player-settings';
import { useAutoSkip } from './music/auto-skip';
import { ProviderPlayers } from './music/ProviderPlayers';
import {
  extractAmazonTrackId,
  extractSpotifyTrackId,
  extractYouTubeId,
  providerTrackUrl,
} from './music/media-links';
import { useMissingReport } from './music/use-missing-report';
import { MusicPlayerErrorView } from './music/MusicPlayerErrorView';
import { SwipeToShow } from './music/SwipeToShow';
import { MusicPlayerDialog } from './music/MusicPlayerDialog';
import { TapToPlayOverlay } from './music/TapToPlayOverlay';
import {
  playAudioPreview,
  useAudioPreviewAutoplay,
  type PlayerPlaybackState,
} from './music/autoplay';
import { useYouTubePlayer } from './music/use-youtube-player';
/**
 * The resolution of the Amazon Music links.
 *
 * WHY the re-export: the resolver is a pure function of the catalogue, and
 * the tests of the player address it under the name of the player. The
 * function itself lives in `music/media-links.ts`.
 */
export { extractAmazonTrackId };

interface MusicPlayerProps {
  songId?: string;
  songTitle?: string;
  songArtist?: string;
  songPack?: string;
  youtubeLink: string;
  youtubeAlternatives?: string[];
  spotifyLink?: string;
  spotifyFreePreview?: string;
  amazonMusicLink?: string;
  amazonPrimePreview?: string;
  startSeconds?: number;
  /** Stops playback automatically after this second (e.g. startSeconds + 30) */
  endSeconds?: number;
  /** Blurs the video out (timeline mode: song unknown) */
  blurred?: boolean;
  className?: string;
}

// The types of the player live with the bootstrap of the player, so that
// the API of YouTube is described in exactly one place.
import type { YTPlayerInstance } from './music/youtube-player';

export function MusicPlayer({
  songId,
  songTitle,
  songArtist,
  songPack,
  youtubeLink,
  youtubeAlternatives,
  spotifyLink,
  spotifyFreePreview,
  amazonMusicLink,
  amazonPrimePreview,
  startSeconds = 0,
  endSeconds,
  blurred = false,
  className = '',
}: MusicPlayerProps) {
  const { t } = useTranslation();
  const { preferredPlayer, preferredMusicProvider, musicEnabled, musicVolume } =
    useGameStore();

  const [playerState, setPlayerState] =
    useState<PlayerPlaybackState>('loading');
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoRevealed, setVideoRevealed] = useState(false);
  const [activeDomain, setActiveDomain] = useState<
    'music.youtube.com' | 'www.youtube.com'
  >(preferredPlayer === 'music' ? 'music.youtube.com' : 'www.youtube.com');

  const playerRef = useRef<YTPlayerInstance | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const autoplayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAutoplayTimer = useCallback(() => {
    if (autoplayTimerRef.current) {
      clearTimeout(autoplayTimerRef.current);
      autoplayTimerRef.current = null;
    }
  }, []);
  // WHY the settings live in refs: the callbacks of the API belong to the
  // player that exists. A state value would freeze them, and the player
  // would have to be built again for every change — which restarts the
  // song in the middle of the round.
  const settings = usePlayerSettings({
    musicEnabled,
    musicVolume,
    playerState,
  });
  const fallbackQueue = useMemo(
    () =>
      [youtubeLink, ...(youtubeAlternatives ?? [])]
        .map((link) => extractYouTubeId(link))
        .filter((id): id is string => !!id),
    [youtubeLink, youtubeAlternatives]
  );
  const [videoIndex, setVideoIndex] = useState(0);
  const videoId = fallbackQueue[videoIndex] ?? null;

  const { reportStatus, handleReportMissing } = useMissingReport({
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
  });
  const spotifyFreeAudioRef = useRef<HTMLAudioElement | null>(null);
  const amazonPrimeAudioRef = useRef<HTMLAudioElement | null>(null);
  const spotifyTrackId = useMemo(
    () => extractSpotifyTrackId(spotifyLink),
    [spotifyLink]
  );
  const amazonTrackId = useMemo(
    () => extractAmazonTrackId(amazonMusicLink),
    [amazonMusicLink]
  );
  const useSpotifyPremium =
    preferredMusicProvider === 'spotify-premium' && !!spotifyTrackId;
  const useSpotifyFree =
    preferredMusicProvider === 'spotify-free' && !!spotifyFreePreview;
  const useAmazonPreview =
    preferredMusicProvider === 'amazon-music' &&
    !amazonTrackId &&
    !!amazonPrimePreview;
  const useAmazonEmbed =
    (preferredMusicProvider === 'amazon-music' ||
      preferredMusicProvider === 'amazon-music-premium') &&
    !!amazonTrackId;

  // WHY the core is asked first: the core holds the phase of the round. The
  // helper does both — the core moves the round, the shell follows.
  const skipTheSong = useCallback(async () => {
    try {
      await skipBrokenSongInCore();
    } catch (failure) {
      console.error('the broken song could not be skipped', failure);
    }
  }, []);

  const {
    secondsLeft: autoSkipCountdown,
    startCountdown: startAutoSkipCountdown,
    stopCountdown: stopAutoSkipCountdown,
  } = useAutoSkip(() => void skipTheSong());

  const handleError = useCallback(() => {
    setVideoIndex((prev) => {
      const next = prev + 1;
      if (next < fallbackQueue.length) {
        console.warn(
          `⚠️ MusicPlayer fallback ${next + 1}/${fallbackQueue.length}`
        );
        setPlayerState('loading');
        stopAutoSkipCountdown();
        return next;
      }

      console.warn('❌ MusicPlayer Error detected. No fallback left.');
      setPlayerState('error');
      startAutoSkipCountdown();
      return prev;
    });
  }, [fallbackQueue.length, startAutoSkipCountdown, stopAutoSkipCountdown]);

  const toggleDomain = useCallback(() => {
    // Clear skip timer if toggling
    stopAutoSkipCountdown();

    setActiveDomain((prev) =>
      prev === 'www.youtube.com' ? 'music.youtube.com' : 'www.youtube.com'
    );
    setPlayerState('loading');
  }, [stopAutoSkipCountdown]);

  useYouTubePlayer({
    disabled:
      useSpotifyPremium || useSpotifyFree || useAmazonPreview || useAmazonEmbed,
    videoId,
    activeDomain,
    startSeconds,
    endSeconds,
    musicEnabled,
    musicVolume,
    playerState,
    autoplayBlocked,
    settings,
    containerRef,
    playerRef,
    clearAutoplayTimer,
    autoplayTimerRef,
    setPlayerState,
    setAutoplayBlocked,
    onError: handleError,
  });

  useAudioPreviewAutoplay({
    enabled: useSpotifyFree,
    audioRef: spotifyFreeAudioRef,
    previewUrl: spotifyFreePreview,
    musicEnabled,
    musicVolume,
    setAutoplayBlocked,
    setPlayerState,
  });

  useAudioPreviewAutoplay({
    enabled: useAmazonPreview,
    audioRef: amazonPrimeAudioRef,
    previewUrl: amazonPrimePreview,
    musicEnabled,
    musicVolume,
    setAutoplayBlocked,
    setPlayerState,
  });

  const handleTapToPlay = useCallback(() => {
    clearAutoplayTimer();
    setAutoplayBlocked(false);
    const previewAudio = useSpotifyFree
      ? spotifyFreeAudioRef.current
      : useAmazonPreview
        ? amazonPrimeAudioRef.current
        : null;
    if (previewAudio) {
      playAudioPreview(
        previewAudio,
        musicVolume,
        () => setPlayerState('playing'),
        () => {
          setAutoplayBlocked(true);
          setPlayerState('paused');
        }
      );
      return;
    }
    playerRef.current?.unMute();
    playerRef.current?.playVideo();
  }, [clearAutoplayTimer, musicVolume, useAmazonPreview, useSpotifyFree]);

  const concealed = blurred && !videoRevealed;
  const provider =
    useSpotifyPremium || useSpotifyFree
      ? 'Spotify'
      : useAmazonEmbed || useAmazonPreview
        ? preferredMusicProvider === 'amazon-music-premium'
          ? 'Amazon Music Unlimited'
          : 'Amazon Music Prime'
        : 'YouTube';

  const providerUrl = providerTrackUrl(
    provider,
    spotifyTrackId,
    amazonTrackId,
    videoId
  );

  if (
    !videoId &&
    !useSpotifyPremium &&
    !useSpotifyFree &&
    !useAmazonPreview &&
    !useAmazonEmbed
  ) {
    return (
      <div className="h-40 flex items-center justify-center opacity-30 border rounded-2xl italic">
        {t('game.music.noVideo')}
      </div>
    );
  }

  return (
    <div
      className={`music-player-shell relative w-full aspect-video rounded-[2rem] overflow-hidden bg-black shadow-2xl ${className}`}
    >
      <MusicPlayerDialog
        revealed={videoRevealed}
        onShow={() => setVideoRevealed(true)}
        onHide={() => setVideoRevealed(false)}
        provider={provider}
        providerUrl={providerUrl}
        concealed={concealed}
      >
        {/* Target Player Wrapper */}
        <div
          inert={concealed}
          aria-hidden={concealed}
          className={`w-full h-full transition-all duration-1000 origin-center ${!videoRevealed && blurred ? 'opacity-50 blur-[60px] scale-125 pointer-events-none' : 'opacity-100 blur-none scale-100'}`}
        >
          <div ref={containerRef} className="w-full h-full" />
        </div>

        {/* Error / Region Lock Overlay */}
        <MusicPlayerErrorView
          visible={playerState === 'error'}
          fallbackCount={fallbackQueue.length}
          videoIndex={videoIndex}
          autoSkipCountdown={autoSkipCountdown}
          isStandardYouTubeDomain={activeDomain === 'www.youtube.com'}
          canReportMissing={!!songId}
          onSkip={() => void skipTheSong()}
          onToggleDomain={toggleDomain}
          onReportMissing={handleReportMissing}
        />

        {(preferredMusicProvider === 'spotify-free' ||
          preferredMusicProvider === 'spotify-premium' ||
          preferredMusicProvider === 'amazon-music' ||
          preferredMusicProvider === 'amazon-music-premium') && (
          <div className="music-provider-badge absolute left-4 top-3 z-30 rounded-lg border border-white/10 bg-black/60 px-2 py-1 text-[9px] font-bold text-white/80">
            {preferredMusicProvider === 'spotify-free'
              ? t('game.music.providerSpotifyFree')
              : preferredMusicProvider === 'spotify-premium'
                ? t('game.music.providerSpotifyPremium')
                : preferredMusicProvider === 'amazon-music'
                  ? t('game.music.providerAmazonPrime')
                  : t('game.music.providerAmazonPremium')}
          </div>
        )}

        <ProviderPlayers
          concealed={concealed}
          spotifyTrackId={spotifyTrackId}
          spotifyFreePreview={spotifyFreePreview}
          amazonPrimePreview={amazonPrimePreview}
          amazonTrackId={amazonTrackId}
          amazonMusicLink={amazonMusicLink}
          spotifyAudioRef={spotifyFreeAudioRef}
          amazonAudioRef={amazonPrimeAudioRef}
          useSpotifyFree={useSpotifyFree}
          useAmazonPreview={useAmazonPreview}
          useSpotifyPremium={useSpotifyPremium}
          useAmazonEmbed={useAmazonEmbed}
        />

        {reportStatus !== 'idle' && (
          <div className="absolute right-4 bottom-4 z-50 rounded-lg bg-black/70 px-2 py-1 text-[9px] font-bold text-white/80">
            {reportStatus === 'sent' && t('game.music.reportSent')}
            {reportStatus === 'rate-limited' &&
              t('game.music.reportRateLimited')}
            {reportStatus === 'duplicate' && t('game.music.reportDuplicate')}
          </div>
        )}
      </MusicPlayerDialog>
      {/* The fresh handle always starts at the left after hiding the player. */}
      {blurred && !videoRevealed && (
        <SwipeToShow onReveal={() => setVideoRevealed(true)} />
      )}
      {autoplayBlocked && !useSpotifyPremium && !useAmazonEmbed && (
        <TapToPlayOverlay onTap={handleTapToPlay} />
      )}
    </div>
  );
}
