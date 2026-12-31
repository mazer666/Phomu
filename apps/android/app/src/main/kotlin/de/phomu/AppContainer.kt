package de.phomu

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.preferencesDataStore
import de.phomu.bridge.AbiBracket
import de.phomu.bridge.GameBridge
import de.phomu.bridge.UniFfiGameBridge
import de.phomu.catalogue.AssetReader
import de.phomu.catalogue.Catalogue
import de.phomu.catalogue.CatalogueRepository
import de.phomu.game.GameController
import de.phomu.game.SessionPersistence
import de.phomu.game.SharedPrefsSessionPersistence
import de.phomu.platform.AudioFocusController
import de.phomu.platform.MusicPlayer
import de.phomu.settings.SettingsRepository
import org.phomu.bridge.PhomuCapabilities
import org.phomu.bridge.PhomuCatalogHandle

/**
 * The storage of the settings of the shell.
 *
 * WHY the name is fixed: the data store of the application is addressed by
 * its name, and a second name would be a second storage.
 */
private val Context.phomuSettings: DataStore<Preferences> by preferencesDataStore(
    name = "phomu-settings",
)

/**
 * The reader of the assets of the application.
 *
 * WHY the shell reads the asset and the base parses it: the base performs no
 * file system access; the bytes arrive from the shell
 * (docs/design/BUILD-CONTRACT.md § 1.2, rule 1).
 */
class AndroidAssetReader(private val context: Context) : AssetReader {
    override fun read(name: String): String =
        context.assets.open(name).bufferedReader().use { reader -> reader.readText() }
}

/**
 * The dependencies of the shell.
 *
 * WHY a container and not a framework: the shell has five dependencies, and
 * a framework that solves the problem of five dependencies would be more
 * code than the container. The container exists so that the tests can build
 * the same graph with a bridge that does not need the native library.
 *
 * WHY the container holds one game controller: the phone shell plays one game
 * at a time, and a second session would replace the first one.
 */
class AppContainer(context: Context) {

    /** The context of the application. */
    private val applicationContext: Context = context.applicationContext

    /** The bridge of the base. */
    val bridge: GameBridge = UniFfiGameBridge()

    /** The catalogue of the application. */
    val catalogueRepository: CatalogueRepository = CatalogueRepository(
        bridge = bridge,
        assets = AndroidAssetReader(applicationContext),
    )

    /** The settings of the application. */
    val settingsRepository: SettingsRepository = SettingsRepository(
        applicationContext.phomuSettings,
    )

    /** The persistence of the running session. */
    val sessionPersistence: SessionPersistence = SharedPrefsSessionPersistence(applicationContext)

    /** The controller of the running game. */
    val gameController: GameController = GameController(
        bridge = bridge,
        persistence = sessionPersistence,
    )

    /** The audio focus of the application. */
    val audioFocusController: AudioFocusController = AudioFocusController(applicationContext)

    /** The player of the preview audio. */
    val musicPlayer: MusicPlayer = MusicPlayer(audioFocusController)

    /** Opens and caches the shared catalogue of the application. */
    suspend fun sharedCatalogue(): Catalogue = catalogueRepository.open()

    /** Returns the handle of the shared catalogue, or `null` when opening fails. */
    suspend fun sharedCatalogueHandle(): PhomuCatalogHandle? =
        runCatching { sharedCatalogue().handle }.getOrNull()

    /**
     * Verifies that the native bridge satisfies [AbiBracket] and negotiates
     * [ANDROID_CAPABILITIES].
     */
    fun verifyBridgeCompatibility(): PhomuCapabilities =
        verifyBridgeCompatibility(bridge)

    companion object {
        /** The media and platform capabilities declared by the Android shell. */
        val ANDROID_CAPABILITIES: PhomuCapabilities = PhomuCapabilities(
            canPlayPreviewAudio = true,
            canEmbedYoutube = false,
            canEmbedSpotify = false,
            canEmbedAmazon = false,
            canOpenDeepLinks = true,
            canPlayInBackground = false,
        )

        /**
         * Verifies that [bridge] satisfies [AbiBracket] and negotiates
         * [ANDROID_CAPABILITIES].
         */
        fun verifyBridgeCompatibility(bridge: GameBridge): PhomuCapabilities {
            check(AbiBracket.accepts(bridge)) {
                "Incompatible phomu_ffi ABI version: ${bridge.abiVersion()} " +
                    "(supported: ${bridge.abiVersions()})"
            }
            return bridge.capabilities(ANDROID_CAPABILITIES)
        }
    }
}
