package de.phomu.bridge

import org.phomu.bridge.PhomuAnswer
import org.phomu.bridge.PhomuCapabilities
import org.phomu.bridge.PhomuCatalogEntry
import org.phomu.bridge.PhomuCatalogHandle
import org.phomu.bridge.PhomuGameConfig
import org.phomu.bridge.PhomuGameOverSnapshot
import org.phomu.bridge.PhomuMediaOutcomeDecision
import org.phomu.bridge.PhomuMediaPlan
import org.phomu.bridge.PhomuPackInfo
import org.phomu.bridge.PhomuPlayer
import org.phomu.bridge.PhomuPlayerScore
import org.phomu.bridge.PhomuQrIntent
import org.phomu.bridge.PhomuRevealView
import org.phomu.bridge.PhomuRoundContext
import org.phomu.bridge.PhomuRoundView
import org.phomu.bridge.PhomuScoreSnapshot
import org.phomu.bridge.PhomuSessionHandle
import org.phomu.bridge.PhomuSessionSnapshot
import org.phomu.bridge.PhomuSongIdentity
import org.phomu.bridge.PhomuSongSummary
import org.phomu.bridge.PhomuTeam
import org.phomu.bridge.PhomuTeamScore

/**
 * The operations the shell sends to the base.
 *
 * WHAT: the surface of the base that the shell uses — the version check, the
 * catalogue, the session and the media plan.
 *
 * WHY an interface and not the generated bindings directly: the state
 * holders of the shell are tested without the native library. The interface
 * is the seam; the implementation that talks to the generated bindings is
 * [UniFfiGameBridge].
 *
 * WHY the DTOs of the bridge are used instead of new Kotlin types: the DTOs
 * are the contract of the surface. A second definition of every DTO in the
 * shell would be a second truth
 * (docs/design/BUILD-CONTRACT.md § 2.3).
 */
interface GameBridge {

    /**
     * The version of the exported surface.
     *
     * @return the version, for example `1.0.0`
     */
    fun abiVersion(): String

    /**
     * Whether the version of the base lies inside a bracket.
     *
     * @param minimum the lowest version the shell accepts
     * @param maximum the highest version the shell accepts
     * @return `true` when the shell may run against the base
     */
    fun abiAccepts(minimum: Triple<Int, Int, Int>, maximum: Triple<Int, Int, Int>): Boolean

    /**
     * Every major version of the surface the base still serves.
     *
     * @return the supported versions
     */
    fun abiVersions(): List<String>

    /**
     * Negotiates the capabilities the base offers for the declaration of a shell.
     *
     * @param shell the capabilities declared by the shell
     * @return the effective capabilities supported by both shell and base
     */
    fun capabilities(shell: PhomuCapabilities): PhomuCapabilities

    /**
     * Opens the catalogue.
     *
     * @param source the bytes of the catalogue artefact
     * @return the handle of the catalogue
     */
    fun openCatalogue(source: String): PhomuCatalogHandle

    /**
     * The packs of an open catalogue.
     *
     * @param handle the handle of the catalogue
     * @return the packs of the catalogue
     */
    fun cataloguePacks(handle: PhomuCatalogHandle): List<PhomuPackInfo>

    /**
     * The songs of an open catalogue.
     *
     * @param handle the handle of the catalogue
     * @param packs the packs to filter by; an empty list returns every song
     * @return the summaries of the songs
     */
    fun catalogueSongs(handle: PhomuCatalogHandle, packs: List<String>): List<PhomuSongSummary>

    /**
     * Browse-safe metadata of an open catalogue, optionally filtered by packs.
     *
     * @param handle the handle of the catalogue
     * @param packs the packs to filter by; an empty list returns every song
     * @return the browse entries of the songs
     */
    fun catalogueBrowse(handle: PhomuCatalogHandle, packs: List<String>): List<PhomuCatalogEntry>

    /**
     * Creates a session.
     *
     * @param config the configuration of the session
     * @param players the players of the session
     * @param teams the teams of the session
     * @param catalogue the catalogue the session draws from
     * @param seed the seed of the random generator
     * @param nowMs the current time in milliseconds
     * @return the handle of the session
     */
    fun newSession(
        config: PhomuGameConfig,
        players: List<PhomuPlayer>,
        teams: List<PhomuTeam>,
        catalogue: PhomuCatalogHandle?,
        seed: Long,
        nowMs: Long,
    ): PhomuSessionHandle

    /**
     * The state of a session.
     *
     * @param handle the handle of the session
     * @return the snapshot of the session
     */
    fun snapshot(handle: PhomuSessionHandle): PhomuSessionSnapshot

    /**
     * Starts the game.
     *
     * @param handle the handle of the session
     * @param nowMs the current time in milliseconds
     * @return the view of the round
     */
    fun start(handle: PhomuSessionHandle, nowMs: Long): PhomuRoundView

    /**
     * Draws a song and opens the question phase.
     *
     * @param handle the handle of the session
     * @param source the source of the draw
     * @param song the song of a scanned card
     * @return the view of the round
     */
    fun draw(handle: PhomuSessionHandle, source: String, song: String?): PhomuRoundView

    /**
     * Submits the answer of the active player.
     *
     * @param handle the handle of the session
     * @param answer the answer of the player
     * @param answeredInSeconds the time the answer took
     * @return the scores after the answer
     */
    fun answer(
        handle: PhomuSessionHandle,
        answer: PhomuAnswer,
        answeredInSeconds: Int?,
    ): PhomuScoreSnapshot

    /**
     * Releases the solution of the round.
     *
     * @param handle the handle of the session
     * @return the view of the reveal
     */
    fun reveal(handle: PhomuSessionHandle): PhomuRevealView

    /**
     * Closes the round and prepares the next one.
     *
     * @param handle the handle of the session
     * @param nowMs the current time in milliseconds
     * @return the view of the next round
     */
    fun nextRound(handle: PhomuSessionHandle, nowMs: Long): PhomuRoundView

    /**
     * Ends the game.
     *
     * @param handle the handle of the session
     * @param winnerId the identifier of the winner
     * @return the state of the game at its end
     */
    fun end(handle: PhomuSessionHandle, winnerId: String?): PhomuGameOverSnapshot

    /**
     * The plan of the base for the media of the running round.
     *
     * @param handle the handle of the session
     * @return the plan
     */
    fun mediaPlan(handle: PhomuSessionHandle): PhomuMediaPlan

    /**
     * Reports the playback outcome of a candidate in the running round's media plan.
     *
     * @param handle the handle of the session
     * @param candidateIndex the index of the candidate in the media plan
     * @param outcome the playback outcome identifier from [BridgeVocabulary]
     * @return the decision of the base
     */
    fun reportMediaOutcome(
        handle: PhomuSessionHandle,
        candidateIndex: Int,
        outcome: String,
    ): PhomuMediaOutcomeDecision

    /**
     * The i18n key of a game event.
     *
     * @param event the event of the base
     * @return the key
     */
    fun messageKey(event: String): String

    /**
     * Locks the answers of the round in.
     *
     * WHY the shell needs it: the reveal refuses a round whose answers are
     * not locked in. Without this command the shell can never release the
     * solution of a round.
     *
     * @param handle the handle of the session
     * @return the snapshot of the session
     */
    fun lockAnswers(handle: PhomuSessionHandle): PhomuSessionSnapshot

    /**
     * Ends the round without an answer — the timeout.
     *
     * WHY the shell needs it: a round that nobody answered has to be
     * closable. Without this command the shell stops at the second round.
     *
     * @param handle the handle of the session
     * @return the view of the reveal
     */
    fun timeout(handle: PhomuSessionHandle): PhomuRevealView

    /**
     * Moves the round into another phase.
     *
     * @param handle the handle of the session
     * @param phase the phase the round moves into
     * @return the snapshot of the session
     */
    fun advancePhase(handle: PhomuSessionHandle, phase: String): PhomuSessionSnapshot

    /**
     * Submits an answer that the shell judged itself.
     *
     * @param handle the handle of the session
     * @param playerId the player who answered
     * @param answer the answer of the player
     * @param isCorrect whether the shell thinks the answer is right
     * @param pointsAwarded the points the shell awards
     * @param answeredInSeconds the time the answer took
     * @return the snapshot of the session
     */
    fun answerRaw(
        handle: PhomuSessionHandle,
        playerId: String,
        answer: String,
        isCorrect: Boolean,
        pointsAwarded: Long,
        answeredInSeconds: Int?,
    ): PhomuSessionSnapshot

    /**
     * Credits or debits points of a player or a team.
     *
     * @param handle the handle of the session
     * @param entityId the player or the team
     * @param points the points
     * @return the snapshot of the session
     */
    fun awardPoints(
        handle: PhomuSessionHandle,
        entityId: String,
        points: Long,
    ): PhomuSessionSnapshot

    /**
     * Starts the timeline of the round with the given years.
     *
     * @param handle the handle of the session
     * @param years the years of the timeline
     * @return the years of the timeline
     */
    fun initTimeline(handle: PhomuSessionHandle, years: List<Int>): List<Int>

    /**
     * Adds a year to the timeline of the round.
     *
     * @param handle the handle of the session
     * @param year the year that joins the timeline
     * @return the years of the timeline
     */
    fun addTimelineYear(handle: PhomuSessionHandle, year: Int): List<Int>

    /**
     * Removes a year from the timeline of the round.
     *
     * @param handle the handle of the session
     * @param year the year that leaves the timeline
     * @return the years of the timeline
     */
    fun removeTimelineYear(handle: PhomuSessionHandle, year: Int): List<Int>

    /**
     * The context of the round — the years of the timeline and the pack of
     * the song.
     *
     * @param handle the handle of the session
     * @return the context
     */
    fun context(handle: PhomuSessionHandle): PhomuRoundContext

    /**
     * The decade of the song of the round — the hint of the Timeline mode.
     *
     * @param handle the handle of the session
     * @return the decade, or nothing when the round has no song
     */
    fun decadeHint(handle: PhomuSessionHandle): Int?

    /**
     * The options of the Vibe-Check with the cheat applied.
     *
     * @param handle the handle of the session
     * @return the options
     */
    fun vibeOptionsWithCheat(handle: PhomuSessionHandle): List<String>

    /**
     * Uses a helper of the round — the decade hint or the joker.
     *
     * @param handle the handle of the session
     * @param cheat the identifier of the helper
     * @return the penalty of the helper in points
     */
    fun cheat(handle: PhomuSessionHandle, cheat: String): Long

    /**
     * The identity of the song of the round.
     *
     * WHY the shell needs it: the modes that need the identity during the
     * round ask the base for it. The question carries no field for it.
     *
     * @param handle the handle of the session
     * @return the identity of the song
     */
    fun disclose(handle: PhomuSessionHandle): PhomuSongIdentity

    /**
     * Skips a song that cannot be played.
     *
     * @param handle the handle of the session
     * @return the view of the round
     */
    fun skipBrokenSong(handle: PhomuSessionHandle): PhomuRoundView

    /**
     * Assigns a player to a team — or removes the player from the team.
     *
     * @param handle the handle of the session
     * @param playerId the player
     * @param teamId the team, or nothing to remove the player from the team
     * @return the snapshot of the session
     */
    fun assignPlayerToTeam(
        handle: PhomuSessionHandle,
        playerId: String,
        teamId: String?,
    ): PhomuSessionSnapshot

    /**
     * Removes a team and clears the memberships.
     *
     * @param handle the handle of the session
     * @param teamId the team
     * @return the snapshot of the session
     */
    fun removeTeam(handle: PhomuSessionHandle, teamId: String): PhomuSessionSnapshot

    /**
     * Sets every score back to zero.
     *
     * @param handle the handle of the session
     * @return the snapshot of the session
     */
    fun resetScores(handle: PhomuSessionHandle): PhomuSessionSnapshot

    /**
     * Replaces the configuration of the session.
     *
     * @param handle the handle of the session
     * @param config the configuration
     * @return the snapshot of the session
     */
    fun setConfig(handle: PhomuSessionHandle, config: PhomuGameConfig): PhomuSessionSnapshot

    /**
     * Restores the state of the generator of the session.
     *
     * @param handle the handle of the session
     * @param state the state of the generator
     * @return the snapshot of the session
     */
    fun restoreRngState(handle: PhomuSessionHandle, state: Long): PhomuSessionSnapshot

    /**
     * Serializes the session into an opaque JSON state string.
     *
     * @param handle the handle of the session
     * @return the serialized state JSON
     */
    fun toState(handle: PhomuSessionHandle): String

    /**
     * Restores a session from a serialized JSON state string.
     *
     * @param stateJson the serialized state JSON
     * @param catalogue the catalogue the session draws from
     * @return the handle of the restored session
     */
    fun fromState(stateJson: String, catalogue: PhomuCatalogHandle?): PhomuSessionHandle

    /**
     * Classifies a scanned QR payload in the base.
     *
     * @param raw the raw QR payload
     * @param catalogue the open catalogue, if available
     * @return the classified intent
     */
    fun qrParseIntent(raw: String, catalogue: PhomuCatalogHandle?): PhomuQrIntent

    /**
     * Draws a specific song by identifier and opens the question phase.
     *
     * @param handle the handle of the session
     * @param songId the identifier of the song
     * @return the view of the round
     */
    fun drawById(handle: PhomuSessionHandle, songId: String): PhomuRoundView
}

/**
 * The score of a player, as the shell shows it.
 *
 * WHY a small type instead of the DTO of the bridge: the scoreboard of the
 * shell needs the identifier, the name, the score and the team of a player —
 * and nothing else. The type is a *view* of the DTO, not a copy of it.
 *
 * @param id the identifier of the player
 * @param name the name of the player
 * @param score the score of the player
 * @param teamId the identifier of the team, if the player is in one
 */
data class PlayerScore(
    val id: String,
    val name: String,
    val score: Long,
    val teamId: String?,
)

/**
 * The score of a team, as the shell shows it.
 *
 * @param id the identifier of the team
 * @param score the score of the team
 */
data class TeamScore(
    val id: String,
    val score: Long,
)

/**
 * The scores of the players, as the shell shows them.
 *
 * @param players the scores of the players
 */
fun List<PhomuPlayerScore>.toPlayerScores(): List<PlayerScore> = map {
    PlayerScore(
        id = it.id,
        name = it.name,
        score = it.score,
        teamId = it.teamId,
    )
}

/**
 * The scores of the teams, as the shell shows them.
 *
 * @param teams the scores of the teams
 */
fun List<PhomuTeamScore>.toTeamScores(): List<TeamScore> = map {
    TeamScore(id = it.id, score = it.score)
}
