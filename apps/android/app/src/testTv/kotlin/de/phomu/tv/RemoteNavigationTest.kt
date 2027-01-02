package de.phomu.tv

import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.test.core.app.ApplicationProvider
import de.phomu.game.GamePhase
import de.phomu.game.GameUiState
import de.phomu.game.ModeAnswerInput
import de.phomu.ui.PhomuTestTags
import de.phomu.ui.screens.GameScreen
import de.phomu.ui.text.PhomuStrings
import de.phomu.ui.theme.PhomuTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner

/**
 * The journey of the television shell with the remote.
 *
 * WHAT: the test proves that the core journey of the shell — the draw, the
 * question, the answer and the reveal — is completable with the keys of the
 * remote alone, without a single touch event
 * (docs/spec/REQUIREMENTS-PLATFORM.md, PLAT-103 and SHELL-104).
 *
 * WHY THE TEST LIVES IN THE FLAVOUR `tv`: the ten-foot presentation — the
 * larger type and the border of the focus — belongs to the television
 * flavour. The test of the telephone flavour would measure something else.
 *
 * WHY THE TEST DISPATCHES NO TOUCH EVENT: the assertion is not a count of
 * the touch events, it is the fact that the journey advances while the test
 * sends nothing but key events. A journey that needed a finger would not
 * move.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
class RemoteNavigationTest {

    /** The rule that runs the composition. */
    @get:Rule
    val composeRule = createComposeRule()

    /** The strings of the shell. */
    private val strings: PhomuStrings
        get() = PhomuStrings(ApplicationProvider.getApplicationContext(), "de")

    /**
     * The core journey is completable with the remote.
     */
    @Test
    fun core_journey_without_touch() {
        val s = strings
        var state by mutableStateOf(
            GameUiState(
                phase = GamePhase.Drawing,
                roundNumber = 1,
                mode = "timeline",
                timelineYears = listOf(1980, 1990),
            ),
        )
        var drawn = 0
        val answers = mutableListOf<ModeAnswerInput>()
        var nextRounds = 0

        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                GameScreen(
                    state = state,
                    strings = s,
                    onDraw = { drawn++ },
                    onAnswer = { answers.add(it) },
                    onReveal = { },
                    onNextRound = { nextRounds++ },
                    onLeave = { },
                )
            }
        }

        // The remote: the focus stands on the action of the round and the
        // centre key presses it. No touch event is dispatched anywhere.
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).requestFocus()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION)
            .performKeyInput { pressKey(Key.Enter) }
        assertEquals("the round was drawn with the remote", 1, drawn)

        // The question: the timeline offers its slots, and the slot is chosen
        // with the remote and confirmed with the centre key.
        composeRule.runOnUiThread {
            state = state.copy(phase = GamePhase.Question, pointsPossible = 20)
        }
        composeRule.waitForIdle()

        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0)).requestFocus()
        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0)).assertIsFocused()
        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0))
            .performKeyInput { pressKey(Key.Enter) }

        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).requestFocus()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION)
            .performKeyInput { pressKey(Key.Enter) }

        assertEquals(
            "the answer was given with the remote",
            ModeAnswerInput.Timeline(0),
            answers.lastOrNull(),
        )

        // The reveal: the round is shown, and the remote presses the key that
        // leads to the next round.
        composeRule.runOnUiThread {
            state = state.copy(phase = GamePhase.Reveal, answersLocked = true)
        }
        composeRule.waitForIdle()

        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).requestFocus()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION)
            .performKeyInput { pressKey(Key.Enter) }
        assertEquals("the next round was started with the remote", 1, nextRounds)
    }

    /**
     * The focus moves with the arrow keys of the remote.
     *
     * WHY the test exists: a ten-foot interface without a moving focus is
     * not operable — the player would not know where the next key press
     * lands.
     */
    @Test
    fun the_focus_moves_with_the_arrow_keys() {
        val s = strings
        var state by mutableStateOf(
            GameUiState(
                phase = GamePhase.Question,
                roundNumber = 1,
                mode = "timeline",
                timelineYears = listOf(1980, 1990),
            ),
        )

        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                GameScreen(
                    state = state,
                    strings = s,
                    onDraw = { },
                    onAnswer = { },
                    onReveal = { },
                    onNextRound = { },
                    onLeave = { },
                )
            }
        }

        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0)).requestFocus()
        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0)).assertIsFocused()

        // The arrow key moves the focus to the next slot of the timeline.
        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0))
            .performKeyInput { pressKey(Key.DirectionRight) }
        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(1)).assertIsFocused()
    }
}
