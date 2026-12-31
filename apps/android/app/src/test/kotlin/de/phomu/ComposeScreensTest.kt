package de.phomu

import android.content.Context
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.unit.dp
import androidx.test.core.app.ApplicationProvider
import de.phomu.bridge.BridgeFailure
import de.phomu.bridge.BridgeVocabulary
import de.phomu.bridge.PlayerScore
import de.phomu.browse.BrowseUiState
import de.phomu.config.GameConfigFactory
import de.phomu.game.GameController
import de.phomu.game.GamePhase
import de.phomu.game.GameUiState
import de.phomu.game.ModeAnswerInput
import de.phomu.game.RevealContent
import de.phomu.lobby.LobbyPlayer
import de.phomu.lobby.LobbyUiState
import de.phomu.platform.MusicPlayer
import de.phomu.platform.PreviewAudioPlayer
import de.phomu.settings.AppSettings
import de.phomu.ui.PhomuTestTags
import de.phomu.ui.components.PhomuCard
import de.phomu.ui.components.PhomuCardBack
import de.phomu.ui.components.PhomuChoiceRow
import de.phomu.ui.components.PhomuIconButton
import de.phomu.ui.components.PhomuLabelledValue
import de.phomu.ui.components.PhomuPrimaryButton
import de.phomu.ui.components.PhomuSecondaryButton
import de.phomu.ui.navigation.GameMediaEffect
import de.phomu.ui.navigation.PhomuNavigation
import de.phomu.ui.navigation.shouldFetchMediaPlan
import de.phomu.ui.screens.BrowseScreen
import de.phomu.ui.screens.GameOverScreen
import de.phomu.ui.screens.GameScreen
import de.phomu.ui.screens.LobbyScreen
import de.phomu.ui.screens.SettingsScreen
import de.phomu.ui.screens.TimelineTable
import de.phomu.ui.text.PhomuStrings
import de.phomu.ui.theme.PhomuTheme
import de.phomu.ui.theme.THEME_NAMES
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.phomu.bridge.PhomuCatalogEntry
import org.phomu.bridge.PhomuPackInfo
import org.phomu.bridge.PhomuPlayer
import org.robolectric.RobolectricTestRunner

@RunWith(RobolectricTestRunner::class)
class ComposeScreensTest {

    @get:Rule
    val composeRule = createComposeRule()

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    private val strings: PhomuStrings
        get() = PhomuStrings(context, "de")

    @Test
    fun phomuTheme_allThemesLightAndDark_andComponents() {
        var themeIndex by mutableStateOf(0)
        var dark by mutableStateOf(true)
        var primaryClicks = 0
        var secondaryClicks = 0
        var iconClicks = 0

        val allThemes = THEME_NAMES + "unknown-fallback"
        composeRule.setContent {
            PhomuTheme(themeName = allThemes[themeIndex], darkTheme = dark) {
                PhomuCard(title = "Card Title") {
                    PhomuIconButton(
                        icon = Icons.Filled.Settings,
                        description = "Settings Icon",
                        onClick = { iconClicks++ },
                    )
                    PhomuChoiceRow {
                        PhomuPrimaryButton(
                            text = "Primary Action",
                            onClick = { primaryClicks++ },
                            testTag = "comp-primary",
                        )
                        PhomuSecondaryButton(
                            text = "Secondary Action",
                            onClick = { secondaryClicks++ },
                            testTag = "comp-secondary",
                        )
                    }
                    PhomuLabelledValue(name = "Score", value = "42")
                    PhomuCardBack(modifier = Modifier.size(120.dp, 160.dp))
                }
            }
        }

        for (i in allThemes.indices) {
            for (isDark in listOf(true, false)) {
                composeRule.runOnUiThread {
                    themeIndex = i
                    dark = isDark
                }
                composeRule.waitForIdle()
                composeRule.onNodeWithText("PHOMU").assertIsDisplayed()
            }
        }

        composeRule.onNodeWithTag("comp-primary").performClick()
        composeRule.onNodeWithTag("comp-secondary").performClick()
        composeRule.onNodeWithContentDescription("Settings Icon").performClick()

        assertEquals(1, primaryClicks)
        assertEquals(1, secondaryClicks)
        assertEquals(1, iconClicks)
    }

    @Test
    fun lobbyScreen_loadingFailureAndInteractions() {
        val s = strings
        var state by mutableStateOf(
            LobbyUiState(
                isLoading = true,
                failure = BridgeFailure(1, "common.error", emptyMap()),
            ),
        )
        val addedPlayers = mutableListOf<String>()
        val removedPlayers = mutableListOf<String>()
        val toggledModes = mutableListOf<String>()
        val toggledPacks = mutableListOf<String>()
        var started = false
        var openedBrowse = false
        var openedSettings = false

        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                LobbyScreen(
                    state = state,
                    strings = s,
                    onAddPlayer = { addedPlayers.add(it) },
                    onRemovePlayer = { removedPlayers.add(it) },
                    onToggleMode = { toggledModes.add(it) },
                    onTogglePack = { toggledPacks.add(it) },
                    onStart = { started = true },
                    onOpenBrowse = { openedBrowse = true },
                    onOpenSettings = { openedSettings = true },
                )
            }
        }

        composeRule.onNodeWithText(s.text("common.loading")).assertIsDisplayed()
        composeRule.onNodeWithText(s.text("common.error")).assertIsDisplayed()
        composeRule.onNodeWithText(s.text("lobby.pleaseSelect")).assertIsDisplayed()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).assertIsNotEnabled()

        composeRule.runOnUiThread {
            state = LobbyUiState(
                players = listOf(LobbyPlayer("p1", "Alice"), LobbyPlayer("p2", "Bob")),
                packs = listOf(PhomuPackInfo("pack-1", "80s Hits", "packs.80s", 50u)),
                selectedPackIds = setOf("pack-1"),
                selectedModeIds = setOf("timeline", "hint-master"),
                isLoading = false,
            )
        }
        composeRule.waitForIdle()

        composeRule.onNodeWithText("Alice").assertIsDisplayed()
        composeRule.onNodeWithContentDescription(s.text("lobby.player.removeAria", "Alice")).performClick()
        assertEquals(listOf("p1"), removedPlayers)

        composeRule.onNodeWithText(s.text("lobby.step1.namePlaceholder")).performTextInput("Charlie")
        composeRule.onNodeWithContentDescription(s.text("lobby.step1.addPlayerTooltip")).performClick()
        assertEquals(listOf("Charlie"), addedPlayers)

        composeRule.onNodeWithText(s.text("lobby.step1.namePlaceholder")).performTextInput("Dana")
        composeRule.onNodeWithText(s.text("lobby.step1.namePlaceholder")).performImeAction()
        assertTrue(addedPlayers.contains("Dana"))

        composeRule.onNode(hasScrollToIndexAction())
            .performScrollToNode(hasText(s.text("lobby.modes.more")))
        composeRule.onNodeWithText(s.text("lobby.modes.more")).performClick()
        composeRule.onNode(hasScrollToIndexAction())
            .performScrollToNode(hasText(s.text("modes.vibe-check.name")))
        composeRule.onNodeWithText(s.text("modes.vibe-check.name")).performClick()
        assertEquals(listOf("vibe-check"), toggledModes)

        composeRule.onNode(hasScrollToIndexAction())
            .performScrollToNode(hasText("80s Hits (50)"))
        composeRule.onNodeWithText("80s Hits (50)").performClick()
        assertEquals(listOf("pack-1"), toggledPacks)

        composeRule.onNodeWithContentDescription(s.text("browse.title")).performClick()
        composeRule.onNodeWithContentDescription(s.text("common.settings")).performClick()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).assertIsEnabled().performClick()

        assertTrue(openedBrowse)
        assertTrue(openedSettings)
        assertTrue(started)
    }

    @Test
    fun gameScreen_allPhasesAndModes() {
        val s = strings
        var state by mutableStateOf(
            GameUiState(
                phase = GamePhase.Idle,
                roundNumber = 1,
                mode = "timeline",
                players = listOf(PlayerScore("p1", "Alice", 10, null)),
            ),
        )
        var drawn = 0
        val answers = mutableListOf<ModeAnswerInput>()
        var revealed = 0
        var nextRounds = 0
        var skipped = 0
        var left = 0

        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                GameScreen(
                    state = state,
                    strings = s,
                    onDraw = { drawn++ },
                    onAnswer = { answers.add(it) },
                    onReveal = { revealed++ },
                    onNextRound = { nextRounds++ },
                    onLeave = { left++ },
                    onSkipBrokenSong = { skipped++ },
                )
            }
        }

        // Idle -> Draw
        composeRule.onNodeWithText("PHOMU").assertIsDisplayed()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        assertEquals(1, drawn)

        // Question: Timeline + mediaErrorKey + mediaAutoSkipSeconds
        composeRule.runOnUiThread {
            state = state.copy(
                phase = GamePhase.Question,
                mode = "timeline",
                timelineYears = listOf(1980, 1990),
                mediaErrorKey = "common.error",
                mediaAutoSkipSeconds = 5,
            )
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("game.music.skipIn", 5)).assertIsDisplayed()
        composeRule.onNodeWithText(s.text("game.question.reroll")).performClick()
        assertEquals(1, skipped)

        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0)).performClick()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        assertEquals(ModeAnswerInput.Timeline(0), answers.last())

        // Question: Hint-Master
        composeRule.runOnUiThread {
            state = state.copy(
                mode = "hint-master",
                hints = listOf("Hint 1", "Hint 2"),
                mediaErrorKey = null,
                mediaAutoSkipSeconds = null,
            )
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Hint 1").assertIsDisplayed()
        composeRule.onNodeWithText(s.text("common.next")).performClick()
        composeRule.onNodeWithText("Hint 2").assertIsDisplayed()
        composeRule.onNodeWithText(s.text("modes.hintMaster.knewBoth")).performClick()
        assertEquals(ModeAnswerInput.HintMaster(2, "both"), answers.last())

        // Question: Survivor
        composeRule.runOnUiThread { state = state.copy(mode = "survivor") }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("modes.survivor.yes")).performClick()
        assertEquals(ModeAnswerInput.Survivor(true), answers.last())

        // Question: Vibe-Check, Lyrics, Cover-Confusion
        composeRule.runOnUiThread {
            state = state.copy(mode = "vibe-check", options = listOf("Happy", "Sad"))
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Happy").performClick()
        assertEquals(ModeAnswerInput.VibeCheck("Happy", false), answers.last())

        composeRule.runOnUiThread {
            state = state.copy(mode = "lyrics", options = listOf("Song A", "Song B"))
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Song A").performClick()
        assertEquals(ModeAnswerInput.Lyrics("Song A"), answers.last())

        composeRule.runOnUiThread {
            state = state.copy(mode = "cover-confusion", options = listOf("Album X"))
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Album X").performClick()
        assertEquals(ModeAnswerInput.CoverConfusion(0, "Album X", null), answers.last())

        // Locked Question -> Reveal button
        composeRule.runOnUiThread { state = state.copy(answersLocked = true) }
        composeRule.waitForIdle()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        assertEquals(1, revealed)

        // Reveal (exercises PhomuStrings.text("common.points") with 0 args)
        composeRule.runOnUiThread {
            state = state.copy(
                phase = GamePhase.Reveal,
                reveal = RevealContent(
                    title = "Bohemian Rhapsody",
                    artist = "Queen",
                    year = 1975,
                    isCorrect = true,
                    pointsAwarded = 3,
                ),
            )
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("game.feedback.correctLabel")).assertIsDisplayed()
        composeRule.onNodeWithText("Bohemian Rhapsody").assertIsDisplayed()
        composeRule.onNodeWithText("Queen").assertIsDisplayed()
        composeRule.onNodeWithText("1975").assertIsDisplayed()
        composeRule.onNodeWithText("${s.text("common.points")}: 3").assertIsDisplayed()

        composeRule.runOnUiThread {
            state = state.copy(
                reveal = RevealContent(
                    title = "Dancing Queen",
                    artist = "ABBA",
                    year = 1976,
                    isCorrect = false,
                    pointsAwarded = 0,
                ),
            )
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("game.feedback.wrongLabel")).assertIsDisplayed()

        // Scoring & Finished
        composeRule.runOnUiThread { state = state.copy(phase = GamePhase.Scoring) }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("projector.phase.scoring")).assertIsDisplayed()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        assertEquals(1, nextRounds)

        composeRule.runOnUiThread { state = state.copy(phase = GamePhase.Finished) }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("projector.phase.gameover")).assertIsDisplayed()

        // Scoreboard dialog & Exit dialog
        composeRule.onNodeWithContentDescription(s.text("game.scoreboard.title")).performClick()
        composeRule.onNodeWithText("Alice").assertIsDisplayed()
        composeRule.onNodeWithText(s.text("common.close")).performClick()

        composeRule.onNodeWithContentDescription(s.text("game.header.exitAriaLabel")).performClick()
        composeRule.onNodeWithText(s.text("common.confirm")).performClick()
        assertEquals(1, left)
    }

    @Test
    fun timelineTable_scrollAndSelect() {
        val s = strings
        var selectedSlot by mutableStateOf<Int?>(null)
        composeRule.setContent {
            PhomuTheme("spotify", darkTheme = true) {
                TimelineTable(
                    state = GameUiState(
                        phase = GamePhase.Question,
                        mode = "timeline",
                        timelineYears = listOf(1960, 1970, 1980, 1990, 2000, 2010),
                    ),
                    strings = s,
                    selected = selectedSlot,
                    onSelect = { selectedSlot = it },
                )
            }
        }

        composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(1)).performClick()
        assertEquals(1, selectedSlot)
        composeRule.onNodeWithContentDescription(s.text("modes.timeline.later")).performClick()
    }

    @Test
    fun browseScreen_loadingFailureEmptyAndPopulated() {
        val s = strings
        var state by mutableStateOf(
            BrowseUiState(
                isLoading = true,
                failure = BridgeFailure(1, "common.error", emptyMap()),
            ),
        )
        val queries = mutableListOf<String>()
        val difficulties = mutableListOf<String?>()
        var qrToggled = false
        var lyricsToggled = false
        var resetCount = 0
        var backCount = 0

        composeRule.setContent {
            PhomuTheme("musicwall", darkTheme = false) {
                BrowseScreen(
                    state = state,
                    strings = s,
                    onQueryChanged = { queries.add(it) },
                    onTogglePack = {},
                    onSelectDifficulty = { difficulties.add(it) },
                    onQrOnly = { qrToggled = it },
                    onLyricsOnly = { lyricsToggled = it },
                    onReset = { resetCount++ },
                    onBack = { backCount++ },
                )
            }
        }

        composeRule.onNodeWithText(s.text("common.loading")).assertIsDisplayed()
        composeRule.onNodeWithText(s.text("common.error")).assertIsDisplayed()

        // Empty state
        composeRule.runOnUiThread {
            state = BrowseUiState(isLoading = false, failure = null, songs = emptyList())
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("browse.noSongsFound")).assertIsDisplayed()

        // Populated state + search + filters
        composeRule.runOnUiThread {
            state = BrowseUiState(
                query = "abba",
                isLoading = false,
                songs = listOf(
                    PhomuCatalogEntry(
                        id = "s1",
                        title = "Dancing Queen",
                        artist = "ABBA",
                        year = 1976,
                        genre = "Pop",
                        difficulty = BridgeVocabulary.DIFFICULTY_EASY,
                        packs = listOf("p1"),
                        supportedModes = listOf("timeline"),
                        isQrCompatible = true,
                        hasLyrics = true,
                    ),
                    PhomuCatalogEntry(
                        id = "s2",
                        title = "Unknown Diff",
                        artist = "Band",
                        year = 2001,
                        genre = "Rock",
                        difficulty = "custom",
                        packs = listOf("p1"),
                        supportedModes = listOf("timeline"),
                        isQrCompatible = false,
                        hasLyrics = false,
                    ),
                ),
            )
        }
        composeRule.waitForIdle()

        composeRule.onNodeWithText("Dancing Queen").assertIsDisplayed()
        composeRule.onNodeWithText(s.text("browse.qrLabel")).assertIsDisplayed()
        composeRule.onNodeWithContentDescription(s.text("common.close")).performClick()
        assertEquals(listOf(""), queries)

        composeRule.onNodeWithText(s.text("browse.difficultyMedium")).performClick()
        assertEquals(listOf(BridgeVocabulary.DIFFICULTY_MEDIUM), difficulties)

        composeRule.onNodeWithText(s.text("browse.filterQr")).performClick()
        composeRule.onNodeWithText(s.text("browse.filterLyrics")).performClick()
        composeRule.onNodeWithText(s.text("browse.resetFilters")).performClick()
        composeRule.onNodeWithContentDescription(s.text("common.back")).performClick()

        assertTrue(qrToggled)
        assertTrue(lyricsToggled)
        assertEquals(1, resetCount)
        assertEquals(1, backCount)
    }

    @Test
    fun settingsScreen_interactions() {
        val s = strings
        var languageChanged: String? = null
        var themeChanged: String? = null
        var providerChanged: String? = null
        var audioChanged: Boolean? = null
        var backCount = 0

        composeRule.setContent {
            PhomuTheme("youtube", darkTheme = true) {
                SettingsScreen(
                    settings = AppSettings(),
                    strings = s,
                    onLanguageChanged = { languageChanged = it },
                    onThemeChanged = { themeChanged = it },
                    onProviderChanged = { providerChanged = it },
                    onAudioChanged = { audioChanged = it },
                    onBack = { backCount++ },
                )
            }
        }

        composeRule.onNodeWithText("English").performClick()
        composeRule.onAllNodesWithText(s.text("themes.spotify")).onFirst().performClick()
        composeRule.onNodeWithText("Apple Music").performClick()
        composeRule.onNodeWithText(s.text("settings.sections.audioTitle")).performScrollTo().performClick()
        composeRule.onNodeWithContentDescription(s.text("common.back")).performClick()

        assertEquals("en", languageChanged)
        assertEquals("spotify", themeChanged)
        assertEquals(BridgeVocabulary.PROVIDER_APPLE_MUSIC, providerChanged)
        assertEquals(false, audioChanged)
        assertEquals(1, backCount)
    }

    @Test
    fun gameOverScreen_withAndWithoutWinner() {
        val s = strings
        var winner by mutableStateOf<String?>("Alice")
        var playAgain = 0
        var newLobby = 0
        var backToMenu = 0

        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                GameOverScreen(
                    winnerName = winner,
                    players = listOf(
                        PlayerScore("p1", "Alice", 12, null),
                        PlayerScore("p2", "Bob", 8, null),
                    ),
                    strings = s,
                    onPlayAgain = { playAgain++ },
                    onNewLobby = { newLobby++ },
                    onBackToMenu = { backToMenu++ },
                )
            }
        }

        composeRule.onNodeWithText(s.text("gameover.winner", "Alice")).assertIsDisplayed()
        composeRule.onNodeWithText("Alice").assertIsDisplayed()
        composeRule.onNodeWithText("${s.text("common.points")}: 12").assertIsDisplayed()
        composeRule.onNodeWithText("Bob").assertIsDisplayed()
        composeRule.onNodeWithText("${s.text("common.points")}: 8").assertIsDisplayed()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        composeRule.onNodeWithText(s.text("gameover.newLobby")).performClick()
        composeRule.onNodeWithText(s.text("gameover.backToMenu")).performClick()

        assertEquals(1, playAgain)
        assertEquals(1, newLobby)
        assertEquals(1, backToMenu)

        composeRule.runOnUiThread { winner = null }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("common.finish")).assertIsDisplayed()
    }

    @Test
    fun phomuNavigation_andGameMediaEffect() {
        assertTrue(shouldFetchMediaPlan(GamePhase.Question))
        assertFalse(shouldFetchMediaPlan(GamePhase.Drawing))
        assertFalse(shouldFetchMediaPlan(GamePhase.Idle))

        val container = AppContainer(context)
        runBlocking {
            container.sessionPersistence.clear()
            container.settingsRepository.setLanguage("de")
        }

        val bridge = FakeGameBridge()
        val controller = GameController(bridge)
        var stopped = 0
        val player = object : PreviewAudioPlayer {
            override fun play(location: String, startSeconds: Int): MusicPlayer.Outcome = MusicPlayer.Outcome.Played
            override fun stop() {
                stopped++
            }
        }
        var phase by mutableStateOf(GamePhase.Drawing)
        composeRule.setContent {
            GameMediaEffect(
                controller = controller,
                player = player,
                phase = phase,
                roundNumber = 1,
                audioEnabled = false,
            )
            PhomuNavigation(container = container)
        }
        composeRule.waitForIdle()
        assertTrue(stopped >= 1)

        composeRule.runOnUiThread { phase = GamePhase.Question }
        composeRule.waitForIdle()

        // PhomuNavigation starts at LobbyScreen and can navigate to Browse and Settings
        val s = strings
        composeRule.onAllNodesWithText(s.text("lobby.title")).onFirst().assertIsDisplayed()
        composeRule.onNodeWithContentDescription(s.text("browse.title")).performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("browse.title")).assertIsDisplayed()
        composeRule.onNodeWithContentDescription(s.text("common.back")).performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithContentDescription(s.text("common.settings")).performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("common.settings")).assertIsDisplayed()
    }

    @Test
    fun phomuNavigation_settingsLobbyGameAndLeaveFlow() {
        val s = strings
        val container = AppContainer(context)
        runBlocking {
            container.sessionPersistence.clear()
            container.settingsRepository.setLanguage("de")
        }

        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                PhomuNavigation(container = container)
            }
        }
        composeRule.waitForIdle()

        // Navigate to Settings and exercise all callbacks
        composeRule.onNodeWithContentDescription(s.text("common.settings")).performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithText("English").performClick()
        composeRule.waitForIdle()
        composeRule.onNodeWithText("Deutsch").performClick()
        composeRule.waitForIdle()
        composeRule.onAllNodesWithText(s.text("themes.spotify")).onFirst().performClick()
        composeRule.onNodeWithText("Apple Music").performClick()
        composeRule.onNodeWithText(s.text("settings.sections.audioTitle")).performScrollTo().performClick()
        composeRule.onNodeWithContentDescription(s.text("common.back")).performClick()
        composeRule.waitForIdle()

        // Add a player in Lobby and start the game
        composeRule.onNodeWithText(s.text("lobby.step1.namePlaceholder")).performTextInput("Alice")
        composeRule.onNodeWithText(s.text("lobby.step1.namePlaceholder")).performImeAction()
        composeRule.waitForIdle()
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        composeRule.waitForIdle()

        // In GameScreen (Drawing -> Question -> Answer -> Leave)
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        composeRule.waitForIdle()
        val gameState = container.gameController.state.value
        when (gameState.mode) {
            BridgeVocabulary.MODE_TIMELINE -> {
                composeRule.onNodeWithTag(PhomuTestTags.timelineSlot(0)).performClick()
                composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
            }
            BridgeVocabulary.MODE_HINT_MASTER -> {
                composeRule.onNodeWithText(s.text("modes.hintMaster.knewBoth")).performClick()
            }
            BridgeVocabulary.MODE_SURVIVOR -> {
                composeRule.onNodeWithText(s.text("modes.survivor.yes")).performClick()
            }
            else -> {
                composeRule.onNodeWithText(gameState.options.first()).performClick()
            }
        }
        composeRule.waitForIdle()

        composeRule.onNodeWithContentDescription(s.text("game.header.exitAriaLabel")).performClick()
        composeRule.onNodeWithText(s.text("common.confirm")).performClick()
        composeRule.waitUntil(timeoutMillis = 5_000) {
            composeRule.onAllNodesWithText(s.text("lobby.title"))
                .fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithContentDescription(s.text("common.settings")).assertIsDisplayed()
    }

    private fun seedGameOverSession(container: AppContainer) = runBlocking {
        container.settingsRepository.setLanguage("de")
        val catalogue = container.sharedCatalogueHandle()
        val packId = container.bridge.cataloguePacks(catalogue!!).first().id
        val session = container.bridge.newSession(
            config = GameConfigFactory.create(
                selectedModes = listOf("timeline"),
                selectedPacks = listOf(packId),
            ),
            players = listOf(
                PhomuPlayer(
                    id = "p1",
                    name = "Alice",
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
        container.bridge.start(session, 1_000L)
        container.bridge.end(session, "p1")
        container.sessionPersistence.save(container.bridge.toState(session))
    }

    @Test
    fun phomuNavigation_restoresGameOver_playAgain() {
        val s = strings
        val container = AppContainer(context)
        seedGameOverSession(container)
        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                PhomuNavigation(container = container)
            }
        }
        composeRule.waitUntil(timeoutMillis = 5_000) {
            composeRule.onAllNodesWithText(s.text("gameover.playAgain"))
                .fetchSemanticsNodes().isNotEmpty()
        }
        composeRule.onNodeWithTag(PhomuTestTags.PRIMARY_ACTION).performClick()
        composeRule.waitForIdle()
        composeRule.onAllNodesWithText(s.text("lobby.title")).onFirst().assertIsDisplayed()
    }

    @Test
    fun phomuNavigation_restoresGameOver_newLobbyClearsSession() {
        val s = strings
        val container = AppContainer(context)
        seedGameOverSession(container)
        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                PhomuNavigation(container = container)
            }
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("gameover.newLobby")).performClick()
        composeRule.waitForIdle()
        composeRule.onAllNodesWithText(s.text("lobby.title")).onFirst().assertIsDisplayed()
        composeRule.waitUntil(timeoutMillis = 2_000) {
            runBlocking { container.sessionPersistence.load() == null }
        }
    }

    @Test
    fun phomuNavigation_restoresGameOver_backToMenuClearsSession() {
        val s = strings
        val container = AppContainer(context)
        seedGameOverSession(container)
        composeRule.setContent {
            PhomuTheme("jackbox", darkTheme = true) {
                PhomuNavigation(container = container)
            }
        }
        composeRule.waitForIdle()
        composeRule.onNodeWithText(s.text("gameover.backToMenu")).performClick()
        composeRule.waitForIdle()
        composeRule.onAllNodesWithText(s.text("lobby.title")).onFirst().assertIsDisplayed()
        composeRule.waitUntil(timeoutMillis = 2_000) {
            runBlocking { container.sessionPersistence.load() == null }
        }
    }
}
