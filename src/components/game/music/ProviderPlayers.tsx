/**
 * The players of the providers other than YouTube.
 *
 * WHY this module exists: every provider has its own player, and every
 * player has its own rules — Spotify plays an iframe, the free tier plays
 * a preview file, Amazon plays an iframe or a preview. The shell of the
 * player of YouTube grew by every one of them, and the file was the biggest
 * legacy file of the shell (GAP-007).
 *
 * The rule: **one adapter per provider.** The adapter of a provider knows
 * how that provider plays and nothing else.
 */
import { useTranslation } from 'react-i18next';
import { isSafeExternalLink } from './media-links';

/** The props of the adapters of the providers. */
export interface ProviderPlayersProps {
  /** Whether the player is hidden behind the concealment of the round. */
  concealed: boolean;
  /** The identifier of the track at Spotify. */
  spotifyTrackId: string | null;
  /** The preview file of the free tier of Spotify. */
  spotifyFreePreview?: string;
  /** The preview file of the preview of Amazon Prime. */
  amazonPrimePreview?: string;
  /** The identifier of the track at Amazon Music. */
  amazonTrackId: string | null;
  /** The link to the track at Amazon Music. */
  amazonMusicLink?: string;
  /** The element that plays the preview file of Spotify. */
  spotifyAudioRef: React.RefObject<HTMLAudioElement | null>;
  /** The element that plays the preview file of Amazon Prime. */
  amazonAudioRef: React.RefObject<HTMLAudioElement | null>;
  /** Whether the free tier of Spotify plays. */
  useSpotifyFree: boolean;
  /** Whether Amazon Prime plays a preview. */
  useAmazonPreview: boolean;
  /** Whether the premium tier of Spotify plays. */
  useSpotifyPremium: boolean;
  /** Whether Amazon Music plays an iframe. */
  useAmazonEmbed: boolean;
}

/**
 * Renders the player of the provider that plays — if it is not YouTube.
 *
 * @param props The props of the adapters of the providers.
 * @returns The players of the providers.
 */
export function ProviderPlayers({
  concealed,
  spotifyTrackId,
  spotifyFreePreview,
  amazonPrimePreview,
  amazonTrackId,
  amazonMusicLink,
  spotifyAudioRef,
  amazonAudioRef,
  useSpotifyFree,
  useAmazonPreview,
  useSpotifyPremium,
  useAmazonEmbed,
}: ProviderPlayersProps) {
  const { t } = useTranslation();

  // WHY the guard: the link of Amazon comes from the catalogue and is
  // editable in the admin interface. Only an HTTPS link is rendered —
  // a link with another scheme would run in the page of the game as
  // soon as somebody clicks it (SEC-005).
  const safeAmazonMusicLink = isSafeExternalLink(amazonMusicLink)
    ? amazonMusicLink
    : undefined;

  return (
    <>
      {useSpotifyPremium && spotifyTrackId && (
        <div
          data-provider-player
          aria-hidden={concealed}
          inert={concealed}
          className={`music-provider-layer ${concealed ? 'is-concealed' : ''}`}
        >
          <iframe
            title={t('game.music.spotifyPremiumPlayerTitle')}
            src={`https://open.spotify.com/embed/track/${spotifyTrackId}?utm_source=generator`}
            width="100%"
            height="100%"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="music-provider-iframe"
          />
        </div>
      )}

      {useSpotifyFree && spotifyFreePreview && (
        <div
          data-provider-player
          aria-hidden={concealed}
          inert={concealed}
          className={`music-provider-layer music-preview-layer ${concealed ? 'is-concealed' : ''}`}
        >
          <audio
            ref={spotifyAudioRef}
            src={spotifyFreePreview}
            preload="auto"
          />
          <div className="text-center space-y-3">
            <p className="text-lg font-black uppercase tracking-widest text-white">
              {t('game.music.spotifyFreePreviewTitle')}
            </p>
            <p className="text-xs text-white/60 max-w-md">
              {t('game.music.spotifyFreePreviewHint')}
            </p>
          </div>
        </div>
      )}

      {useAmazonPreview && amazonPrimePreview && (
        <div
          data-provider-player
          aria-hidden={concealed}
          inert={concealed}
          className={`music-provider-layer music-preview-layer ${concealed ? 'is-concealed' : ''}`}
        >
          <audio ref={amazonAudioRef} src={amazonPrimePreview} preload="auto" />
          <div className="text-center space-y-3">
            <p className="text-lg font-black uppercase tracking-widest text-white">
              {t('game.music.amazonPrimePreviewTitle')}
            </p>
            <p className="text-xs text-white/60 max-w-md">
              {t('game.music.amazonPrimePreviewHint')}
            </p>
            {safeAmazonMusicLink && (
              <a
                href={safeAmazonMusicLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-1 rounded-xl border border-white/20 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-white/80 hover:bg-white/10"
              >
                {t('game.music.openAtAmazon')}
              </a>
            )}
          </div>
        </div>
      )}

      {useAmazonEmbed && amazonTrackId && (
        <div
          data-provider-player
          aria-hidden={concealed}
          inert={concealed}
          className={`music-provider-layer ${concealed ? 'is-concealed' : ''}`}
        >
          {/* WHY the shape of the path: the widget of Amazon Music lives at
              /embed/{asin}/ — the path /embed/track/{asin} answers with
              HTTP 404 and shows an empty frame in the game. */}
          <iframe
            title={t('game.music.amazonPremiumPlayerTitle')}
            src={`https://music.amazon.com/embed/${amazonTrackId}/?marketplaceId=A1PA6795UKMFR9&musicTerritory=DE`}
            width="100%"
            height="100%"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="music-provider-iframe"
          />
        </div>
      )}
    </>
  );
}
