package de.phomu

import de.phomu.bridge.BridgeVocabulary
import de.phomu.bridge.UniFfiGameBridge
import de.phomu.config.GameConfigFactory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.phomu.bridge.PhomuAnswer
import org.phomu.bridge.PhomuPlayer
import org.phomu.bridge.PhomuRoundView
import kotlin.math.ceil

/**
 * Performance benchmark for [UniFfiGameBridge] on the JVM.
 *
 * Exercises 50 full rounds through the real native library (`openCatalogue`,
 * `newSession`, `start`, `draw`, `answer`, `lockAnswers`, `reveal`,
 * `nextRound`, `toState`, `fromState`), records `System.nanoTime()` timings,
 * prints p50/p95/max latencies, and asserts generous CI-safe budgets.
 */
class BridgePerformanceTest {

    private companion object {
        const val BENCHMARK_ROUNDS = 50
        const val CATALOGUE_SONG_COUNT = 60
        const val STEP_P50_BUDGET_MS = 50.0
        const val ROUND_TOTAL_P50_BUDGET_MS = 100.0
    }

    private fun buildCatalogueJson(songCount: Int): String {
        val songsJson = (1..songCount).joinToString(separator = ",\n") { index ->
            val id = "perf-song-%02d".format(index)
            val year = 1960 + index
            """
            {
              "id": "$id",
              "title": "Perf Song $index",
              "artist": "Perf Artist $index",
              "year": $year,
              "country": "DE",
              "genre": "Pop",
              "difficulty": "easy",
              "mood": ["Happy"],
              "packs": ["pack-one"],
              "hints": ["Hint for song $index."],
              "supportedModes": [
                "timeline", "hint-master", "lyrics", "vibe-check",
                "survivor", "cover-confusion"
              ],
              "isQRCompatible": true,
              "links": {
                "youtube": "https://example.invalid/watch/$index",
                "spotifyFreePreview": "https://example.invalid/preview/$index.mp3"
              }
            }
            """.trimIndent()
        }
        return """
        {
          "songs": [
            $songsJson
          ],
          "packs": {
            "pack-one": { "pack": "Pack One" }
          }
        }
        """.trimIndent()
    }

    private fun percentileMs(samplesNanos: List<Long>, percentile: Double): Double {
        require(samplesNanos.isNotEmpty())
        val sorted = samplesNanos.sorted()
        val index = (ceil(percentile * sorted.size).toInt() - 1).coerceIn(0, sorted.lastIndex)
        return sorted[index] / 1_000_000.0
    }

    private fun maxMs(samplesNanos: List<Long>): Double =
        (samplesNanos.maxOrNull() ?: 0L) / 1_000_000.0

    private fun formatStats(label: String, samplesNanos: List<Long>): String {
        val p50 = percentileMs(samplesNanos, 0.50)
        val p95 = percentileMs(samplesNanos, 0.95)
        val max = maxMs(samplesNanos)
        return "%-14s p50=%.3f ms  p95=%.3f ms  max=%.3f ms".format(label, p50, p95, max)
    }

    @Test
    fun fifty_rounds_through_real_bridge_stay_within_latency_budgets() {
        val bridge = UniFfiGameBridge()
        val catalogueJson = buildCatalogueJson(CATALOGUE_SONG_COUNT)

        val openStart = System.nanoTime()
        val catalogue = bridge.openCatalogue(catalogueJson)
        val openMs = (System.nanoTime() - openStart) / 1_000_000.0

        val sessionStart = System.nanoTime()
        var session = bridge.newSession(
            config = GameConfigFactory.create(
                selectedModes = listOf(BridgeVocabulary.MODE_TIMELINE),
                selectedPacks = listOf("pack-one"),
                targetPoints = 10_000,
                targetRounds = 100,
            ),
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
            catalogue = catalogue,
            seed = 42L,
            nowMs = 1_000L,
        )
        val started = bridge.start(session, 1_000L)
        val startMs = (System.nanoTime() - sessionStart) / 1_000_000.0
        assertTrue("game starts in Drawing phase", started is PhomuRoundView.Drawing)

        val drawNanos = ArrayList<Long>(BENCHMARK_ROUNDS)
        val answerNanos = ArrayList<Long>(BENCHMARK_ROUNDS)
        val lockNanos = ArrayList<Long>(BENCHMARK_ROUNDS)
        val revealNanos = ArrayList<Long>(BENCHMARK_ROUNDS)
        val nextRoundNanos = ArrayList<Long>(BENCHMARK_ROUNDS)
        val stateRoundTripNanos = ArrayList<Long>(BENCHMARK_ROUNDS)
        val roundStepTotalsNanos = ArrayList<Long>(BENCHMARK_ROUNDS)

        val sampleAnswer = PhomuAnswer(
            mode = BridgeVocabulary.MODE_TIMELINE,
            timelineSlot = 0u,
            hintLevel = null,
            knewWhat = null,
            pickedLine = null,
            claimed = null,
            mood = null,
            cheatUsed = null,
            guessedOneHit = null,
            hintsUsed = null,
            pickedArtist = null,
            selfAssess = null,
            guessCover = null,
        )

        for (round in 1..BENCHMARK_ROUNDS) {
            val t0 = System.nanoTime()
            val question = bridge.draw(session, BridgeVocabulary.DRAW_SOURCE_RANDOM, null)
            val t1 = System.nanoTime()
            assertTrue("round $round draw opens Question", question is PhomuRoundView.Question)

            bridge.answer(session, sampleAnswer, 3)
            val t2 = System.nanoTime()

            bridge.lockAnswers(session)
            val t3 = System.nanoTime()

            val reveal = bridge.reveal(session)
            val t4 = System.nanoTime()
            assertTrue("round $round reveal has title", reveal.title.isNotBlank())

            val next = bridge.nextRound(session, 1_000L + round * 1_000L)
            val t5 = System.nanoTime()
            assertTrue("round $round nextRound enters Drawing", next is PhomuRoundView.Drawing)

            val serialized = bridge.toState(session)
            session = bridge.fromState(serialized, catalogue)
            val t6 = System.nanoTime()

            drawNanos.add(t1 - t0)
            answerNanos.add(t2 - t1)
            lockNanos.add(t3 - t2)
            revealNanos.add(t4 - t3)
            nextRoundNanos.add(t5 - t4)
            stateRoundTripNanos.add(t6 - t5)
            roundStepTotalsNanos.add(t5 - t0)
        }

        val finalSnapshot = bridge.snapshot(session)
        assertFalse("session should not be game over after $BENCHMARK_ROUNDS rounds", finalSnapshot.isGameOver)
        assertEquals("all $BENCHMARK_ROUNDS rounds recorded", BENCHMARK_ROUNDS, roundStepTotalsNanos.size)

        println("BridgePerformanceTest ($BENCHMARK_ROUNDS rounds, $CATALOGUE_SONG_COUNT songs):")
        println("  openCatalogue=%.3f ms  newSession+start=%.3f ms".format(openMs, startMs))
        println("  " + formatStats("draw", drawNanos))
        println("  " + formatStats("answer", answerNanos))
        println("  " + formatStats("lockAnswers", lockNanos))
        println("  " + formatStats("reveal", revealNanos))
        println("  " + formatStats("nextRound", nextRoundNanos))
        println("  " + formatStats("to/fromState", stateRoundTripNanos))
        println("  " + formatStats("roundStepSum", roundStepTotalsNanos))

        assertTrue(
            "draw median must be < $STEP_P50_BUDGET_MS ms",
            percentileMs(drawNanos, 0.50) < STEP_P50_BUDGET_MS,
        )
        assertTrue(
            "answer median must be < $STEP_P50_BUDGET_MS ms",
            percentileMs(answerNanos, 0.50) < STEP_P50_BUDGET_MS,
        )
        assertTrue(
            "lockAnswers median must be < $STEP_P50_BUDGET_MS ms",
            percentileMs(lockNanos, 0.50) < STEP_P50_BUDGET_MS,
        )
        assertTrue(
            "reveal median must be < $STEP_P50_BUDGET_MS ms",
            percentileMs(revealNanos, 0.50) < STEP_P50_BUDGET_MS,
        )
        assertTrue(
            "nextRound median must be < $STEP_P50_BUDGET_MS ms",
            percentileMs(nextRoundNanos, 0.50) < STEP_P50_BUDGET_MS,
        )
        assertTrue(
            "to/fromState median must be < $STEP_P50_BUDGET_MS ms",
            percentileMs(stateRoundTripNanos, 0.50) < STEP_P50_BUDGET_MS,
        )
        assertTrue(
            "total round step median must be < $ROUND_TOTAL_P50_BUDGET_MS ms",
            percentileMs(roundStepTotalsNanos, 0.50) < ROUND_TOTAL_P50_BUDGET_MS,
        )
    }
}
