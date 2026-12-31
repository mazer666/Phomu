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
import org.phomu.bridge.phomuAbiAccepts
import org.phomu.bridge.phomuAbiVersion
import org.phomu.bridge.phomuAbiVersions
import org.phomu.bridge.phomuCapabilities
import org.phomu.bridge.phomuCatalogBrowse
import org.phomu.bridge.phomuCatalogOpen
import org.phomu.bridge.phomuCatalogPacks
import org.phomu.bridge.phomuCatalogSongs
import org.phomu.bridge.phomuMediaPlan
import org.phomu.bridge.phomuMediaReportOutcome
import org.phomu.bridge.phomuMessageKey
import org.phomu.bridge.phomuQrParseIntent
import org.phomu.bridge.phomuSessionAddTimelineYear
import org.phomu.bridge.phomuSessionAdvancePhase
import org.phomu.bridge.phomuSessionAnswer
import org.phomu.bridge.phomuSessionAnswerRaw
import org.phomu.bridge.phomuSessionAssignPlayerToTeam
import org.phomu.bridge.phomuSessionAwardPoints
import org.phomu.bridge.phomuSessionCheat
import org.phomu.bridge.phomuSessionContext
import org.phomu.bridge.phomuSessionDecadeHint
import org.phomu.bridge.phomuSessionDisclose
import org.phomu.bridge.phomuSessionDraw
import org.phomu.bridge.phomuSessionDrawById
import org.phomu.bridge.phomuSessionEnd
import org.phomu.bridge.phomuSessionFromState
import org.phomu.bridge.phomuSessionInitTimeline
import org.phomu.bridge.phomuSessionLockAnswers
import org.phomu.bridge.phomuSessionNew
import org.phomu.bridge.phomuSessionNextRound
import org.phomu.bridge.phomuSessionRemoveTeam
import org.phomu.bridge.phomuSessionRemoveTimelineYear
import org.phomu.bridge.phomuSessionResetScores
import org.phomu.bridge.phomuSessionRestoreRngState
import org.phomu.bridge.phomuSessionReveal
import org.phomu.bridge.phomuSessionSetConfig
import org.phomu.bridge.phomuSessionSkipBrokenSong
import org.phomu.bridge.phomuSessionSnapshot
import org.phomu.bridge.phomuSessionStart
import org.phomu.bridge.phomuSessionTimeout
import org.phomu.bridge.phomuSessionToState
import org.phomu.bridge.phomuSessionVibeOptionsWithCheat

/**
 * The bridge of the base, as the generated UniFFI bindings.
 *
 * WHAT: the implementation of [GameBridge] that calls the generated
 * bindings of `platform/phomu-ffi`.
 *
 * WHY the shell adds nothing here: the generated bindings already carry the
 * marshalling. This class only converts the unsigned integers of the
 * bindings into the signed ones of the shell and maps the failure of the
 * bridge onto the failure of the shell.
 *
 * EXAMPLE: `UniFfiGameBridge().abiVersion()` returns the version the base
 * reports, for example `1.0.0`.
 */
class UniFfiGameBridge : GameBridge {

    override fun abiVersion(): String = phomuAbiVersion()

    override fun abiAccepts(
        minimum: Triple<Int, Int, Int>,
        maximum: Triple<Int, Int, Int>,
    ): Boolean = phomuAbiAccepts(
        minimum.first.toCheckedUShort("minimum.major"),
        minimum.second.toCheckedUShort("minimum.minor"),
        minimum.third.toCheckedUShort("minimum.patch"),
        maximum.first.toCheckedUShort("maximum.major"),
        maximum.second.toCheckedUShort("maximum.minor"),
        maximum.third.toCheckedUShort("maximum.patch"),
    )

    override fun abiVersions(): List<String> = phomuAbiVersions()

    override fun capabilities(shell: PhomuCapabilities): PhomuCapabilities =
        phomuCapabilities(shell)

    override fun openCatalogue(source: String): PhomuCatalogHandle =
        phomuCatalogOpen(source)

    override fun cataloguePacks(handle: PhomuCatalogHandle): List<PhomuPackInfo> =
        phomuCatalogPacks(handle)

    override fun catalogueSongs(
        handle: PhomuCatalogHandle,
        packs: List<String>,
    ): List<PhomuSongSummary> = phomuCatalogSongs(handle, packs)

    override fun catalogueBrowse(
        handle: PhomuCatalogHandle,
        packs: List<String>,
    ): List<PhomuCatalogEntry> = phomuCatalogBrowse(handle, packs)

    override fun newSession(
        config: PhomuGameConfig,
        players: List<PhomuPlayer>,
        teams: List<PhomuTeam>,
        catalogue: PhomuCatalogHandle?,
        seed: Long,
        nowMs: Long,
    ): PhomuSessionHandle = phomuSessionNew(
        config,
        players,
        teams,
        catalogue,
        seed.toCheckedULong("seed"),
        nowMs.toCheckedULong("nowMs"),
    )

    override fun snapshot(handle: PhomuSessionHandle): PhomuSessionSnapshot =
        phomuSessionSnapshot(handle)

    override fun start(handle: PhomuSessionHandle, nowMs: Long): PhomuRoundView =
        phomuSessionStart(handle, nowMs.toCheckedULong("nowMs"))

    override fun draw(
        handle: PhomuSessionHandle,
        source: String,
        song: String?,
    ): PhomuRoundView = phomuSessionDraw(handle, source, song)

    override fun answer(
        handle: PhomuSessionHandle,
        answer: PhomuAnswer,
        answeredInSeconds: Int?,
    ): PhomuScoreSnapshot = phomuSessionAnswer(
        handle,
        answer,
        answeredInSeconds?.toCheckedUInt("answeredInSeconds"),
    )

    override fun reveal(handle: PhomuSessionHandle): PhomuRevealView =
        phomuSessionReveal(handle)

    override fun nextRound(handle: PhomuSessionHandle, nowMs: Long): PhomuRoundView =
        phomuSessionNextRound(handle, nowMs.toCheckedULong("nowMs"))

    override fun end(handle: PhomuSessionHandle, winnerId: String?): PhomuGameOverSnapshot =
        phomuSessionEnd(handle, winnerId)

    override fun mediaPlan(handle: PhomuSessionHandle): PhomuMediaPlan =
        phomuMediaPlan(handle)

    override fun reportMediaOutcome(
        handle: PhomuSessionHandle,
        candidateIndex: Int,
        outcome: String,
    ): PhomuMediaOutcomeDecision =
        phomuMediaReportOutcome(handle, candidateIndex.toCheckedUInt("candidateIndex"), outcome)

    override fun messageKey(event: String): String = phomuMessageKey(event)

    override fun lockAnswers(handle: PhomuSessionHandle): PhomuSessionSnapshot =
        phomuSessionLockAnswers(handle)

    override fun timeout(handle: PhomuSessionHandle): PhomuRevealView =
        phomuSessionTimeout(handle)

    override fun advancePhase(handle: PhomuSessionHandle, phase: String): PhomuSessionSnapshot =
        phomuSessionAdvancePhase(handle, phase)

    override fun answerRaw(
        handle: PhomuSessionHandle,
        playerId: String,
        answer: String,
        isCorrect: Boolean,
        pointsAwarded: Long,
        answeredInSeconds: Int?,
    ): PhomuSessionSnapshot =
        phomuSessionAnswerRaw(
            handle,
            playerId,
            answer,
            isCorrect,
            pointsAwarded,
            answeredInSeconds?.toCheckedUInt("answeredInSeconds"),
        )

    override fun awardPoints(
        handle: PhomuSessionHandle,
        entityId: String,
        points: Long,
    ): PhomuSessionSnapshot = phomuSessionAwardPoints(handle, entityId, points)

    override fun initTimeline(handle: PhomuSessionHandle, years: List<Int>): List<Int> =
        phomuSessionInitTimeline(handle, years)

    override fun addTimelineYear(handle: PhomuSessionHandle, year: Int): List<Int> =
        phomuSessionAddTimelineYear(handle, year)

    override fun removeTimelineYear(handle: PhomuSessionHandle, year: Int): List<Int> =
        phomuSessionRemoveTimelineYear(handle, year)

    override fun context(handle: PhomuSessionHandle): PhomuRoundContext =
        phomuSessionContext(handle)

    override fun decadeHint(handle: PhomuSessionHandle): Int? =
        phomuSessionDecadeHint(handle)?.toInt()

    override fun vibeOptionsWithCheat(handle: PhomuSessionHandle): List<String> =
        phomuSessionVibeOptionsWithCheat(handle)

    override fun cheat(handle: PhomuSessionHandle, cheat: String): Long =
        phomuSessionCheat(handle, cheat)

    override fun disclose(handle: PhomuSessionHandle): PhomuSongIdentity =
        phomuSessionDisclose(handle)

    override fun skipBrokenSong(handle: PhomuSessionHandle): PhomuRoundView =
        phomuSessionSkipBrokenSong(handle)

    override fun assignPlayerToTeam(
        handle: PhomuSessionHandle,
        playerId: String,
        teamId: String?,
    ): PhomuSessionSnapshot = phomuSessionAssignPlayerToTeam(handle, playerId, teamId)

    override fun removeTeam(handle: PhomuSessionHandle, teamId: String): PhomuSessionSnapshot =
        phomuSessionRemoveTeam(handle, teamId)

    override fun resetScores(handle: PhomuSessionHandle): PhomuSessionSnapshot =
        phomuSessionResetScores(handle)

    override fun setConfig(handle: PhomuSessionHandle, config: PhomuGameConfig): PhomuSessionSnapshot =
        phomuSessionSetConfig(handle, config)

    override fun restoreRngState(handle: PhomuSessionHandle, state: Long): PhomuSessionSnapshot =
        phomuSessionRestoreRngState(handle, state.toCheckedULong("state"))

    override fun toState(handle: PhomuSessionHandle): String =
        phomuSessionToState(handle)

    override fun fromState(stateJson: String, catalogue: PhomuCatalogHandle?): PhomuSessionHandle =
        phomuSessionFromState(stateJson, catalogue)

    override fun qrParseIntent(raw: String, catalogue: PhomuCatalogHandle?): PhomuQrIntent =
        phomuQrParseIntent(raw, catalogue)

    override fun drawById(handle: PhomuSessionHandle, songId: String): PhomuRoundView =
        phomuSessionDrawById(handle, songId)
}

/**
 * The bracket of base versions the shell accepts.
 *
 * WHY the bracket is "every 1.x": the shell is released independently of the
 * base, and a shell must fail *closed* — at start-up, not in the middle of a
 * round (docs/design/BUILD-CONTRACT.md § 3.2). The bracket is raised
 * together with the shell when a major version of the surface is removed.
 */
object AbiBracket {

    /** The lowest version of the surface the shell accepts. */
    val MINIMUM: Triple<Int, Int, Int> = Triple(1, 4, 0)

    /** The highest version of the surface the shell accepts. */
    val MAXIMUM: Triple<Int, Int, Int> = Triple(1, 99, 0)

    /**
     * Whether the base may be used.
     *
     * @param bridge the bridge of the base
     * @return `true` when the version of the base lies inside the bracket
     */
    fun accepts(bridge: GameBridge): Boolean = bridge.abiAccepts(MINIMUM, MAXIMUM)
}

/** Converts a signed [Int] to [UShort], failing closed on out-of-range values. */
internal fun Int.toCheckedUShort(name: String): UShort {
    require(this in 0..UShort.MAX_VALUE.toInt()) {
        "$name must be in 0..${UShort.MAX_VALUE}, got $this"
    }
    return toUShort()
}

/** Converts a signed [Int] to [UInt], failing closed on negative values. */
internal fun Int.toCheckedUInt(name: String): UInt {
    require(this >= 0) {
        "$name must be non-negative, got $this"
    }
    return toUInt()
}

/** Converts a signed [Long] to [ULong], failing closed on negative values. */
internal fun Long.toCheckedULong(name: String): ULong {
    require(this >= 0L) {
        "$name must be non-negative, got $this"
    }
    return toULong()
}
