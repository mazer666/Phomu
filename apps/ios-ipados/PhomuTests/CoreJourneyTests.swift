import Foundation
import Testing
import PhomuBridge
@testable import PhomuShell

/// The core journey of the Apple shell — lobby, round, reveal, next round.
///
/// WHY the test runs against the real bridge: the journey of the shell is
/// only proven when the base really answers. A fake bridge would prove that
/// the shell calls a bridge — not that the game works.
@Suite("The core journey of the Apple shell")
@MainActor
struct CoreJourneyTests {

    /// The journey of one round, from the lobby to the next round.
    @Test("completes one round")
    func completesOneRound() throws {
        let fixture = try FixtureCatalogue.writeToTemporaryFile()
        defer { try? FileManager.default.removeItem(at: fixture) }

        let bridge = BridgeClient()
        let catalogue = try CatalogueLoader.open(bridge: bridge, url: fixture)

        let lobby = LobbyModel()
        lobby.addPlayer(named: "Alex")
        lobby.selectedPacks = [FixtureCatalogue.packId]

        let controller = GameController(bridge: bridge, now: { 1_000 }, seed: { 42 })

        // ── The lobby starts the session ─────────────────────────────────
        let startFailure = controller.start(
            config: lobby.configuration(),
            players: lobby.players,
            catalogue: catalogue
        )
        #expect(startFailure == nil)
        #expect(controller.state.phase == .drawing)

        // ── The round asks the question ──────────────────────────────────
        #expect(controller.draw() == nil)
        #expect(controller.state.phase == .question)
        #expect(controller.state.roundNumber == 1)
        #expect(controller.state.mode == BridgeVocabulary.modeTimeline)
        #expect(!controller.state.hints.isEmpty)

        // ── The question carries no solution (CORE-106) ──────────────────
        for text in controller.state.visibleQuestionTexts {
            #expect(!text.contains(FixtureCatalogue.firstTitle))
            #expect(!text.contains(FixtureCatalogue.secondTitle))
            #expect(!text.contains(FixtureCatalogue.artist))
        }

        // ── The answer of the player ─────────────────────────────────────
        #expect(controller.answer(ModeAnswer.timeline(slot: 0).wire()) == nil)
        #expect(controller.state.answersLocked)

        // ── The reveal shows the identity ─────────────────────────────────
        #expect(controller.reveal() == nil)
        #expect(controller.state.phase == .reveal)
        #expect(controller.state.reveal != nil)
        #expect(FixtureCatalogue.titles.contains(controller.state.reveal?.title ?? ""))

        // ── The next round begins ─────────────────────────────────────────
        #expect(controller.nextRound() == nil)
        #expect(controller.state.phase == .drawing)
        #expect(controller.state.roundNumber == 2)
    }

    /// The question of a round carries no year of the song.
    ///
    /// WHY the year is checked separately: the years of the timeline are
    /// public — they are shown to every player. The year of the *song* is
    /// the answer of the round and must not be shown before the reveal.
    @Test("the question carries no year of the song")
    func theQuestionCarriesNoYearOfTheSong() throws {
        let fixture = try FixtureCatalogue.writeToTemporaryFile()
        defer { try? FileManager.default.removeItem(at: fixture) }

        let bridge = BridgeClient()
        let catalogue = try CatalogueLoader.open(bridge: bridge, url: fixture)

        let lobby = LobbyModel()
        lobby.addPlayer(named: "Alex")
        lobby.selectedPacks = [FixtureCatalogue.packId]

        let controller = GameController(bridge: bridge, now: { 1_000 }, seed: { 42 })
        #expect(controller.start(config: lobby.configuration(), players: lobby.players, catalogue: catalogue) == nil)
        #expect(controller.draw() == nil)

        let timelineYears = controller.state.timelineYears.map(String.init)
        for text in controller.state.visibleQuestionTexts {
            for year in [FixtureCatalogue.firstYear, FixtureCatalogue.secondYear] {
                if timelineYears.contains(String(year)) { continue }
                #expect(!text.contains(String(year)))
            }
        }
    }
}

/// The catalogue artefact the test plays with.
///
/// WHY a fixture and not the catalogue of the repository: the test has to
/// run without the toolchain of the base, and the songs of the fixture are
/// known — so the test can name what must not leak before the reveal.
enum FixtureCatalogue {
    static let packId = "fixture-pack"
    static let firstTitle = "Fixture Song One"
    static let secondTitle = "Fixture Song Two"
    static let artist = "The Fixture Band"
    static let firstYear = 1974
    static let secondYear = 1986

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
              "year": \(firstYear),
              "country": "DE",
              "genre": "Pop",
              "difficulty": "easy",
              "mood": ["Party"],
              "hints": [
                "Der Song entstand in einer Probe im Frühling.",
                "Die Band übte damals in einem Keller."
              ],
              "lyrics": { "real": ["Fixture line one"], "fake": "Fabricated line" },
              "supportedModes": ["timeline", "hint-master", "lyrics", "vibe-check", "survivor", "cover-confusion"],
              "isQRCompatible": false,
              "packs": ["\(packId)"]
            },
            {
              "id": "fixture-song-two",
              "title": "\(secondTitle)",
              "artist": "\(artist)",
              "year": \(secondYear),
              "country": "DE",
              "genre": "Pop",
              "difficulty": "medium",
              "mood": ["Party"],
              "hints": [
                "Der Song entstand in einer Probe im Herbst.",
                "Die Band übte damals in einem Hinterhof."
              ],
              "lyrics": { "real": ["Fixture line two"], "fake": "Fabricated line" },
              "supportedModes": ["timeline", "hint-master", "lyrics", "vibe-check", "survivor", "cover-confusion"],
              "isQRCompatible": false,
              "packs": ["\(packId)"]
            }
          ],
          "packs": {
            "\(packId)": { "pack": "Fixture Pack", "songCount": 2 }
          }
        }
        """
    }

    /// Writes the artefact into a temporary file and returns its place.
    static func writeToTemporaryFile() throws -> URL {
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("phomu-fixture-catalogue.json")
        try document.write(to: url, atomically: true, encoding: .utf8)
        return url
    }
}
