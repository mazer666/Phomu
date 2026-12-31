/**
 * Song hints, evidence, and optional metadata validation helpers.
 */

import type { ValidationIssue } from '@/utils/validate-song-links';

function err(songId: string, field: string, message: string): ValidationIssue {
  return { songId, field, message };
}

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

export function validateHintsAndEvidence(
  s: Record<string, unknown>,
  songId: string,
  title: string,
  artist: string,
  errors: ValidationIssue[],
  warnings: ValidationIssue[]
): void {
  if (!Array.isArray(s['hints'])) {
    errors.push(
      err(
        songId,
        'hints',
        'Pflichtfeld fehlt: hints muss ein Array mit genau 5 Strings sein'
      )
    );
    return;
  }

  const hints = s['hints'] as unknown[];
  const isYoutubeImportSong =
    Array.isArray(s['packs']) &&
    (s['packs'] as string[]).includes('YouTube Collection');
  const minHints = isYoutubeImportSong ? 4 : 5;
  const maxHints = 5;
  if (hints.length < minHints || hints.length > maxHints) {
    errors.push(
      err(
        songId,
        'hints',
        `Falsche Anzahl Hints: ${hints.length} (erwartet: ${minHints}–${maxHints})`
      )
    );
  }

  hints.forEach((h, i) => {
    if (typeof h !== 'string') {
      errors.push(err(songId, `hints[${i}]`, `Hint ${i + 1} ist kein String`));
    } else if (h.trim() === '') {
      // Empty hints are accepted for stub songs – warning, not error
      warnings.push(
        warn(songId, `hints[${i}]`, `Hint ${i + 1} ist leer – bitte ausfüllen`)
      );
    }
  });

  // Hint quality: no obvious spoilers (title/artist tokens)
  const spoilerTokens = new Set([
    ...normalizeForComparison(title)
      .split(' ')
      .filter((t) => t.length >= 4),
    ...normalizeForComparison(artist)
      .split(' ')
      .filter((t) => t.length >= 4),
  ]);
  hints.forEach((h, i) => {
    const normalizedHint = normalizeForComparison(String(h));
    for (const token of spoilerTokens) {
      if (token && normalizedHint.includes(token)) {
        warnings.push(
          warn(
            songId,
            `hints[${i}]`,
            `Hint enthält möglichen Spoiler-Token: "${token}"`
          )
        );
        break;
      }
    }
  });

  // Verifiability: if hintEvidence is present there must be 5 sources
  if (!Array.isArray(s['hintEvidence'])) {
    warnings.push(
      warn(
        songId,
        'hintEvidence',
        'Keine hintEvidence vorhanden – Prüfbarkeit der Hints eingeschränkt'
      )
    );
    return;
  }
  const evidence = s['hintEvidence'] as unknown[];
  if (evidence.length !== 5) {
    warnings.push(
      warn(
        songId,
        'hintEvidence',
        `Falsche Anzahl hintEvidence: ${evidence.length} (erwartet: 5)`
      )
    );
  }
  evidence.forEach((ev, i) => {
    if (typeof ev !== 'string' || !/^https?:\/\//.test(ev)) {
      warnings.push(
        warn(
          songId,
          `hintEvidence[${i}]`,
          'hintEvidence muss eine gültige URL sein (http/https)'
        )
      );
    }
  });
}

export function validateOptionalSongMetadata(
  s: Record<string, unknown>,
  songId: string,
  errors: ValidationIssue[],
  warnings: ValidationIssue[]
): void {
  if (s['lyrics'] === null) {
    warnings.push(
      warn(
        songId,
        'lyrics',
        'Lyrics noch nicht eingetragen – im Admin-Tool unter /admin/songs ausfüllen'
      )
    );
  } else if (s['lyrics'] !== null && typeof s['lyrics'] === 'object') {
    const lyrics = s['lyrics'] as Record<string, unknown>;
    if (
      !Array.isArray(lyrics['real']) ||
      (lyrics['real'] as unknown[]).length !== 3
    ) {
      errors.push(
        err(
          songId,
          'lyrics.real',
          'lyrics.real muss ein Array mit genau 3 echten Liedzeilen sein'
        )
      );
    }
    if (!lyrics['fake'] || typeof lyrics['fake'] !== 'string') {
      errors.push(
        err(
          songId,
          'lyrics.fake',
          'lyrics.fake muss ein String (die gefälschte Liedzeile) sein'
        )
      );
    }
  }

  if (Array.isArray(s['supportedModes'])) {
    const hasLyricsMode = (s['supportedModes'] as unknown[]).includes('lyrics');
    const hasLyrics = s['lyrics'] !== null;
    if (hasLyricsMode !== hasLyrics) {
      errors.push(
        err(
          songId,
          'supportedModes',
          hasLyrics
            ? 'supportedModes muss "lyrics" enthalten, wenn lyrics !== null ist'
            : 'supportedModes darf "lyrics" nicht enthalten, wenn lyrics === null ist'
        )
      );
    }
  }

  if (s['coverMode'] !== undefined) {
    const cm = s['coverMode'] as Record<string, unknown>;
    if (!cm || typeof cm !== 'object') {
      errors.push(err(songId, 'coverMode', 'coverMode muss ein Objekt sein'));
    } else {
      if (
        !['original', 'cover', 'sample', 'remix'].includes(
          cm['relationType'] as string
        )
      ) {
        errors.push(
          err(
            songId,
            'coverMode.relationType',
            `Ungültiger Wert: "${cm['relationType']}" (erwartet: original|cover|sample|remix)`
          )
        );
      }
      if (!['low', 'medium', 'high'].includes(cm['confidence'] as string)) {
        errors.push(
          err(
            songId,
            'coverMode.confidence',
            `Ungültiger Wert: "${cm['confidence']}" (erwartet: low|medium|high)`
          )
        );
      }
      if (
        cm['coverYear'] !== undefined &&
        typeof cm['coverYear'] !== 'number'
      ) {
        errors.push(
          err(
            songId,
            'coverMode.coverYear',
            'coverMode.coverYear muss eine Zahl sein'
          )
        );
      }
    }
  }

  if (s['previewTimestamp'] !== undefined) {
    const pt = s['previewTimestamp'] as Record<string, unknown>;
    if (typeof pt['start'] !== 'number' || typeof pt['end'] !== 'number') {
      errors.push(
        err(
          songId,
          'previewTimestamp',
          'previewTimestamp muss start und end als Zahlen (Sekunden) enthalten'
        )
      );
    } else if (pt['start'] >= pt['end']) {
      errors.push(
        err(
          songId,
          'previewTimestamp',
          `previewTimestamp.start (${pt['start']}) muss kleiner als end (${pt['end']}) sein`
        )
      );
    }
  }
}
