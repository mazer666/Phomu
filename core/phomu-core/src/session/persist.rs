//! The persistable fields of a session.
//!
//! WHAT: the fields the base allows a shell to write to the disk
//! ([`FieldId`], [`PERSISTABLE_FIELDS`]).
//!
//! WHY: the anti-spoiler guarantee includes the disk: a shell must not be
//! able to write the song of the running round into its storage, because
//! the record of a song contains the solution (C-4,
//! docs/design/PLATFORM-ARCHITECTURE.md § 10.2). The base therefore
//! defines the set — a shell may only persist these fields.
//!
//! The set is the one of the reference implementation
//! (`src/stores/game-store.ts:621-637`), without the fields that belong to
//! the shell: the audio settings and the player preferences are settings
//! of the shell, not of the game.

use phomu_errors::{ErrorCode, PhomuError, Result};

use crate::modes::GameMode;
use crate::rules::phase::RoundPhase;
use crate::rules::teams::build_turn_order;
use crate::session::config::GameConfig;
use crate::session::model::{Player, SessionState, Team};
use crate::session::round::RoundState;

/// A field of the session state.
///
/// WHY: the set of the fields is closed, so that a shell cannot write a
/// field the base does not know — and above all not the song of the
/// running round.
///
/// EXAMPLE: `FieldId::TimelineYears` is the field the shell writes after
/// every round.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum FieldId {
    /// The players of the session.
    Players,
    /// The teams of the session.
    Teams,
    /// The configuration of the session.
    Config,
    /// The identifier of the session.
    SessionId,
    /// The experience points of the session.
    TotalXp,
    /// The number of the round that is played.
    CurrentRound,
    /// Whether the game has ended.
    IsGameOver,
    /// The years of the shared timeline.
    TimelineYears,
    /// The moment the game started.
    GameStartTime,
    /// The state of the random generator.
    RngState,
}

impl FieldId {
    /// The identifier of the field, as it appears in the persisted state.
    ///
    /// WHY: the identifier is the key of the field in the persisted state;
    /// it has to match the key of the reference implementation
    /// (`src/stores/game-store.ts:621-637`).
    ///
    /// EXAMPLE: `FieldId::Players.as_str()` is `"players"`.
    pub const fn as_str(self) -> &'static str {
        match self {
            FieldId::Players => "players",
            FieldId::Teams => "teams",
            FieldId::Config => "config",
            FieldId::SessionId => "sessionId",
            FieldId::TotalXp => "totalXp",
            FieldId::CurrentRound => "currentRound",
            FieldId::IsGameOver => "isGameOver",
            FieldId::TimelineYears => "timelineYears",
            FieldId::GameStartTime => "gameStartTime",
            FieldId::RngState => "rngState",
        }
    }
}

/// Every field a shell may persist.
pub const PERSISTABLE_FIELDS: &[FieldId] = &[
    FieldId::Players,
    FieldId::Teams,
    FieldId::Config,
    FieldId::SessionId,
    FieldId::TotalXp,
    FieldId::CurrentRound,
    FieldId::IsGameOver,
    FieldId::TimelineYears,
    FieldId::GameStartTime,
    FieldId::RngState,
];

/// Whether a field may be persisted.
///
/// WHY: the set of the persistable fields is the guarantee that the
/// solution of the running round never reaches the disk
/// (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule C-4).
///
/// EXAMPLE: `is_persistable(FieldId::Players)` is `true`.
pub fn is_persistable(field: FieldId) -> bool {
    PERSISTABLE_FIELDS.contains(&field)
}

/// The pure-Rust persistable snapshot of a session.
///
/// WHY: this struct contains only the fields in [`PERSISTABLE_FIELDS`] plus
/// `schema_version` and `seed`, and deliberately omits the running song,
/// answers, round history, played song IDs and round phase so that the
/// solution of an active round can never reach disk
/// (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule C-4).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PersistedSessionState {
    /// The version of the state schema.
    pub schema_version: u32,
    /// The identifier of the session.
    pub session_id: String,
    /// The players of the session.
    pub players: Vec<Player>,
    /// The teams of the session.
    pub teams: Vec<Team>,
    /// The configuration of the session.
    pub config: GameConfig,
    /// The number of the current round.
    pub current_round: u32,
    /// Whether the game has ended.
    pub is_game_over: bool,
    /// The experience points of the session.
    pub total_xp: i64,
    /// The years of the shared timeline.
    pub timeline_years: Vec<i32>,
    /// The moment the game started, in milliseconds since the epoch.
    pub game_start_ms: Option<u64>,
    /// The seed of the random generator.
    pub seed: u64,
    /// The current state of the random generator.
    pub rng_state: u64,
}

impl PersistedSessionState {
    /// Validates the persisted fields and reconstructs a [`SessionState`].
    ///
    /// # Errors
    /// Returns `InvalidConfiguration` when `schema_version` is unknown,
    /// `total_xp` is negative, or any player or team score is below
    /// `SCORE_FLOOR`. Returns `InvalidPlayerCount` when `players.len()`
    /// exceeds `MAX_PLAYERS`.
    pub fn into_session_state(self, artist_pool: Vec<String>) -> Result<SessionState> {
        if self.schema_version != crate::session::state::SCHEMA_VERSION {
            return Err(PhomuError::new(ErrorCode::InvalidConfiguration)
                .with_context("schemaVersion", self.schema_version.to_string())
                .with_context(
                    "expected",
                    crate::session::state::SCHEMA_VERSION.to_string(),
                ));
        }
        if self.players.len() > phomu_config::MAX_PLAYERS {
            return Err(PhomuError::new(ErrorCode::InvalidPlayerCount)
                .with_context("players", self.players.len().to_string())
                .with_context("maximum", phomu_config::MAX_PLAYERS.to_string()));
        }
        if self.total_xp < 0 {
            return Err(PhomuError::new(ErrorCode::InvalidConfiguration)
                .with_context("totalXp", self.total_xp.to_string()));
        }
        for player in &self.players {
            if player.score < phomu_config::SCORE_FLOOR {
                return Err(PhomuError::new(ErrorCode::InvalidConfiguration)
                    .with_context("playerId", player.id.clone())
                    .with_context("score", player.score.to_string()));
            }
        }
        for team in &self.teams {
            if team.score < phomu_config::SCORE_FLOOR {
                return Err(PhomuError::new(ErrorCode::InvalidConfiguration)
                    .with_context("teamId", team.id.clone())
                    .with_context("score", team.score.to_string()));
            }
        }

        let turn_order = build_turn_order(self.config.team_mode, &self.players, &self.teams);
        let phase = if self.is_game_over {
            RoundPhase::Scoring
        } else {
            RoundPhase::Drawing
        };
        let mode = self
            .config
            .selected_modes
            .first()
            .copied()
            .unwrap_or(GameMode::Timeline);
        let round = RoundState {
            phase,
            song: None,
            mode,
            answers: Vec::new(),
            answers_locked: false,
            song_source: None,
            progress: crate::session::round::ModeProgress::default(),
        };

        Ok(SessionState {
            schema_version: self.schema_version,
            session_id: self.session_id,
            players: self.players,
            teams: self.teams,
            turn_order,
            current_turn_index: 0,
            config: self.config,
            current_round: self.current_round,
            round,
            round_history: Vec::new(),
            played_song_ids: Vec::new(),
            is_game_over: self.is_game_over,
            winner_id: None,
            total_xp: self.total_xp,
            timeline_years: self.timeline_years,
            game_start_ms: self.game_start_ms,
            seed: self.seed,
            rng_state: self.rng_state,
            artist_pool,
            auto_draw_intent: false,
        })
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]

    use super::{PERSISTABLE_FIELDS, is_persistable};

    #[test]
    fn the_persistable_set_matches_the_reference_implementation() {
        let names: Vec<&str> = PERSISTABLE_FIELDS.iter().map(|f| f.as_str()).collect();
        assert!(names.contains(&"players"));
        assert!(names.contains(&"teams"));
        assert!(names.contains(&"config"));
        assert!(names.contains(&"timelineYears"));
        assert!(names.contains(&"gameStartTime"));
    }

    #[test]
    fn the_song_is_not_persistable() {
        // The song has no field identifier: it cannot be persisted at all.
        assert!(
            !PERSISTABLE_FIELDS
                .iter()
                .any(|field| field.as_str().contains("song"))
        );
    }

    #[test]
    fn the_ephemeral_fields_are_not_persistable() {
        for name in [
            "currentSong",
            "currentAnswers",
            "roundPhase",
            "currentMode",
            "playedSongIds",
            "roundHistory",
            "turnOrder",
            "currentTurnIndex",
            "winnerId",
        ] {
            assert!(
                !PERSISTABLE_FIELDS
                    .iter()
                    .any(|field| field.as_str() == name),
                "{name} must not be persistable"
            );
        }
    }

    #[test]
    fn every_persistable_field_is_reported_as_persistable() {
        for field in PERSISTABLE_FIELDS {
            assert!(is_persistable(*field));
        }
    }
}
