/**
 * Song link validation helpers
 *
 * Validates YouTube, Spotify, and Amazon Music links for a song entry.
 */

/** A single validation finding (error or warning) */
export interface ValidationIssue {
  songId: string;
  field: string;
  message: string;
}

/** Checks whether a YouTube value is a placeholder that still needs verification */
export function isYoutubePlaceholder(value: string): boolean {
  return value.startsWith('TODO:') || value === '' || value === 'PLACEHOLDER';
}

/** Checks whether a string is a valid YouTube video ID (11 characters) */
export function isYoutubeVideoId(value: string): boolean {
  // YouTube IDs are exactly 11 characters, alphanumeric + hyphen + underscore
  return /^[a-zA-Z0-9_-]{11}$/.test(value);
}

/** Checks whether a string is a valid YouTube URL */
export function isYoutubeUrl(value: string): boolean {
  return value.includes('youtube.com/watch?v=') || value.includes('youtu.be/');
}

function validateOptionalHttpLink(
  songId: string,
  field: string,
  value: unknown,
  nonStringMessage: string,
  invalidUrlPrefix: string,
  warnings: ValidationIssue[]
): void {
  if (value === undefined || value === '') return;

  if (typeof value !== 'string') {
    warnings.push({ songId, field, message: nonStringMessage });
    return;
  }

  if (!/^https?:\/\//.test(value)) {
    warnings.push({
      songId,
      field,
      message: `${invalidUrlPrefix}: "${value}"`,
    });
  }
}

function validateYoutubeAlternatives(
  songId: string,
  youtubeAlternatives: unknown,
  warnings: ValidationIssue[]
): void {
  if (youtubeAlternatives === undefined) return;

  if (!Array.isArray(youtubeAlternatives)) {
    warnings.push({
      songId,
      field: 'links.youtubeAlternatives',
      message: 'youtubeAlternatives sollte ein Array aus YouTube-IDs/URLs sein',
    });
    return;
  }

  youtubeAlternatives.forEach((alternative, index) => {
    const field = `links.youtubeAlternatives[${index}]`;
    if (typeof alternative !== 'string' || isYoutubePlaceholder(alternative)) {
      warnings.push({
        songId,
        field,
        message: 'Alternative sollte eine gültige YouTube-ID oder URL sein',
      });
      return;
    }
    if (!isYoutubeVideoId(alternative) && !isYoutubeUrl(alternative)) {
      warnings.push({
        songId,
        field,
        message: `Alternative sieht ungewöhnlich aus: "${alternative}"`,
      });
    }
  });
}

/**
 * Validates the `links` object of a song, appending errors and warnings in place.
 */
export function validateSongLinks(
  songId: string,
  linksRaw: unknown,
  errors: ValidationIssue[],
  warnings: ValidationIssue[]
): void {
  if (!linksRaw || typeof linksRaw !== 'object') {
    errors.push({
      songId,
      field: 'links',
      message: 'Pflichtfeld fehlt: links-Objekt (mindestens links.youtube)',
    });
    return;
  }

  const links = linksRaw as Record<string, unknown>;
  const youtube = links['youtube'];

  if (youtube === undefined || youtube === null) {
    errors.push({
      songId,
      field: 'links.youtube',
      message: 'Pflichtfeld fehlt: links.youtube (Video-ID oder URL)',
    });
  } else if (typeof youtube !== 'string') {
    errors.push({
      songId,
      field: 'links.youtube',
      message: 'links.youtube muss ein String sein',
    });
  } else if (isYoutubePlaceholder(youtube)) {
    // Placeholder → warning, not error (fine during development)
    warnings.push({
      songId,
      field: 'links.youtube',
      message: `YouTube-Link ist noch ein Platzhalter ("${youtube}") – bitte verifizieren`,
    });
  } else if (!isYoutubeVideoId(youtube) && !isYoutubeUrl(youtube)) {
    warnings.push({
      songId,
      field: 'links.youtube',
      message: `YouTube-Wert sieht ungewöhnlich aus: "${youtube}" (erwartet: 11-stellige ID oder URL)`,
    });
  }

  const fallbackYoutubeId = links['fallbackYoutubeId'];
  if (fallbackYoutubeId !== undefined) {
    if (
      typeof fallbackYoutubeId !== 'string' ||
      isYoutubePlaceholder(fallbackYoutubeId)
    ) {
      warnings.push({
        songId,
        field: 'links.fallbackYoutubeId',
        message: 'fallbackYoutubeId sollte eine gültige YouTube-ID oder URL sein',
      });
    } else if (
      !isYoutubeVideoId(fallbackYoutubeId) &&
      !isYoutubeUrl(fallbackYoutubeId)
    ) {
      warnings.push({
        songId,
        field: 'links.fallbackYoutubeId',
        message: `fallbackYoutubeId sieht ungewöhnlich aus: "${fallbackYoutubeId}"`,
      });
    }
  }

  validateYoutubeAlternatives(songId, links['youtubeAlternatives'], warnings);

  const spotify = links['spotify'];
  if (spotify !== undefined && spotify !== '') {
    if (typeof spotify !== 'string') {
      warnings.push({
        songId,
        field: 'links.spotify',
        message: 'spotify sollte ein String sein (spotify:track:... oder URL)',
      });
    } else if (
      !spotify.startsWith('spotify:track:') &&
      !spotify.includes('open.spotify.com/track/')
    ) {
      warnings.push({
        songId,
        field: 'links.spotify',
        message: `spotify sieht ungewöhnlich aus: "${spotify}"`,
      });
    }
  }

  validateOptionalHttpLink(
    songId,
    'links.spotifyFreePreview',
    links['spotifyFreePreview'],
    'spotifyFreePreview sollte eine URL als String sein',
    'spotifyFreePreview ist keine gültige URL',
    warnings
  );
  validateOptionalHttpLink(
    songId,
    'links.amazonMusic',
    links['amazonMusic'],
    'amazonMusic sollte ein String (URL) sein',
    'amazonMusic ist keine gültige URL',
    warnings
  );
  validateOptionalHttpLink(
    songId,
    'links.amazonPrimePreview',
    links['amazonPrimePreview'],
    'amazonPrimePreview sollte eine URL als String sein',
    'amazonPrimePreview ist keine gültige URL',
    warnings
  );
}
