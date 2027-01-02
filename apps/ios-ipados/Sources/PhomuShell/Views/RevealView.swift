import SwiftUI

/// The reveal of the round — the identity of the song and the points.
///
/// WHY the identity appears here and nowhere else: the reveal is the moment
/// the base discloses the answer of the round (`CORE-106`).
public struct RevealView: View {
    private let state: GameUiState
    private let strings: Strings
    private let theme: ShellTheme
    private let onNextRound: () -> Void

    public init(
        state: GameUiState,
        strings: Strings,
        theme: ShellTheme,
        onNextRound: @escaping () -> Void
    ) {
        self.state = state
        self.strings = strings
        self.theme = theme
        self.onNextRound = onNextRound
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            if let reveal = state.reveal {
                Text(reveal.title)
                    .font(.largeTitle.bold())
                Text(reveal.artist)
                    .font(.title3)
                Text(String(reveal.year))
                    .font(.title2)
                    .foregroundStyle(.secondary)

                Text(strings.plural("game.reveal.pointsAwarded", count: reveal.pointsAwarded))
                    .font(.headline)
                    .foregroundStyle(theme.accent)

                Text(reveal.isCorrect
                     ? strings.text("game.reveal.fullHit")
                     : strings.text("game.reveal.noHit"))
                    .font(.callout)
            }

            Button(strings.text("common.next")) {
                onNextRound()
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .tint(theme.accent)
        }
    }
}

/// The standings of the party.
///
/// WHY the standings are a screen of their own: the scoreboard is what the
/// players want to see between the rounds, and it is the screen that the
/// projector surface mirrors.
public struct StandingsView: View {
    private let state: GameUiState
    private let strings: Strings
    private let theme: ShellTheme

    public init(state: GameUiState, strings: Strings, theme: ShellTheme) {
        self.state = state
        self.strings = strings
        self.theme = theme
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(strings.text("game.scoreboard.title"))
                .font(.title2.bold())

            ForEach(state.players.sorted { $0.score > $1.score }, id: \.id) { player in
                HStack {
                    Text(player.name)
                    Spacer()
                    Text("\(player.score)")
                        .font(.headline.monospacedDigit())
                        .foregroundStyle(theme.accent)
                }
            }
        }
    }
}
