/**
 * The links of the media of a song.
 *
 * WHAT: the identifiers that the players of the providers need — the video
 * of YouTube, the track of Spotify and the track of Amazon Music.
 *
 * WHY a module of its own: the rules of the links are pure, and they are the
 * part of the player that breaks the most often. A link of the catalogue
 * has many shapes, and every shape has to be recognised without a DOM.
 *
 * EXAMPLE: `extractAmazonTrackId` understands the album page with a track
 * anchor, the track page, the retail link and the bare ASIN.
 */

/**
 * Extracts the video ID of a YouTube link.
 *
 * WHY the fallback to the raw value: a link of the catalogue may already be
 * the bare ID of a video.
 *
 * @param url - The link of the video.
 * @returns The ID of the video, or `null` when the link carries none.
 */
export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:.*v=|.*\/|.*embed\/|.*vi?\/))([^?&"'>]+)/
  );
  return match ? match[1] : url.length === 11 ? url : null;
}

/**
 * Extracts the track ID of a Spotify link.
 *
 * @param value - The link of the track, or the URI of the track.
 * @returns The ID of the track, or `null` when the value carries none.
 */
export function extractSpotifyTrackId(value?: string): string | null {
  if (!value) return null;
  if (value.startsWith('spotify:track:'))
    return value.replace('spotify:track:', '').trim() || null;
  const match = value.match(/open\.spotify\.com\/track\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

/**
 * Extracts the Amazon Music track ASIN from different link shapes.
 *
 * Supported shapes (all of them occur in the catalog):
 *   - https://music.amazon.com/tracks/<ASIN>          (standard shape for a track)
 *   - https://music.amazon.com/albums/<ALBUM>?trackAsin=<ASIN>  (preferred: album + track)
 *   - https://music.amazon.com/albums/<ASIN>            (only if it really is a track)
 *   - https://www.amazon.de/dp/<ASIN>                   (retail link to the track)
 *   - <ASIN>                                           (bare ASIN, as delivered by the old import)
 *
 * Important: an ALBUM ASIN at this position would be found, but the embed
 * then runs into the void. That is why /albums/<ASIN> without trackAsin is
 * only returned when no better shape is available.
 *
 * @param url - The link of the track.
 * @returns The ASIN of the track, or `null` when the link carries none.
 */
export function extractAmazonTrackId(url?: string): string | null {
  if (!url) return null;

  // 1) Album page with an explicit track anchor - the most reliable shape
  const trackAsinMatch = url.match(/trackAsin=([a-zA-Z0-9]{10})/);
  if (trackAsinMatch) return trackAsinMatch[1];

  // 2) Direkte Track-Seite
  const tracksMatch = url.match(/\/tracks\/([a-zA-Z0-9]{10})/);
  if (tracksMatch) return tracksMatch[1];

  // 3) Retail-Link /dp/<ASIN>
  const dpMatch = url.match(/\/dp\/([a-zA-Z0-9]{10})/);
  if (dpMatch) return dpMatch[1];

  // 4) Album page without a track anchor - only use it if there is nothing else
  const albumsMatch = url.match(/\/albums\/([a-zA-Z0-9]{10})/);
  if (albumsMatch) return albumsMatch[1];

  // 5) Bare ASIN (the old import delivered the ASIN without a URL)
  const bareMatch = url.trim().match(/^([a-zA-Z0-9]{10})$/);
  if (bareMatch) return bareMatch[1];

  return null;
}

/**
 * Whether a link may be rendered as a link that opens in a new tab.
 *
 * WHY the strictness: the link comes from the catalogue, and the catalogue
 * is editable in the admin interface. A link with a scheme other than
 * `https:` — `javascript:`, `data:`, `file:` — would run in the page of
 * the game as soon as somebody clicks it. Such a link is not rendered at
 * all (SEC-005).
 *
 * @param link The link of the catalogue, possibly empty.
 * @returns `true` when the link is an absolute HTTPS link.
 */
export function isSafeExternalLink(link?: string): boolean {
  if (!link) {
    return false;
  }
  try {
    return new URL(link).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Official track links for the provider dialog's account/playback fallback. */
export function providerTrackUrl(
  provider:
    | 'Spotify'
    | 'Amazon Music Prime'
    | 'Amazon Music Unlimited'
    | 'YouTube',
  spotifyId: string | null,
  amazonId: string | null,
  youtubeId: string | null
): string | undefined {
  const id =
    provider === 'Spotify'
      ? spotifyId
      : provider.startsWith('Amazon')
        ? amazonId
        : youtubeId;
  if (!id) return undefined;
  if (provider === 'Spotify')
    return `https://open.spotify.com/track/${encodeURIComponent(id)}`;
  if (provider.startsWith('Amazon'))
    return `https://music.amazon.com/tracks/${encodeURIComponent(id)}`;
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}
