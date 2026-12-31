//! The persistence of a session in the WebAssembly bridge.
//!
//! WHAT: the export of the state of a session as JSON and the rehydration of
//! a session from that JSON — without ever touching the running song, the
//! answers or the round history.
//!
//! WHY the web shell needs it: the shell is a static export, and the
//! browser is the only storage it has. A session that is interrupted — the
//! tab is closed, the page is reloaded — has to be able to continue, and
//! the state of the session is the only thing that survives the
//! interruption.
//!
//! WHY the format is the one of the UniFFI bridge: the state travels
//! between the shells of the project, and a state that one bridge writes
//! and the other refuses is a state that does not travel (BRIDGE-110).
//!
//! WHY the limit: the state comes back from the storage of the shell, and
//! it is parsed before anything else is read from it. A state that is
//! longer than the limit is refused before it is parsed — the base never
//! allocates for a length that nobody bounded.

use std::collections::HashMap;

use phomu_core::facade::{
    GameConfig, MAX_PERSISTED_STATE_BYTES, PersistedSessionState, Player, Session, Team,
};
use phomu_errors::ErrorCode;
use serde::{Deserialize, Serialize};
use wasm_bindgen::prelude::*;

use crate::config::{
    ai_queue_strategy_name, device_mode_name, difficulty_name, elimination_rule_name,
    ending_condition_name, hint_release_policy_name, override_governance_name, team_mode_name,
};
use crate::{BridgeError, SessionEntry, take_id, unknown_catalogue, unknown_session};

/// The persisted state of a session, as it crosses the bridge.
///
/// WHY the names are camelCase: the wire format of the bridge is JSON, and
/// the shell of the browser reads the same names as the shell of the phone
/// (BRIDGE-110).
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

/// The player of a persisted session.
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

/// The team of a persisted session.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WireTeam {
    id: String,
    name: String,
    player_ids: Vec<String>,
    score: i64,
    color: Option<String>,
}

/// The configuration of a persisted session.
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

impl From<&GameConfig> for WireGameConfig {
    fn from(config: &GameConfig) -> Self {
        Self {
            selected_modes: config
                .selected_modes
                .iter()
                .map(|mode| mode.as_str().to_string())
                .collect(),
            selected_packs: config.selected_packs.clone(),
            team_mode: team_mode_name(config.team_mode).to_string(),
            device_mode: device_mode_name(config.device_mode).to_string(),
            ending_condition: ending_condition_name(config.ending_condition).to_string(),
            target_points: config.target_points,
            target_rounds: config.target_rounds,
            target_time_minutes: config.target_time_minutes,
            time_limit_seconds: config.time_limit_seconds,
            difficulty: difficulty_name(config.difficulty),
            timeline_max_points: config.timeline_max_points,
            time_decay_enabled: config.time_decay.enabled,
            time_decay_grace_seconds: config.time_decay.grace_seconds,
            time_decay_step_seconds: config.time_decay.step_seconds,
            time_decay_step_points: config.time_decay.step_points,
            min_points_per_correct: config.time_decay.min_points_per_correct,
            override_governance: override_governance_name(config.override_governance).to_string(),
            hint_release_policy: hint_release_policy_name(config.hint_release_policy).to_string(),
            ai_queue_strategy: ai_queue_strategy_name(config.ai_queue_strategy).to_string(),
            chips_enabled: config.chips_enabled,
            no_cheat_mode: config.no_cheat_mode,
            only_qr_compatible: config.only_qr_compatible,
            elimination_rule: elimination_rule_name(config.elimination_rule),
            preferred_music_provider: config.preferred_music_provider.as_str().to_string(),
        }
    }
}

/// The failure of a state the base does not accept.
///
/// WHY the code is the one of the configuration: a state that the base
/// cannot read is a configuration the base cannot read, and the shell shows
/// the same message for both.
fn invalid_state(reason: &str) -> BridgeError {
    BridgeError {
        code: ErrorCode::InvalidConfiguration.code(),
        message_key: ErrorCode::InvalidConfiguration.message_key().to_string(),
        context: HashMap::from([("reason".to_string(), reason.to_string())]),
    }
}

/// The failure of a state that is longer than the limit.
fn state_too_large() -> BridgeError {
    invalid_state("the state is longer than 256 KiB")
}

/// The state of a session, as it crosses the bridge.
///
/// WHY the state is read from the base and not assembled by the bridge: the
/// base knows which fields may be persisted, and the bridge must not keep a
/// second list of them (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule
/// C-4).
fn wire_state_of(persisted: PersistedSessionState) -> WirePersistedState {
    WirePersistedState {
        schema_version: persisted.schema_version,
        session_id: persisted.session_id,
        players: persisted
            .players
            .into_iter()
            .map(|player| WirePlayer {
                id: player.id,
                name: player.name,
                score: player.score,
                team_id: player.team_id,
                is_eliminated: player.is_eliminated,
                is_spectator: player.is_spectator,
                is_pilot: player.is_pilot,
                color: player.color,
                avatar: player.avatar,
            })
            .collect(),
        teams: persisted
            .teams
            .into_iter()
            .map(|team| WireTeam {
                id: team.id,
                name: team.name,
                player_ids: team.player_ids,
                score: team.score,
                color: team.color,
            })
            .collect(),
        config: WireGameConfig::from(&persisted.config),
        current_round: persisted.current_round,
        is_game_over: persisted.is_game_over,
        total_xp: persisted.total_xp,
        timeline_years: persisted.timeline_years,
        game_start_ms: persisted.game_start_ms,
        seed: persisted.seed,
        rng_state: persisted.rng_state,
    }
}

/// The configuration of the base, as the persisted state carries it.
fn core_config_of(config: &WireGameConfig) -> Result<GameConfig, BridgeError> {
    let document =
        serde_json::to_value(config).map_err(|reason| invalid_state(&reason.to_string()))?;
    crate::config::to_core_config_strict(&document)
}

/// The artists of the catalogue the session draws from.
fn artist_pool_of(catalogue: Option<u64>) -> Result<Vec<String>, BridgeError> {
    let Some(handle) = catalogue else {
        return Ok(Vec::new());
    };
    crate::REGISTRY.with(|registry| {
        let registry = registry.borrow();
        let Some(songs) = registry.catalogues.get(&handle) else {
            return Err(unknown_catalogue(handle));
        };
        Ok(crate::catalogue::artist_pool(songs))
    })
}

/// Export the persistable state of a session as a JSON string.
///
/// WHY the export exists: the shell of the browser has to be able to write
/// the state of a session into its storage and to read it back, so that a
/// session survives a reload of the page.
///
/// # Errors
/// Returns the failure of the base when the handle is unknown or when the
/// state cannot be serialized.
#[wasm_bindgen]
pub fn phomu_session_to_state(handle: u64) -> Result<String, BridgeError> {
    let persisted = crate::REGISTRY.with(|registry| {
        let registry = registry.borrow();
        let Some(entry) = registry.sessions.get(&handle) else {
            return Err(unknown_session(handle));
        };
        Ok(entry.session.to_state())
    })?;
    let wire = wire_state_of(persisted);
    serde_json::to_string(&wire).map_err(|reason| invalid_state(&reason.to_string()))
}

/// Rehydrate a session from a persisted JSON state string.
///
/// WHY the catalogue is an argument: the pool of the artists is not part of
/// the state — it is part of the catalogue the session draws from, and the
/// shell decides which catalogue the restored session plays with.
///
/// # Errors
/// Returns the failure of the base when the JSON is longer than the limit,
/// is malformed, carries a field the base does not know, or does not
/// describe a session the base accepts.
#[wasm_bindgen]
pub fn phomu_session_from_state(
    state_json: &str,
    catalogue: Option<u64>,
) -> Result<u64, BridgeError> {
    if state_json.len() > MAX_PERSISTED_STATE_BYTES {
        return Err(state_too_large());
    }

    let wire: WirePersistedState =
        serde_json::from_str(state_json).map_err(|reason| invalid_state(&reason.to_string()))?;

    let core_config = core_config_of(&wire.config)?;
    let artist_pool = artist_pool_of(catalogue)?;
    let seed = wire.seed;
    let persisted = PersistedSessionState {
        schema_version: wire.schema_version,
        session_id: wire.session_id,
        players: wire
            .players
            .into_iter()
            .map(|player| Player {
                id: player.id,
                name: player.name,
                score: player.score,
                team_id: player.team_id,
                is_eliminated: player.is_eliminated,
                is_spectator: player.is_spectator,
                is_pilot: player.is_pilot,
                color: player.color,
                avatar: player.avatar,
            })
            .collect(),
        teams: wire
            .teams
            .into_iter()
            .map(|team| Team {
                id: team.id,
                name: team.name,
                player_ids: team.player_ids,
                score: team.score,
                color: team.color,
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
        .map_err(|failure| BridgeError::from(&failure))?;
    let session =
        Session::from_state(session_state, seed).map_err(|failure| BridgeError::from(&failure))?;

    Ok(crate::REGISTRY.with(|registry| {
        let mut registry = registry.borrow_mut();
        let id = take_id(&mut registry);
        registry.sessions.insert(
            id,
            SessionEntry {
                session,
                catalogue_id: catalogue,
            },
        );
        id
    }))
}
