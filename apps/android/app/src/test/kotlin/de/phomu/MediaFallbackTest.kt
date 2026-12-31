package de.phomu

import de.phomu.bridge.BridgeVocabulary
import de.phomu.config.GameConfigFactory
import de.phomu.game.GameController
import de.phomu.game.MediaPlaybackCoordinator
import de.phomu.platform.MusicPlayer
import de.phomu.platform.PreviewAudioPlayer
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.phomu.bridge.PhomuMediaCandidate
import org.phomu.bridge.PhomuMediaOutcomeDecision
import org.phomu.bridge.PhomuMediaPlan
import org.phomu.bridge.PhomuPlayer

/**
 * Tests for [MediaPlaybackCoordinator] and [GameController] media outcome
 * reporting and broken-song skipping.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class MediaFallbackTest {

    private class FakePreviewPlayer(
        private val outcomes: MutableList<MusicPlayer.Outcome>,
    ) : PreviewAudioPlayer {
        val playedLocations: MutableList<String> = mutableListOf()
        var stopCount: Int = 0

        override fun play(location: String, startSeconds: Int): MusicPlayer.Outcome {
            playedLocations.add(location)
            return if (outcomes.isNotEmpty()) outcomes.removeAt(0) else MusicPlayer.Outcome.Failed
        }

        override fun stop() {
            stopCount++
        }
    }

    private fun startedController(bridge: FakeGameBridge): GameController {
        val controller = GameController(
            bridge = bridge,
            now = { 1_000L },
            seed = { 42L },
        )
        val config = GameConfigFactory.create(
            selectedModes = listOf("timeline"),
            selectedPacks = listOf("pack-one"),
        )
        controller.start(
            config = config,
            players = listOf(
                PhomuPlayer(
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
        controller.draw()
        return controller
    }

    @Test
    fun audioDisabled_stops_player_and_reports_no_outcomes() = runTest {
        val bridge = FakeGameBridge()
        val controller = startedController(bridge)
        val player = FakePreviewPlayer(mutableListOf(MusicPlayer.Outcome.Played))

        MediaPlaybackCoordinator.playRoundMedia(
            controller = controller,
            player = player,
            audioEnabled = false,
            ioDispatcher = UnconfinedTestDispatcher(testScheduler),
        )

        assertEquals(1, player.stopCount)
        assertTrue(player.playedLocations.isEmpty())
        assertTrue(bridge.commands.none { it.startsWith("reportMediaOutcome") })
    }

    @Test
    fun fallback_tries_next_candidate_and_clears_error_on_played() = runTest {
        val bridge = FakeGameBridge().apply {
            mediaPlanResult = PhomuMediaPlan(
                candidates = listOf(
                    PhomuMediaCandidate("youtube", BridgeVocabulary.MEDIA_KIND_EMBED, "https://yt.invalid/1"),
                    PhomuMediaCandidate("spotify-preview", BridgeVocabulary.MEDIA_KIND_PREVIEW_AUDIO, "https://preview.invalid/1.mp3"),
                    PhomuMediaCandidate("apple-preview", BridgeVocabulary.MEDIA_KIND_PREVIEW_AUDIO, "https://preview.invalid/2.mp3"),
                ),
                startSeconds = 5u,
                endSeconds = 35u,
            )
            mediaOutcomeDecisions.addAll(
                listOf(
                    PhomuMediaOutcomeDecision.TryNext(
                        nextIndex = 2u,
                        candidate = PhomuMediaCandidate(
                            "apple-preview",
                            BridgeVocabulary.MEDIA_KIND_PREVIEW_AUDIO,
                            "https://preview.invalid/2.mp3",
                        ),
                        failureMessageKey = "errors.mediaUnavailable",
                    ),
                    PhomuMediaOutcomeDecision.Played,
                ),
            )
        }
        val controller = startedController(bridge)
        val player = FakePreviewPlayer(
            mutableListOf(MusicPlayer.Outcome.Unavailable, MusicPlayer.Outcome.Played),
        )

        MediaPlaybackCoordinator.playRoundMedia(
            controller = controller,
            player = player,
            audioEnabled = true,
            ioDispatcher = UnconfinedTestDispatcher(testScheduler),
        )

        assertEquals(
            listOf("https://preview.invalid/1.mp3", "https://preview.invalid/2.mp3"),
            player.playedLocations,
        )
        assertTrue(bridge.commands.contains("reportMediaOutcome:1:unavailable"))
        assertTrue(bridge.commands.contains("reportMediaOutcome:2:played"))
        assertNull(controller.state.value.mediaErrorKey)
        assertNull(controller.state.value.mediaAutoSkipSeconds)
    }

    @Test
    fun exhausted_sets_mediaErrorKey_and_autoSkipSeconds_and_skipBrokenSong_clears_it() = runTest {
        val bridge = FakeGameBridge().apply {
            mediaOutcomeDecisions.add(
                PhomuMediaOutcomeDecision.Exhausted(
                    messageKey = "errors.mediaProvidersExhausted",
                    autoSkipSeconds = 5u,
                ),
            )
        }
        val controller = startedController(bridge)
        val player = FakePreviewPlayer(mutableListOf(MusicPlayer.Outcome.TimedOut))

        MediaPlaybackCoordinator.playRoundMedia(
            controller = controller,
            player = player,
            audioEnabled = true,
            ioDispatcher = UnconfinedTestDispatcher(testScheduler),
        )

        assertEquals("errors.mediaProvidersExhausted", controller.state.value.mediaErrorKey)
        assertEquals(5, controller.state.value.mediaAutoSkipSeconds)

        assertNull(controller.skipBrokenSong())
        assertTrue(bridge.commands.contains("skipBrokenSong"))
        assertNull(controller.state.value.mediaErrorKey)
        assertNull(controller.state.value.mediaAutoSkipSeconds)
    }
}
