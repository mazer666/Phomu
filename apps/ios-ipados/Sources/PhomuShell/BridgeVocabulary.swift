import Foundation

/// The vocabulary of the wire — the identifiers the bridge understands.
///
/// WHY the shell carries the identifiers: they are the spellings of the
/// protocol, not a rule of the game. The base parses them and decides what
/// they mean. The shell only writes them into the fields of the bridge.
///
/// WHY the identifiers are hyphenated: the bridge parses them with
/// `GameMode::from_str`, which knows exactly these spellings.
public enum BridgeVocabulary {
    // ── The modes of the game ──────────────────────────────────────────────

    public static let modeTimeline = "timeline"
    public static let modeHintMaster = "hint-master"
    public static let modeLyrics = "lyrics"
    public static let modeVibeCheck = "vibe-check"
    public static let modeSurvivor = "survivor"
    public static let modeCoverConfusion = "cover-confusion"

    /// The modes a session can play.
    public static let playableModes = [
        modeTimeline,
        modeHintMaster,
        modeLyrics,
        modeVibeCheck,
        modeSurvivor,
        modeCoverConfusion
    ]

    // ── The team modes ─────────────────────────────────────────────────────

    public static let teamModeIndividual = "individual"
    public static let teamModeFixed = "fixed"
    public static let teamModeShifting = "shifting"

    public static let allTeamModes = [teamModeIndividual, teamModeFixed, teamModeShifting]

    // ── The device modes ───────────────────────────────────────────────────

    public static let deviceModePassThePhone = "pass-the-phone"

    // ── The ending conditions ──────────────────────────────────────────────

    public static let endingConditionPoints = "points"
    public static let endingConditionRounds = "rounds"
    public static let endingConditionTime = "time"

    // ── The difficulties ───────────────────────────────────────────────────

    public static let difficultyAll = "all"
    public static let difficultyEasy = "easy"
    public static let difficultyMedium = "medium"
    public static let difficultyHard = "hard"

    public static let allDifficulties = [difficultyAll, difficultyEasy, difficultyMedium, difficultyHard]

    // ── The governance and the policies ────────────────────────────────────

    public static let overrideGovernanceHost = "host"
    public static let hintReleasePolicyAutoPublish = "auto-publish"
    public static let aiQueueStrategyQueueRetry = "queue-retry-pending"
    public static let eliminationRuleNone = "none"

    /// The key of the label of a mode in the translation.
    ///
    /// WHY the conversion: the modes are hyphenated on the wire and
    /// camel-cased in the key space of the product (`hint-master` becomes
    /// `game.header.modeLabel.hintMaster`).
    public static func modeLabelKey(_ mode: String) -> String {
        let camelCase = mode.split(separator: "-").enumerated().map { index, part in
            index == 0 ? String(part) : part.prefix(1).uppercased() + part.dropFirst()
        }.joined()
        return "game.header.modeLabel.\(camelCase)"
    }
}
