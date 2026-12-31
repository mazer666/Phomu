package de.phomu

import de.phomu.bridge.BridgeVocabulary
import de.phomu.config.GameConfigFactory
import de.phomu.config.GeneratedGameConfig
import de.phomu.game.ModeAnswerInput
import de.phomu.game.modeId
import de.phomu.game.toWire
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test

/**
 * Unit tests for [GameConfigFactory.create] and [ModeAnswerInput] wire
 * conversions across all six game modes.
 */
class ConfigAndModeAnswerTest {

    @Test
    fun gameConfigFactory_applies_generated_defaults() {
        val modes = listOf(BridgeVocabulary.MODE_TIMELINE)
        val packs = listOf("pack-1")

        val config = GameConfigFactory.create(
            selectedModes = modes,
            selectedPacks = packs,
        )

        assertEquals(modes, config.selectedModes)
        assertEquals(packs, config.selectedPacks)
        assertEquals(GeneratedGameConfig.DEFAULT_TEAM_MODE, config.teamMode)
        assertEquals(BridgeVocabulary.DEVICE_MODE_PASS_THE_PHONE, config.deviceMode)
        assertEquals(BridgeVocabulary.ENDING_CONDITION_POINTS, config.endingCondition)
        assertEquals(GeneratedGameConfig.DEFAULT_TARGET_POINTS.toLong(), config.targetPoints)
        assertEquals(GeneratedGameConfig.DEFAULT_ROUNDS_TO_PLAY.toUInt(), config.targetRounds)
        assertEquals(GeneratedGameConfig.DEFAULT_TARGET_TIME_MINUTES.toUInt(), config.targetTimeMinutes)
        assertNull(config.timeLimitSeconds)
        assertEquals(BridgeVocabulary.DIFFICULTY_ALL, config.difficulty)
        assertEquals(GeneratedGameConfig.DEFAULT_TIMELINE_MAX_POINTS.toUInt(), config.timelineMaxPoints)
        assertEquals(GeneratedGameConfig.DEFAULT_TIME_DECAY_ENABLED, config.timeDecayEnabled)
        assertEquals(GeneratedGameConfig.DEFAULT_TIME_DECAY_GRACE_SECONDS.toUInt(), config.timeDecayGraceSeconds)
        assertEquals(GeneratedGameConfig.DEFAULT_TIME_DECAY_STEP_SECONDS.toUInt(), config.timeDecayStepSeconds)
        assertEquals(GeneratedGameConfig.DEFAULT_TIME_DECAY_STEP_POINTS.toUInt(), config.timeDecayStepPoints)
        assertEquals(GeneratedGameConfig.DEFAULT_MIN_POINTS_PER_CORRECT.toUInt(), config.minPointsPerCorrect)
        assertEquals(GeneratedGameConfig.DEFAULT_OVERRIDE_GOVERNANCE, config.overrideGovernance)
        assertEquals(GeneratedGameConfig.DEFAULT_HINT_RELEASE_POLICY, config.hintReleasePolicy)
        assertEquals(BridgeVocabulary.AI_QUEUE_STRATEGY_QUEUE_RETRY, config.aiQueueStrategy)
        assertEquals(GeneratedGameConfig.ENABLE_CHIPS_BETTING, config.chipsEnabled)
        assertEquals(GeneratedGameConfig.DEFAULT_NO_CHEAT_MODE, config.noCheatMode)
        assertFalse(config.onlyQrCompatible)
        assertEquals(BridgeVocabulary.ELIMINATION_RULE_NONE, config.eliminationRule)
        assertEquals(GeneratedGameConfig.DEFAULT_MUSIC_PROVIDER, config.preferredMusicProvider)
    }

    @Test
    fun gameConfigFactory_accepts_overrides_and_rejects_negative_targetTimeMinutes() {
        val config = GameConfigFactory.create(
            selectedModes = listOf(BridgeVocabulary.MODE_LYRICS, BridgeVocabulary.MODE_SURVIVOR),
            selectedPacks = listOf("pack-a", "pack-b"),
            teamMode = BridgeVocabulary.TEAM_MODE_FIXED,
            endingCondition = BridgeVocabulary.ENDING_CONDITION_TIME,
            targetPoints = 25L,
            targetRounds = 12,
            targetTimeMinutes = 30,
            difficulty = BridgeVocabulary.DIFFICULTY_HARD,
            preferredMusicProvider = BridgeVocabulary.PROVIDER_SPOTIFY_PREMIUM,
        )

        assertEquals(BridgeVocabulary.TEAM_MODE_FIXED, config.teamMode)
        assertEquals(BridgeVocabulary.ENDING_CONDITION_TIME, config.endingCondition)
        assertEquals(25L, config.targetPoints)
        assertEquals(12u, config.targetRounds)
        assertEquals(30u, config.targetTimeMinutes)
        assertEquals(BridgeVocabulary.DIFFICULTY_HARD, config.difficulty)
        assertEquals(BridgeVocabulary.PROVIDER_SPOTIFY_PREMIUM, config.preferredMusicProvider)

        assertThrows(IllegalArgumentException::class.java) {
            GameConfigFactory.create(
                selectedModes = listOf(BridgeVocabulary.MODE_TIMELINE),
                selectedPacks = listOf("pack-a"),
                targetTimeMinutes = -1,
            )
        }
    }

    @Test
    fun timeline_toWire_sets_timelineSlot_and_leaves_other_fields_null() {
        val input = ModeAnswerInput.Timeline(slot = 3)
        assertEquals(BridgeVocabulary.MODE_TIMELINE, input.modeId)

        val wire = input.toWire(input.modeId)
        assertEquals(BridgeVocabulary.MODE_TIMELINE, wire.mode)
        assertEquals(3u, wire.timelineSlot)
        assertNull(wire.hintLevel)
        assertNull(wire.knewWhat)
        assertNull(wire.pickedLine)
        assertNull(wire.claimed)
        assertNull(wire.mood)
        assertNull(wire.cheatUsed)
        assertNull(wire.guessedOneHit)
        assertNull(wire.hintsUsed)
        assertNull(wire.pickedArtist)
        assertNull(wire.selfAssess)
        assertNull(wire.guessCover)
    }

    @Test
    fun hintMaster_toWire_sets_hintLevel_and_knewWhat_and_leaves_other_fields_null() {
        val input = ModeAnswerInput.HintMaster(level = 2, knewWhat = "both")
        assertEquals(BridgeVocabulary.MODE_HINT_MASTER, input.modeId)

        val wire = input.toWire(input.modeId)
        assertEquals(BridgeVocabulary.MODE_HINT_MASTER, wire.mode)
        assertNull(wire.timelineSlot)
        assertEquals(2u, wire.hintLevel)
        assertEquals("both", wire.knewWhat)
        assertNull(wire.pickedLine)
        assertNull(wire.claimed)
        assertNull(wire.mood)
        assertNull(wire.cheatUsed)
        assertNull(wire.guessedOneHit)
        assertNull(wire.hintsUsed)
        assertNull(wire.pickedArtist)
        assertNull(wire.selfAssess)
        assertNull(wire.guessCover)
    }

    @Test
    fun lyrics_toWire_sets_pickedLine_and_leaves_other_fields_null() {
        val input = ModeAnswerInput.Lyrics(pickedLine = "Dancing in the rain")
        assertEquals(BridgeVocabulary.MODE_LYRICS, input.modeId)

        val wire = input.toWire(input.modeId)
        assertEquals(BridgeVocabulary.MODE_LYRICS, wire.mode)
        assertNull(wire.timelineSlot)
        assertNull(wire.hintLevel)
        assertNull(wire.knewWhat)
        assertEquals("Dancing in the rain", wire.pickedLine)
        assertNull(wire.claimed)
        assertNull(wire.mood)
        assertNull(wire.cheatUsed)
        assertNull(wire.guessedOneHit)
        assertNull(wire.hintsUsed)
        assertNull(wire.pickedArtist)
        assertNull(wire.selfAssess)
        assertNull(wire.guessCover)
    }

    @Test
    fun vibeCheck_toWire_sets_mood_and_cheatUsed_and_leaves_other_fields_null() {
        val input = ModeAnswerInput.VibeCheck(mood = "energetic", cheatUsed = true)
        assertEquals(BridgeVocabulary.MODE_VIBE_CHECK, input.modeId)

        val wire = input.toWire(input.modeId)
        assertEquals(BridgeVocabulary.MODE_VIBE_CHECK, wire.mode)
        assertNull(wire.timelineSlot)
        assertNull(wire.hintLevel)
        assertNull(wire.knewWhat)
        assertNull(wire.pickedLine)
        assertNull(wire.claimed)
        assertEquals("energetic", wire.mood)
        assertEquals(true, wire.cheatUsed)
        assertNull(wire.guessedOneHit)
        assertNull(wire.hintsUsed)
        assertNull(wire.pickedArtist)
        assertNull(wire.selfAssess)
        assertNull(wire.guessCover)
    }

    @Test
    fun survivor_toWire_sets_guessedOneHit_and_leaves_other_fields_null() {
        val input = ModeAnswerInput.Survivor(guessedOneHit = false)
        assertEquals(BridgeVocabulary.MODE_SURVIVOR, input.modeId)

        val wire = input.toWire(input.modeId)
        assertEquals(BridgeVocabulary.MODE_SURVIVOR, wire.mode)
        assertNull(wire.timelineSlot)
        assertNull(wire.hintLevel)
        assertNull(wire.knewWhat)
        assertNull(wire.pickedLine)
        assertNull(wire.claimed)
        assertNull(wire.mood)
        assertNull(wire.cheatUsed)
        assertEquals(false, wire.guessedOneHit)
        assertNull(wire.hintsUsed)
        assertNull(wire.pickedArtist)
        assertNull(wire.selfAssess)
        assertNull(wire.guessCover)
    }

    @Test
    fun coverConfusion_toWire_sets_cover_fields_and_leaves_other_fields_null() {
        val input = ModeAnswerInput.CoverConfusion(
            hintsUsed = 1,
            pickedArtist = "The Example Band",
            selfAssess = true,
        )
        assertEquals(BridgeVocabulary.MODE_COVER_CONFUSION, input.modeId)

        val wire = input.toWire(input.modeId)
        assertEquals(BridgeVocabulary.MODE_COVER_CONFUSION, wire.mode)
        assertNull(wire.timelineSlot)
        assertNull(wire.hintLevel)
        assertNull(wire.knewWhat)
        assertNull(wire.pickedLine)
        assertNull(wire.claimed)
        assertNull(wire.mood)
        assertNull(wire.cheatUsed)
        assertNull(wire.guessedOneHit)
        assertEquals(1u, wire.hintsUsed)
        assertEquals("The Example Band", wire.pickedArtist)
        assertEquals(true, wire.selfAssess)
        assertNull(wire.guessCover)
    }
}
