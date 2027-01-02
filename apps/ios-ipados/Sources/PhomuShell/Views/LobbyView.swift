import SwiftUI

/// The lobby of the shell — the entry point of every session.
///
/// WHY the texts come from the translation: the shell shows no text of its
/// own (`SHELL-110`).
public struct LobbyView: View {
    @ObservedObject private var model: LobbyModel
    private let theme: ShellTheme
    private let onStart: () -> Void
    private let onCancel: (() -> Void)?

    @State private var playerName: String = ""

    public init(
        model: LobbyModel,
        theme: ShellTheme,
        onStart: @escaping () -> Void,
        onCancel: (() -> Void)? = nil
    ) {
        self.model = model
        self.theme = theme
        self.onStart = onStart
        self.onCancel = onCancel
    }

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                title
                players
                modes
                packs
                actions
            }
            .padding(24)
        }
        .background(Color.black.opacity(0.04))
    }

    private var title: some View {
        Text(model.strings.text("lobby.title"))
            .font(.largeTitle.bold())
            .foregroundStyle(theme.accent)
    }

    private var players: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(model.strings.text("lobby.step1.title"))
                .font(.title2.bold())
            Text(model.strings.text("lobby.step1.description"))
                .font(.callout)
                .foregroundStyle(.secondary)

            HStack {
                TextField(model.strings.text("lobby.step1.namePlaceholder"), text: $playerName)
                    .textFieldStyle(.roundedBorder)
                    .onSubmit(addPlayer)
                Button(model.strings.text("lobby.step1.addPlayerTooltip")) {
                    addPlayer()
                }
                .buttonStyle(.borderedProminent)
                .tint(theme.accent)
            }

            ForEach(Array(model.playerNames.enumerated()), id: \.offset) { index, name in
                HStack {
                    Text(name)
                    Spacer()
                    if index == 0 {
                        Text(model.strings.text("lobby.player.pilot"))
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Button(model.strings.text("common.delete")) {
                        model.removePlayer(at: index)
                    }
                }
            }
        }
    }

    private var modes: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(model.strings.text("lobby.step2.title"))
                .font(.title2.bold())
            Text(model.strings.text("lobby.step2.description"))
                .font(.callout)
                .foregroundStyle(.secondary)
            Text(model.strings.text("lobby.modes.label"))
                .font(.headline)

            ForEach(BridgeVocabulary.playableModes, id: \.self) { mode in
                Toggle(isOn: Binding(
                    get: { model.selectedModes.contains(mode) },
                    set: { _ in model.toggle(mode: mode) }
                )) {
                    Text(model.strings.text("lobby.mode.\(camelCase(mode))Title"))
                }
            }
        }
    }

    private var packs: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(model.strings.text("lobby.step3.title"))
                .font(.title2.bold())
            Text(model.strings.text("lobby.step3.description"))
                .font(.callout)
                .foregroundStyle(.secondary)
            Text(model.strings.text("lobby.packs.label"))
                .font(.headline)

            ForEach(model.packs, id: \.id) { pack in
                Toggle(isOn: Binding(
                    get: { model.selectedPacks.contains(pack.id) },
                    set: { _ in model.toggle(pack: pack.id) }
                )) {
                    Text(pack.name)
                }
            }
        }
    }

    private var actions: some View {
        VStack(spacing: 12) {
            Button(model.strings.text("lobby.startNow")) {
                onStart()
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
            .tint(theme.accent)
            .disabled(!model.canStart)

            if let onCancel {
                Button(model.strings.text("common.cancel")) {
                    onCancel()
                }
            }
        }
    }

    private func addPlayer() {
        model.addPlayer(named: playerName)
        playerName = ""
    }

    /// The name of a mode in the key space of the product.
    private func camelCase(_ mode: String) -> String {
        mode.split(separator: "-").enumerated().map { index, part in
            index == 0 ? String(part) : part.prefix(1).uppercased() + part.dropFirst()
        }.joined()
    }
}
