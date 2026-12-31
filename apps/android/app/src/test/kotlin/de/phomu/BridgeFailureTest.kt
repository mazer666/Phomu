package de.phomu

import de.phomu.bridge.BridgeFailure
import de.phomu.bridge.toBridgeFailure
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.phomu.bridge.PhomuException

/**
 * Unit tests for [PhomuException.toBridgeFailure] and [BridgeFailure.contextValue].
 */
class BridgeFailureTest {

    @Test
    fun toBridgeFailure_maps_all_phomuException_subclasses() {
        val context = mapOf("detail" to "value", "id" to "42")
        val cases: List<Triple<Int, String, PhomuException>> = listOf(
            Triple(1001, "errors.invalidConfiguration", PhomuException.InvalidConfiguration(1001u, "errors.invalidConfiguration", context)),
            Triple(1002, "errors.invalidPlayerCount", PhomuException.InvalidPlayerCount(1002u, "errors.invalidPlayerCount", context)),
            Triple(1003, "errors.invalidTeamCount", PhomuException.InvalidTeamCount(1003u, "errors.invalidTeamCount", context)),
            Triple(1004, "errors.unknownPlayer", PhomuException.UnknownPlayer(1004u, "errors.unknownPlayer", context)),
            Triple(1005, "errors.unknownTeam", PhomuException.UnknownTeam(1005u, "errors.unknownTeam", context)),
            Triple(1006, "errors.unknownMode", PhomuException.UnknownMode(1006u, "errors.unknownMode", context)),
            Triple(1007, "errors.invalidAnswer", PhomuException.InvalidAnswer(1007u, "errors.invalidAnswer", context)),
            Triple(1008, "errors.invalidDifficulty", PhomuException.InvalidDifficulty(1008u, "errors.invalidDifficulty", context)),
            Triple(1009, "errors.emptySelection", PhomuException.EmptySelection(1009u, "errors.emptySelection", context)),
            Triple(1010, "errors.invalidDraw", PhomuException.InvalidDraw(1010u, "errors.invalidDraw", context)),
            Triple(1011, "errors.notAvailableInPhase", PhomuException.NotAvailableInPhase(1011u, "errors.notAvailableInPhase", context)),
            Triple(1012, "errors.answersNotLocked", PhomuException.AnswersNotLocked(1012u, "errors.answersNotLocked", context)),
            Triple(1013, "errors.noSongDrawn", PhomuException.NoSongDrawn(1013u, "errors.noSongDrawn", context)),
            Triple(1014, "errors.gameAlreadyOver", PhomuException.GameAlreadyOver(1014u, "errors.gameAlreadyOver", context)),
            Triple(1015, "errors.noActivePlayer", PhomuException.NoActivePlayer(1015u, "errors.noActivePlayer", context)),
            Triple(1016, "errors.duplicateAnswer", PhomuException.DuplicateAnswer(1016u, "errors.duplicateAnswer", context)),
            Triple(1017, "errors.invalidTransition", PhomuException.InvalidTransition(1017u, "errors.invalidTransition", context)),
            Triple(1018, "errors.roundNotComplete", PhomuException.RoundNotComplete(1018u, "errors.roundNotComplete", context)),
            Triple(1019, "errors.modeNotEnabled", PhomuException.ModeNotEnabled(1019u, "errors.modeNotEnabled", context)),
            Triple(2001, "errors.catalogueEmpty", PhomuException.CatalogueEmpty(2001u, "errors.catalogueEmpty", context)),
            Triple(2002, "errors.songNotFound", PhomuException.SongNotFound(2002u, "errors.songNotFound", context)),
            Triple(2003, "errors.invalidSongData", PhomuException.InvalidSongData(2003u, "errors.invalidSongData", context)),
            Triple(2004, "errors.packNotFound", PhomuException.PackNotFound(2004u, "errors.packNotFound", context)),
            Triple(2005, "errors.duplicateSongId", PhomuException.DuplicateSongId(2005u, "errors.duplicateSongId", context)),
            Triple(3001, "errors.mediaUnavailable", PhomuException.MediaUnavailable(3001u, "errors.mediaUnavailable", context)),
            Triple(3002, "errors.mediaBlocked", PhomuException.MediaBlocked(3002u, "errors.mediaBlocked", context)),
            Triple(3003, "errors.mediaFailed", PhomuException.MediaFailed(3003u, "errors.mediaFailed", context)),
            Triple(3004, "errors.mediaTimedOut", PhomuException.MediaTimedOut(3004u, "errors.mediaTimedOut", context)),
            Triple(3005, "errors.mediaProvidersExhausted", PhomuException.MediaProvidersExhausted(3005u, "errors.mediaProvidersExhausted", context)),
            Triple(9001, "errors.internal", PhomuException.Internal(9001u, "errors.internal", context)),
        )

        assertEquals(30, cases.size)

        for ((expectedCode, expectedKey, exception) in cases) {
            val failure = exception.toBridgeFailure()
            assertEquals(expectedCode, failure.code)
            assertEquals(expectedKey, failure.messageKey)
            assertEquals(context, failure.context)
            assertEquals("value", failure.contextValue("detail"))
            assertEquals("42", failure.contextValue("id"))
        }
    }

    @Test
    fun contextValue_returns_entry_when_present_and_null_when_absent() {
        val failure = BridgeFailure(
            code = 1002,
            messageKey = "errors.invalidPlayerCount",
            context = mapOf("min" to "2", "actual" to "1"),
        )

        assertEquals("2", failure.contextValue("min"))
        assertEquals("1", failure.contextValue("actual"))
        assertNull(failure.contextValue("missing"))
    }
}
