import SwiftUI

/// The header of the game — the round, the mode and the points.
///
/// WHY the header shows no more: the header is the one screen that is
/// visible on a second screen (the projector surface of `UI-006`). It shows
/// mode, round, phase, score and progress — and never the identity of the
/// song (`CORE-106`).
public struct GameHeaderView: View {
    private let state: GameUiState
    private let strings: Strings
    private let theme: ShellTheme

    public init(state: GameUiState, strings: Strings, theme: ShellTheme) {
        self.state = state
        self.strings = strings
        self.theme = theme
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(strings.text("game.header.round", ["round": String(state.roundNumber)]))
                    .font(.headline)
                Spacer()
                Text(strings.text(BridgeVocabulary.modeLabelKey(state.mode)))
                    .font(.headline)
                    .foregroundStyle(theme.accent)
            }

            HStack {
                Text(strings.plural("common.points", count: state.pointsPossible))
                if !state.timelineYears.isEmpty {
                    Text(timelineLabel)
                }
                Spacer()
                if state.answersLocked {
                    Text(strings.text("game.question.allDoneReveal"))
                        .font(.caption)
                }
            }
            .font(.caption)
            .foregroundStyle(.secondary)
        }
    }

    /// The years that lie on the timeline.
    ///
    /// WHY the years and not the slots: the slots depend on the year of the
    /// song, and the year of the song is the answer of the round.
    private var timelineLabel: String {
        state.timelineYears.map(String.init).joined(separator: " · ")
    }
}
