import Foundation
import PhomuBridge

/// The answer of a player, as the shell builds it.
///
/// WHY one type per mode: the six modes have six different answers, and the
/// record of the bridge carries the fields of every mode. The shell builds
/// the record of the mode it is playing.
///
/// EXAMPLE: the Timeline mode sends the slot the player picked — the slot
/// is the index of the position on the timeline.
public enum ModeAnswer: Equatable {
    case timeline(slot: Int)
    case hintMaster(level: Int, knewWhat: String)
    case lyrics(pickedLine: String)
    case vibeCheck(mood: String, cheatUsed: Bool)
    case survivor(guessedOneHit: Bool)
    case coverConfusion(hintsUsed: Int, pickedArtist: String?, selfAssess: Bool?)

    /// The identifier of the mode the answer belongs to.
    public var mode: String {
        switch self {
        case .timeline: return BridgeVocabulary.modeTimeline
        case .hintMaster: return BridgeVocabulary.modeHintMaster
        case .lyrics: return BridgeVocabulary.modeLyrics
        case .vibeCheck: return BridgeVocabulary.modeVibeCheck
        case .survivor: return BridgeVocabulary.modeSurvivor
        case .coverConfusion: return BridgeVocabulary.modeCoverConfusion
        }
    }

    /// The answer as the bridge wants it.
    ///
    /// WHY every field is named: the record of the bridge carries the fields
    /// of every mode, and the base reads the ones the mode needs.
    public func wire() -> PhomuAnswer {
        var answer = PhomuAnswer(
            mode: mode,
            timelineSlot: nil,
            hintLevel: nil,
            knewWhat: nil,
            pickedLine: nil,
            claimed: nil,
            mood: nil,
            cheatUsed: nil,
            guessedOneHit: nil,
            hintsUsed: nil,
            pickedArtist: nil,
            selfAssess: nil,
            guessCover: nil
        )
        switch self {
        case let .timeline(slot):
            answer.timelineSlot = UInt32(slot)
        case let .hintMaster(level, knewWhat):
            answer.hintLevel = UInt32(level)
            answer.knewWhat = knewWhat
        case let .lyrics(pickedLine):
            answer.pickedLine = pickedLine
        case let .vibeCheck(mood, cheatUsed):
            answer.mood = mood
            answer.cheatUsed = cheatUsed
        case let .survivor(guessedOneHit):
            answer.guessedOneHit = guessedOneHit
        case let .coverConfusion(hintsUsed, pickedArtist, selfAssess):
            answer.hintsUsed = UInt32(hintsUsed)
            answer.pickedArtist = pickedArtist
            answer.selfAssess = selfAssess
        }
        return answer
    }
}

/// The answers the shell offers for a round.
///
/// WHY the factory: the shell must not decide *what* the answer of a mode
/// is — the base decides that. The factory only turns the choice of the
/// player into the record of the mode.
public enum ModeAnswers {
    /// The answer of a player who picked the option at an index.
    ///
    /// WHY `nil` for the modes the shell cannot answer: the bridge does not
    /// expose the candidates of the Cover Confusion mode, so the shell has
    /// no choice to turn into an answer. The shell asks for the reveal
    /// instead of inventing an answer.
    public static func answer(mode: String, optionIndex: Int, options: [String]) -> ModeAnswer? {
        switch mode {
        case BridgeVocabulary.modeTimeline:
            return .timeline(slot: optionIndex)
        case BridgeVocabulary.modeHintMaster:
            return .hintMaster(level: optionIndex, knewWhat: "both")
        case BridgeVocabulary.modeLyrics:
            guard options.indices.contains(optionIndex) else { return nil }
            return .lyrics(pickedLine: options[optionIndex])
        case BridgeVocabulary.modeVibeCheck:
            guard options.indices.contains(optionIndex) else { return nil }
            return .vibeCheck(mood: options[optionIndex], cheatUsed: false)
        case BridgeVocabulary.modeSurvivor:
            return .survivor(guessedOneHit: optionIndex == 0)
        default:
            return nil
        }
    }

    /// The number of the slots of the Timeline mode.
    ///
    /// WHY the rule lives here: the slots of the timeline are the years of
    /// the timeline and the positions between them. The count follows from
    /// the years the base sent — the shell does not know the years itself.
    public static func timelineSlotCount(yearCount: Int) -> Int {
        yearCount + 1
    }
}
