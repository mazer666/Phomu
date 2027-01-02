import SwiftUI

/// The screen after the last round — the winner and the standings.
///
/// WHY the screen exists: the party wants to know who won and where the
/// others stand. Both come from the base.
public struct GameOverView: View {
    private let state: GameUiState
    private let strings: Strings
    private let theme: ShellTheme
    private let onPlayAgain: () -> Void
    private let onNewLobby: () -> Void

    public init(
        state: GameUiState,
        strings: Strings,
        theme: ShellTheme,
        onPlayAgain: @escaping () -> Void,
        onNewLobby: @escaping () -> Void
    ) {
        self.state = state
        self.strings = strings
        self.theme = theme
        self.onPlayAgain = onPlayAgain
        self.onNewLobby = onNewLobby
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let winner = winner {
                Text(strings.text("gameover.winner", ["winner": winner]))
                    .font(.largeTitle.bold())
                    .foregroundStyle(theme.accent)
            }

            Text(strings.text("gameover.standings"))
                .font(.title2.bold())

            ForEach(state.players.sorted { $0.score > $1.score }, id: \.id) { player in
                HStack {
                    Text(player.name)
                    Spacer()
                    Text("\(player.score)")
                        .font(.headline.monospacedDigit())
                }
            }

            Button(strings.text("gameover.playAgain")) {
                onPlayAgain()
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .tint(theme.accent)

            Button(strings.text("gameover.newLobby")) {
                onNewLobby()
            }
        }
        .padding(24)
    }

    /// The name of the winner, if the base named one.
    private var winner: String? {
        guard let winnerId = state.winnerId else { return nil }
        return state.players.first { $0.id == winnerId }?.name
    }
}
