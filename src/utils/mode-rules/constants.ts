/**
 * Mode rule constants — point values, cheat penalties, and thresholds.
 *
 * Extracted from `src/utils/mode-rules.ts` and re-exported there so all
 * callers keep their existing import path.
 */

/** Points for a correctly identified fake lyric line (Lyrics Labyrinth). */
export const LYRICS_POINTS = 4;

/** Points for the Lyrics Labyrinth bonus round (no lyrics in the catalogue). */
export const LYRICS_BONUS_POINTS = 2;

/** Points for a correct Survivor answer. */
export const SURVIVOR_POINTS = 3;

/** Points for a correct Vibe-Check answer, and the reduced amount after the cheat. */
export const VIBE_CHECK_POINTS = 2;
export const VIBE_CHECK_POINTS_CHEATED = 1;

/** Points for the Cover Confusion variation "cover or original?". */
export const COVER_CONFUSION_VARIATION_POINTS = 3;

/** Cover Confusion points by the number of hints used (index = hints used). */
export const COVER_CONFUSION_POINTS_BY_HINTS = [5, 4, 3, 2] as const;

/** Penalty for the timeline decade hint (cheat). */
export const CHEAT_PENALTY_TIMELINE_DECADE = -2;

/** Penalty for the timeline joker (cheat). */
export const CHEAT_PENALTY_TIMELINE_JOKER = -1;

/** Penalty for the Hint-Master music cheat. */
export const CHEAT_PENALTY_HINT_MASTER_MUSIC = -2;

/** Penalty for the Survivor cheat (artist revealed early). */
export const CHEAT_PENALTY_SURVIVOR = -1;

/** From this number of years on the timeline the player may remove one. */
export const TIMELINE_REMOVAL_THRESHOLD = 10;
