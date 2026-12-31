package de.phomu.game

import de.phomu.bridge.BridgeFailure
import de.phomu.bridge.BridgeVocabulary
import de.phomu.bridge.GameBridge
import de.phomu.bridge.PlayerScore
import de.phomu.bridge.TeamScore
import de.phomu.bridge.toBridgeFailure
import de.phomu.bridge.toPlayerScores
import de.phomu.bridge.toTeamScores
import org.phomu.bridge.PhomuCatalogHandle
import org.phomu.bridge.PhomuException
import org.phomu.bridge.PhomuGameConfig
import org.phomu.bridge.PhomuPlayer
import org.phomu.bridge.PhomuRoundView
import org.phomu.bridge.PhomuSessionHandle
import org.phomu.bridge.PhomuAnswer
import org.phomu.bridge.PhomuTeam
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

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
    val failure: BridgeFailure? = null,
    val isBusy: Boolean = false,
)

/**
 * The controller of a running game.
 *
 * WHAT: the shell's counterpart of a session of the base. It sends the
 * commands of the player to the base, reads the view models the base answers
 * with and publishes them as the state of the interface.
 *
 * WHY the controller decides nothing: every command it sends is answered by
 * the base, and the state it publishes is a projection of the answer. The
 * controller never computes a phase, a score or a winner
 * (docs/design/BUILD-CONTRACT.md § 2.4).
 *
 * WHY the controller is not a view model: the view model of Compose holds
 * the state of the screen; the controller holds the session. The two are
 * separated so that the session can be tested without Android.
 */
class GameController(
    private val bridge: GameBridge,
    private val now: () -> Long = { System.currentTimeMillis() },
    private val seed: () -> Long = { kotlin.random.Random.nextLong() },
) {

    /** The handle of the session of the base. */
    private var handle: PhomuSessionHandle? = null

    /** The state of the interface. */
    private val mutableState = MutableStateFlow(GameUiState())

    /** The state of the interface, as a stream. */
    val state: StateFlow<GameUiState> = mutableState.asStateFlow()

    /**
     * Creates the session and starts the game.
     *
     * @param config the configuration of the session
     * @param players the players of the session
     * @param teams the teams of the session
     * @param catalogue the catalogue the session draws from
     * @return the failure of the base, if there was one
     */
    fun start(
        config: PhomuGameConfig,
        players: List<PhomuPlayer>,
        teams: List<PhomuTeam>,
        catalogue: PhomuCatalogHandle?,
    ): BridgeFailure? = runCommand {
        val session = bridge.newSession(config, players, teams, catalogue, seed(), now())
        handle = session
        val view = bridge.start(session, now())
        mutableState.update {
            it.copy(
                isGameOver = false,
                winnerId = null,
            )
        }
        publish(view)
    }

    /**
     * Draws a song and opens the question phase.
     *
     * @return the failure of the base, if there was one
     */
    fun draw(): BridgeFailure? = runCommand {
        val session = requireHandle()
        publish(bridge.draw(session, BridgeVocabulary.DRAW_SOURCE_RANDOM, null))
    }

    /**
     * Submits the answer of the active player.
     *
     * @param answer the answer of the player
     * @param answeredInSeconds the time the answer took
     * @return the failure of the base, if there was one
     */
    fun answer(
        answer: PhomuAnswer,
        answeredInSeconds: Int?,
    ): BridgeFailure? = runCommand {
        val session = requireHandle()
        bridge.answer(session, answer, answeredInSeconds)
        // WHY the lock is asked for: the core refuses the reveal of a round
        // whose answers are not locked in. The shell therefore asks the core
        // to lock them in — and the core decides whether it may: a round with
        // more than one player is only locked when every answer is in.
        //
        // WHY the failure is not reported: the core refuses the lock while
        // an answer is missing, and that is not a failure of the round — it
        // is the state of the round.
        val locked = runCatching { bridge.lockAnswers(session) }.isSuccess
        // WHY snapshot instead of ScoreSnapshot.players: ScoreSnapshot only
        // contains the answering player and may omit names or other players.
        val snapshot = runCatching { bridge.snapshot(session) }.getOrNull()
        mutableState.update {
            it.copy(
                answersLocked = locked,
                players = snapshot?.players?.toPlayerScores() ?: it.players,
                teams = snapshot?.teamScores?.toTeamScores() ?: it.teams,
                roundCount = snapshot?.roundCount?.toInt() ?: it.roundCount,
            )
        }
    }

    /**
     * Releases the solution of the round.
     *
     * @return the failure of the base, if there was one
     */
    fun reveal(): BridgeFailure? = runCommand {
        val session = requireHandle()
        // WHY the lock before the reveal: the core refuses the reveal of a
        // round whose answers are not locked in. The shell asks for the lock
        // and reports the failure if it does not succeed — without it the
        // round could never be revealed.
        bridge.lockAnswers(session)
        val reveal = bridge.reveal(session)
        // WHY context() instead of addTimelineYear(): Session::submit_answer
        // in the core already applies the timeline year on a correct Timeline
        // answer, so the shell only reads the updated timeline from the core.
        val years = runCatching { bridge.context(session).timelineYears }
            .getOrDefault(mutableState.value.timelineYears)
        mutableState.update {
            it.copy(
                phase = GamePhase.Reveal,
                timelineYears = years,
                reveal = RevealContent(
                    title = reveal.title,
                    artist = reveal.artist,
                    year = reveal.year,
                    isCorrect = reveal.isCorrect,
                    pointsAwarded = reveal.pointsAwarded.toInt(),
                ),
                players = it.players,
            )
        }
    }

    /**
     * Adds a year to the timeline of the round.
     *
     * WHY the shell asks for it: the timeline of the round grows with every
     * correct answer, and the years are the rule of the base. A shell that
     * keeps its own timeline lets the two drift apart — and the core refuses
     * the next answer when they differ.
     *
     * @param year the year that joins the timeline
     * @return the failure of the base, if there was one
     */
    fun addTimelineYear(year: Int): BridgeFailure? = runCommand {
        val session = requireHandle()
        val years = bridge.addTimelineYear(session, year)
        mutableState.update { it.copy(timelineYears = years) }
    }

    /**
     * Removes a year from the timeline of the round.
     *
     * @param year the year that leaves the timeline
     * @return the failure of the base, if there was one
     */
    fun removeTimelineYear(year: Int): BridgeFailure? = runCommand {
        val session = requireHandle()
        val years = bridge.removeTimelineYear(session, year)
        mutableState.update { it.copy(timelineYears = years) }
    }

    /**
     * Uses a helper of the round — the decade hint or the joker.
     *
     * WHY the base decides: the helpers cost points, and the cost is a rule
     * of the base. The command returns the penalty in points.
     *
     * @param cheat the identifier of the helper
     * @return the failure of the base, if there was one
     */
    fun useCheat(cheat: String): BridgeFailure? = runCommand {
        val session = requireHandle()
        bridge.cheat(session, cheat)
    }

    /**
     * The decade of the song of the round — the hint of the Timeline mode.
     *
     * WHY the base answers: the decade is the year of the song, and the year
     * is the answer of the mode. Only the base may turn it into a hint.
     *
     * @return the decade, or nothing when the round has no song
     */
    fun decadeHint(): Int? {
        val session = handle ?: return null
        return runCatching { bridge.decadeHint(session) }.getOrNull()
    }

    /**
     * Ends the round without an answer — the timeout.
     *
     * WHY the shell needs it: a round that nobody answered has to be
     * closable. Without this command the game stops at the second round.
     *
     * @return the failure of the base, if there was one
     */
    fun timeout(): BridgeFailure? = runCommand {
        val session = requireHandle()
        val reveal = bridge.timeout(session)
        mutableState.update {
            it.copy(
                phase = GamePhase.Reveal,
                answersLocked = true,
                reveal = RevealContent(
                    title = reveal.title,
                    artist = reveal.artist,
                    year = reveal.year,
                    isCorrect = reveal.isCorrect,
                    pointsAwarded = reveal.pointsAwarded.toInt(),
                ),
                players = it.players,
            )
        }
    }

    /**
     * Closes the round and prepares the next one.
     *
     * @return the failure of the base, if there was one
     */
    fun nextRound(): BridgeFailure? = runCommand {
        val session = requireHandle()
        publish(bridge.nextRound(session, now()))
    }

    /**
     * Ends the game.
     *
     * @return the failure of the base, if there was one
     */
    fun end(): BridgeFailure? = runCommand {
        val session = requireHandle()
        val over = bridge.end(session, mutableState.value.winnerId)
        mutableState.update {
            it.copy(
                phase = GamePhase.Finished,
                isGameOver = true,
                winnerId = over.winnerId,
                players = over.players.toPlayerScores(),
                teams = over.teamScores.toTeamScores(),
            )
        }
    }

    /**
     * The plan of the base for the media of the round.
     *
     * @return the plan, or `null` when the base has none
     */
    fun mediaPlan(): MediaPlan? {
        val session = handle ?: return null
        val plan = runCatching { bridge.mediaPlan(session) }.getOrNull() ?: return null
        return MediaPlan(
            candidates = plan.candidates.map {
                MediaCandidate(source = it.source, kind = it.kind, location = it.location)
            },
            startSeconds = plan.startSeconds.toInt(),
            endSeconds = plan.endSeconds?.toInt(),
        )
    }

    /**
     * The scores of the session, read from the base.
     *
     * @return the failure of the base, if there was one
     */
    fun refreshScores(): BridgeFailure? = runCommand {
        val session = handle ?: return@runCommand
        val snapshot = bridge.snapshot(session)
        mutableState.update {
            it.copy(
                players = snapshot.players.toPlayerScores(),
                teams = snapshot.teamScores.toTeamScores(),
                roundCount = snapshot.roundCount.toInt(),
            )
        }
    }

    /**
     * Refreshes scores from the session snapshot without clearing or throwing
     * on transient bridge errors.
     */
    private fun refreshScoresSafely(session: PhomuSessionHandle) {
        val snapshot = runCatching { bridge.snapshot(session) }.getOrNull() ?: return
        mutableState.update {
            it.copy(
                players = snapshot.players.toPlayerScores(),
                teams = snapshot.teamScores.toTeamScores(),
                roundCount = snapshot.roundCount.toInt(),
            )
        }
    }

    /**
     * Publishes the view of the base as the state of the interface.
     *
     * @param view the view of the base
     */
    private fun publish(view: PhomuRoundView) {
        val phase = when (view) {
            is PhomuRoundView.Drawing -> GamePhase.Drawing
            is PhomuRoundView.Question -> GamePhase.Question
            is PhomuRoundView.Scoring -> GamePhase.Scoring
        }
        mutableState.update { current ->
            when (view) {
                is PhomuRoundView.Drawing -> current.copy(
                    phase = phase,
                    roundNumber = view.roundNumber.toInt(),
                    mode = view.mode,
                    hints = emptyList(),
                    options = emptyList(),
                    timelineYears = emptyList(),
                    pointsPossible = 0,
                    answersLocked = false,
                    reveal = null,
                )

                is PhomuRoundView.Question -> current.copy(
                    phase = phase,
                    roundNumber = view.roundNumber.toInt(),
                    mode = view.mode,
                    hints = view.hints,
                    options = view.options,
                    // WHY the context comes from the base: the base owns the
                    // timeline of the round. The shell receives the years that
                    // lie on it — and nothing about the slots, because the
                    // slots depend on the year of the song, and the year of
                    // the song is the answer of the round.
                    timelineYears = view.context.timelineYears,
                    pointsPossible = view.pointsPossible.toInt(),
                    answersLocked = view.answersLocked,
                    reveal = null,
                )

                is PhomuRoundView.Scoring -> current.copy(
                    phase = phase,
                    roundNumber = view.roundNumber.toInt(),
                    mode = view.mode,
                    isGameOver = true,
                    winnerId = view.winnerId ?: current.winnerId,
                )
            }
        }
        if (view is PhomuRoundView.Scoring) {
            handle?.let { refreshScoresSafely(it) }
        }
    }

    /**
     * Runs a command of the base and publishes its failure.
     *
     * @param command the command of the base
     * @return the failure of the base, if there was one
     */
    private fun runCommand(command: () -> Unit): BridgeFailure? = try {
        mutableState.update { it.copy(isBusy = true, failure = null) }
        command()
        null
    } catch (failure: PhomuException) {
        val mapped = failure.toBridgeFailure()
        mutableState.update { it.copy(failure = mapped) }
        mapped
    } finally {
        mutableState.update { it.copy(isBusy = false) }
    }

    /**
     * The handle of the session.
     *
     * @return the handle of the session
     */
    private fun requireHandle(): PhomuSessionHandle = handle
        ?: throw IllegalStateException("the session has not been started")
}
