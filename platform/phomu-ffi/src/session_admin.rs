//! The commands that administer the session of the shell.
//!
//! WHAT: the commands that change the session outside of a round — the
//! players and their teams, the configuration, the scores and the state of
//! the generator.
//!
//! WHY they are apart from the commands of the round: a shell uses them
//! once, while it sets the table up. The commands of the round belong to the
//! game loop — the part that has to be right.
//!
//! EXAMPLE:
//!
//! ```text
//! let snapshot = phomu_session_reset_scores(handle)?;
//! ```

use phomu_core::facade::{ErrorCode, RoundPhase};

use crate::core_api::{from_core_snapshot, to_core_config};
use crate::dto::{PhomuGameConfig, PhomuSessionHandle, PhomuSessionSnapshot};
use crate::error::{PhomuError, failure, to_bridge_error};
use crate::registry::session_of;

/// The failure of a session the registry does not know.
///
/// # Errors
/// Returns the failure of the base when the registry does not know the
/// handle.
fn unknown_session(id: u64) -> PhomuError {
    failure(
        ErrorCode::InvalidConfiguration,
        &[("session", &id.to_string())],
    )
}

/// Move the round into another phase.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown, when the
/// automaton does not allow the transition, and when the answers of the
/// round are not locked in.
#[uniffi::export]
pub fn phomu_session_advance_phase(
    handle: PhomuSessionHandle,
    phase: String,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let phase_value = RoundPhase::from_str(&phase)
        .ok_or_else(|| failure(ErrorCode::InvalidConfiguration, &[("phase", &phase)]))?;
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .advance_phase(phase_value)
        .map_err(|error| to_bridge_error(&error))?;
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Submit an answer that the shell judged itself.
///
/// WHY the command exists: the modes that ask for a free answer are judged
/// by the base. A mode whose answer the shell knows best is submitted with
/// this command; the shell states what it thinks, and the base decides.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown, when the
/// round does not accept answers, or when the player is unknown.
#[uniffi::export]
pub fn phomu_session_answer_raw(
    handle: PhomuSessionHandle,
    player_id: String,
    answer: String,
    is_correct: bool,
    points_awarded: i64,
    answered_in_seconds: Option<u32>,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .submit_answer_raw(
            &player_id,
            &answer,
            is_correct,
            points_awarded,
            answered_in_seconds,
        )
        .map_err(|error| to_bridge_error(&error))?;
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Credit or debit points of a player or a team.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// session knows neither a player nor a team with that identifier.
#[uniffi::export]
pub fn phomu_session_award_points(
    handle: PhomuSessionHandle,
    entity_id: String,
    points: i64,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .award_points(&entity_id, points)
        .map_err(|error| to_bridge_error(&error))?;
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Assign a player to a team — or remove the player from the team.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown, when the
/// player is unknown, or when the team is unknown.
#[uniffi::export]
pub fn phomu_session_assign_player_to_team(
    handle: PhomuSessionHandle,
    player_id: String,
    team_id: Option<String>,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .assign_player_to_team(&player_id, team_id.as_deref())
        .map_err(|error| to_bridge_error(&error))?;
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Remove a team and clear the memberships.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// team is unknown.
#[uniffi::export]
pub fn phomu_session_remove_team(
    handle: PhomuSessionHandle,
    team_id: String,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .remove_team(&team_id)
        .map_err(|error| to_bridge_error(&error))?;
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Set every score back to zero.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown.
#[uniffi::export]
pub fn phomu_session_reset_scores(
    handle: PhomuSessionHandle,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry.session.reset_scores();
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Replace the configuration of the session.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown.
#[uniffi::export]
pub fn phomu_session_set_config(
    handle: PhomuSessionHandle,
    config: PhomuGameConfig,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let config_value = to_core_config(&config)?;
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry.session.set_config(config_value);
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// Restore the state of the generator of the session.
///
/// WHY the command exists: a session that was persisted has to continue
/// with the same generator — otherwise the next song would be a different
/// one than the round promised.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown.
#[uniffi::export]
pub fn phomu_session_restore_rng_state(
    handle: PhomuSessionHandle,
    state: u64,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry.session.restore_rng_state(state);
    Ok(from_core_snapshot(&entry.session.snapshot()))
}
