//! Persistence roundtrip and negative validation tests for `Session::to_state`
//! and `PersistedSessionState::into_session_state`.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

mod common;

use phomu_config::{MAX_PLAYERS, SCORE_FLOOR};
use phomu_core::facade::{
    ErrorCode, GameConfig, ModeAnswer, Player, RoundPhase, SCHEMA_VERSION, Session, SongSource,
    Team,
};

#[test]
fn to_state_and_from_state_roundtrip_preserves_progress_and_resets_round() {
    let players = vec![Player::new("p1", "Ada"), Player::new("p2", "Bob")];
    let mut session = Session::new(
        GameConfig::default(),
        players,
        Vec::new(),
        vec!["Artist A".to_string()],
        42,
        1_000,
    )
    .expect("session created");

    session.start_game(2_000).expect("game started");
    session
        .add_timeline_year(1985)
        .expect("timeline year added");

    let song = common::song("s1", "Title One", "Artist A", 1990);
    session
        .draw_song(song, SongSource::Random)
        .expect("song drawn");
    session
        .submit_answer(&ModeAnswer::Timeline { slot: 1 }, Some(3))
        .expect("answer submitted");

    let persisted = session.to_state();
    assert_eq!(persisted.schema_version, SCHEMA_VERSION);
    assert_eq!(persisted.timeline_years, vec![1985, 1990]);
    assert_eq!(persisted.current_round, 1);
    assert!(!persisted.is_game_over);

    let restored_state = persisted
        .into_session_state(vec!["Artist A".to_string()])
        .expect("persisted state valid");
    assert_eq!(restored_state.round.phase, RoundPhase::Drawing);
    assert!(restored_state.round.song.is_none());
    assert!(restored_state.round.answers.is_empty());
    assert!(!restored_state.round.answers_locked);
    assert_eq!(
        restored_state.turn_order,
        vec!["p1".to_string(), "p2".to_string()]
    );

    let restored = Session::from_state(restored_state, 42).expect("session rehydrated");
    assert_eq!(restored.phase(), RoundPhase::Drawing);
    assert_eq!(restored.rng_state(), session.rng_state());
    assert_eq!(
        restored.snapshot().players[0].score,
        session.snapshot().players[0].score
    );
}

#[test]
fn finished_game_restores_into_scoring_phase() {
    let players = vec![Player::new("p1", "Ada")];
    let mut session = Session::new(GameConfig::default(), players, Vec::new(), Vec::new(), 7, 0)
        .expect("session created");
    session.start_game(100).expect("started");
    session.end_game(Some("p1".to_string())).expect("ended");

    let persisted = session.to_state();
    assert!(persisted.is_game_over);

    let state = persisted
        .into_session_state(Vec::new())
        .expect("restored state");
    assert_eq!(state.round.phase, RoundPhase::Scoring);
}

#[test]
fn rejects_unknown_schema_version() {
    let session = Session::new(
        GameConfig::default(),
        vec![Player::new("p1", "Ada")],
        Vec::new(),
        Vec::new(),
        1,
        0,
    )
    .expect("session created");
    let mut persisted = session.to_state();
    persisted.schema_version = SCHEMA_VERSION + 99;

    let err = persisted
        .into_session_state(Vec::new())
        .expect_err("unknown schema version must fail");
    assert_eq!(err.code(), ErrorCode::InvalidConfiguration);
}

#[test]
fn rejects_too_many_players_in_persisted_state_and_from_state() {
    let session = Session::new(
        GameConfig::default(),
        vec![Player::new("p1", "Ada")],
        Vec::new(),
        Vec::new(),
        1,
        0,
    )
    .expect("session created");
    let mut persisted = session.to_state();
    persisted.players = (0..=MAX_PLAYERS)
        .map(|i| Player::new(format!("p{i}"), format!("Player {i}")))
        .collect();

    let err = persisted
        .clone()
        .into_session_state(Vec::new())
        .expect_err("exceeding MAX_PLAYERS must fail");
    assert_eq!(err.code(), ErrorCode::InvalidPlayerCount);

    let mut raw_state = session.state().clone();
    raw_state.players = persisted.players;
    let err2 = Session::from_state(raw_state, 1).expect_err("from_state must enforce MAX_PLAYERS");
    assert_eq!(err2.code(), ErrorCode::InvalidPlayerCount);
}

#[test]
fn rejects_negative_player_score_team_score_and_total_xp() {
    let session = Session::new(
        GameConfig::default(),
        vec![Player::new("p1", "Ada")],
        vec![Team::new("t1", "Team One")],
        Vec::new(),
        1,
        0,
    )
    .expect("session created");

    let mut bad_player = session.to_state();
    bad_player.players[0].score = SCORE_FLOOR - 1;
    assert_eq!(
        bad_player
            .into_session_state(Vec::new())
            .expect_err("negative player score must fail")
            .code(),
        ErrorCode::InvalidConfiguration
    );

    let mut bad_team = session.to_state();
    bad_team.teams[0].score = SCORE_FLOOR - 1;
    assert_eq!(
        bad_team
            .into_session_state(Vec::new())
            .expect_err("negative team score must fail")
            .code(),
        ErrorCode::InvalidConfiguration
    );

    let mut bad_xp = session.to_state();
    bad_xp.total_xp = -1;
    assert_eq!(
        bad_xp
            .into_session_state(Vec::new())
            .expect_err("negative total_xp must fail")
            .code(),
        ErrorCode::InvalidConfiguration
    );
}
