package de.phomu.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import de.phomu.bridge.BridgeVocabulary
import de.phomu.browse.BrowseUiState
import de.phomu.ui.components.PhomuSecondaryButton
import de.phomu.ui.text.PhomuStrings

/**
 * The catalogue of the shell.
 *
 * WHAT: the list of the songs of the catalogue with the filters of the list.
 *
 * WHY the list shows what the base reports: the base owns the catalogue and
 * its selection rules; the shell asks for the songs and filters the list it
 * shows (docs/design/BUILD-CONTRACT.md § 4.1).
 *
 * @param state the state of the screen
 * @param strings the texts of the shell
 * @param onQueryChanged sets the search term
 * @param onTogglePack switches a pack of the filter on or off
 * @param onSelectDifficulty chooses the difficulty of the filter
 * @param onQrOnly switches the filter for the card deck on or off
 * @param onLyricsOnly switches the filter for the songs with lyrics on or off
 * @param onReset resets every filter
 * @param onBack returns to the previous screen
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BrowseScreen(
    state: BrowseUiState,
    strings: PhomuStrings,
    onQueryChanged: (String) -> Unit,
    onTogglePack: (String) -> Unit,
    onSelectDifficulty: (String?) -> Unit,
    onQrOnly: (Boolean) -> Unit,
    onLyricsOnly: (Boolean) -> Unit,
    onReset: () -> Unit,
    onBack: () -> Unit,
) {
    val focusManager = LocalFocusManager.current
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(strings.text("browse.title")) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = strings.text("common.back"),
                        )
                    }
                },
            )
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item {
                OutlinedTextField(
                    value = state.query,
                    onValueChange = onQueryChanged,
                    label = { Text(strings.text("browse.searchPlaceholder")) },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { focusManager.clearFocus() }),
                    trailingIcon = if (state.query.isNotEmpty()) {
                        {
                            IconButton(onClick = { onQueryChanged("") }) {
                                Icon(
                                    imageVector = Icons.Filled.Close,
                                    contentDescription = strings.text("common.close"),
                                )
                            }
                        }
                    } else {
                        null
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                )
            }
            item {
                Text(
                    text = strings.text("browse.filterOptions"),
                    style = MaterialTheme.typography.titleMedium,
                    modifier = Modifier.padding(horizontal = 16.dp),
                )
                FlowRow(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(
                        selected = state.difficulty == null,
                        onClick = { onSelectDifficulty(null) },
                        label = { Text(strings.text("common.all")) },
                    )
                    listOf(
                        BridgeVocabulary.DIFFICULTY_EASY to "browse.difficultyEasy",
                        BridgeVocabulary.DIFFICULTY_MEDIUM to "browse.difficultyMedium",
                        BridgeVocabulary.DIFFICULTY_HARD to "browse.difficultyHard",
                    ).forEach { entry ->
                        FilterChip(
                            selected = state.difficulty == entry.first,
                            onClick = { onSelectDifficulty(entry.first) },
                            label = { Text(strings.text(entry.second)) },
                        )
                    }
                    FilterChip(
                        selected = state.onlyQrCompatible,
                        onClick = { onQrOnly(!state.onlyQrCompatible) },
                        label = { Text(strings.text("browse.filterQr")) },
                    )
                    FilterChip(
                        selected = state.onlyWithLyrics,
                        onClick = { onLyricsOnly(!state.onlyWithLyrics) },
                        label = { Text(strings.text("browse.filterLyrics")) },
                    )
                }
            }
            item {
                PhomuSecondaryButton(
                    text = strings.text("browse.resetFilters"),
                    onClick = onReset,
                    modifier = Modifier.padding(horizontal = 16.dp),
                )
            }
            state.failure?.let { failure ->
                item {
                    Text(
                        text = strings.text(failure.messageKey),
                        color = MaterialTheme.colorScheme.error,
                        style = MaterialTheme.typography.bodyMedium,
                        modifier = Modifier
                            .padding(horizontal = 16.dp)
                            .semantics { liveRegion = LiveRegionMode.Polite },
                    )
                }
            }
            if (state.isLoading) {
                item {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        CircularProgressIndicator()
                        Text(
                            text = strings.text("common.loading"),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
            }
            if (!state.isLoading && state.failure == null && state.songs.isEmpty()) {
                item {
                    Column(
                        modifier = Modifier.padding(horizontal = 16.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        Text(
                            text = strings.text("browse.noSongsFound"),
                            style = MaterialTheme.typography.bodyLarge,
                        )
                        Text(
                            text = strings.text("browse.noSongsHint"),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
            }
            items(state.songs, key = { song -> song.id }) { song ->
                val difficultyLabel = difficultyLabelKey(song.difficulty)
                    ?.let { key -> strings.text(key) }
                    ?: song.difficulty
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 4.dp)
                        .semantics(mergeDescendants = true) {},
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = song.title,
                            style = MaterialTheme.typography.bodyLarge,
                        )
                        Text(
                            text = "${song.artist} · ${song.year} · $difficultyLabel",
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                    if (song.isQrCompatible) {
                        Text(
                            text = strings.text("browse.qrLabel"),
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
            }
        }
    }
}

private fun difficultyLabelKey(difficulty: String): String? = when (difficulty) {
    BridgeVocabulary.DIFFICULTY_EASY -> "browse.difficultyEasy"
    BridgeVocabulary.DIFFICULTY_MEDIUM -> "browse.difficultyMedium"
    BridgeVocabulary.DIFFICULTY_HARD -> "browse.difficultyHard"
    else -> null
}
