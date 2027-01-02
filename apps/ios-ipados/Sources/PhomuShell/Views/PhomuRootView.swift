import SwiftUI
import PhomuBridge

/// The root of the shell — the lobby and the game.
///
/// WHY the root owns the switch: the shell has two states — the lobby and
/// the running game. The switch between them is a view decision, the
/// decisions of the game are decisions of the base.
public struct PhomuRootView: View {
    @ObservedObject private var controller: GameController
    @ObservedObject private var lobby: LobbyModel
    private let strings: Strings
    private let theme: ShellTheme
    private let catalogue: PhomuCatalogHandle?

    public init(
        controller: GameController,
        lobby: LobbyModel,
        strings: Strings,
        theme: ShellTheme,
        catalogue: PhomuCatalogHandle?
    ) {
        self.controller = controller
        self.lobby = lobby
        self.strings = strings
        self.theme = theme
        self.catalogue = catalogue
    }

    public var body: some View {
        Group {
            switch controller.state.phase {
            case .idle:
                lobbyView
            case .finished:
                GameOverView(
                    state: controller.state,
                    strings: strings,
                    theme: theme,
                    onPlayAgain: { controller.leave() },
                    onNewLobby: { controller.leave() }
                )
            default:
                gameView
            }
        }
    }

    private var lobbyView: some View {
        LobbyView(model: lobby, theme: theme, onStart: start)
    }

    private var gameView: some View {
        VStack(alignment: .leading, spacing: 16) {
            GameHeaderView(state: controller.state, strings: strings, theme: theme)

            if let failure = controller.state.failure {
                Text(strings.text(failure.messageKey))
                    .font(.callout)
                    .foregroundStyle(.red)
            }

            switch controller.state.phase {
            case .drawing:
                Button(strings.text("game.page.drawButton")) {
                    controller.draw()
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)
                .tint(theme.accent)

            case .question:
                QuestionView(
                    state: controller.state,
                    strings: strings,
                    theme: theme,
                    onAnswer: { answer in controller.answer(answer.wire()) },
                    onReveal: { controller.reveal() }
                )

            case .reveal:
                RevealView(
                    state: controller.state,
                    strings: strings,
                    theme: theme,
                    onNextRound: { controller.nextRound() }
                )

            case .scoring:
                StandingsView(state: controller.state, strings: strings, theme: theme)

            case .idle, .finished:
                EmptyView()
            }
        }
        .padding(24)
    }

    /// Starts the session the party chose.
    private func start() {
        controller.start(
            config: lobby.configuration(),
            players: lobby.players,
            catalogue: catalogue
        )
    }
}
