package de.phomu

import de.phomu.config.GameConfigFactory
import de.phomu.game.GameController
import de.phomu.game.GamePhase
import de.phomu.game.ModeAnswerInput
import de.phomu.game.modeId
import de.phomu.game.toWire
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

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

        assertTrue(
            "the shell asked the base to add the year",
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
}
