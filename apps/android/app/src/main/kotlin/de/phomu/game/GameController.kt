package de.phomu.game

import de.phomu.bridge.BridgeFailure
import de.phomu.bridge.BridgeVocabulary
import de.phomu.bridge.GameBridge
import de.phomu.bridge.toBridgeFailure
import de.phomu.bridge.toPlayerScores
import de.phomu.bridge.toTeamScores
import org.phomu.bridge.PhomuCatalogHandle
import org.phomu.bridge.PhomuException
import org.phomu.bridge.PhomuGameConfig
import org.phomu.bridge.PhomuMediaOutcomeDecision
import org.phomu.bridge.PhomuPlayer
import org.phomu.bridge.PhomuRoundView
import org.phomu.bridge.PhomuSessionHandle
import org.phomu.bridge.PhomuAnswer
import org.phomu.bridge.PhomuRevealView
import org.phomu.bridge.PhomuTeam
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.util.concurrent.atomic.AtomicLong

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
    private val seed: () -> Long = { kotlin.random.Random.nextLong(0L, Long.MAX_VALUE) },
    private val persistence: SessionPersistence? = null,
    private val persistenceScope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO),
) {

    /** The handle of the session of the base. */
    private var handle: PhomuSessionHandle? = null

    /** The state of the interface. */
    private val mutableState = MutableStateFlow(GameUiState())

    /** The state of the interface, as a stream. */
    val state: StateFlow<GameUiState> = mutableState.asStateFlow()

    /** The mutex that serializes the writes to the persistence. */
    private val persistenceMutex = Mutex()

    /**
     * The generation of the persistence.
     *
     * WHY a generation: a write that was started before a clear must not
     * write after the clear. Every clear raises the generation, and a write
     * of an older generation is dropped instead of resurrecting the session.
     */
    private val persistenceGeneration = AtomicLong(0)
    /** The jobs of the writes that are still in flight. */
    private val persistJobs = mutableSetOf<Job>()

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
        persistState(session)
    }

    /**
     * Draws a song and opens the question phase.
     *
     * @return the failure of the base, if there was one
     */
    fun draw(): BridgeFailure? = runCommand {
        val session = requireHandle()
        publish(bridge.draw(session, BridgeVocabulary.DRAW_SOURCE_RANDOM, null))
        persistState(session)
    }

    /**
     * Draws a specific song by identifier and opens the question phase.
     *
     * @param songId the identifier of the song
     * @return the failure of the base, if there was one
     */
    fun drawById(songId: String): BridgeFailure? = runCommand {
        val session = requireHandle()
        publish(bridge.drawById(session, songId))
        persistState(session)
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
        persistState(session)
    }

    /**
     * Releases the solution of the round.
     *
     * @return the failure of the base, if there was one
     */
    fun reveal(): BridgeFailure? = runCommand {
        val session = requireHandle()
        // WHY the lock before the reveal: the core refuses the reveal of a
        // round whose answers are not locked in.
        bridge.lockAnswers(session)
        val reveal = bridge.reveal(session)
        // WHY context() instead of addTimelineYear(): Session::submit_answer
        // in the core already applies the timeline year on a correct Timeline
        // answer, so the shell only reads the updated timeline from the core.
        val years = runCatching { bridge.context(session).timelineYears }
            .getOrDefault(mutableState.value.timelineYears)
        publishReveal(reveal, years, lockAnswers = mutableState.value.answersLocked)
        persistState(session)
    }

    /**
     * Adds a year to the timeline of the round.
     *
     * @param year the year that joins the timeline
     * @return the failure of the base, if there was one
     */
    fun addTimelineYear(year: Int): BridgeFailure? = runCommand {
        val session = requireHandle()
        val years = bridge.addTimelineYear(session, year)
        mutableState.update { it.copy(timelineYears = years) }
        persistState(session)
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
        persistState(session)
    }

    /**
     * Uses a helper of the round — the decade hint or the joker.
     *
     * @param cheat the identifier of the helper
     * @return the failure of the base, if there was one
     */
    fun useCheat(cheat: String): BridgeFailure? = runCommand {
        val session = requireHandle()
        bridge.cheat(session, cheat)
        persistState(session)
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
        publishReveal(reveal, mutableState.value.timelineYears, lockAnswers = true)
        persistState(session)
    }

    /**
     * Closes the round and prepares the next one.
     *
     * @return the failure of the base, if there was one
     */
    fun nextRound(): BridgeFailure? = runCommand {
        val session = requireHandle()
        publish(bridge.nextRound(session, now()))
        persistState(session)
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
        persistState(session)
    }

    /**
     * Restores a previously persisted session from [persistence].
     *
     * @param catalogue the open catalogue, if available
     * @return `true` when a valid session was restored
     */
    suspend fun restore(catalogue: PhomuCatalogHandle?): Boolean {
        val target = persistence ?: return false
        val stateJson = target.load() ?: return false
        return try {
            val restored = bridge.fromState(stateJson, catalogue)
            val snap = bridge.snapshot(restored)
            handle = restored
            mutableState.update { current ->
                current.copy(
                    phase = if (snap.isGameOver) GamePhase.Finished else GamePhase.Drawing,
                    roundNumber = snap.roundNumber.toInt(),
                    mode = snap.currentMode,
                    pointsPossible = snap.pointsPossible.toInt(),
                    players = snap.players.toPlayerScores(),
                    teams = snap.teamScores.toTeamScores(),
                    roundCount = snap.roundCount.toInt(),
                    isGameOver = snap.isGameOver,
                    winnerId = snap.winnerId,
                    failure = null,
                )
            }
            true
        } catch (_: PhomuException) {
            clearPersistence(target)
            false
        }
    }

    /** Clears any persisted session state and stops the writes in flight. */
    suspend fun clearPersistedSession() {
        val target = persistence ?: return
        clearPersistence(target)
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
     * Reports the playback outcome of a candidate to the base and updates
     * [GameUiState.mediaErrorKey] / [GameUiState.mediaAutoSkipSeconds].
     */
    fun reportMediaOutcome(
        candidateIndex: Int,
        outcome: String,
    ): PhomuMediaOutcomeDecision? {
        val session = handle ?: return null
        return try {
            val decision = bridge.reportMediaOutcome(session, candidateIndex, outcome)
            when (decision) {
                is PhomuMediaOutcomeDecision.Played -> mutableState.update {
                    it.copy(mediaErrorKey = null, mediaAutoSkipSeconds = null)
                }
                is PhomuMediaOutcomeDecision.TryNext -> mutableState.update {
                    it.copy(mediaErrorKey = decision.failureMessageKey, mediaAutoSkipSeconds = null)
                }
                is PhomuMediaOutcomeDecision.Exhausted -> mutableState.update {
                    it.copy(
                        mediaErrorKey = decision.messageKey,
                        mediaAutoSkipSeconds = decision.autoSkipSeconds?.toInt(),
                    )
                }
            }
            decision
        } catch (failure: PhomuException) {
            mutableState.update { it.copy(failure = failure.toBridgeFailure()) }
            null
        }
    }

    /**
     * Skips a song whose media cannot be played and draws a replacement.
     *
     * @return the failure of the base, if there was one
     */
    fun skipBrokenSong(): BridgeFailure? = runCommand {
        val session = requireHandle()
        publish(bridge.skipBrokenSong(session))
        persistState(session)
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
                    mediaErrorKey = null,
                    mediaAutoSkipSeconds = null,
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
                    mediaErrorKey = null,
                    mediaAutoSkipSeconds = null,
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

    private fun publishReveal(reveal: PhomuRevealView, years: List<Int>, lockAnswers: Boolean) {
        mutableState.update {
            it.copy(
                phase = GamePhase.Reveal,
                answersLocked = lockAnswers,
                timelineYears = years,
                reveal = RevealContent(
                    title = reveal.title,
                    artist = reveal.artist,
                    year = reveal.year,
                    isCorrect = reveal.isCorrect,
                    pointsAwarded = reveal.pointsAwarded.toInt(),
                ),
            )
        }
    }

    /**
     * Writes the state of the session to the persistence.
     *
     * WHY the mutex and the generation: a write of an older generation is
     * dropped, so that it cannot land after a clear.
     */
    private fun persistState(session: PhomuSessionHandle) {
        val target = persistence ?: return
        val stateJson = runCatching { bridge.toState(session) }.getOrNull() ?: return
        val generation = persistenceGeneration.get()
        val job = persistenceScope.launch {
            persistenceMutex.withLock {
                if (generation != persistenceGeneration.get()) return@withLock
                target.save(stateJson)
            }
        }
        synchronized(persistJobs) { persistJobs += job }
        job.invokeOnCompletion { synchronized(persistJobs) { persistJobs -= job } }
    }

    /** Removes the persisted session state and stops the writes in flight. */
    private suspend fun clearPersistence(target: SessionPersistence) {
        persistenceGeneration.incrementAndGet()
        val jobs = synchronized(persistJobs) { persistJobs.toList() }
        jobs.forEach { it.cancelAndJoin() }
        synchronized(persistJobs) { persistJobs.clear() }
        persistenceMutex.withLock { target.clear() }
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
