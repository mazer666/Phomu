// GENERATED FILE — DO NOT EDIT.
//
// The file is written by apps/ios-ipados/scripts/generate-config-projection.mjs
// out of the constants of the base (core/phomu-config) and out of the
// reference implementation of the web shell (src/config/game-config.ts).
// A hand edit here is overwritten by the next build.
//
// WHY a projection exists: rule K-2 of the build contract says that no
// shell defines a game constant, and rule K-3 allows a shell to hold a
// generated projection of the configuration. This enum is that
// projection.

public enum GeneratedGameConfig {

    // ── The constants of the base (core/phomu-config) ──────────────────
    public static let DEFAULT_WIN_SCORE: Int = 10
    public static let MAX_PLAYERS: Int = 24
    public static let MIN_PLAYERS: Int = 1
    public static let DEFAULT_ROUNDS_TO_PLAY: Int = 10
    public static let MIN_ROUNDS_TO_PLAY: Int = 5
    public static let MAX_ROUNDS_TO_PLAY: Int = 500
    public static let DEFAULT_TARGET_POINTS: Int = 100
    public static let DEFAULT_TARGET_TIME_MINUTES: Int = 60
    public static let DEFAULT_TIMELINE_MAX_POINTS: Int = 5
    public static let DEFAULT_TIME_DECAY_ENABLED: Bool = false
    public static let DEFAULT_TIME_DECAY_GRACE_SECONDS: Int = 5
    public static let DEFAULT_TIME_DECAY_STEP_SECONDS: Int = 5
    public static let DEFAULT_TIME_DECAY_STEP_POINTS: Int = 1
    public static let DEFAULT_MIN_POINTS_PER_CORRECT: Int = 1
    public static let DEFAULT_NO_CHEAT_MODE: Bool = false
    public static let ENABLE_CHIPS_BETTING: Bool = false
    public static let COUNTDOWN_SECONDS: Int = 3
    public static let MEDIA_AUTO_SKIP_COUNTDOWN_SECONDS: Int = 10
    public static let HINT_MASTER_LEVEL_COUNT: Int = 5
    public static let VIBE_CHECK_OPTION_COUNT: Int = 6
    public static let COVER_CONFUSION_CHOICE_COUNT: Int = 3
    public static let TIMELINE_INITIAL_YEARS: Int = 3
    public static let LOBBY_TARGET_POINTS_PRESETS: [Int] = [50, 100, 200, 500]
    public static let LOBBY_ROUNDS_PRESETS: [Int] = [5, 10, 15, 20]
    public static let LOBBY_MINUTES_PRESETS: [Int] = [30, 60, 90, 120, 150, 180, 210, 240]

    // ── The values the base has not ported yet ───────────────────────
    //
    // WHY they are here: the base does not carry these values yet,
    // and the shell must not define a game constant of its own. As soon
    // as the base carries them, they move into the section above and
    // this section disappears.
    public static let DEFAULT_TEAM_MODE: String = "individual"
    public static let DEFAULT_OVERRIDE_GOVERNANCE: String = "host"
    public static let DEFAULT_HINT_RELEASE_POLICY: String = "auto-publish"
    public static let DEFAULT_AI_QUEUE_STRATEGY: String = "queue-retry-pending"
    public static let DEFAULT_MUSIC_PROVIDER: String = "youtube"
}
