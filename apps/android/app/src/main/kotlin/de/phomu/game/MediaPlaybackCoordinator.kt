package de.phomu.game

import de.phomu.bridge.BridgeVocabulary
import de.phomu.platform.MusicPlayer
import de.phomu.platform.PreviewAudioPlayer
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.phomu.bridge.PhomuMediaOutcomeDecision

/**
 * Coordinates preview-audio playback and reports candidate outcomes back to the
 * base so the base drives the provider fallback chain.
 */
object MediaPlaybackCoordinator {

    /**
     * Plays the current round's media plan, stepping through
     * [BridgeVocabulary.MEDIA_KIND_PREVIEW_AUDIO] candidates as directed by
     * [GameController.reportMediaOutcome].
     */
    suspend fun playRoundMedia(
        controller: GameController,
        player: PreviewAudioPlayer,
        audioEnabled: Boolean,
        ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    ) {
        if (!audioEnabled) {
            player.stop()
            return
        }
        val plan = controller.mediaPlan() ?: return
        val firstIndex = plan.candidates.indexOfFirst { candidate ->
            candidate.kind == BridgeVocabulary.MEDIA_KIND_PREVIEW_AUDIO
        }
        if (firstIndex < 0) return

        var currentIndex = firstIndex
        var currentLocation = plan.candidates[firstIndex].location
        val visited = mutableSetOf<Int>()

        while (visited.add(currentIndex)) {
            val outcome = withContext(ioDispatcher) {
                player.play(currentLocation, plan.startSeconds)
            }
            when (val decision = controller.reportMediaOutcome(currentIndex, outcome.toWire())) {
                is PhomuMediaOutcomeDecision.Played,
                is PhomuMediaOutcomeDecision.Exhausted,
                null,
                -> break

                is PhomuMediaOutcomeDecision.TryNext -> {
                    currentIndex = decision.nextIndex.toInt()
                    currentLocation = decision.candidate.location
                }
            }
        }
    }

    private fun MusicPlayer.Outcome.toWire(): String = when (this) {
        MusicPlayer.Outcome.Played -> BridgeVocabulary.MEDIA_OUTCOME_PLAYED
        MusicPlayer.Outcome.Unavailable -> BridgeVocabulary.MEDIA_OUTCOME_UNAVAILABLE
        MusicPlayer.Outcome.Blocked -> BridgeVocabulary.MEDIA_OUTCOME_BLOCKED
        MusicPlayer.Outcome.Failed -> BridgeVocabulary.MEDIA_OUTCOME_FAILED
        MusicPlayer.Outcome.TimedOut -> BridgeVocabulary.MEDIA_OUTCOME_TIMED_OUT
    }
}
