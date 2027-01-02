import Foundation
import PhomuBridge

/// The phase of the game as the shell renders it.
///
/// WHY the shell has its own phase: the base names its phases after the
/// rules, the shell names them after the screens. The mapping happens once,
/// in the controller.
public enum GamePhase: String, Equatable, Sendable {
    case idle
    case drawing
    case question
    case scoring
    case reveal
    case finished
}

/// The content of the reveal — the identity of the song and the points of
/// the round.
///
/// WHY a separate type: the identity of the song is the answer of the round.
/// It exists in the state only after the reveal, and the question phase can
/// therefore not show it (`CORE-106`).
public struct RevealContent: Equatable, Sendable {
    public let title: String
    public let artist: String
    public let year: Int
    public let pointsAwarded: Int
    public let isCorrect: Bool

    public init(title: String, artist: String, year: Int, pointsAwarded: Int, isCorrect: Bool) {
        self.title = title
        self.artist = artist
        self.year = year
        self.pointsAwarded = pointsAwarded
        self.isCorrect = isCorrect
    }
}

/// The state the shell renders.
///
/// WHY the state is a value and not a class: the views read the state and
/// never change it. Every change comes from the controller, which asks the
/// base first.
public struct GameUiState: Equatable, Sendable {
    /// The phase of the game.
    public var phase: GamePhase = .idle

    /// The number of the round.
    public var roundNumber: Int = 0

    /// The identifier of the mode of the round.
    public var mode: String = ""

    /// The censored hints of the song.
    public var hints: [String] = []

    /// The options the mode offers.
    public var options: [String] = []

    /// The years that lie on the timeline.
    public var timelineYears: [Int] = []

    /// The points the round can bring.
    public var pointsPossible: Int = 0

    /// Whether the base has locked the answers of the round in.
    public var answersLocked = false

    /// The content of the reveal — `nil` before the reveal.
    public var reveal: RevealContent? = nil

    /// The scores of the players.
    public var players: [PhomuPlayerScore] = []

    /// The scores of the teams.
    public var teams: [PhomuTeamScore] = []

    /// The number of the round that is played.
    public var roundCount: Int = 0

    /// Whether the game is over.
    public var isGameOver = false

    /// The identifier of the winner.
    public var winnerId: String? = nil

    /// The failure of the last call, if it failed.
    public var failure: BridgeFailure? = nil

    /// Every text the question phase shows.
    ///
    /// WHY this exists: the negative assertion of the anti-spoiler rule
    /// (`CORE-106`) reads every text of the question phase and looks for the
    /// identity of the song. The state therefore has to be able to name
    /// every text it shows.
    public var visibleQuestionTexts: [String] {
        hints + options
    }
}
