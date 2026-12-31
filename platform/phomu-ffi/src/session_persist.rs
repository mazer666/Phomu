//! Persistence bridge functions (`phomu_session_to_state` and `phomu_session_from_state`).
//!
//! WHAT: serializes the persistable fields of a running session to JSON and
//! rehydrates a session from that JSON without ever touching the running song,
//! answers, or round history.
//!
//! WHY: closes Major Defect #5 (OPEN-BS-01) so shells can persist and restore
//! sessions across restarts while preserving the anti-spoiler boundary
//! (`docs/design/PLATFORM-ARCHITECTURE.md` § 10.2, rule C-4).

use phomu_core::facade::{ErrorCode, PersistedSessionState, Player, Session, Team};
use serde::{Deserialize, Serialize};

use crate::core_api::{from_core_config, to_core_config};
use crate::dto::{PhomuCatalogHandle, PhomuGameConfig, PhomuSessionHandle};
use crate::error::{PhomuError, failure, to_bridge_error};
use crate::registry::{SessionEntry, catalogue_of, insert_session, session_of};

/// Maximum permitted byte length of a persisted session JSON payload (256 KiB).
///
/// WHY the constant lives in the base: the WebAssembly bridge persists a
/// session with the same limit, and a state that one bridge accepts and the
/// other refuses is a state that does not travel
/// (docs/design/BUILD-CONTRACT.md § 5.1, rule K-1).
pub use phomu_core::facade::MAX_PERSISTED_STATE_BYTES;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WirePersistedState {
    schema_version: u32,
    session_id: String,
    players: Vec<WirePlayer>,
    teams: Vec<WireTeam>,
    config: WireGameConfig,
    current_round: u32,
    is_game_over: bool,
    total_xp: i64,
    timeline_years: Vec<i32>,
    game_start_ms: Option<u64>,
    seed: u64,
    rng_state: u64,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WirePlayer {
    id: String,
    name: String,
    score: i64,
    team_id: Option<String>,
    is_eliminated: bool,
    is_spectator: bool,
    is_pilot: bool,
    color: Option<String>,
    avatar: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WireTeam {
    id: String,
    name: String,
    player_ids: Vec<String>,
    score: i64,
    color: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WireGameConfig {
    selected_modes: Vec<String>,
    selected_packs: Vec<String>,
    team_mode: String,
    device_mode: String,
    ending_condition: String,
    target_points: i64,
    target_rounds: u32,
    target_time_minutes: u32,
    time_limit_seconds: Option<u32>,
    difficulty: String,
    timeline_max_points: u32,
    time_decay_enabled: bool,
    time_decay_grace_seconds: u32,
    time_decay_step_seconds: u32,
    time_decay_step_points: u32,
    min_points_per_correct: u32,
    override_governance: String,
    hint_release_policy: String,
    ai_queue_strategy: String,
    chips_enabled: bool,
    no_cheat_mode: bool,
    only_qr_compatible: bool,
    elimination_rule: String,
    preferred_music_provider: String,
}

impl From<&PhomuGameConfig> for WireGameConfig {
    fn from(c: &PhomuGameConfig) -> Self {
        Self {
            selected_modes: c.selected_modes.clone(),
            selected_packs: c.selected_packs.clone(),
            team_mode: c.team_mode.clone(),
            device_mode: c.device_mode.clone(),
            ending_condition: c.ending_condition.clone(),
            target_points: c.target_points,
            target_rounds: c.target_rounds,
            target_time_minutes: c.target_time_minutes,
            time_limit_seconds: c.time_limit_seconds,
            difficulty: c.difficulty.clone(),
            timeline_max_points: c.timeline_max_points,
            time_decay_enabled: c.time_decay_enabled,
            time_decay_grace_seconds: c.time_decay_grace_seconds,
            time_decay_step_seconds: c.time_decay_step_seconds,
            time_decay_step_points: c.time_decay_step_points,
            min_points_per_correct: c.min_points_per_correct,
            override_governance: c.override_governance.clone(),
            hint_release_policy: c.hint_release_policy.clone(),
            ai_queue_strategy: c.ai_queue_strategy.clone(),
            chips_enabled: c.chips_enabled,
            no_cheat_mode: c.no_cheat_mode,
            only_qr_compatible: c.only_qr_compatible,
            elimination_rule: c.elimination_rule.clone(),
            preferred_music_provider: c.preferred_music_provider.clone(),
        }
    }
}

impl From<WireGameConfig> for PhomuGameConfig {
    fn from(c: WireGameConfig) -> Self {
        Self {
            selected_modes: c.selected_modes,
            selected_packs: c.selected_packs,
            team_mode: c.team_mode,
            device_mode: c.device_mode,
            ending_condition: c.ending_condition,
            target_points: c.target_points,
            target_rounds: c.target_rounds,
            target_time_minutes: c.target_time_minutes,
            time_limit_seconds: c.time_limit_seconds,
            difficulty: c.difficulty,
            timeline_max_points: c.timeline_max_points,
            time_decay_enabled: c.time_decay_enabled,
            time_decay_grace_seconds: c.time_decay_grace_seconds,
            time_decay_step_seconds: c.time_decay_step_seconds,
            time_decay_step_points: c.time_decay_step_points,
            min_points_per_correct: c.min_points_per_correct,
            override_governance: c.override_governance,
            hint_release_policy: c.hint_release_policy,
            ai_queue_strategy: c.ai_queue_strategy,
            chips_enabled: c.chips_enabled,
            no_cheat_mode: c.no_cheat_mode,
            only_qr_compatible: c.only_qr_compatible,
            elimination_rule: c.elimination_rule,
            preferred_music_provider: c.preferred_music_provider,
        }
    }
}

/// Export the persistable state of a session as a JSON string.
///
/// # Errors
/// Returns `InvalidConfiguration` when the session handle is unknown or
/// `Internal` when serialization fails.
#[uniffi::export]
pub fn phomu_session_to_state(handle: PhomuSessionHandle) -> Result<String, PhomuError> {
    let registry = session_of(handle.id)?;
    let Some(entry) = registry.sessions.get(&handle.id) else {
        return Err(failure(
            ErrorCode::InvalidConfiguration,
            &[("session", &handle.id.to_string())],
        ));
    };
    let persisted = entry.session.to_state();
    let config_dto = from_core_config(&persisted.config);
    let wire = WirePersistedState {
        schema_version: persisted.schema_version,
        session_id: persisted.session_id,
        players: persisted
            .players
            .into_iter()
            .map(|p| WirePlayer {
                id: p.id,
                name: p.name,
                score: p.score,
                team_id: p.team_id,
                is_eliminated: p.is_eliminated,
                is_spectator: p.is_spectator,
                is_pilot: p.is_pilot,
                color: p.color,
                avatar: p.avatar,
            })
            .collect(),
        teams: persisted
            .teams
            .into_iter()
            .map(|t| WireTeam {
                id: t.id,
                name: t.name,
                player_ids: t.player_ids,
                score: t.score,
                color: t.color,
            })
            .collect(),
        config: WireGameConfig::from(&config_dto),
        current_round: persisted.current_round,
        is_game_over: persisted.is_game_over,
        total_xp: persisted.total_xp,
        timeline_years: persisted.timeline_years,
        game_start_ms: persisted.game_start_ms,
        seed: persisted.seed,
        rng_state: persisted.rng_state,
    };
    serde_json::to_string(&wire)
        .map_err(|error| failure(ErrorCode::Internal, &[("reason", &error.to_string())]))
}

/// Rehydrate a session from a persisted JSON state string.
///
/// # Errors
/// Returns `InvalidConfiguration` when the JSON exceeds 256 KiB, is
/// malformed, contains unknown fields, or fails configuration/state
/// validation; `InvalidPlayerCount` when player count exceeds `MAX_PLAYERS`.
#[uniffi::export]
pub fn phomu_session_from_state(
    state_json: String,
    catalogue: Option<PhomuCatalogHandle>,
) -> Result<PhomuSessionHandle, PhomuError> {
    if state_json.len() > MAX_PERSISTED_STATE_BYTES {
        return Err(failure(
            ErrorCode::InvalidConfiguration,
            &[("reason", "state exceeds 256 KiB")],
        ));
    }

    let wire: WirePersistedState = serde_json::from_str(&state_json).map_err(|error| {
        failure(
            ErrorCode::InvalidConfiguration,
            &[("reason", &error.to_string())],
        )
    })?;

    let config_dto: PhomuGameConfig = wire.config.into();
    let core_config = to_core_config(&config_dto)?;

    let artist_pool = match catalogue {
        Some(handle) => {
            let registry = catalogue_of(handle.id)?;
            let Some(cat) = registry.catalogues.get(&handle.id) else {
                return Err(failure(
                    ErrorCode::InvalidConfiguration,
                    &[("catalogue", &handle.id.to_string())],
                ));
            };
            let mut artists: Vec<String> = Vec::new();
            for song in &cat.songs {
                if !artists.iter().any(|a| a == &song.artist) {
                    artists.push(song.artist.clone());
                }
            }
            artists
        }
        None => Vec::new(),
    };

    let seed = wire.seed;
    let persisted = PersistedSessionState {
        schema_version: wire.schema_version,
        session_id: wire.session_id,
        players: wire
            .players
            .into_iter()
            .map(|p| Player {
                id: p.id,
                name: p.name,
                score: p.score,
                team_id: p.team_id,
                is_eliminated: p.is_eliminated,
                is_spectator: p.is_spectator,
                is_pilot: p.is_pilot,
                color: p.color,
                avatar: p.avatar,
            })
            .collect(),
        teams: wire
            .teams
            .into_iter()
            .map(|t| Team {
                id: t.id,
                name: t.name,
                player_ids: t.player_ids,
                score: t.score,
                color: t.color,
            })
            .collect(),
        config: core_config,
        current_round: wire.current_round,
        is_game_over: wire.is_game_over,
        total_xp: wire.total_xp,
        timeline_years: wire.timeline_years,
        game_start_ms: wire.game_start_ms,
        seed,
        rng_state: wire.rng_state,
    };

    let session_state = persisted
        .into_session_state(artist_pool)
        .map_err(|error| to_bridge_error(&error))?;
    let session =
        Session::from_state(session_state, seed).map_err(|error| to_bridge_error(&error))?;

    let id = insert_session(SessionEntry {
        session,
        catalogue_id: catalogue.map(|handle| handle.id),
    });
    Ok(PhomuSessionHandle { id })
}
