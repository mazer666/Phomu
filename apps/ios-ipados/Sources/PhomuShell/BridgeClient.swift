import Foundation
import PhomuBridge

/// The client of the bridge — the only door of the shell to the base.
///
/// WHAT: the calls of the bridge that the shell needs, with the failure of
/// the base translated into the failure of the shell.
///
/// WHY a client and not the generated functions everywhere: the shell must
/// not know how a failure travels. The client turns every failure of the
/// base into a `BridgeFailure` and leaves nothing else to the views.
///
/// WHY there is no logic in the client: the client forwards and translates.
/// Every decision belongs to the base (`SHELL-114`).
public final class BridgeClient {
    public init() {}

    /// Opens the catalogue artefact of the release.
    public func openCatalogue(source: String) throws -> PhomuCatalogHandle {
        try perform { try phomuCatalogOpen(source: source) }
    }

    /// The packs of the catalogue.
    public func cataloguePacks(handle: PhomuCatalogHandle) throws -> [PhomuPackInfo] {
        try perform { try phomuCatalogPacks(handle: handle) }
    }

    /// Creates a session.
    public func newSession(
        config: PhomuGameConfig,
        players: [PhomuPlayer],
        teams: [PhomuTeam],
        catalogue: PhomuCatalogHandle?,
        seed: UInt64,
        nowMilliseconds: UInt64
    ) throws -> PhomuSessionHandle {
        try perform {
            try phomuSessionNew(
                config: config,
                players: players,
                teams: teams,
                catalogue: catalogue,
                seed: seed,
                nowMs: nowMilliseconds
            )
        }
    }

    /// Starts the session and returns the first round.
    public func start(handle: PhomuSessionHandle, nowMilliseconds: UInt64) throws -> PhomuRoundView {
        try perform { try phomuSessionStart(handle: handle, nowMs: nowMilliseconds) }
    }

    /// Draws the next song.
    public func draw(handle: PhomuSessionHandle, source: String) throws -> PhomuRoundView {
        try perform { try phomuSessionDraw(handle: handle, source: source, song: nil) }
    }

    /// Submits the answer of a player.
    public func answer(
        handle: PhomuSessionHandle,
        answer: PhomuAnswer,
        answeredInSeconds: UInt32?
    ) throws -> PhomuScoreSnapshot {
        try perform {
            try phomuSessionAnswer(handle: handle, answer: answer, answeredInSeconds: answeredInSeconds)
        }
    }

    /// Asks the base to lock the answers of the round in.
    public func lockAnswers(handle: PhomuSessionHandle) throws -> PhomuSessionSnapshot {
        try perform { try phomuSessionLockAnswers(handle: handle) }
    }

    /// Reveals the answer of the round.
    public func reveal(handle: PhomuSessionHandle) throws -> PhomuRevealView {
        try perform { try phomuSessionReveal(handle: handle) }
    }

    /// Closes the round without an answer.
    public func timeout(handle: PhomuSessionHandle) throws -> PhomuRevealView {
        try perform { try phomuSessionTimeout(handle: handle) }
    }

    /// Starts the next round.
    public func nextRound(handle: PhomuSessionHandle, nowMilliseconds: UInt64) throws -> PhomuRoundView {
        try perform { try phomuSessionNextRound(handle: handle, nowMs: nowMilliseconds) }
    }

    /// Ends the session.
    public func end(handle: PhomuSessionHandle, winnerId: String?) throws -> PhomuGameOverSnapshot {
        try perform { try phomuSessionEnd(handle: handle, winnerId: winnerId) }
    }

    /// The state of the session.
    public func snapshot(handle: PhomuSessionHandle) throws -> PhomuSessionSnapshot {
        try perform { try phomuSessionSnapshot(handle: handle) }
    }

    /// The context of the round — the years that lie on the timeline.
    public func context(handle: PhomuSessionHandle) throws -> PhomuRoundContext {
        try perform { try phomuSessionContext(handle: handle) }
    }

    /// Runs a call of the bridge and turns a failure of the base into a
    /// failure of the shell.
    private func perform<T>(_ work: () throws -> T) throws -> T {
        do {
            return try work()
        } catch let error as PhomuError {
            throw error.failure
        }
    }
}
