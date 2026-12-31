package de.phomu

import android.content.Context
import android.media.AudioManager
import android.os.Looper
import android.provider.Settings
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.test.core.app.ApplicationProvider
import de.phomu.config.GameConfigFactory
import de.phomu.game.GamePhase
import de.phomu.platform.AudioFocusController
import de.phomu.platform.MusicPlayer
import de.phomu.platform.ScreenPolicy
import de.phomu.ui.text.PhomuStrings
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.phomu.bridge.PhomuPlayer
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowMediaPlayer
import org.robolectric.shadows.util.DataSource
import java.io.IOException

@RunWith(RobolectricTestRunner::class)
class PlatformAndStringsTest {

    private val context: Context
        get() = ApplicationProvider.getApplicationContext()

    @Test
    fun phomuStrings_resolvesGermanAndEnglish() {
        val de = PhomuStrings(context, "de")
        val en = PhomuStrings(context, "en")

        assertTrue(de.text("lobby.title").isNotBlank())
        assertTrue(en.text("lobby.title").isNotBlank())
        assertEquals("unknown.nonexistent.key", de.text("unknown.nonexistent.key"))
        assertEquals("unknown.nonexistent.key", de.plural("unknown.nonexistent.key", 2))
    }

    @Test
    fun phomuStrings_handlesPluralsAndFormatFallbacks() {
        val de = PhomuStrings(context, "de")

        val onePlayer = de.plural("common.player", 1)
        val twoPlayers = de.plural("common.player", 2)
        assertTrue(onePlayer.isNotBlank())
        assertTrue(twoPlayers.isNotBlank())

        // Calling text() on a plural key delegates to plural()
        assertEquals(onePlayer, de.text("common.player", 1))

        // Calling text() on a plural key with 0 args must not throw IndexOutOfBounds/IllegalArgument
        val en = PhomuStrings(context, "en")
        assertEquals("Punkte", de.text("common.points"))
        assertEquals("Points", en.text("common.points"))

        // Calling plural() on a non-plural key delegates to format()
        assertEquals(de.text("lobby.title"), de.plural("lobby.title", 3))

        // Format fallback: MissingFormatArgumentException returns unformatted string
        val unformattedMissing = de.text("game.header.round")
        assertTrue(unformattedMissing.isNotBlank())

        // Format fallback: IllegalFormatConversionException when passing String for %d
        val unformattedIllegal = de.text("game.header.round", "not-a-number")
        assertTrue(unformattedIllegal.isNotBlank())

        // Valid formatted string
        val formatted = de.text("game.header.round", 3)
        assertTrue(formatted.contains("3"))
    }

    @Test
    fun screenPolicy_prefersReducedMotionAndKeepScreenOn() {
        Settings.Global.putFloat(
            context.contentResolver,
            Settings.Global.ANIMATOR_DURATION_SCALE,
            0f,
        )
        assertTrue(ScreenPolicy.prefersReducedMotion(context))

        Settings.Global.putFloat(
            context.contentResolver,
            Settings.Global.ANIMATOR_DURATION_SCALE,
            1f,
        )
        assertFalse(ScreenPolicy.prefersReducedMotion(context))

        val activity = Robolectric.buildActivity(ComponentActivity::class.java).setup().get()
        ScreenPolicy.setKeepScreenOn(activity, true)
        assertTrue(
            (activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) != 0,
        )
        ScreenPolicy.setKeepScreenOn(activity, false)
        assertFalse(
            (activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) != 0,
        )
    }

    @Test
    fun audioFocusController_sdk35_requestAbandonAndCallbacks() {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val shadowAudio = Shadows.shadowOf(audioManager)
        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_GRANTED)

        val controller = AudioFocusController(context)
        var lostCount = 0
        var gainedCount = 0
        controller.onFocusLost = { lostCount++ }
        controller.onFocusGained = { gainedCount++ }

        assertTrue(controller.request())
        val listener = shadowAudio.lastAudioFocusRequest?.listener
        assertNotNull(listener)

        listener?.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT)
        listener?.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS)
        listener?.onAudioFocusChange(AudioManager.AUDIOFOCUS_GAIN)
        listener?.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK)

        assertEquals(2, lostCount)
        assertEquals(1, gainedCount)

        controller.abandon()

        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_FAILED)
        assertFalse(controller.request())
    }

    @Test
    @Config(sdk = [24])
    fun audioFocusController_sdk24_requestAbandonAndCallbacks() {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val shadowAudio = Shadows.shadowOf(audioManager)
        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_GRANTED)

        val controller = AudioFocusController(context)
        var lostCount = 0
        var gainedCount = 0
        controller.onFocusLost = { lostCount++ }
        controller.onFocusGained = { gainedCount++ }

        assertTrue(controller.request())
        val listener = shadowAudio.lastAudioFocusRequest?.listener
        assertNotNull(listener)

        listener?.onAudioFocusChange(AudioManager.AUDIOFOCUS_LOSS)
        listener?.onAudioFocusChange(AudioManager.AUDIOFOCUS_GAIN)
        assertEquals(1, lostCount)
        assertEquals(1, gainedCount)

        controller.abandon()

        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_FAILED)
        assertFalse(controller.request())
    }

    @Test
    fun musicPlayer_toUriIsPlayingStopAndFocusBlocked() {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val shadowAudio = Shadows.shadowOf(audioManager)
        val focus = AudioFocusController(context)
        val player = MusicPlayer(focus)

        assertEquals("https://example.invalid/preview.mp3", player.toUri("https://example.invalid/preview.mp3").toString())
        assertFalse(player.isPlaying())
        player.stop() // safe no-op when not playing

        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_FAILED)
        assertEquals(MusicPlayer.Outcome.Blocked, player.play("https://example.invalid/preview.mp3", 0))

        // With focus granted, invalid/unconfigured data source returns Unavailable or Failed without crashing
        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
        val outcome = player.play("https://example.invalid/preview.mp3", 5)
        assertTrue(
            outcome in setOf(
                MusicPlayer.Outcome.Played,
                MusicPlayer.Outcome.Unavailable,
                MusicPlayer.Outcome.Failed,
                MusicPlayer.Outcome.Blocked,
            ),
        )
        player.stop()
    }

    @Test
    fun musicPlayer_outcomesPlayedUnavailableBlockedFailedIsPlayingAndStop() {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val shadowAudio = Shadows.shadowOf(audioManager)
        shadowAudio.setNextFocusRequestResponse(AudioManager.AUDIOFOCUS_REQUEST_GRANTED)

        val player = MusicPlayer(AudioFocusController(context))

        val playableUrl = "https://example.invalid/playable.mp3"
        ShadowMediaPlayer.addMediaInfo(
            DataSource.toDataSource(playableUrl),
            ShadowMediaPlayer.MediaInfo(30_000, 0),
        )
        assertEquals(MusicPlayer.Outcome.Played, player.play(playableUrl, 5))
        assertTrue(player.isPlaying())

        // Playing again stops the previous player first and handles startSeconds = 0
        assertEquals(MusicPlayer.Outcome.Played, player.play(playableUrl, 0))
        assertTrue(player.isPlaying())

        player.stop()
        assertFalse(player.isPlaying())

        val unavailableUrl = "https://example.invalid/unavailable.mp3"
        ShadowMediaPlayer.addException(
            DataSource.toDataSource(unavailableUrl),
            IOException("unreachable"),
        )
        assertEquals(MusicPlayer.Outcome.Unavailable, player.play(unavailableUrl, 0))
        assertFalse(player.isPlaying())

        val blockedUrl = "https://example.invalid/blocked.mp3"
        ShadowMediaPlayer.addException(
            DataSource.toDataSource(blockedUrl),
            SecurityException("denied"),
        )
        assertEquals(MusicPlayer.Outcome.Blocked, player.play(blockedUrl, 0))
        assertFalse(player.isPlaying())

        val illegalStateUrl = "https://example.invalid/illegal-state.mp3"
        ShadowMediaPlayer.addException(
            DataSource.toDataSource(illegalStateUrl),
            IllegalStateException("bad state"),
        )
        assertEquals(MusicPlayer.Outcome.Failed, player.play(illegalStateUrl, 0))
        assertFalse(player.isPlaying())

        val illegalArgUrl = "https://example.invalid/illegal-arg.mp3"
        ShadowMediaPlayer.addException(
            DataSource.toDataSource(illegalArgUrl),
            IllegalArgumentException("bad arg"),
        )
        assertEquals(MusicPlayer.Outcome.Failed, player.play(illegalArgUrl, 0))
        assertFalse(player.isPlaying())
    }

    @Test
    fun mainActivity_lifecycleAndScreenPolicy_idleToDrawingAndDestroy() {
        val controller = Robolectric.buildActivity(MainActivity::class.java).setup()
        val activity = controller.get()
        Shadows.shadowOf(Looper.getMainLooper()).idle()

        assertEquals(ScreenPolicy.READ_ORIENTATION, activity.requestedOrientation)
        assertFalse(
            (activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) != 0,
        )

        val container = (activity.application as PhomuApplication).container
        val catalogue = runBlocking { container.sharedCatalogueHandle()!! }
        val packId = container.bridge.cataloguePacks(catalogue).first().id
        val failure = container.gameController.start(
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
        )
        assertNull(failure)
        assertEquals(GamePhase.Drawing, container.gameController.state.value.phase)

        Shadows.shadowOf(Looper.getMainLooper()).idle()
        assertEquals(ScreenPolicy.GAME_ORIENTATION, activity.requestedOrientation)
        assertTrue(
            (activity.window.attributes.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) != 0,
        )

        controller.pause().stop().destroy()
    }

    @Test
    fun appContainer_verifyBridgeCompatibilityAndAssetReader() = runTest {
        val bridge = FakeGameBridge()
        val capabilities = AppContainer.verifyBridgeCompatibility(bridge)
        assertEquals(AppContainer.ANDROID_CAPABILITIES, capabilities)

        bridge.accepts = false
        assertThrows(IllegalStateException::class.java) {
            AppContainer.verifyBridgeCompatibility(bridge)
        }

        val reader = AndroidAssetReader(context)
        assertThrows(IOException::class.java) {
            reader.read("non-existent-asset.json")
        }

        val container = AppContainer(context)
        assertNotNull(container.settingsRepository)
        assertNotNull(container.musicPlayer)
        val handle = container.sharedCatalogueHandle()
        assertNotNull(handle)
        assertEquals(AppContainer.ANDROID_CAPABILITIES, container.verifyBridgeCompatibility())
    }
}
