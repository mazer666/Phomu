import SwiftUI
import AppKit
import PhomuBridge
import PhomuShell
import PhomuMac

/// The application of the macOS track.
///
/// WHAT: the window of the desktop shell — the lobby and the game, operated
/// with the keyboard.
///
/// WHY the AppKit part: the desktop shell is a keyboard shell. The window
/// takes the key focus, and the menu carries the commands of the journey.
@main
struct PhomuMacApp: App {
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
            .gameKeyboard(controller)
            .frame(minWidth: 480, minHeight: 640)
            .task {
                await loadPacks()
            }
        }
        .defaultSize(width: 720, height: 900)
        .commands {
            CommandGroup(replacing: .newItem) {}
        }
    }

    /// Reads the packs of the catalogue into the lobby.
    private func loadPacks() async {
        guard let catalogue else { return }
        lobby.packs = (try? bridge.cataloguePacks(handle: catalogue)) ?? []
    }
}
