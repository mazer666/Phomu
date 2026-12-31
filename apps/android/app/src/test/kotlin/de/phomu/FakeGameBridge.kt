package de.phomu

import de.phomu.bridge.GameBridge
import org.phomu.bridge.PhomuAnswer
import org.phomu.bridge.PhomuCapabilities
import org.phomu.bridge.PhomuCatalogEntry
import org.phomu.bridge.PhomuException
import org.phomu.bridge.PhomuCatalogHandle
import org.phomu.bridge.PhomuGameConfig
import org.phomu.bridge.PhomuGameOverSnapshot
import org.phomu.bridge.PhomuMediaCandidate
import org.phomu.bridge.PhomuMediaOutcomeDecision
import org.phomu.bridge.PhomuMediaPlan
import org.phomu.bridge.PhomuPackInfo
import org.phomu.bridge.PhomuPlayer
import org.phomu.bridge.PhomuPlayerScore
import org.phomu.bridge.PhomuQrIntent
import org.phomu.bridge.PhomuRevealView
import org.phomu.bridge.PhomuRoundContext
import org.phomu.bridge.PhomuRoundView
import org.phomu.bridge.PhomuScoreSnapshot
import org.phomu.bridge.PhomuSessionHandle
import org.phomu.bridge.PhomuSessionSnapshot
import org.phomu.bridge.PhomuSongIdentity
import org.phomu.bridge.PhomuSongSummary
import org.phomu.bridge.PhomuTeam
import org.phomu.bridge.PhomuTeamScore

/**
 * The bridge of the base, as a test double.
 *
 * WHAT: a bridge that answers with fixed values and records the commands it
 * received.
 *
 * WHY the tests need it: the rules of the game live in the base, and the
 * tests of the shell must not need the native library to prove that the
 * shell draws what the base reports. The test of the *real* library is
 * [BridgeRoundTripTest].
 */
class FakeGameBridge : GameBridge {

    /** The commands the bridge received, in the order they arrived. */
    val commands: MutableList<String> = mutableListOf()

    /** The version the fake bridge reports. */
    var version: String = "1.5.0"

    /** The ABI versions the fake bridge reports. */
    var abiVersionsResult: List<String> = listOf("1.5.0")

    /** Whether the fake bridge accepts the bracket of the shell. */
    var accepts: Boolean = true

    /** The failure the fake bridge raises, if there is one. */
    var failure: PhomuException? = null

    /** The failure raised by [openCatalogue], if any. */
    var openCatalogueFailure: PhomuException? = null

    /** The failure raised by [catalogueBrowse], if any. */
    var catalogueBrowseFailure: PhomuException? = null

    /** The browse entries returned by [catalogueBrowse]. */
    var catalogEntries: List<PhomuCatalogEntry> = listOf(
        PhomuCatalogEntry(
            id = "song-one",
            title = "Song One",
            artist = "Artist One",
            year = 1985,
            genre = "Pop",
            difficulty = "easy",
            packs = listOf("pack-one"),
            supportedModes = listOf("timeline"),
            isQrCompatible = true,
            hasLyrics = false,
        ),
    )

    /** The media plan returned by [mediaPlan]. */
    var mediaPlanResult: PhomuMediaPlan = PhomuMediaPlan(
        candidates = listOf(
            PhomuMediaCandidate(
                source = "spotify-preview",
                kind = "preview-audio",
                location = "https://example.invalid/preview.mp3",
            ),
        ),
        startSeconds = 0u,
        endSeconds = 30u,
    )

    /** Decisions returned sequentially by [reportMediaOutcome]; defaults to [PhomuMediaOutcomeDecision.Played]. */
    val mediaOutcomeDecisions: MutableList<PhomuMediaOutcomeDecision> = mutableListOf()

    /** The failure the fake bridge raises from [mediaPlan], if there is one. */
    var mediaPlanFailure: PhomuException? = null

    /** The failure the fake bridge raises from [snapshot], if there is one. */
    var snapshotFailure: PhomuException? = null

    /** The serialized session state returned by [toState]. */
    var serializedState: String = """{"version":1}"""

    /** The failure raised by [fromState], if any. */
    var fromStateFailure: PhomuException? = null

    /** The intent returned by [qrParseIntent]. */
    var qrIntentResult: PhomuQrIntent = PhomuQrIntent.Pack("pack-one")

    /** The failure raised by [qrParseIntent], if any. */
    var qrIntentFailure: PhomuException? = null

    /** The years of the timeline of the round. */
    var timelineYears: List<Int> = listOf(1970, 1980)

    /** The snapshot the fake bridge returns. */
    var snapshot: PhomuSessionSnapshot = PhomuSessionSnapshot(
        phase = "question",
        roundNumber = 1u,
        currentMode = "timeline",
        pointsPossible = 5u,
        roundCount = 1u,
        players = listOf(
            PhomuPlayerScore(
                id = "player-1",
                name = "Alex",
                score = 3L,
                teamId = null,
                isEliminated = false,
                isSpectator = false,
            ),
        ),
        teamScores = emptyList<PhomuTeamScore>(),
        isGameOver = false,
        winnerId = null,
    )

    /** The view the fake bridge returns for the question phase. */
    var questionView: PhomuRoundView.Question = PhomuRoundView.Question(
        roundNumber = 1u,
        mode = "timeline",
        hints = listOf("[XXX] sang in the eighties"),
        options = emptyList(),
        context = PhomuRoundContext(
            timelineYears = listOf(1970, 1980),
            genre = "Rock",
            pack = null,
        ),
        pointsPossible = 5u,
        answersLocked = false,
    )

    /** The view the fake bridge returns for [nextRound]. */
    var nextRoundView: PhomuRoundView = PhomuRoundView.Drawing(
        roundNumber = 2u,
        mode = "lyrics",
        autoDraw = false,
    )

    override fun abiVersion(): String {
        commands.add("abiVersion")
        return version
    }

    override fun abiAccepts(
        minimum: Triple<Int, Int, Int>,
        maximum: Triple<Int, Int, Int>,
    ): Boolean {
        commands.add("abiAccepts")
        return accepts
    }

    override fun abiVersions(): List<String> {
        commands.add("abiVersions")
        return abiVersionsResult
    }

    override fun capabilities(shell: PhomuCapabilities): PhomuCapabilities {
        commands.add("capabilities")
        return shell
    }

    override fun openCatalogue(source: String): PhomuCatalogHandle {
        commands.add("openCatalogue")
        openCatalogueFailure?.let { throw it }
        return PhomuCatalogHandle(id = 1u)
    }

    override fun cataloguePacks(handle: PhomuCatalogHandle): List<PhomuPackInfo> {
        commands.add("cataloguePacks")
        return listOf(
            PhomuPackInfo(
                id = "pack-one",
                name = "Pack One",
                taglineKey = "packs.packOne.tagline",
                songCount = 12u,
            ),
        )
    }

    override fun catalogueSongs(
        handle: PhomuCatalogHandle,
        packs: List<String>,
    ): List<PhomuSongSummary> {
        commands.add("catalogueSongs")
        return listOf(
            PhomuSongSummary(
                id = "song-one",
                difficulty = "easy",
                packs = listOf("pack-one"),
                supportedModes = listOf("timeline"),
                isQrCompatible = true,
                hasLyrics = false,
            ),
        )
    }

    override fun catalogueBrowse(
        handle: PhomuCatalogHandle,
        packs: List<String>,
    ): List<PhomuCatalogEntry> {
        commands.add("catalogueBrowse")
        catalogueBrowseFailure?.let { throw it }
        return if (packs.isEmpty()) {
            catalogEntries
        } else {
            catalogEntries.filter { entry -> entry.packs.any { it in packs } }
        }
    }

    override fun newSession(
        config: PhomuGameConfig,
        players: List<PhomuPlayer>,
        teams: List<PhomuTeam>,
        catalogue: PhomuCatalogHandle?,
        seed: Long,
        nowMs: Long,
    ): PhomuSessionHandle {
        commands.add("newSession")
        failure?.let { throw it }
        return PhomuSessionHandle(id = 7u)
    }

    override fun snapshot(handle: PhomuSessionHandle): PhomuSessionSnapshot {
        commands.add("snapshot")
        snapshotFailure?.let { throw it }
        return snapshot
    }

    override fun start(handle: PhomuSessionHandle, nowMs: Long): PhomuRoundView {
        commands.add("start")
        return PhomuRoundView.Drawing(
            roundNumber = 1u,
            mode = "timeline",
            autoDraw = false,
        )
    }

    override fun draw(
        handle: PhomuSessionHandle,
        source: String,
        song: String?,
    ): PhomuRoundView {
        commands.add("draw:$source")
        return questionView
    }

    override fun answer(
        handle: PhomuSessionHandle,
        answer: PhomuAnswer,
        answeredInSeconds: Int?,
    ): PhomuScoreSnapshot {
        commands.add("answer:${answer.mode}")
        if (answer.mode == "timeline") {
            timelineYears = (timelineYears + 1985).distinct().sorted()
        }
        return PhomuScoreSnapshot(
            roundNumber = 1u,
            mode = answer.mode,
            answers = emptyList(),
            players = listOf(
                PhomuPlayerScore(
                    id = "player-1",
                    name = "Alex",
                    score = 5L,
                    teamId = null,
                    isEliminated = false,
                    isSpectator = false,
                ),
            ),
        )
    }

    override fun reveal(handle: PhomuSessionHandle): PhomuRevealView {
        commands.add("reveal")
        return PhomuRevealView(
            roundNumber = 1u,
            mode = "timeline",
            title = "The Answer",
            artist = "The Artist",
            year = 1985,
            isCorrect = true,
            pointsAwarded = 5u,
        )
    }

    override fun nextRound(handle: PhomuSessionHandle, nowMs: Long): PhomuRoundView {
        commands.add("nextRound")
        return nextRoundView
    }

    override fun end(handle: PhomuSessionHandle, winnerId: String?): PhomuGameOverSnapshot {
        commands.add("end")
        return PhomuGameOverSnapshot(
            winnerId = winnerId,
            roundCount = 1u,
            players = emptyList(),
            teamScores = emptyList(),
        )
    }

    override fun mediaPlan(handle: PhomuSessionHandle): PhomuMediaPlan {
        commands.add("mediaPlan")
        mediaPlanFailure?.let { throw it }
        return mediaPlanResult
    }

    override fun reportMediaOutcome(
        handle: PhomuSessionHandle,
        candidateIndex: Int,
        outcome: String,
    ): PhomuMediaOutcomeDecision {
        commands.add("reportMediaOutcome:$candidateIndex:$outcome")
        return if (mediaOutcomeDecisions.isNotEmpty()) {
            mediaOutcomeDecisions.removeAt(0)
        } else {
            PhomuMediaOutcomeDecision.Played
        }
    }

    override fun lockAnswers(handle: PhomuSessionHandle): PhomuSessionSnapshot {
        commands.add("lockAnswers")
        return snapshot
    }

    override fun timeout(handle: PhomuSessionHandle): PhomuRevealView {
        commands.add("timeout")
        return PhomuRevealView(
            roundNumber = 1u,
            mode = "timeline",
            title = "The Answer",
            artist = "The Artist",
            year = 1985,
            isCorrect = false,
            pointsAwarded = 0u,
        )
    }

    override fun advancePhase(handle: PhomuSessionHandle, phase: String): PhomuSessionSnapshot {
        commands.add("advancePhase:$phase")
        return snapshot
    }

    override fun answerRaw(
        handle: PhomuSessionHandle,
        playerId: String,
        answer: String,
        isCorrect: Boolean,
        pointsAwarded: Long,
        answeredInSeconds: Int?,
    ): PhomuSessionSnapshot {
        commands.add("answerRaw:$answer")
        return snapshot
    }

    override fun awardPoints(
        handle: PhomuSessionHandle,
        entityId: String,
        points: Long,
    ): PhomuSessionSnapshot {
        commands.add("awardPoints:$entityId")
        return snapshot
    }

    override fun initTimeline(handle: PhomuSessionHandle, years: List<Int>): List<Int> {
        commands.add("initTimeline")
        timelineYears = years
        return years
    }

    override fun addTimelineYear(handle: PhomuSessionHandle, year: Int): List<Int> {
        commands.add("addTimelineYear:$year")
        timelineYears = (timelineYears + year).sorted()
        return timelineYears
    }

    override fun removeTimelineYear(handle: PhomuSessionHandle, year: Int): List<Int> {
        commands.add("removeTimelineYear:$year")
        timelineYears = timelineYears.filterNot { it == year }
        return timelineYears
    }

    override fun context(handle: PhomuSessionHandle): PhomuRoundContext =
        PhomuRoundContext(
            timelineYears = timelineYears,
            genre = "Pop",
            pack = null,
        )

    override fun decadeHint(handle: PhomuSessionHandle): Int? {
        commands.add("decadeHint")
        return 1980
    }

    override fun vibeOptionsWithCheat(handle: PhomuSessionHandle): List<String> {
        commands.add("vibeOptionsWithCheat")
        return listOf("Chill", "Epic")
    }

    override fun cheat(handle: PhomuSessionHandle, cheat: String): Long {
        commands.add("cheat:$cheat")
        return -2L
    }

    override fun disclose(handle: PhomuSessionHandle): PhomuSongIdentity {
        commands.add("disclose")
        return PhomuSongIdentity(title = "The Answer", artist = "The Artist", year = 1985)
    }

    override fun skipBrokenSong(handle: PhomuSessionHandle): PhomuRoundView {
        commands.add("skipBrokenSong")
        return questionView
    }

    override fun assignPlayerToTeam(
        handle: PhomuSessionHandle,
        playerId: String,
        teamId: String?,
    ): PhomuSessionSnapshot {
        commands.add("assignPlayerToTeam:$playerId")
        return snapshot
    }

    override fun removeTeam(handle: PhomuSessionHandle, teamId: String): PhomuSessionSnapshot {
        commands.add("removeTeam:$teamId")
        return snapshot
    }

    override fun resetScores(handle: PhomuSessionHandle): PhomuSessionSnapshot {
        commands.add("resetScores")
        return snapshot
    }

    override fun setConfig(
        handle: PhomuSessionHandle,
        config: PhomuGameConfig,
    ): PhomuSessionSnapshot {
        commands.add("setConfig")
        return snapshot
    }

    override fun restoreRngState(handle: PhomuSessionHandle, state: Long): PhomuSessionSnapshot {
        commands.add("restoreRngState")
        return snapshot
    }

    override fun messageKey(event: String): String {
        commands.add("messageKey")
        return "game.feedback.$event"
    }

    override fun toState(handle: PhomuSessionHandle): String {
        commands.add("toState")
        return serializedState
    }

    override fun fromState(stateJson: String, catalogue: PhomuCatalogHandle?): PhomuSessionHandle {
        commands.add("fromState")
        fromStateFailure?.let { throw it }
        return PhomuSessionHandle(id = 7u)
    }

    override fun qrParseIntent(raw: String, catalogue: PhomuCatalogHandle?): PhomuQrIntent {
        commands.add("qrParseIntent")
        qrIntentFailure?.let { throw it }
        return qrIntentResult
    }

    override fun drawById(handle: PhomuSessionHandle, songId: String): PhomuRoundView {
        commands.add("drawById:$songId")
        return questionView
    }
}
