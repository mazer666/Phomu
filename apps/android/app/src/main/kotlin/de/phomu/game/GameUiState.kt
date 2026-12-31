package de.phomu.game

import de.phomu.bridge.BridgeFailure
import de.phomu.bridge.PlayerScore
import de.phomu.bridge.TeamScore

/**
 * The phase of the round, as the shell shows it.
 *
 * WHY the shell has an enumeration of its own: the base decides which phase
 * a round is in, and the shell draws it. The enumeration is the drawing, not
 * the decision — every value of it is read out of a view model of the base.
 */
enum class GamePhase {
    /** No round is running. */
    Idle,

    /** A card is being drawn. */
    Drawing,

    /** The question stands. */
    Question,

    /** The round is scored. */
    Scoring,

    /** The solution of the round is released. */
    Reveal,

    /** The game is over. */
    Finished,
}

/**
 * The solution of the round, as the shell shows it after the reveal.
 *
 * WHY the solution has its own type: in the question phase the shell has no
 * field that could carry the identity of the song. The type exists only
 * after the base has released it
 * (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule C-1).
 *
 * @param title the title of the song
 * @param artist the artist of the song
 * @param year the year of the release
 * @param isCorrect whether the answer of the pilot was correct
 * @param pointsAwarded the number of points that were awarded
 */
data class RevealContent(
    val title: String,
    val artist: String,
    val year: Int,
    val isCorrect: Boolean,
    val pointsAwarded: Int,
)

/**
 * One source the shell may play, as the base named it.
 *
 * @param source the identifier of the source
 * @param kind the kind of the source: `embed`, `preview-audio` or `deep-link`
 * @param location the location the shell has to open
 */
data class MediaCandidate(
    val source: String,
    val kind: String,
    val location: String,
)

/**
 * The plan of the base for the media of the round.
 *
 * @param candidates the sources, in the order they have to be tried
 * @param startSeconds the offset the playback starts at
 * @param endSeconds the offset the playback stops at
 */
data class MediaPlan(
    val candidates: List<MediaCandidate>,
    val startSeconds: Int,
    val endSeconds: Int?,
)

/**
 * The state of the game, as the shell draws it.
 *
 * WHY the state has no field for the song: in the question phase the base
 * does not hand the identity of the song over, and the shell must not have
 * one either. The field [reveal] is filled only after the base has released
 * the solution.
 *
 * @param phase the phase of the round
 * @param roundNumber the number of the round
 * @param mode the identifier of the mode of the round
 * @param hints the censored hints of the song
 * @param options the options the mode offers
 * @param timelineYears the years that lie on the timeline — the Timeline mode
 * @param pointsPossible the number of points the round is worth
 * @param answersLocked whether the answers are locked in
 * @param reveal the solution of the round, after the reveal
 * @param players the scores of the players
 * @param teams the scores of the teams
 * @param roundCount the number of rounds that were played
 * @param isGameOver whether the game is over
 * @param winnerId the identifier of the winner
 * @param mediaPlan the plan of the base for the media of the round
 * @param mediaErrorKey the i18n key of a media playback error or exhausted state
 * @param mediaAutoSkipSeconds the auto-skip countdown in seconds when all providers fail
 * @param failure the failure of the last command, if there was one
 * @param isBusy whether a command of the base is running
 */
data class GameUiState(
    val phase: GamePhase = GamePhase.Idle,
    val roundNumber: Int = 0,
    val mode: String = "",
    val hints: List<String> = emptyList(),
    val options: List<String> = emptyList(),
    val timelineYears: List<Int> = emptyList(),
    val pointsPossible: Int = 0,
    val answersLocked: Boolean = false,
    val reveal: RevealContent? = null,
    val players: List<PlayerScore> = emptyList(),
    val teams: List<TeamScore> = emptyList(),
    val roundCount: Int = 0,
    val isGameOver: Boolean = false,
    val winnerId: String? = null,
    val mediaPlan: MediaPlan? = null,
    val mediaErrorKey: String? = null,
    val mediaAutoSkipSeconds: Int? = null,
    val failure: BridgeFailure? = null,
    val isBusy: Boolean = false,
)
