import Foundation
import PhomuBridge

/// The configuration of a session, as the shell sends it to the base.
///
/// WHY the factory exists: the shell must not invent the values of a
/// session. Every number comes from the generated projection of the
/// constants of the base, every identifier comes from the vocabulary of the
/// wire, and every decision the player makes comes from the lobby. The
/// factory is the one place where the three meet.
public enum GameConfigFactory {
    /// The configuration of a session.
    ///
    /// - Parameters:
    ///   - selectedModes: the identifiers of the modes that are played.
    ///   - selectedPacks: the identifiers of the packs that are drawn from.
    ///   - teamMode: how the players are grouped.
    ///   - endingCondition: what ends the game.
    ///   - targetPoints: the score that ends the game.
    ///   - targetRounds: the number of rounds that ends the game.
    ///   - targetTimeMinutes: the number of minutes that ends the game.
    ///   - difficulty: the difficulty the songs have to have.
    ///   - preferredMusicProvider: the provider the players prefer.
    public static func make(
        selectedModes: [String],
        selectedPacks: [String],
        teamMode: String = GeneratedGameConfig.DEFAULT_TEAM_MODE,
        endingCondition: String = BridgeVocabulary.endingConditionPoints,
        targetPoints: Int64 = Int64(GeneratedGameConfig.DEFAULT_TARGET_POINTS),
        targetRounds: Int = GeneratedGameConfig.DEFAULT_ROUNDS_TO_PLAY,
        targetTimeMinutes: Int = GeneratedGameConfig.DEFAULT_TARGET_TIME_MINUTES,
        difficulty: String = BridgeVocabulary.difficultyAll,
        preferredMusicProvider: String = GeneratedGameConfig.DEFAULT_MUSIC_PROVIDER
    ) -> PhomuGameConfig {
        PhomuGameConfig(
            selectedModes: selectedModes,
            selectedPacks: selectedPacks,
            teamMode: teamMode,
            deviceMode: BridgeVocabulary.deviceModePassThePhone,
            endingCondition: endingCondition,
            targetPoints: targetPoints,
            targetRounds: UInt32(targetRounds),
            targetTimeMinutes: UInt32(targetTimeMinutes),
            timeLimitSeconds: nil,
            difficulty: difficulty,
            timelineMaxPoints: UInt32(GeneratedGameConfig.DEFAULT_TIMELINE_MAX_POINTS),
            timeDecayEnabled: GeneratedGameConfig.DEFAULT_TIME_DECAY_ENABLED,
            timeDecayGraceSeconds: UInt32(GeneratedGameConfig.DEFAULT_TIME_DECAY_GRACE_SECONDS),
            timeDecayStepSeconds: UInt32(GeneratedGameConfig.DEFAULT_TIME_DECAY_STEP_SECONDS),
            timeDecayStepPoints: UInt32(GeneratedGameConfig.DEFAULT_TIME_DECAY_STEP_POINTS),
            minPointsPerCorrect: UInt32(GeneratedGameConfig.DEFAULT_MIN_POINTS_PER_CORRECT),
            overrideGovernance: GeneratedGameConfig.DEFAULT_OVERRIDE_GOVERNANCE,
            hintReleasePolicy: GeneratedGameConfig.DEFAULT_HINT_RELEASE_POLICY,
            aiQueueStrategy: GeneratedGameConfig.DEFAULT_AI_QUEUE_STRATEGY,
            chipsEnabled: GeneratedGameConfig.ENABLE_CHIPS_BETTING,
            noCheatMode: GeneratedGameConfig.DEFAULT_NO_CHEAT_MODE,
            onlyQrCompatible: false,
            eliminationRule: BridgeVocabulary.eliminationRuleNone,
            preferredMusicProvider: preferredMusicProvider
        )
    }
}
