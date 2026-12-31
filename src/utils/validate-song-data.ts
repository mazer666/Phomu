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

/** Creates a warning object */
function warn(songId: string, field: string, message: string): ValidationIssue {
  return { songId, field, message };
}

function normalizeForComparison(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
    errors.push(err(songId, 'year', 'Pflichtfeld fehlt: year muss eine Zahl sein'));
    return;
  }
  if (!Number.isInteger(s['year'])) {
    errors.push(
      err(songId, 'year', `Ungültiges Jahr: ${s['year']} (muss eine ganze Zahl sein)`)
    );
    return;
  }
  const currentYear = new Date().getFullYear();
  if (s['year'] < MIN_SONG_YEAR || s['year'] > currentYear + MAX_SONG_YEAR_OFFSET) {
    errors.push(
      err(
        songId,
        'year',
        `Ungültiges Jahr: ${s['year']} (erwartet: ${MIN_SONG_YEAR}–${currentYear + MAX_SONG_YEAR_OFFSET})`
      )
    );
  }
}

function validateHintsAndEvidence(
  s: Record<string, unknown>,
  songId: string,
  title: string,
  artist: string,
  errors: ValidationIssue[],
  warnings: ValidationIssue[]
): void {
  if (!Array.isArray(s['hints'])) {
    errors.push(
      err(songId, 'hints', 'Pflichtfeld fehlt: hints muss ein Array mit genau 5 Strings sein')
    );
    return;
  }

  const hints = s['hints'] as unknown[];
  const isYoutubeImportSong =
    Array.isArray(s['packs']) && (s['packs'] as string[]).includes('YouTube Collection');
  const minHints = isYoutubeImportSong ? 4 : 5;
  const maxHints = 5;
  if (hints.length < minHints || hints.length > maxHints) {
    errors.push(
      err(songId, 'hints', `Falsche Anzahl Hints: ${hints.length} (erwartet: ${minHints}–${maxHints})`)
    );
  }

  hints.forEach((h, i) => {
    if (typeof h !== 'string') {
      errors.push(err(songId, `hints[${i}]`, `Hint ${i + 1} ist kein String`));
    } else if (h.trim() === '') {
      // Empty hints are accepted for stub songs – warning, not error
      warnings.push(warn(songId, `hints[${i}]`, `Hint ${i + 1} ist leer – bitte ausfüllen`));
    }
  });

  // Hint quality: no obvious spoilers (title/artist tokens)
  const spoilerTokens = new Set([
    ...normalizeForComparison(title).split(' ').filter((t) => t.length >= 4),
    ...normalizeForComparison(artist).split(' ').filter((t) => t.length >= 4),
  ]);
  hints.forEach((h, i) => {
    const normalizedHint = normalizeForComparison(String(h));
    for (const token of spoilerTokens) {
      if (token && normalizedHint.includes(token)) {
        warnings.push(warn(songId, `hints[${i}]`, `Hint enthält möglichen Spoiler-Token: "${token}"`));
        break;
      }
    }
  });

  // Verifiability: if hintEvidence is present there must be 5 sources
  if (!Array.isArray(s['hintEvidence'])) {
    warnings.push(
      warn(songId, 'hintEvidence', 'Keine hintEvidence vorhanden – Prüfbarkeit der Hints eingeschränkt')
    );
    return;
  }
  const evidence = s['hintEvidence'] as unknown[];
  if (evidence.length !== 5) {
    warnings.push(warn(songId, 'hintEvidence', `Falsche Anzahl hintEvidence: ${evidence.length} (erwartet: 5)`));
  }
  evidence.forEach((ev, i) => {
    if (typeof ev !== 'string' || !/^https?:\/\//.test(ev)) {
      warnings.push(
        warn(songId, `hintEvidence[${i}]`, 'hintEvidence muss eine gültige URL sein (http/https)')
      );
    }
  });
}

function validateOptionalSongMetadata(
  s: Record<string, unknown>,
  songId: string,
  errors: ValidationIssue[],
  warnings: ValidationIssue[]
): void {
  if (s['lyrics'] === null) {
    warnings.push(
      warn(songId, 'lyrics', 'Lyrics noch nicht eingetragen – im Admin-Tool unter /admin/songs ausfüllen')
    );
  } else if (s['lyrics'] !== null && typeof s['lyrics'] === 'object') {
    const lyrics = s['lyrics'] as Record<string, unknown>;
    if (!Array.isArray(lyrics['real']) || (lyrics['real'] as unknown[]).length !== 3) {
      errors.push(
        err(songId, 'lyrics.real', 'lyrics.real muss ein Array mit genau 3 echten Liedzeilen sein')
      );
    }
    if (!lyrics['fake'] || typeof lyrics['fake'] !== 'string') {
      errors.push(err(songId, 'lyrics.fake', 'lyrics.fake muss ein String (die gefälschte Liedzeile) sein'));
    }
  }

  if (s['coverMode'] !== undefined) {
    const cm = s['coverMode'] as Record<string, unknown>;
    if (!cm || typeof cm !== 'object') {
      errors.push(err(songId, 'coverMode', 'coverMode muss ein Objekt sein'));
    } else {
      if (!['original', 'cover', 'sample', 'remix'].includes(cm['relationType'] as string)) {
        errors.push(
          err(songId, 'coverMode.relationType', `Ungültiger Wert: "${cm['relationType']}" (erwartet: original|cover|sample|remix)`)
        );
      }
      if (!['low', 'medium', 'high'].includes(cm['confidence'] as string)) {
        errors.push(
          err(songId, 'coverMode.confidence', `Ungültiger Wert: "${cm['confidence']}" (erwartet: low|medium|high)`)
        );
      }
      if (cm['coverYear'] !== undefined && typeof cm['coverYear'] !== 'number') {
        errors.push(err(songId, 'coverMode.coverYear', 'coverMode.coverYear muss eine Zahl sein'));
      }
    }
  }

  if (s['previewTimestamp'] !== undefined) {
    const pt = s['previewTimestamp'] as Record<string, unknown>;
    if (typeof pt['start'] !== 'number' || typeof pt['end'] !== 'number') {
      errors.push(
        err(songId, 'previewTimestamp', 'previewTimestamp muss start und end als Zahlen (Sekunden) enthalten')
      );
    } else if (pt['start'] >= pt['end']) {
      errors.push(
        err(songId, 'previewTimestamp', `previewTimestamp.start (${pt['start']}) muss kleiner als end (${pt['end']}) sein`)
      );
    }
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
  const artist = typeof s['artist'] === 'string' ? s['artist'] : '(kein Artist)';
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  for (const violation of collectSongLimitViolations(s)) {
    errors.push(err(songId, violation.field, violation.message));
  }

  validateStringField(s, songId, 'id', 'Pflichtfeld fehlt: id muss ein nicht-leerer String sein', errors);
  validateStringField(s, songId, 'title', 'Pflichtfeld fehlt: title muss ein nicht-leerer String sein', errors);
  validateStringField(s, songId, 'artist', 'Pflichtfeld fehlt: artist muss ein nicht-leerer String sein', errors);
  validateYearField(s, songId, errors);

  if (!s['country'] || typeof s['country'] !== 'string') {
    errors.push(err(songId, 'country', 'Pflichtfeld fehlt: country (z.B. "DE", "US", "GB")'));
  } else if (!/^[A-Z]{2}$/.test(s['country'])) {
    errors.push(err(songId, 'country', `Ungültiger ISO-Code: "${s['country']}" (erwartet: 2 Großbuchstaben, z.B. "DE")`));
  }

  validateStringField(s, songId, 'genre', 'Pflichtfeld fehlt: genre (z.B. "Pop", "Rock", "R&B")', errors);

  if (!s['difficulty'] || !['easy', 'medium', 'hard'].includes(s['difficulty'] as string)) {
    errors.push(
      err(songId, 'difficulty', `Ungültiger Wert für difficulty: "${s['difficulty']}" (erwartet: easy | medium | hard)`)
    );
  }

  if (!Array.isArray(s['mood'])) {
    errors.push(err(songId, 'mood', 'Pflichtfeld fehlt: mood muss ein Array sein (z.B. ["Dance Floor", "Nostalgic"])'));
  } else if (s['mood'].length === 0) {
    errors.push(err(songId, 'mood', 'mood-Array ist leer – mindestens ein Stimmungs-Tag erforderlich'));
  }

  if (!Array.isArray(s['packs'])) {
    errors.push(err(songId, 'packs', 'Pflichtfeld fehlt: packs muss ein Array sein (z.B. ["Global Hits 1950-2026"])'));
  } else if (s['packs'].length === 0) {
    errors.push(err(songId, 'packs', 'packs-Array ist leer – mindestens eine Pack-Zuordnung erforderlich'));
  }

  validateHintsAndEvidence(s, songId, title, artist, errors, warnings);

  if (typeof s['isOneHitWonder'] !== 'boolean') {
    errors.push(err(songId, 'isOneHitWonder', 'Pflichtfeld fehlt: isOneHitWonder muss true oder false sein'));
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
