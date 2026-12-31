/**
 * CLI runner & terminal formatting for song data validation
 */

import type { PackValidationResult } from '@/utils/validate-song-data';

/**
 * Prints the validation result to the console in colour.
 * Called directly when validate-song-data is started as a script.
 */
export function printValidationResult(result: PackValidationResult): void {
  const RESET = '\x1b[0m';
  const RED = '\x1b[31m';
  const YELLOW = '\x1b[33m';
  const GREEN = '\x1b[32m';
  const BOLD = '\x1b[1m';
  const DIM = '\x1b[2m';

  console.log(`\n${BOLD}🎵 Phomu Song-Validierung${RESET}`);
  console.log(`${DIM}File: ${result.pack}${RESET}`);
  console.log('─'.repeat(60));

  // Summary
  console.log(`\n📊 Zusammenfassung:`);
  console.log(`   Gesamt:       ${result.totalSongs} Songs`);
  console.log(
    `   Gültig:       ${GREEN}${result.validSongs}${RESET} / ${result.totalSongs}`
  );
  console.log(
    `   Vollständig:  ${result.completeSongs === result.totalSongs ? GREEN : YELLOW}${result.completeSongs}${RESET} / ${result.totalSongs}`
  );

  if (result.allErrors.length > 0) {
    console.log(`   Fehler:       ${RED}${result.allErrors.length}${RESET}`);
  }
  if (result.allWarnings.length > 0) {
    console.log(
      `   Warnungen:    ${YELLOW}${result.allWarnings.length}${RESET}`
    );
  }

  // Detailed output per song (only if there are problems)
  const problemSongs = result.results.filter(
    (r) => !r.isValid || !r.isComplete
  );

  if (problemSongs.length > 0) {
    console.log(`\n${BOLD}Details (Songs mit Problemen):${RESET}`);

    for (const song of problemSongs) {
      const statusIcon = !song.isValid
        ? `${RED}✗${RESET}`
        : `${YELLOW}⚠${RESET}`;
      console.log(
        `\n  ${statusIcon} ${BOLD}${song.title}${RESET} – ${song.artist} (${song.songId})`
      );

      for (const e of song.errors) {
        console.log(`     ${RED}FEHLER${RESET} [${e.field}]: ${e.message}`);
      }
      for (const w of song.warnings) {
        console.log(`     ${YELLOW}WARN ${RESET} [${w.field}]: ${w.message}`);
      }
    }
  }

  // Final message
  console.log('\n' + '─'.repeat(60));
  if (result.allErrors.length === 0) {
    console.log(`${GREEN}✓ Alle Songs sind gültig!${RESET}`);
    if (result.allWarnings.length > 0) {
      console.log(
        `${YELLOW}⚠ ${result.allWarnings.length} Warnung(en) – Songs sind spielbar, aber unvollständig.${RESET}`
      );
    }
  } else {
    console.log(
      `${RED}✗ ${result.allErrors.length} Fehler gefunden – bitte beheben!${RESET}`
    );
  }
  console.log('');
}

/**
 * CLI entry point for `npm run validate-songs`.
 * Reads the target pack JSON file, validates it, and exits with 1 on errors.
 */
export async function runValidateSongCli(
  validatePackFn: (packData: unknown) => PackValidationResult
): Promise<void> {
  const fs = await import('fs');
  const path = await import('path');

  // Default pack file or the one given as an argument
  const targetFile = process.argv[2] ?? 'src/data/songs/A1.json';
  const absolutePath = path.resolve(process.cwd(), targetFile);

  console.log(`Lese Datei: ${absolutePath}`);

  let rawData: unknown;
  try {
    const content = fs.readFileSync(absolutePath, 'utf-8');
    rawData = JSON.parse(content);
  } catch (e) {
    console.error(`\n❌ Fehler beim Lesen/Parsen der Datei: ${absolutePath}`);
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }

  const result = validatePackFn(rawData);
  printValidationResult(result);

  // Exit code 1 when errors are present (for CI/CD)
  if (result.allErrors.length > 0) {
    process.exit(1);
  }
}
