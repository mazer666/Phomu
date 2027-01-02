import SwiftUI
import PhomuBridge
import PhomuShell

/// The application of the iOS and iPadOS track.
///
/// WHAT: the window of the shell — the lobby and the game, in one
/// application for the phone and for the tablet.
///
/// WHY the catalogue is opened once: the artefact of the release is the
/// catalogue of every session, and a fresh installation has to reach the
/// lobby without a network (`SHELL-116`).
@main
struct PhomuAppleApp: App {
    private let bridge = BridgeClient()

    @StateObject private var controller = GameController()
    @StateObject private var lobby = LobbyModel()
    @State private var strings = Strings()
    @State private var catalogue: PhomuCatalogHandle?

    init() {
        let handle = try? CatalogueLoader.open(bridge: bridge, bundle: .main)
        _catalogue = State(initialValue: handle)
    }

    public var body: some Scene {
        WindowGroup {
            PhomuRootView(
                controller: controller,
                lobby: lobby,
                strings: strings,
                theme: ShellThemes.fallback,
                catalogue: catalogue
            )
            .task {
                await loadPacks()
            }
        }
    }

    /// Reads the packs of the catalogue into the lobby.
    private func loadPacks() async {
        guard let catalogue else { return }
        lobby.packs = (try? bridge.cataloguePacks(handle: catalogue)) ?? []
    }
}
