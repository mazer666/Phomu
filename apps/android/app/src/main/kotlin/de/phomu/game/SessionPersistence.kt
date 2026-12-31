package de.phomu.game

import android.content.Context
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Persistence for the opaque session state returned by the base.
 *
 * WHY the shell stores the JSON verbatim: the schema of the session state
 * belongs to the base (`phomuSessionToState` / `phomuSessionFromState`). The
 * shell never parses or interprets it.
 */
interface SessionPersistence {

    /**
     * Stores the serialized session state.
     *
     * @param stateJson the opaque JSON state from the base
     */
    suspend fun save(stateJson: String)

    /**
     * Loads the previously stored session state, if any.
     *
     * @return the opaque JSON state, or `null` when none is stored
     */
    suspend fun load(): String?

    /**
     * Removes any stored session state.
     */
    suspend fun clear()
}

/**
 * [SessionPersistence] backed by Android [android.content.SharedPreferences]
 * on [Dispatchers.IO].
 */
class SharedPrefsSessionPersistence(
    context: Context,
    private val dispatcher: CoroutineDispatcher = Dispatchers.IO,
) : SessionPersistence {

    private val prefs = context.applicationContext.getSharedPreferences(
        PREFS_NAME,
        Context.MODE_PRIVATE,
    )

    override suspend fun save(stateJson: String) {
        withContext(dispatcher) {
            prefs.edit().putString(KEY_SESSION_STATE, stateJson).apply()
        }
    }

    override suspend fun load(): String? = withContext(dispatcher) {
        prefs.getString(KEY_SESSION_STATE, null)
    }

    override suspend fun clear() {
        withContext(dispatcher) {
            prefs.edit().remove(KEY_SESSION_STATE).apply()
        }
    }

    private companion object {
        const val PREFS_NAME = "phomu_session_state"
        const val KEY_SESSION_STATE = "session_state_json"
    }
}
