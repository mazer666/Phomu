import Foundation
import PhomuBridge

/// The controller of the game — the only writer of the state of the shell.
///
/// WHAT: it forwards the action of the player to the base, reads the answer
/// of the base and publishes it as the state the views render.
///
/// WHY the controller holds no rule: it decides nothing. Which song is
/// drawn, which points are awarded and whether the round is over are
/// decisions of the base (`SHELL-114`).
///
/// WHY every call returns a failure instead of throwing: the shell shows the
/// failure of the base in the screen, it does not crash.
@MainActor
public final class GameController: ObservableObject {
    /// The state the views render.
    @Published public private(set) var state = GameUiState()

    private let bridge: BridgeClient
    private let now: () -> UInt64
    private let seed: () -> UInt64
    private var handle: PhomuSessionHandle?

    public init(
        bridge: BridgeClient = BridgeClient(),
        now: @escaping () -> UInt64 = { UInt64(Date().timeIntervalSince1970 * 1000) },
        seed: @escaping () -> UInt64 = { UInt64.random(in: UInt64.min...UInt64.max) }
    ) {
        self.bridge = bridge
        self.now = now
        self.seed = seed
    }

    /// Creates the session and starts the game.
    @discardableResult
    public func start(
        config: PhomuGameConfig,
        players: [PhomuPlayer],
        teams: [PhomuTeam] = [],
        catalogue: PhomuCatalogHandle? = nil
    ) -> BridgeFailure? {
        run {
            let session = try bridge.newSession(
                config: config,
                players: players,
                teams: teams,
                catalogue: catalogue,
                seed: seed(),
                nowMilliseconds: now()
            )
            handle = session
            publish(try bridge.start(handle: session, nowMilliseconds: now()))
        }
    }

    /// Draws the next song.
    @discardableResult
    public func draw(source: String = DrawSources.random) -> BridgeFailure? {
        run {
            publish(try bridge.draw(handle: requireHandle(), source: source))
        }
    }

    /// Submits the answer of a player and asks the base to lock the answers
    /// in.
    @discardableResult
    public func answer(_ answer: PhomuAnswer, answeredInSeconds: UInt32? = nil) -> BridgeFailure? {
        run {
            let session = requireHandle()
            _ = try bridge.answer(handle: session, answer: answer, answeredInSeconds: answeredInSeconds)

            // WHY the lock is asked for: the base refuses the reveal of a
            // round whose answers are not locked in. The shell asks — and the
            // base decides whether it may: a round with more than one
            // player is only locked when every answer is in. A refusal is
            // therefore the state of the round and not a failure.
            let locked = (try? bridge.lockAnswers(handle: session)) != nil
            let snapshot = try? bridge.snapshot(handle: session)
            state.answersLocked = locked
            if let snapshot {
                state.players = snapshot.players
                state.teams = snapshot.teamScores
                state.roundCount = Int(snapshot.roundCount)
            }
        }
    }

    /// Reveals the answer of the round.
    @discardableResult
    public func reveal() -> BridgeFailure? {
        run {
            let session = requireHandle()
            // WHY the lock before the reveal: the base refuses the reveal of
            // a round whose answers are not locked in.
            _ = try bridge.lockAnswers(handle: session)
            let reveal = try bridge.reveal(handle: session)
            let years: [Int] = (try? bridge.context(handle: session))?.timelineYears.map { Int($0) } ?? state.timelineYears
            publishReveal(reveal, years: years)
        }
    }

    /// Closes the round without an answer.
    @discardableResult
    public func timeout() -> BridgeFailure? {
        run {
            let reveal = try bridge.timeout(handle: requireHandle())
            publishReveal(reveal, years: state.timelineYears)
        }
    }

    /// Starts the next round.
    @discardableResult
    public func nextRound() -> BridgeFailure? {
        run {
            publish(try bridge.nextRound(handle: requireHandle(), nowMilliseconds: now()))
        }
    }

    /// Ends the game.
    @discardableResult
    public func end(winnerId: String? = nil) -> BridgeFailure? {
        run {
            let over = try bridge.end(handle: requireHandle(), winnerId: winnerId ?? state.winnerId)
            state.phase = .finished
            state.isGameOver = true
            state.winnerId = over.winnerId
            state.players = over.players
            state.teams = over.teamScores
        }
    }

    /// Leaves the game and returns to the lobby.
    public func leave() {
        handle = nil
        state = GameUiState()
    }

    /// The handle of the session, if a session is running.
    public var sessionHandle: PhomuSessionHandle? { handle }

    /// Publishes the round the base returned.
    private func publish(_ view: PhomuRoundView) {
        switch view {
        case let .drawing(roundNumber, mode, _):
            state.phase = .drawing
            state.roundNumber = Int(roundNumber)
            state.mode = mode
            state.hints = []
            state.options = []
            state.timelineYears = []
            state.pointsPossible = 0
            state.answersLocked = false
            state.reveal = nil

        case let .question(roundNumber, mode, hints, options, context, pointsPossible, answersLocked):
            state.phase = .question
            state.roundNumber = Int(roundNumber)
            state.mode = mode
            state.hints = hints
            state.options = options
            // WHY the years come from the base: the base owns the timeline
            // of the round. The shell receives the years that lie on it —
            // and nothing about the slots, because the slots depend on the
            // year of the song, and the year of the song is the answer.
            state.timelineYears = context.timelineYears.map(Int.init)
            state.pointsPossible = Int(pointsPossible)
            state.answersLocked = answersLocked
            state.reveal = nil

        case let .scoring(roundNumber, mode, winnerId):
            state.phase = .scoring
            state.roundNumber = Int(roundNumber)
            state.mode = mode
            state.isGameOver = true
            state.winnerId = winnerId ?? state.winnerId
            refreshScores()
        }
    }

    /// Publishes the reveal the base returned.
    private func publishReveal(_ reveal: PhomuRevealView, years: [Int]) {
        state.phase = .reveal
        state.timelineYears = years.map { Int($0) }
        state.reveal = RevealContent(
            title: reveal.title,
            artist: reveal.artist,
            year: Int(reveal.year),
            pointsAwarded: Int(reveal.pointsAwarded),
            isCorrect: reveal.isCorrect
        )
        refreshScores()
    }

    /// Reads the scores from the base.
    private func refreshScores() {
        guard let session = handle, let snapshot = try? bridge.snapshot(handle: session) else { return }
        state.players = snapshot.players
        state.teams = snapshot.teamScores
        state.roundCount = Int(snapshot.roundCount)
    }

    /// Runs a call of the bridge and stores a failure in the state.
    private func run(_ work: () throws -> Void) -> BridgeFailure? {
        do {
            try work()
            state.failure = nil
            return nil
        } catch let failure as BridgeFailure {
            state.failure = failure
            return failure
        } catch {
            state.failure = nil
            return nil
        }
    }

    /// The handle of the session — the shell cannot work without one.
    private func requireHandle() -> PhomuSessionHandle {
        guard let handle else {
            preconditionFailure("the shell called the base without a session")
        }
        return handle
    }
}

/// The sources a card can be drawn from — the vocabulary of the wire.
public enum DrawSources {
    public static let random = "random"
    public static let byId = "by-id"
}
