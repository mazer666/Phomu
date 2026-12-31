package de.phomu

import de.phomu.catalogue.AssetReader
import de.phomu.catalogue.CatalogueRepository
import de.phomu.game.GameController
import de.phomu.lobby.LobbyViewModel
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.phomu.bridge.PhomuQrIntent
import java.io.File

/**
 * The scan of a QR code in the lobby.
 *
 * WHAT: proves that QR classification is delegated to the base via
 * `bridge.qrParseIntent` and that the shell contains no local QR decoder.
 */
class QrScannerTest {

    /** The bridge of the test. */
    private val bridge = FakeGameBridge()

    /** The controller of the test. */
    private val controller = GameController(
        bridge = bridge,
        now = { 1_000L },
        seed = { 42L },
    )

    /** The lobby view model of the test. */
    private val lobbyViewModel = LobbyViewModel(
        catalogue = CatalogueRepository(
            bridge,
            object : AssetReader {
                override fun read(name: String): String = "{}"
            },
        ),
        controller = controller,
        bridge = bridge,
    )

    /**
     * Scanning a pack QR intent delegates to `bridge.qrParseIntent` and selects the pack.
     */
    @Test
    fun scan_applies_the_pack_intent() {
        bridge.qrIntentResult = PhomuQrIntent.Pack("pack-one")

        val intent = lobbyViewModel.handleScannedQr("https://phomu.de/?pack=pack-one")

        assertEquals(PhomuQrIntent.Pack("pack-one"), intent)
        assertTrue(
            "the shell delegates QR parsing to the base",
            bridge.commands.contains("qrParseIntent"),
        )
        assertTrue(
            "the pack intent selects the pack in the lobby",
            lobbyViewModel.state.value.selectedPackIds.contains("pack-one"),
        )
        assertNull(lobbyViewModel.state.value.failure)
    }

    /**
     * Scanning an unsupported song link surfaces a [de.phomu.bridge.BridgeFailure].
     */
    @Test
    fun scan_surfaces_failure_for_unsupported_song_link() {
        bridge.qrIntentResult = PhomuQrIntent.UnsupportedSongLink("song-1")

        val intent = lobbyViewModel.handleScannedQr("https://phomu.de/?id=song-1")

        assertEquals(PhomuQrIntent.UnsupportedSongLink("song-1"), intent)
        assertNotNull(lobbyViewModel.state.value.failure)
    }

    /**
     * The shell carries no local Kotlin decoder of the QR format.
     *
     * WHY the test scans the sources: a decoder that is added later would
     * implement a rule in the shell. Generated `PhomuQrIntent` and
     * `bridge.qrParseIntent` are allowed; local URL/prefix parsing is forbidden.
     */
    @Test
    fun the_shell_carries_no_card_decoder() {
        val sources = File("src/main/kotlin").walkTopDown()
            .filter { it.isFile && it.extension == "kt" }
            .toList()

        assertTrue("the sources of the shell exist", sources.isNotEmpty())
        val forbiddenPatterns = listOf(
            "URL(",
            "getQueryParameter",
            "queryParameterNames",
            "startsWith(\"@\")",
            "?pack=",
            "?id=",
            "?session=",
        )
        val offenders = sources.filter { file ->
            val content = file.readText()
            forbiddenPatterns.any { pattern -> content.contains(pattern) }
        }
        assertTrue(
            "no source of the shell decodes QR payloads locally: ${offenders.map { it.name }}",
            offenders.isEmpty(),
        )
    }
}
