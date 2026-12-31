/**
 * Song data validation
 *
 * Checks all songs in a pack for completeness and correctness.
 * Run as an npm script: npm run validate-songs
 *
 * Errors (errors)    → the song is invalid, the game can crash
 * Warnings (warns)  → the song is incomplete but playable (e.g. lyrics=null)
 */

import { MIN_SONG_YEAR, MAX_SONG_YEAR_OFFSET } from '@/config/song-year-range';
import { collectSongLimitViolations } from '@/utils/validate-song-limits';
import {
  isYoutubePlaceholder,
  isYoutubeUrl,
  isYoutubeVideoId,
  validateSongLinks,
  type ValidationIssue,
} from '@/utils/validate-song-links';
import {
  printValidationResult,
  runValidateSongCli,
} from '@/utils/validate-song-cli';
import {
  validateHintsAndEvidence,
  validateOptionalSongMetadata,
} from '@/utils/validate-song-metadata';

export {
  isYoutubePlaceholder,
  isYoutubeUrl,
  isYoutubeVideoId,
  validateSongLinks,
  printValidationResult,
  runValidateSongCli,
  type ValidationIssue,
};

// ─── Types ────────────────────────────────────────────────────────────────────

/** The validation result of a single song */
export interface SongValidationResult {
  songId: string;
  title: string;
  artist: string;
  isValid: boolean; // false = at least one error
  isComplete: boolean; // false = at least one warning (e.g. lyrics missing)
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

/** Overall result for all songs */
export interface PackValidationResult {
  pack: string;
  totalSongs: number;
  validSongs: number;
  completeSongs: number;
  results: SongValidationResult[];
  allErrors: ValidationIssue[];
  allWarnings: ValidationIssue[];
}

// ─── Helper functions ─────────────────────────────────────────────────────────

/** Creates an error object */
function err(songId: string, field: string, message: string): ValidationIssue {
  return { songId, field, message };
}

function validateStringField(
  s: Record<string, unknown>,
  songId: string,
  field: string,
  message: string,
  errors: ValidationIssue[]
): void {
  if (!s[field] || typeof s[field] !== 'string') {
    errors.push(err(songId, field, message));
  }
}

function validateYearField(
  s: Record<string, unknown>,
  songId: string,
  errors: ValidationIssue[]
): void {
  // year: must be a number between MIN_SONG_YEAR and the current year + 1.
  // The lower bound is deliberately below 1900, because the catalog also contains classical
  // works (Vivaldi, Bach, Mozart ...). See config/song-year-range.ts.
  if (typeof s['year'] !== 'number') {
    errors.push(
      err(songId, 'year', 'Pflichtfeld fehlt: year muss eine Zahl sein')
    );
    return;
  }
  if (!Number.isInteger(s['year'])) {
    errors.push(
      err(
        songId,
        'year',
        `Ungültiges Jahr: ${s['year']} (muss eine ganze Zahl sein)`
      )
    );
    return;
  }
  const currentYear = new Date().getFullYear();
  if (
    s['year'] < MIN_SONG_YEAR ||
    s['year'] > currentYear + MAX_SONG_YEAR_OFFSET
  ) {
    errors.push(
      err(
        songId,
        'year',
        `Ungültiges Jahr: ${s['year']} (erwartet: ${MIN_SONG_YEAR}–${currentYear + MAX_SONG_YEAR_OFFSET})`
      )
    );
  }
}

// ─── Main validation logic ──────────────────────────────────────────────────

/**
 * Validates a single song.
 *
 * Returns errors when required fields are missing or wrong.
 * Returns warnings when optional fields are not filled in yet.
 */
export function validateSong(song: unknown): SongValidationResult {
  const s = song as Record<string, unknown>;
  const songId = typeof s['id'] === 'string' ? s['id'] : '(unbekannte ID)';
  const title = typeof s['title'] === 'string' ? s['title'] : '(kein Titel)';
  const artist =
    typeof s['artist'] === 'string' ? s['artist'] : '(kein Artist)';
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  for (const violation of collectSongLimitViolations(s)) {
    errors.push(err(songId, violation.field, violation.message));
  }

  validateStringField(
    s,
    songId,
    'id',
    'Pflichtfeld fehlt: id muss ein nicht-leerer String sein',
    errors
  );
  validateStringField(
    s,
    songId,
    'title',
    'Pflichtfeld fehlt: title muss ein nicht-leerer String sein',
    errors
  );
  validateStringField(
    s,
    songId,
    'artist',
    'Pflichtfeld fehlt: artist muss ein nicht-leerer String sein',
    errors
  );
  validateYearField(s, songId, errors);

  if (!s['country'] || typeof s['country'] !== 'string') {
    errors.push(
      err(
        songId,
        'country',
        'Pflichtfeld fehlt: country (z.B. "DE", "US", "GB")'
      )
    );
  } else if (!/^[A-Z]{2}$/.test(s['country'])) {
    errors.push(
      err(
        songId,
        'country',
        `Ungültiger ISO-Code: "${s['country']}" (erwartet: 2 Großbuchstaben, z.B. "DE")`
      )
    );
  }

  validateStringField(
    s,
    songId,
    'genre',
    'Pflichtfeld fehlt: genre (z.B. "Pop", "Rock", "R&B")',
    errors
  );

  if (
    !s['difficulty'] ||
    !['easy', 'medium', 'hard'].includes(s['difficulty'] as string)
  ) {
    errors.push(
      err(
        songId,
        'difficulty',
        `Ungültiger Wert für difficulty: "${s['difficulty']}" (erwartet: easy | medium | hard)`
      )
    );
  }

  if (!Array.isArray(s['mood'])) {
    errors.push(
      err(
        songId,
        'mood',
        'Pflichtfeld fehlt: mood muss ein Array sein (z.B. ["Dance Floor", "Nostalgic"])'
      )
    );
  } else if (s['mood'].length === 0) {
    errors.push(
      err(
        songId,
        'mood',
        'mood-Array ist leer – mindestens ein Stimmungs-Tag erforderlich'
      )
    );
  }

  if (!Array.isArray(s['packs'])) {
    errors.push(
      err(
        songId,
        'packs',
        'Pflichtfeld fehlt: packs muss ein Array sein (z.B. ["Global Hits 1950-2026"])'
      )
    );
  } else if (s['packs'].length === 0) {
    errors.push(
      err(
        songId,
        'packs',
        'packs-Array ist leer – mindestens eine Pack-Zuordnung erforderlich'
      )
    );
  }

  validateHintsAndEvidence(s, songId, title, artist, errors, warnings);

  if (typeof s['isOneHitWonder'] !== 'boolean') {
    errors.push(
      err(
        songId,
        'isOneHitWonder',
        'Pflichtfeld fehlt: isOneHitWonder muss true oder false sein'
      )
    );
  }

  validateSongLinks(songId, s['links'], errors, warnings);
  validateOptionalSongMetadata(s, songId, errors, warnings);

  const isValid = errors.length === 0;
  const isComplete = isValid && warnings.length === 0;

  return { songId, title, artist, isValid, isComplete, errors, warnings };
}

/**
 * Validates all songs in a pack JSON.
 *
 * Expects an object with { songs: unknown[] }.
 * Returns a complete validation result.
 */
export function validatePack(packData: unknown): PackValidationResult {
  const data = packData as Record<string, unknown>;
  const meta = data['meta'] as Record<string, unknown> | undefined;
  const packName = (meta?.['pack'] as string) ?? 'Unbekanntes Pack';
  const songs = Array.isArray(data['songs']) ? data['songs'] : [];

  const results = songs.map(validateSong);
  const allErrors = results.flatMap((r) => r.errors);
  const allWarnings = results.flatMap((r) => r.warnings);
  const validSongs = results.filter((r) => r.isValid).length;
  const completeSongs = results.filter((r) => r.isComplete).length;

  return {
    pack: packName,
    totalSongs: songs.length,
    validSongs,
    completeSongs,
    results,
    allErrors,
    allWarnings,
  };
}

// Only run when called directly
const isMainModule = process.argv[1]?.includes('validate-song-data');
if (isMainModule) {
  runValidateSongCli(validatePack);
}
