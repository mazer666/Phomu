import Foundation
import Testing
import PhomuBridge
@testable import PhomuShell
@testable import PhomuMac

/// The core journey of the desktop shell — with the keyboard alone.
///
/// WHY the keyboard alone: the desktop shell is operated with a keyboard.
/// A journey that needs the mouse is not a desktop journey.
@Suite("The core journey of the macOS shell")
@MainActor
struct MacJourneyTests {

    /// The journey of one round, pressed with the keys alone.
    @Test("completes one round with the keyboard")
    func completesOneRoundWithTheKeyboard() throws {
        let fixture = try MacFixtureCatalogue.writeToTemporaryFile()
        defer { try? FileManager.default.removeItem(at: fixture) }

        let bridge = BridgeClient()
        let catalogue = try CatalogueLoader.open(bridge: bridge, url: fixture)

        let lobby = LobbyModel()
        lobby.addPlayer(named: "Alex")
        lobby.selectedPacks = [MacFixtureCatalogue.packId]

        let controller = GameController(bridge: bridge, now: { 1_000 }, seed: { 42 })
        #expect(controller.start(config: lobby.configuration(), players: lobby.players, catalogue: catalogue) == nil)
        #expect(controller.state.phase == .drawing)

        // ── The card is drawn with the key ────────────────────────────────
        #expect(GameKeyboard.handle(.draw, controller: controller))
        #expect(controller.state.phase == .question)

        // ── The question carries no solution (CORE-106) ──────────────────
        for text in controller.state.visibleQuestionTexts {
            #expect(!text.contains(MacFixtureCatalogue.firstTitle))
            #expect(!text.contains(MacFixtureCatalogue.secondTitle))
            #expect(!text.contains(MacFixtureCatalogue.artist))
        }

        // ── The answer is given with the key ─────────────────────────────
        #expect(GameKeyboard.handle(.answer(0), controller: controller))
        #expect(controller.state.answersLocked)

        // ── The answer of the round is revealed with the key ─────────────
        #expect(GameKeyboard.handle(.reveal, controller: controller))
        #expect(controller.state.phase == .reveal)
        #expect(controller.state.reveal != nil)
        #expect(MacFixtureCatalogue.titles.contains(controller.state.reveal?.title ?? ""))

        // ── The next round begins with the key ───────────────────────────
        #expect(GameKeyboard.handle(.nextRound, controller: controller))
        #expect(controller.state.phase == .drawing)
        #expect(controller.state.roundNumber == 2)
    }

    /// Every action of the journey has a key.
    @Test("every action of the journey has a key")
    func everyActionOfTheJourneyHasAKey() {
        let keys = GameKeyboard.keys
        #expect(keys.contains(.draw))
        #expect(keys.contains(.reveal))
        #expect(keys.contains(.nextRound))
        #expect(keys.contains(.answer(0)))

        // WHY the distinctness: two actions with the same key would make one
        // of them unreachable.
        #expect(Set(keys.map(\.keyEquivalent)).count == keys.count)
    }
}

/// The catalogue artefact the desktop test plays with.
enum MacFixtureCatalogue {
    static let packId = "fixture-pack"
    static let firstTitle = "Fixture Song One"
    static let secondTitle = "Fixture Song Two"
    static let artist = "The Fixture Band"

    static var titles: [String] { [firstTitle, secondTitle] }

    /// The artefact of the fixture.
    static var document: String {
        """
        {
          "songs": [
            {
              "id": "fixture-song-one",
              "title": "\(firstTitle)",
              "artist": "\(artist)",
              "year": 1974,
              "country": "DE",
              "genre": "Pop",
              "difficulty": "easy",
              "hints": ["Der Song entstand in einer Probe im Frühling."],
              "lyrics": { "real": ["Fixture line one"], "fake": "Fabricated line" },
              "supportedModes": ["timeline", "hint-master", "lyrics", "vibe-check", "survivor", "cover-confusion"],
              "isQRCompatible": false,
              "packs": ["\(packId)"]
            },
            {
              "id": "fixture-song-two",
              "title": "\(secondTitle)",
              "artist": "\(artist)",
              "year": 1986,
              "country": "DE",
              "genre": "Pop",
              "difficulty": "medium",
              "hints": ["Der Song entstand in einer Probe im Herbst."],
              "lyrics": { "real": ["Fixture line two"], "fake": "Fabricated line" },
              "supportedModes": ["timeline", "hint-master", "lyrics", "vibe-check", "survivor", "cover-confusion"],
              "isQRCompatible": false,
              "packs": ["\(packId)"]
            }
          ],
          "packs": { "\(packId)": { "pack": "Fixture Pack", "songCount": 2 } }
        }
        """
    }

    /// Writes the artefact into a temporary file and returns its place.
    static func writeToTemporaryFile() throws -> URL {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("phomu-mac-fixture-catalogue.json")
        try document.write(to: url, atomically: true, encoding: .utf8)
        return url
    }
}
