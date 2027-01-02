import SwiftUI

/// The question of the round.
///
/// WHY the question shows no identity: the title, the artist, the cover and
/// the year of the song are the answer of the round. The question renders
/// the censored hints and the choices the base sent — and nothing else
/// (`CORE-106`).
public struct QuestionView: View {
    private let state: GameUiState
    private let strings: Strings
    private let theme: ShellTheme
    private let onAnswer: (ModeAnswer) -> Void
    private let onReveal: () -> Void

    public init(
        state: GameUiState,
        strings: Strings,
        theme: ShellTheme,
        onAnswer: @escaping (ModeAnswer) -> Void,
        onReveal: @escaping () -> Void
    ) {
        self.state = state
        self.strings = strings
        self.theme = theme
        self.onAnswer = onAnswer
        self.onReveal = onReveal
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            ForEach(Array(state.hints.enumerated()), id: \.offset) { index, hint in
                Text(hint)
                    .font(.body)
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.black.opacity(0.04))
                    .cornerRadius(8)
                    .accessibilityLabel("\(strings.text("game.feedback.hint")) \(index + 1)")
            }

            choices

            Button(strings.text("game.page.revealButton")) {
                onReveal()
            }
            .buttonStyle(.borderedProminent)
            .tint(theme.accent)
        }
    }

    /// The choices of the mode of the round.
    @ViewBuilder
    private var choices: some View {
        switch state.mode {
        case BridgeVocabulary.modeTimeline:
            timelineSlots
        case BridgeVocabulary.modeHintMaster:
            hintLevels
        case BridgeVocabulary.modeSurvivor:
            survivorChoices
        default:
            options
        }
    }

    /// The slots of the Timeline mode.
    private var timelineSlots: some View {
        let count = ModeAnswers.timelineSlotCount(yearCount: state.timelineYears.count)
        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(0..<count, id: \.self) { slot in
                    Button("+ \(slot + 1)") {
                        onAnswer(.timeline(slot: slot))
                    }
                    .buttonStyle(.bordered)
                    .tint(theme.accent)
                    .disabled(state.answersLocked)
                }
            }
        }
    }

    /// The hint levels of the Hint-Master mode.
    private var hintLevels: some View {
        HStack(spacing: 8) {
            ForEach(0..<GeneratedGameConfig.HINT_MASTER_LEVEL_COUNT, id: \.self) { level in
                Button("\(level + 1)") {
                    onAnswer(.hintMaster(level: level, knewWhat: "both"))
                }
                .buttonStyle(.bordered)
                .tint(theme.accent)
                .disabled(state.answersLocked)
            }
        }
    }

    /// The two choices of the Survivor mode.
    private var survivorChoices: some View {
        HStack(spacing: 8) {
            Button(strings.text("common.yes")) {
                onAnswer(.survivor(guessedOneHit: true))
            }
            .buttonStyle(.bordered)
            .tint(theme.accent)
            .disabled(state.answersLocked)

            Button(strings.text("common.no")) {
                onAnswer(.survivor(guessedOneHit: false))
            }
            .buttonStyle(.bordered)
            .tint(theme.accent)
            .disabled(state.answersLocked)
        }
    }

    /// The options the base sent — the Lyrics and the Vibe-Check mode.
    private var options: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(state.options.enumerated()), id: \.offset) { index, option in
                Button {
                    guard let answer = ModeAnswers.answer(
                        mode: state.mode,
                        optionIndex: index,
                        options: state.options
                    ) else { return }
                    onAnswer(answer)
                } label: {
                    Text(option)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.bordered)
                .tint(theme.accent)
                .disabled(state.answersLocked)
            }
        }
    }
}
