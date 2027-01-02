import Foundation
import PhomuBridge

/// The failure of the base, as the shell reads it.
///
/// WHAT: the three values the bridge delivers with every failure — the
/// stable numeric code, the key of the message and the context of the
/// failure.
///
/// WHY the shell keeps the key and not the text: the text of a failure
/// belongs to the translation of the product, and the shell resolves the key
/// like every other key (`SHELL-119`).
public struct BridgeFailure: Error, Equatable, Hashable, Sendable {
    /// The stable numeric code of the failure.
    public let code: UInt16

    /// The key of the message of the failure in the translation.
    public let messageKey: String

    /// The values of the placeholders of the message, by name.
    public let context: [String: String]

    public init(code: UInt16, messageKey: String, context: [String: String]) {
        self.code = code
        self.messageKey = messageKey
        self.context = context
    }
}

extension PhomuError {
    /// The failure of the base, read from the error of the bridge.
    ///
    /// WHY one case with many patterns: every failure of the base carries
    /// the same three values. The compiler therefore refuses to build this
    /// file when the base adds a failure that does not carry them — the
    /// shell cannot forget a new failure.
    public var failure: BridgeFailure {
        switch self {
        case let .InvalidConfiguration(code, messageKey, context),
            let .InvalidPlayerCount(code, messageKey, context),
            let .InvalidTeamCount(code, messageKey, context),
            let .UnknownPlayer(code, messageKey, context),
            let .UnknownTeam(code, messageKey, context),
            let .UnknownMode(code, messageKey, context),
            let .InvalidAnswer(code, messageKey, context),
            let .InvalidDifficulty(code, messageKey, context),
            let .EmptySelection(code, messageKey, context),
            let .InvalidDraw(code, messageKey, context),
            let .NotAvailableInPhase(code, messageKey, context),
            let .AnswersNotLocked(code, messageKey, context),
            let .NoSongDrawn(code, messageKey, context),
            let .GameAlreadyOver(code, messageKey, context),
            let .NoActivePlayer(code, messageKey, context),
            let .DuplicateAnswer(code, messageKey, context),
            let .InvalidTransition(code, messageKey, context),
            let .RoundNotComplete(code, messageKey, context),
            let .ModeNotEnabled(code, messageKey, context),
            let .CatalogueEmpty(code, messageKey, context),
            let .SongNotFound(code, messageKey, context),
            let .InvalidSongData(code, messageKey, context),
            let .PackNotFound(code, messageKey, context),
            let .DuplicateSongId(code, messageKey, context),
            let .MediaUnavailable(code, messageKey, context),
            let .MediaBlocked(code, messageKey, context),
            let .MediaFailed(code, messageKey, context),
            let .MediaTimedOut(code, messageKey, context),
            let .MediaProvidersExhausted(code, messageKey, context),
            let .Internal(code, messageKey, context):
            return BridgeFailure(code: code, messageKey: messageKey, context: context)
        }
    }
}
