//! The commands of the game loop that the first export of the bridge missed.
//!
//! WHAT: the commands a shell needs to play a round completely — locking
//! the answers in, ending a round that nobody answered, the helpers of the
//! modes, the years of the timeline and the identity of the song.
//!
//! WHY they were missing: the first export of the bridge carried the happy
//! path of a round and nothing else. A shell that could not lock the
//! answers in could not release the solution, and a shell that could not
//! end a round that nobody answered stopped at the second round. The
//! Android shell is such a shell — it could play a round and then nothing
//! more.
//!
//! WHY the commands are thin: a command of the bridge marshals its
//! arguments, calls the base and marshals the answer. It decides nothing —
//! the rules live in the base (docs/design/BUILD-CONTRACT.md § 2.4).
//!
//! EXAMPLE:
//!
//! ```text
//! let view = phomu_session_timeout(handle)?;
//! ```

use phomu_core::facade::{Cheat, ErrorCode};

use crate::answer::PhomuAnswer;
use crate::core_api::{from_core_round_view, from_core_snapshot};
use crate::dto::{PhomuScoreSnapshot, PhomuSessionHandle, PhomuSessionSnapshot};
use crate::error::{PhomuError, failure, to_bridge_error};
use crate::registry::session_of;
use crate::view::{PhomuRevealView, PhomuRoundContext, PhomuRoundView, PhomuSongIdentity};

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

/// Lock the answers of the round in.
///
/// WHY the command exists: the reveal refuses a round whose answers are
/// not locked in — that is the rule that keeps the solution away from the
/// players while an answer could still arrive (GAME-002). A shell that
/// cannot lock the answers in cannot release the solution at all.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown, when the
/// round does not accept answers, or when fewer answers are in than the
/// round expects.
#[uniffi::export]
pub fn phomu_session_lock_answers(
    handle: PhomuSessionHandle,
) -> Result<PhomuSessionSnapshot, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .lock_answers()
        .map_err(|error| to_bridge_error(&error))?;
    Ok(from_core_snapshot(&entry.session.snapshot()))
}

/// End the round without an answer — the timeout.
///
/// WHY the command exists: a round that nobody answered has to be closable —
/// because it timed out, because a player left the table or because a card
/// was mis-scanned. Without this command every other command refuses and the
/// game stops (docs/qa/QA-11-RUST-BASE.md, QA-RST-002).
///
/// # Errors
/// Returns the failure of the base when the handle is unknown, when the
/// round is not in a phase that a timeout can end, or when the game has
/// already ended.
#[uniffi::export]
pub fn phomu_session_timeout(handle: PhomuSessionHandle) -> Result<PhomuRevealView, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    let view = entry
        .session
        .force_reveal()
        .map_err(|error| to_bridge_error(&error))?;
    // WHY the match: the view of the base is an enum, and only the reveal
    // carries the identity of the song — the round view of the bridge has no
    // reveal variant at all.
    match view {
        phomu_core::facade::RoundView::Reveal(reveal) => {
            Ok(crate::core_api::from_core_reveal_view(&reveal))
        }
        _ => Err(failure(
            ErrorCode::NotAvailableInPhase,
            &[("phase", "reveal")],
        )),
    }
}

/// Add a year to the timeline of the round.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown.
#[uniffi::export]
pub fn phomu_session_add_timeline_year(
    handle: PhomuSessionHandle,
    year: i32,
) -> Result<Vec<i32>, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .add_timeline_year(year)
        .map_err(|error| to_bridge_error(&error))?;
    Ok(entry.session.state().timeline_years.clone())
}

/// Remove a year from the timeline of the round.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// timeline does not carry the year.
#[uniffi::export]
pub fn phomu_session_remove_timeline_year(
    handle: PhomuSessionHandle,
    year: i32,
) -> Result<Vec<i32>, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .remove_timeline_year(year)
        .map_err(|error| to_bridge_error(&error))?;
    Ok(entry.session.state().timeline_years.clone())
}

/// Start the timeline of the round with the given years.
///
/// WHY the command exists: the timeline of the round is the rule of the
/// base, and the years of it are the years of the packs the party chose.
/// The base prepares them itself when it draws a song — but a shell that
/// wants to show the timeline before the first card has to be able to set
/// them.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// years are not three distinct numbers.
#[uniffi::export]
pub fn phomu_session_init_timeline(
    handle: PhomuSessionHandle,
    years: Vec<i32>,
) -> Result<Vec<i32>, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .init_timeline(years)
        .map_err(|error| to_bridge_error(&error))?;
    Ok(entry.session.state().timeline_years.clone())
}

/// The decade of the song of the round — the hint of the Timeline mode.
///
/// WHY the base answers and not the shell: the decade is the year of the
/// song, and the year is the answer of the mode. Only the base may turn it
/// into a hint.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown.
#[uniffi::export]
pub fn phomu_session_decade_hint(handle: PhomuSessionHandle) -> Result<Option<i32>, PhomuError> {
    let registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    Ok(entry.session.decade_hint())
}

/// The options of the Vibe-Check with the cheat applied.
///
/// WHY the base builds them: the cheated list has to keep the correct mood
/// of the song, and only the base knows which mood that is.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown.
#[uniffi::export]
pub fn phomu_session_vibe_options_with_cheat(
    handle: PhomuSessionHandle,
) -> Result<Vec<String>, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    Ok(entry.session.vibe_options_with_cheat())
}

/// Use a helper of the round — the decade hint or the joker.
///
/// WHY the base decides: the helpers cost points, and the cost is a rule of
/// the base. The command returns the penalty in points.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown, when the
/// cheat is not one the round allows, or when it has already been used.
#[uniffi::export]
pub fn phomu_session_cheat(handle: PhomuSessionHandle, cheat: String) -> Result<i64, PhomuError> {
    let cheat_value = Cheat::from_str(&cheat)
        .ok_or_else(|| failure(ErrorCode::InvalidConfiguration, &[("cheat", &cheat)]))?;
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    entry
        .session
        .use_cheat(cheat_value)
        .map_err(|error| to_bridge_error(&error))
}

/// The identity of the song of the round.
///
/// WHY the command exists: the modes that need the identity during the
/// round — the Vibe-Check, the Hint-Master — ask the base for it. The
/// question phase has no field for it (docs/design/PLATFORM-ARCHITECTURE.md
/// § 10.2, rule C-1).
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// round has no song.
#[uniffi::export]
pub fn phomu_session_disclose(handle: PhomuSessionHandle) -> Result<PhomuSongIdentity, PhomuError> {
    let registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    let identity = entry
        .session
        .disclose_identity()
        .ok_or_else(|| failure(ErrorCode::NoSongDrawn, &[]))?;
    Ok(PhomuSongIdentity {
        title: identity.title,
        artist: identity.artist,
        year: identity.year,
    })
}

/// Skip a song that cannot be played.
///
/// WHY the command exists: a song whose data is broken — a missing cover, a
/// link that leads nowhere — has to be skippable. The base picks the next
/// song and the round continues.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when no
/// song is left.
#[uniffi::export]
pub fn phomu_session_skip_broken_song(
    handle: PhomuSessionHandle,
) -> Result<PhomuRoundView, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    let view = entry
        .session
        .skip_broken_song()
        .map_err(|error| to_bridge_error(&error))?;
    from_core_round_view(&view)
}

/// Submit the answer of the active player.
///
/// WHY the second name exists: the declaration of the surface names the
/// operation `Session::submit_answer` and the symbol `phomu_session_submit`
/// (`platform/bridge-surface.json`). The bridge also carries the older
/// symbol `phomu_session_answer`, which the Android shell calls. Both
/// symbols reach the same operation — the shell of every platform can use
/// the name of the declaration, and the shell that already uses the older
/// name keeps working.
///
/// WHY the alias decides nothing: it hands the answer to the command that
/// already existed. The rules stay in the base
/// (docs/design/BUILD-CONTRACT.md § 2.4).
///
/// # Errors
/// Returns a failure when the answer does not fit the mode of the round.
#[uniffi::export]
pub fn phomu_session_submit(
    handle: PhomuSessionHandle,
    answer: PhomuAnswer,
    answered_in_seconds: Option<u32>,
) -> Result<PhomuScoreSnapshot, PhomuError> {
    crate::session::phomu_session_answer(handle, answer, answered_in_seconds)
}

/// The context of the round — the years of the timeline and the pack of the
/// song.
///
/// WHY the command exists: a shell that draws the timeline before the first
/// card needs the years of it, and the years are the rule of the base
/// (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule C-1).
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// round has no song.
#[uniffi::export]
pub fn phomu_session_context(handle: PhomuSessionHandle) -> Result<PhomuRoundContext, PhomuError> {
    let registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get(&handle.id) else {
        return Err(unknown_session(handle.id));
    };
    let Some(song) = entry.session.state().round.song.as_ref() else {
        return Err(failure(ErrorCode::NoSongDrawn, &[]));
    };
    Ok(crate::view::from_core_context(
        &entry.session.round_context(song),
    ))
}
