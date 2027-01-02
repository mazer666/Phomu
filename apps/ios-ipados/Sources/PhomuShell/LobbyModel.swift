import Foundation
import PhomuBridge

/// The state of the lobby.
///
/// WHAT: the players, the modes and the packs the party has chosen.
///
/// WHY the lobby is a model of its own: the lobby is the entry point of
/// every session, and the decisions of the lobby belong to the player — not
/// to the base and not to the views.
@MainActor
public final class LobbyModel: ObservableObject {
    /// The names of the players of the party.
    @Published public var playerNames: [String] = []

    /// The modes that are played.
    @Published public var selectedModes: Set<String> = []

    /// The packs that are drawn from.
    @Published public var selectedPacks: Set<String> = []

    /// The packs of the catalogue artefact.
    @Published public var packs: [PhomuPackInfo] = []

    /// The texts of the shell.
    public let strings: Strings

    public init(strings: Strings = Strings()) {
        self.strings = strings
        self.selectedModes = [BridgeVocabulary.modeTimeline]
    }

    /// The players of the party, as the base wants them.
    ///
    /// WHY the pilot: the first player is the pilot of the first round — the
    /// base decides who draws the card.
    public var players: [PhomuPlayer] {
        playerNames.enumerated().map { index, name in
            PhomuPlayer(
                id: "player-\(index + 1)",
                name: name,
                teamId: nil,
                isSpectator: false,
                isPilot: index == 0,
                color: nil,
                avatar: nil
            )
        }
    }

    /// Whether the party may start the game.
    ///
    /// WHY the limits come from the projection: the minimum and the maximum
    /// number of players are constants of the base (`LOBBY-002`, `LOBBY-003`),
    /// and the shell must not define them itself.
    public var canStart: Bool {
        playerNames.count >= GeneratedGameConfig.MIN_PLAYERS
            && playerNames.count <= GeneratedGameConfig.MAX_PLAYERS
            && !selectedModes.isEmpty
            && !selectedPacks.isEmpty
    }

    /// Adds a player.
    public func addPlayer(named name: String) {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, playerNames.count < GeneratedGameConfig.MAX_PLAYERS else { return }
        playerNames.append(trimmed)
    }

    /// Removes a player.
    public func removePlayer(at index: Int) {
        guard playerNames.indices.contains(index) else { return }
        playerNames.remove(at: index)
    }

    /// Turns a mode on or off.
    public func toggle(mode: String) {
        if selectedModes.contains(mode) {
            selectedModes.remove(mode)
        } else {
            selectedModes.insert(mode)
        }
    }

    /// Turns a pack on or off.
    public func toggle(pack: String) {
        if selectedPacks.contains(pack) {
            selectedPacks.remove(pack)
        } else {
            selectedPacks.insert(pack)
        }
    }

    /// The configuration of the session the party starts.
    public func configuration() -> PhomuGameConfig {
        GameConfigFactory.make(
            selectedModes: selectedModes.sorted(),
            selectedPacks: selectedPacks.sorted()
        )
    }
}
