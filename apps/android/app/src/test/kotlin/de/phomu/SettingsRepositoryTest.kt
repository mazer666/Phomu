package de.phomu

import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import de.phomu.settings.AppSettings
import de.phomu.settings.SettingsRepository
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

/**
 * Unit tests for [AppSettings] defaults and [SettingsRepository] DataStore
 * persistence round-trips.
 */
class SettingsRepositoryTest {

    @get:Rule
    val temporaryFolder = TemporaryFolder()

    @Test
    fun appSettings_defaults_match_expected_values() {
        val defaults = AppSettings()

        assertEquals("de", defaults.language)
        assertEquals("jackbox", defaults.theme)
        assertEquals("youtube", defaults.musicProvider)
        assertTrue(defaults.audioEnabled)
        assertEquals("de", AppSettings.DEFAULT_LANGUAGE)
        assertEquals("jackbox", AppSettings.DEFAULT_THEME)
        assertEquals("youtube", AppSettings.DEFAULT_PROVIDER)
    }

    @Test
    fun settings_flow_emits_defaults_when_datastore_is_empty() = runTest {
        val dataStore = PreferenceDataStoreFactory.create(
            scope = backgroundScope,
            produceFile = { temporaryFolder.newFile("empty_settings.preferences_pb") },
        )
        val repository = SettingsRepository(dataStore)

        assertEquals(AppSettings(), repository.settings.first())
    }

    @Test
    fun setters_persist_and_emit_updated_settings() = runTest {
        val dataStore = PreferenceDataStoreFactory.create(
            scope = backgroundScope,
            produceFile = { temporaryFolder.newFile("roundtrip_settings.preferences_pb") },
        )
        val repository = SettingsRepository(dataStore)

        repository.setLanguage("en")
        repository.setTheme("minimal")
        repository.setMusicProvider("spotify-free")
        repository.setAudioEnabled(false)

        assertEquals(
            AppSettings(
                language = "en",
                theme = "minimal",
                musicProvider = "spotify-free",
                audioEnabled = false,
            ),
            repository.settings.first(),
        )

        repository.setAudioEnabled(true)
        assertTrue(repository.settings.first().audioEnabled)
    }
}
