package de.phomu

import de.phomu.bridge.AbiBracket
import de.phomu.bridge.toCheckedUInt
import de.phomu.bridge.toCheckedULong
import de.phomu.bridge.toCheckedUShort
import de.phomu.catalogue.AssetReader
import de.phomu.catalogue.CatalogueRepository
import de.phomu.config.GameConfigFactory
import de.phomu.game.ModeAnswerInput
import de.phomu.game.toWire
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Test
import org.phomu.bridge.PhomuException

/**
 * Hardening tests for checked unsigned conversions, idempotent catalogue
 * opening, and ABI compatibility enforcement.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class BridgeHardeningTest {

    @Test
    fun checked_unsigned_conversions_reject_negative_and_overflow_values() {
        assertThrows(IllegalArgumentException::class.java) {
            (-1).toCheckedUShort("major")
        }
        assertThrows(IllegalArgumentException::class.java) {
            (UShort.MAX_VALUE.toInt() + 1).toCheckedUShort("major")
        }
        assertThrows(IllegalArgumentException::class.java) {
            (-1).toCheckedUInt("slot")
        }
        assertThrows(IllegalArgumentException::class.java) {
            (-1L).toCheckedULong("seed")
        }
    }

    @Test
    fun gameConfigFactory_and_modeAnswer_reject_negative_counts() {
        assertThrows(IllegalArgumentException::class.java) {
            GameConfigFactory.create(
                selectedModes = listOf("timeline"),
                selectedPacks = listOf("pack-one"),
                targetRounds = -1,
            )
        }
        assertThrows(IllegalArgumentException::class.java) {
            ModeAnswerInput.Timeline(slot = -1).toWire("timeline")
        }
        assertThrows(IllegalArgumentException::class.java) {
            ModeAnswerInput.HintMaster(level = -2, knewWhat = "none").toWire("hint-master")
        }
        assertThrows(IllegalArgumentException::class.java) {
            ModeAnswerInput.CoverConfusion(
                hintsUsed = -1,
                pickedArtist = null,
                selfAssess = null,
            ).toWire("cover-confusion")
        }
    }

    @Test
    fun catalogueRepository_open_caches_on_success_and_retries_after_failure() = runTest {
        val bridge = FakeGameBridge().apply {
            openCatalogueFailure = PhomuException.InvalidConfiguration(
                code = 1001.toUShort(),
                messageKey = "errors.invalidConfiguration",
                context = mapOf("reason" to "bad asset"),
            )
        }
        var readCount = 0
        val repo = CatalogueRepository(
            bridge = bridge,
            assets = object : AssetReader {
                override fun read(name: String): String {
                    readCount++
                    return "{}"
                }
            },
            dispatcher = UnconfinedTestDispatcher(testScheduler),
        )

        // First call fails and must NOT cache the failure
        assertThrows(PhomuException.InvalidConfiguration::class.java) {
            kotlinx.coroutines.runBlocking { repo.open() }
        }
        assertEquals(1, readCount)

        // Clear failure; second call succeeds and caches
        bridge.openCatalogueFailure = null
        val first = repo.open()
        val second = repo.open()
        assertSame(first, second)
        assertEquals(2, readCount)
        assertEquals(2, bridge.commands.count { it == "openCatalogue" })
    }

    @Test
    fun verifyBridgeCompatibility_rejects_incompatible_abi_bracket() {
        assertEquals(Triple(1, 4, 0), AbiBracket.MINIMUM)

        val incompatibleBridge = FakeGameBridge().apply {
            version = "1.3.0"
            accepts = false
        }
        assertThrows(IllegalStateException::class.java) {
            AppContainer.verifyBridgeCompatibility(incompatibleBridge)
        }

        val compatibleBridge = FakeGameBridge()
        val negotiated = AppContainer.verifyBridgeCompatibility(compatibleBridge)
        assertEquals(AppContainer.ANDROID_CAPABILITIES, negotiated)
    }
}
