package de.phomu

import de.phomu.bridge.BridgeVocabulary
import de.phomu.catalogue.AssetReader
import de.phomu.catalogue.CatalogueRepository
import de.phomu.game.GameController
import de.phomu.lobby.LobbyPlayer
import de.phomu.lobby.LobbyTeam
import de.phomu.lobby.LobbyUiState
import de.phomu.lobby.LobbyViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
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
import org.phomu.bridge.PhomuException
import org.phomu.bridge.PhomuQrIntent

/**
 * Unit tests for [LobbyViewModel] covering player management, mode/pack
 * toggling and `canStart` guards, game start, and QR intent handling.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class LobbyViewModelTest {

    private val mainDispatcher = UnconfinedTestDispatcher()
    private lateinit var bridge: FakeGameBridge
    private lateinit var controller: GameController
    private lateinit var viewModel: LobbyViewModel

    @Before
    fun setUp() {
        Dispatchers.setMain(mainDispatcher)
        bridge = FakeGameBridge()
        val repo = CatalogueRepository(
            bridge = bridge,
            assets = object : AssetReader {
                override fun read(name: String): String = "{}"
            },
            dispatcher = mainDispatcher,
        )
        controller = GameController(
            bridge = bridge,
            now = { 1_000L },
            seed = { 42L },
        )
        viewModel = LobbyViewModel(
            catalogue = repo,
            controller = controller,
            bridge = bridge,
        )
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun addPlayer_trims_names_and_ignores_blank_input() {
        viewModel.addPlayer("   ")
        assertTrue("blank player name must be ignored", viewModel.state.value.players.isEmpty())

        viewModel.addPlayer("  Alex  ")
        viewModel.addPlayer("Sam")

        val players = viewModel.state.value.players
        assertEquals(2, players.size)
        assertEquals("Alex", players[0].name)
        assertEquals("Sam", players[1].name)
        assertEquals("player-1", players[0].id)
        assertEquals("player-2", players[1].id)
    }

    @Test
    fun removePlayer_removes_matching_player_only() {
        viewModel.addPlayer("Alex")
        viewModel.addPlayer("Sam")

        viewModel.removePlayer("player-1")

        val remaining = viewModel.state.value.players
        assertEquals(1, remaining.size)
        assertEquals("player-2", remaining.single().id)
        assertEquals("Sam", remaining.single().name)
    }

    @Test
    fun toggleMode_updates_selection_enforces_mix_tape_exclusion_and_guards_canStart() = runTest {
        viewModel.loadCatalogue()
        viewModel.addPlayer("Alex")
        assertTrue(viewModel.state.value.canStart)

        // Turning off all modes prevents starting
        for (mode in BridgeVocabulary.ALL_MODES) {
            viewModel.toggleMode(mode)
        }
        assertTrue(viewModel.state.value.selectedModeIds.isEmpty())
        assertFalse("canStart must be false when no mode is selected", viewModel.state.value.canStart)

        // Selecting vibe-check enables start; selecting mix-tape excludes vibe-check
        viewModel.toggleMode(BridgeVocabulary.MODE_VIBE_CHECK)
        assertTrue(viewModel.state.value.canStart)
        viewModel.toggleMode(BridgeVocabulary.MODE_MIX_TAPE)
        assertTrue(BridgeVocabulary.MODE_MIX_TAPE in viewModel.state.value.selectedModeIds)
        assertFalse(BridgeVocabulary.MODE_VIBE_CHECK in viewModel.state.value.selectedModeIds)

        // Selecting survivor excludes mix-tape
        viewModel.toggleMode(BridgeVocabulary.MODE_SURVIVOR)
        assertTrue(BridgeVocabulary.MODE_SURVIVOR in viewModel.state.value.selectedModeIds)
        assertFalse(BridgeVocabulary.MODE_MIX_TAPE in viewModel.state.value.selectedModeIds)
    }

    @Test
    fun togglePack_updates_selection_and_guards_canStart_when_empty() = runTest {
        viewModel.loadCatalogue()
        viewModel.addPlayer("Alex")
        assertEquals(setOf("pack-one"), viewModel.state.value.selectedPackIds)
        assertTrue(viewModel.state.value.canStart)

        viewModel.togglePack("pack-one")
        assertTrue(viewModel.state.value.selectedPackIds.isEmpty())
        assertFalse("canStart must be false when no pack is selected", viewModel.state.value.canStart)

        viewModel.togglePack("pack-one")
        assertEquals(setOf("pack-one"), viewModel.state.value.selectedPackIds)
        assertTrue(viewModel.state.value.canStart)
    }

    @Test
    fun startGame_requires_canStart_and_reports_success_or_bridge_failure() = runTest {
        viewModel.loadCatalogue()

        // Cannot start without players
        assertNull(viewModel.startGame())
        assertFalse(viewModel.state.value.isStarted)
        assertFalse(bridge.commands.contains("newSession"))

        // Starts cleanly when valid
        viewModel.addPlayer("Alex")
        val successFailure = viewModel.startGame()
        assertNull(successFailure)
        assertTrue(viewModel.state.value.isStarted)
        assertNull(viewModel.state.value.failure)
        assertTrue(bridge.commands.contains("newSession"))
        assertTrue(bridge.commands.contains("start"))

        // Propagates bridge failure
        bridge.failure = PhomuException.InvalidConfiguration(
            code = 1001u,
            messageKey = "errors.invalidConfig",
            context = emptyMap(),
        )
        val errorFailure = viewModel.startGame()
        assertNotNull(errorFailure)
        assertFalse(viewModel.state.value.isStarted)
        assertNotNull(viewModel.state.value.failure)
    }

    @Test
    fun handleScannedQr_applies_player_and_pack_and_reports_session_and_unknown_failures() {
        // Player QR intent adds player and clears failure
        bridge.qrIntentResult = PhomuQrIntent.Player("Jordan")
        val playerIntent = viewModel.handleScannedQr("@Jordan")
        assertEquals(PhomuQrIntent.Player("Jordan"), playerIntent)
        assertEquals(listOf("Jordan"), viewModel.state.value.players.map { it.name })
        assertNull(viewModel.state.value.failure)

        // Pack QR intent adds packId and clears failure
        bridge.qrIntentResult = PhomuQrIntent.Pack("pack-two")
        val packIntent = viewModel.handleScannedQr("https://phomu.de/?pack=pack-two")
        assertEquals(PhomuQrIntent.Pack("pack-two"), packIntent)
        assertTrue("pack-two" in viewModel.state.value.selectedPackIds)
        assertNull(viewModel.state.value.failure)

        // Session QR intent sets failure with sessionCode context
        bridge.qrIntentResult = PhomuQrIntent.Session("ABC123")
        val sessionIntent = viewModel.handleScannedQr("https://phomu.de/?session=ABC123")
        assertEquals(PhomuQrIntent.Session("ABC123"), sessionIntent)
        assertEquals("errors.invalidDraw", viewModel.state.value.failure?.messageKey)
        assertEquals("ABC123", viewModel.state.value.failure?.context?.get("sessionCode"))

        // Unknown QR intent sets failure with raw context
        bridge.qrIntentResult = PhomuQrIntent.Unknown("not-a-phomu-qr")
        val unknownIntent = viewModel.handleScannedQr("not-a-phomu-qr")
        assertEquals(PhomuQrIntent.Unknown("not-a-phomu-qr"), unknownIntent)
        assertEquals("errors.invalidDraw", viewModel.state.value.failure?.messageKey)
        assertEquals("not-a-phomu-qr", viewModel.state.value.failure?.context?.get("raw"))
    }

    @Test
    fun loadCatalogue_sets_failure_when_openCatalogue_throws() = runTest {
        bridge.openCatalogueFailure = PhomuException.InvalidConfiguration(
            code = 1001.toUShort(),
            messageKey = "errors.invalidConfig",
            context = emptyMap(),
        )

        viewModel.loadCatalogue()

        val state = viewModel.state.value
        assertFalse(state.isLoading)
        assertEquals("errors.invalidConfig", state.failure?.messageKey)
        assertTrue(state.packs.isEmpty())
    }

    @Test
    fun selection_setters_update_teamMode_endingCondition_difficulty_and_targetPoints() {
        viewModel.selectTeamMode(BridgeVocabulary.TEAM_MODE_FIXED)
        viewModel.selectEndingCondition(BridgeVocabulary.ENDING_CONDITION_ROUNDS)
        viewModel.selectDifficulty(BridgeVocabulary.DIFFICULTY_HARD)
        viewModel.selectTargetPoints(25L)

        val state = viewModel.state.value
        assertEquals(BridgeVocabulary.TEAM_MODE_FIXED, state.teamMode)
        assertEquals(BridgeVocabulary.ENDING_CONDITION_ROUNDS, state.endingCondition)
        assertEquals(BridgeVocabulary.DIFFICULTY_HARD, state.difficulty)
        assertEquals(25L, state.targetPoints)
    }

    @Test
    fun removePlayer_removes_player_from_all_team_memberships() {
        @Suppress("UNCHECKED_CAST")
        val stateField = LobbyViewModel::class.java.getDeclaredField("mutableState").apply {
            isAccessible = true
        }
        val mutableState = stateField.get(viewModel) as MutableStateFlow<LobbyUiState>
        mutableState.value = mutableState.value.copy(
            players = listOf(
                LobbyPlayer(id = "player-1", name = "Alex", teamId = "team-a"),
                LobbyPlayer(id = "player-2", name = "Sam", teamId = "team-a"),
            ),
            teams = listOf(
                LobbyTeam(id = "team-a", name = "Team A", playerIds = listOf("player-1", "player-2")),
            ),
        )

        viewModel.removePlayer("player-1")

        assertEquals(listOf("player-2"), viewModel.state.value.players.map { it.id })
        assertEquals(listOf("player-2"), viewModel.state.value.teams.single().playerIds)
    }

    @Test
    fun handleScannedQr_returns_null_and_sets_failure_when_bridge_throws_PhomuException() {
        bridge.qrIntentFailure = PhomuException.InvalidDraw(
            code = 1010.toUShort(),
            messageKey = "errors.invalidDraw",
            context = mapOf("raw" to "bad-qr"),
        )

        val intent = viewModel.handleScannedQr("bad-qr")

        assertNull(intent)
        assertEquals("errors.invalidDraw", viewModel.state.value.failure?.messageKey)
        assertEquals("bad-qr", viewModel.state.value.failure?.context?.get("raw"))
    }
}
