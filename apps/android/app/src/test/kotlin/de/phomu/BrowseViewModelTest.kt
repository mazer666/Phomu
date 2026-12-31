package de.phomu

import de.phomu.browse.BrowseFilters
import de.phomu.browse.BrowseViewModel
import de.phomu.catalogue.AssetReader
import de.phomu.catalogue.CatalogueRepository
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.phomu.bridge.PhomuCatalogEntry
import org.phomu.bridge.PhomuException

/**
 * Tests for [BrowseViewModel] covering browse-safe metadata, filter
 * non-destructiveness across sequential queries, and error handling.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class BrowseViewModelTest {

    private val mainDispatcher = UnconfinedTestDispatcher()
    private lateinit var bridge: FakeGameBridge
    private lateinit var viewModel: BrowseViewModel

    private val sampleEntries = listOf(
        PhomuCatalogEntry(
            id = "song-bohemian",
            title = "Bohemian Rhapsody",
            artist = "Queen",
            year = 1975,
            genre = "Rock",
            difficulty = "easy",
            packs = listOf("pack-rock"),
            supportedModes = listOf("timeline", "lyrics"),
            isQrCompatible = true,
            hasLyrics = true,
        ),
        PhomuCatalogEntry(
            id = "song-thriller",
            title = "Thriller",
            artist = "Michael Jackson",
            year = 1982,
            genre = "Pop",
            difficulty = "medium",
            packs = listOf("pack-pop"),
            supportedModes = listOf("timeline", "vibe-check"),
            isQrCompatible = false,
            hasLyrics = false,
        ),
    )

    @Before
    fun setUp() {
        Dispatchers.setMain(mainDispatcher)
        bridge = FakeGameBridge().apply {
            catalogEntries = sampleEntries
        }
        val repo = CatalogueRepository(
            bridge = bridge,
            assets = object : AssetReader {
                override fun read(name: String): String = "{}"
            },
            dispatcher = mainDispatcher,
        )
        viewModel = BrowseViewModel(repo)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun load_populates_browse_entries_and_filters_by_metadata_non_destructively() = runTest {
        viewModel.load()

        val initial = viewModel.state.value
        assertFalse(initial.isLoading)
        assertNull(initial.failure)
        assertEquals(2, initial.songs.size)

        // Filter by artist
        viewModel.setQuery("Queen")
        assertEquals("Queen", viewModel.state.value.query)
        assertEquals(listOf("song-bohemian"), viewModel.state.value.songs.map { it.id })

        // Change query to year of the other song — must still find it from allSongs
        viewModel.setQuery("1982")
        assertEquals("1982", viewModel.state.value.query)
        assertEquals(listOf("song-thriller"), viewModel.state.value.songs.map { it.id })

        // Filter by genre
        viewModel.setQuery("Rock")
        assertEquals(listOf("song-bohemian"), viewModel.state.value.songs.map { it.id })

        // Reset restores all songs and clears UI filter fields
        viewModel.resetFilters()
        assertEquals("", viewModel.state.value.query)
        assertEquals(2, viewModel.state.value.songs.size)
    }

    @Test
    fun togglePack_difficulty_qr_and_lyrics_filters_update_state() = runTest {
        viewModel.load()

        viewModel.togglePack("pack-pop")
        assertEquals(setOf("pack-pop"), viewModel.state.value.selectedPackIds)
        assertEquals(listOf("song-thriller"), viewModel.state.value.songs.map { it.id })

        viewModel.resetFilters()
        viewModel.selectDifficulty("easy")
        assertEquals("easy", viewModel.state.value.difficulty)
        assertEquals(listOf("song-bohemian"), viewModel.state.value.songs.map { it.id })

        viewModel.selectDifficulty(null)
        viewModel.setQrCompatibleOnly(true)
        assertTrue(viewModel.state.value.onlyQrCompatible)
        assertEquals(listOf("song-bohemian"), viewModel.state.value.songs.map { it.id })

        viewModel.setQrCompatibleOnly(false)
        viewModel.setWithLyricsOnly(true)
        assertTrue(viewModel.state.value.onlyWithLyrics)
        assertEquals(listOf("song-bohemian"), viewModel.state.value.songs.map { it.id })
    }

    @Test
    fun load_sets_failure_when_catalogueBrowse_throws_NotAvailableInPhase() = runTest {
        bridge.catalogueBrowseFailure = PhomuException.NotAvailableInPhase(
            code = 1101.toUShort(),
            messageKey = "errors.notAvailableInPhase",
            context = mapOf("phase" to "active round"),
        )

        viewModel.load()

        val state = viewModel.state.value
        assertFalse(state.isLoading)
        assertNotNull(state.failure)
        assertTrue(state.songs.isEmpty())
    }

    @Test
    fun load_sets_failure_when_catalogue_open_throws() = runTest {
        bridge.openCatalogueFailure = PhomuException.InvalidConfiguration(
            code = 1001.toUShort(),
            messageKey = "errors.invalidConfig",
            context = emptyMap(),
        )

        viewModel.load()

        val state = viewModel.state.value
        assertFalse(state.isLoading)
        assertEquals("errors.invalidConfig", state.failure?.messageKey)
        assertTrue(state.songs.isEmpty())
    }

    @Test
    fun togglePack_removes_pack_when_toggled_off() = runTest {
        viewModel.load()

        viewModel.togglePack("pack-pop")
        assertEquals(setOf("pack-pop"), viewModel.state.value.selectedPackIds)
        assertEquals(listOf("song-thriller"), viewModel.state.value.songs.map { it.id })

        viewModel.togglePack("pack-pop")
        assertTrue(viewModel.state.value.selectedPackIds.isEmpty())
        assertEquals(listOf("song-bohemian", "song-thriller"), viewModel.state.value.songs.map { it.id })
    }

    @Test
    fun setQuery_matches_id_and_supportedModes_case_insensitively() = runTest {
        viewModel.load()

        viewModel.setQuery("  SONG-BOHEMIAN  ")
        assertEquals(listOf("song-bohemian"), viewModel.state.value.songs.map { it.id })

        viewModel.setQuery("VIBE-CHECK")
        assertEquals(listOf("song-thriller"), viewModel.state.value.songs.map { it.id })
    }

    @Test
    fun browseFilters_matches_requires_all_active_filters_to_hold() {
        val filters = BrowseFilters(
            query = "bohemian",
            packIds = setOf("pack-rock"),
            difficulty = "easy",
            onlyQrCompatible = true,
            onlyWithLyrics = true,
        )

        assertTrue(filters.matches(sampleEntries[0]))
        assertFalse(filters.matches(sampleEntries[1]))
        assertFalse(filters.copy(difficulty = "hard").matches(sampleEntries[0]))
        assertFalse(filters.copy(packIds = setOf("pack-pop")).matches(sampleEntries[0]))
        assertFalse(filters.copy(query = "thriller").matches(sampleEntries[0]))
    }
}
