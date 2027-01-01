package de.phomu

import de.phomu.bridge.BridgeVocabulary
import de.phomu.bridge.GameBridge
import de.phomu.config.GameConfigFactory
import de.phomu.game.GameController
import de.phomu.game.GamePhase
import de.phomu.game.ModeAnswerInput
import de.phomu.game.SessionPersistence
import de.phomu.game.modeId
import de.phomu.game.toWire
import de.phomu.ui.navigation.shouldFetchMediaPlan
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.phomu.bridge.PhomuException
import org.phomu.bridge.PhomuMediaOutcomeDecision
import org.phomu.bridge.PhomuPlayerScore
import org.phomu.bridge.PhomuRoundView
import org.phomu.bridge.PhomuSessionHandle
import org.phomu.bridge.PhomuSessionSnapshot

/**
 * The journey of a round, as the shell plays it.
 *
 * WHAT: the test of the core journey of the shell — the lobby, the draw, the
 * question, the answer, the reveal and the next round.
 *
 * WHY the test uses the double and not the native library: the test proves
 * that the shell *sequences* the commands of the base correctly. The test of
 * the real library is [BridgeRoundTripTest].
 */
class RoundJourneyTest {

    /** The bridge of the test. */
    private val bridge = FakeGameBridge()

    /** The controller of the test. */
    private val controller = GameController(
        bridge = bridge,
        now = { 1_000L },
        seed = { 42L },
    )

    /**
     * A round runs from the draw to the reveal.
     */
    @Test
    fun completes_one_round() {
        val config = GameConfigFactory.create(
            selectedModes = listOf("timeline"),
            selectedPacks = listOf("pack-one"),
        )
        val failure = controller.start(
            config = config,
            players = listOf(
                org.phomu.bridge.PhomuPlayer(
                    id = "player-1",
                    name = "Alex",
                    teamId = null,
                    isSpectator = false,
                    isPilot = true,
                    color = null,
                    avatar = null,
                ),
            ),
            teams = emptyList(),
            catalogue = null,
        )

        assertNull("the session was created without a failure", failure)
        assertEquals(GamePhase.Drawing, controller.state.value.phase)

        assertNull(controller.draw())
        assertEquals(GamePhase.Question, controller.state.value.phase)
        assertEquals(1, controller.state.value.roundNumber)
        assertEquals("timeline", controller.state.value.mode)

        val input = ModeAnswerInput.Timeline(slot = 0)
        assertNull(controller.answer(input.toWire(input.modeId), null))
        assertTrue(controller.state.value.answersLocked)

        assertNull(controller.reveal())
        assertEquals(GamePhase.Reveal, controller.state.value.phase)
        assertNotNull(controller.state.value.reveal)
        assertEquals("The Answer", controller.state.value.reveal?.title)

        assertNull(controller.nextRound())
        assertEquals(GamePhase.Drawing, controller.state.value.phase)
        assertEquals(2, controller.state.value.roundNumber)
    }

    /**
     * The base locks the answers in — the shell does not decide that.
     *
     * WHY the test exists: the base refuses the reveal of a round whose
     * answers are not locked in. The shell therefore has to ask the base to
     * lock them in — a shell that only remembers that the answers are locked
     * in lets the base refuse the reveal, and the round can never end.
     */
    @Test
    fun the_base_locks_the_answers_in() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        controller.draw()
        val input = ModeAnswerInput.Timeline(slot = 0)
        controller.answer(input.toWire(input.modeId), null)
        controller.reveal()

        assertTrue(
            "the shell asked the base to lock the answers in",
            bridge.commands.contains("lockAnswers"),
        )
    }

    /**
     * The year of a correct answer joins the timeline of the round.
     *
     * WHY the test exists: the base decides what happens with the timeline,
     * and the shell carries the decision out. A shell that keeps its own
     * timeline lets the two drift apart — and the base refuses the next
     * answer when they differ.
     */
    @Test
    fun the_year_of_a_correct_answer_joins_the_timeline() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        controller.draw()
        val input = ModeAnswerInput.Timeline(slot = 0)
        controller.answer(input.toWire(input.modeId), null)
        controller.reveal()

        assertFalse(
            "the shell does not redundantly add the timeline year",
            bridge.commands.any { it.startsWith("addTimelineYear:") },
        )
        assertTrue(
            "the timeline of the shell carries the year",
            controller.state.value.timelineYears.contains(1985),
        )
    }

    /**
     * A round that nobody answered has to be closable.
     *
     * WHY the test exists: without the timeout the shell stops at the second
     * round — the base refuses every command of a round whose answers are
     * not locked in.
     */
    @Test
    fun a_round_without_an_answer_can_be_closed() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        controller.draw()

        assertNull(controller.timeout())
        assertEquals(GamePhase.Reveal, controller.state.value.phase)
        assertNotNull(controller.state.value.reveal)
    }

    /**
     * The question phase carries no identity of the song.
     *
     * WHY the test exists: the anti-spoiler guarantee is structural — the
     * state of the shell in the question phase has no field that could carry
     * the title, the artist or the year of the song
     * (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule C-1).
     */
    @Test
    fun the_question_phase_carries_no_solution() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        controller.draw()

        val state = controller.state.value
        assertEquals(GamePhase.Question, state.phase)
        assertNull("the question phase has no solution", state.reveal)
        val rendered = state.toString()
        assertFalse("the title is not in the state", rendered.contains("The Answer"))
        assertFalse("the artist is not in the state", rendered.contains("The Artist"))
    }

    /**
     * The shell asks the base for the source of a draw.
     *
     * WHY the test exists: the card source is switched off in this milestone
     * because the bridge exports no entry point for the intent of a card. The
     * shell therefore never asks for it — it asks the base for a random
     * draw, and the base decides which song that is.
     */
    @Test
    fun the_shell_never_asks_for_the_card_source() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        controller.draw()

        assertTrue(bridge.commands.contains("draw:random"))
        assertFalse(bridge.commands.any { command -> command.startsWith("draw:qr") })
    }

    /**
     * Media plans are only fetched in [GamePhase.Question] — never in
     * [GamePhase.Drawing] before a song has been drawn.
     */
    @Test
    fun media_plan_is_only_fetched_in_question_phase() {
        assertFalse(shouldFetchMediaPlan(GamePhase.Idle))
        assertFalse(shouldFetchMediaPlan(GamePhase.Drawing))
        assertTrue(shouldFetchMediaPlan(GamePhase.Question))
        assertFalse(shouldFetchMediaPlan(GamePhase.Reveal))
        assertFalse(shouldFetchMediaPlan(GamePhase.Scoring))
        assertFalse(shouldFetchMediaPlan(GamePhase.Finished))
    }

    /**
     * Calling [GameController.mediaPlan] when the base throws `NoSongDrawn`
     * returns `null` cleanly instead of crashing.
     */
    @Test
    fun media_plan_returns_null_when_no_song_drawn() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        bridge.mediaPlanFailure = PhomuException.NoSongDrawn(
            code = 1103.toUShort(),
            messageKey = "errors.noSongDrawn",
            context = emptyMap(),
        )

        assertNull(controller.mediaPlan())
    }

    /**
     * Submitting an answer preserves the full player list from the session
     * snapshot instead of overwriting it with the 1-element score snapshot.
     */
    @Test
    fun answer_preserves_full_player_list_from_snapshot() {
        bridge.snapshot = PhomuSessionSnapshot(
            phase = "question",
            roundNumber = 1u,
            currentMode = "timeline",
            pointsPossible = 5u,
            roundCount = 1u,
            players = listOf(
                PhomuPlayerScore(
                    id = "player-1",
                    name = "Alex",
                    score = 5L,
                    teamId = null,
                    isEliminated = false,
                    isSpectator = false,
                ),
                PhomuPlayerScore(
                    id = "player-2",
                    name = "Sam",
                    score = 2L,
                    teamId = null,
                    isEliminated = false,
                    isSpectator = false,
                ),
            ),
            teamScores = emptyList(),
            isGameOver = false,
            winnerId = null,
        )

        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        controller.draw()
        val input = ModeAnswerInput.Timeline(slot = 0)
        assertNull(controller.answer(input.toWire(input.modeId), null))

        val players = controller.state.value.players
        assertEquals(2, players.size)
        assertEquals(listOf("Alex", "Sam"), players.map { it.name })
    }

    /**
     * Receiving [PhomuRoundView.Scoring] marks the game as over and refreshes
     * the final scores from the session snapshot.
     */
    @Test
    fun scoring_phase_marks_game_over_and_refreshes_scores() {
        bridge.snapshot = PhomuSessionSnapshot(
            phase = "scoring",
            roundNumber = 2u,
            currentMode = "timeline",
            pointsPossible = 0u,
            roundCount = 2u,
            players = listOf(
                PhomuPlayerScore(
                    id = "player-1",
                    name = "Alex",
                    score = 10L,
                    teamId = null,
                    isEliminated = false,
                    isSpectator = false,
                ),
            ),
            teamScores = emptyList(),
            isGameOver = true,
            winnerId = "player-1",
        )
        bridge.nextRoundView = PhomuRoundView.Scoring(
            roundNumber = 2u,
            mode = "timeline",
            winnerId = "player-1",
        )

        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        assertNull(controller.nextRound())

        val state = controller.state.value
        assertEquals(GamePhase.Scoring, state.phase)
        assertTrue(state.isGameOver)
        assertEquals("player-1", state.winnerId)
        assertEquals(10L, state.players.first().score)
    }

    /**
     * Calling [GameController.refreshScores] surfaces bridge exceptions as a
     * [de.phomu.bridge.BridgeFailure] instead of crashing.
     */
    @Test
    fun refresh_scores_surfaces_bridge_failure_cleanly() {
        controller.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        bridge.snapshotFailure = PhomuException.Internal(
            code = 1500.toUShort(),
            messageKey = "errors.internal",
            context = emptyMap(),
        )

        val failure = controller.refreshScores()
        assertNotNull(failure)
        assertEquals("errors.internal", controller.state.value.failure?.messageKey)
    }

    /**
     * A persisted session can be restored into a fresh [GameController].
     */
    @OptIn(ExperimentalCoroutinesApi::class)
    @Test
    fun restore_loads_persisted_session_and_publishes_phase() = runTest {
        val persistence = InMemorySessionPersistence()
        val dispatcher = UnconfinedTestDispatcher(testScheduler)
        val firstController = GameController(
            bridge = bridge,
            now = { 1_000L },
            seed = { 42L },
            persistence = persistence,
            persistenceScope = kotlinx.coroutines.CoroutineScope(dispatcher),
        )
        firstController.start(
            config = GameConfigFactory.create(listOf("timeline"), listOf("pack-one")),
            players = emptyList(),
            teams = emptyList(),
            catalogue = null,
        )
        assertNotNull("session state was persisted", persistence.load())
        assertTrue(bridge.commands.contains("toState"))

        val secondController = GameController(
            bridge = bridge,
            now = { 1_000L },
            seed = { 42L },
            persistence = persistence,
            persistenceScope = kotlinx.coroutines.CoroutineScope(dispatcher),
        )
        assertTrue("restore succeeds", secondController.restore(null))
        assertEquals(GamePhase.Drawing, secondController.state.value.phase)
        assertTrue(bridge.commands.contains("fromState"))
    }

    /**
     * Corrupted persisted state is cleared and [GameController.restore] returns false.
     */
    @Test
    fun restore_clears_corrupted_state_and_returns_false() = runTest {
        val persistence = InMemorySessionPersistence(initial = "corrupted-json")
        bridge.fromStateFailure = PhomuException.Internal(
            code = 1500.toUShort(),
            messageKey = "errors.internal",
            context = emptyMap(),
        )
        val restoringController = GameController(
            bridge = bridge,
            persistence = persistence,
        )

        assertFalse("restore fails on corrupted state", restoringController.restore(null))
        assertNull("corrupted state is cleared", persistence.load())
    }

    @Test
    fun drawById_opens_question_phase_for_specific_song() {
        controller.start(GameConfigFactory.create(listOf("timeline"), listOf("pack-one")), emptyList(), emptyList(), null)
        assertNull(controller.drawById("song-one"))
        assertEquals(GamePhase.Question, controller.state.value.phase)
        assertTrue(bridge.commands.contains("drawById:song-one"))
    }

    @Test
    fun addTimelineYear_and_removeTimelineYear_update_state_timeline() {
        controller.start(GameConfigFactory.create(listOf("timeline"), listOf("pack-one")), emptyList(), emptyList(), null)
        assertNull(controller.addTimelineYear(1995))
        assertTrue(bridge.commands.contains("addTimelineYear:1995"))
        assertEquals(listOf(1970, 1980, 1995), controller.state.value.timelineYears)

        assertNull(controller.removeTimelineYear(1980))
        assertTrue(bridge.commands.contains("removeTimelineYear:1980"))
        assertEquals(listOf(1970, 1995), controller.state.value.timelineYears)
    }

    @Test
    fun useCheat_and_decadeHint_forward_to_bridge_when_started() {
        assertNull(controller.decadeHint())
        controller.start(GameConfigFactory.create(listOf("timeline"), listOf("pack-one")), emptyList(), emptyList(), null)
        assertNull(controller.useCheat("decade-hint"))
        assertTrue(bridge.commands.contains("cheat:decade-hint"))
        assertEquals(1980, controller.decadeHint())
        assertTrue(bridge.commands.contains("decadeHint"))
    }

    @Test
    fun end_transitions_to_finished_and_clearPersistedSession_wipes_storage() = runTest {
        val persistence = InMemorySessionPersistence(initial = """{"version":1}""")
        val managed = GameController(bridge = bridge, now = { 1_000L }, seed = { 42L }, persistence = persistence)
        managed.start(GameConfigFactory.create(listOf("timeline"), listOf("pack-one")), emptyList(), emptyList(), null)

        assertNull(managed.end())
        assertTrue(bridge.commands.contains("end"))
        assertEquals(GamePhase.Finished, managed.state.value.phase)
        assertTrue(managed.state.value.isGameOver)

        managed.clearPersistedSession()
        assertNull(persistence.load())
    }

    /**
     * A write that is still in flight must not overwrite a cleared session.
     *
     * WHY the test exists: the write of the session state runs in the
     * background. A clear that ran while a write was in flight used to lose
     * the race — the write landed after the clear and the deleted session
     * came back.
     */
    @OptIn(ExperimentalCoroutinesApi::class)
    @Test
    fun an_in_flight_write_does_not_overwrite_a_cleared_session() = runTest {
        val persistence = InMemorySessionPersistence()
        val gate = CompletableDeferred<Unit>()
        persistence.saveGate = gate
        val managed = GameController(
            bridge = bridge,
            now = { 1_000L },
            seed = { 42L },
            persistence = persistence,
            persistenceScope = kotlinx.coroutines.CoroutineScope(UnconfinedTestDispatcher(testScheduler)),
        )

        managed.start(GameConfigFactory.create(listOf("timeline"), listOf("pack-one")), emptyList(), emptyList(), null)
        persistence.saveStarted.await()
        assertTrue("the write of the session state is in flight", persistence.saveStarted.isCompleted)

        managed.clearPersistedSession()
        assertNull("the cleared session stays cleared", persistence.load())

        // WHY the release: the write that was in flight is stopped by the
        // clear. Releasing it afterwards must not bring the session back.
        gate.complete(Unit)
        assertNull("the stopped write does not bring the session back", persistence.load())
    }

    @Test
    fun commands_requiring_session_throw_IllegalStateException_before_start() {
        assertThrows(IllegalStateException::class.java) { controller.draw() }
        assertThrows(IllegalStateException::class.java) { controller.drawById("song-one") }
        assertThrows(IllegalStateException::class.java) { controller.end() }
    }

    @Test
    fun reportMediaOutcome_handles_null_handle_and_PhomuException() {
        assertNull(controller.reportMediaOutcome(0, BridgeVocabulary.MEDIA_OUTCOME_UNAVAILABLE))
        assertFalse(bridge.commands.any { it.startsWith("reportMediaOutcome:") })

        val failingBridge = object : GameBridge by bridge {
            override fun reportMediaOutcome(
                handle: PhomuSessionHandle,
                candidateIndex: Int,
                outcome: String,
            ): PhomuMediaOutcomeDecision {
                throw PhomuException.MediaFailed(
                    code = 1303.toUShort(),
                    messageKey = "errors.mediaFailed",
                    context = emptyMap(),
                )
            }
        }
        val failingController = GameController(bridge = failingBridge, now = { 1_000L }, seed = { 42L })
        failingController.start(GameConfigFactory.create(listOf("timeline"), listOf("pack-one")), emptyList(), emptyList(), null)

        assertNull(failingController.reportMediaOutcome(0, BridgeVocabulary.MEDIA_OUTCOME_FAILED))
        assertEquals("errors.mediaFailed", failingController.state.value.failure?.messageKey)
    }

    private class InMemorySessionPersistence(initial: String? = null) : SessionPersistence {
        private var stored: String? = initial

        /** The gate a write waits for — without a gate the write is direct. */
        var saveGate: CompletableDeferred<Unit>? = null

        /** Completes as soon as a write reached the gate. */
        val saveStarted = CompletableDeferred<Unit>()

        override suspend fun save(stateJson: String) {
            val gate = saveGate
            if (gate == null) {
                stored = stateJson
                return
            }
            saveStarted.complete(Unit)
            gate.await()
            stored = stateJson
        }

        override suspend fun load(): String? = stored

        override suspend fun clear() {
            stored = null
        }
    }
}
