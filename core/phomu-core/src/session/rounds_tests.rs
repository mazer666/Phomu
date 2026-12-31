#![allow(clippy::unwrap_used, clippy::expect_used)]

use phomu_catalog::{Difficulty, Links, Song};
use phomu_errors::ErrorCode;

use crate::modes::GameMode;
use crate::session::answers::Cheat;
use crate::session::config::GameConfig;
use crate::session::model::{Player, SongSource};
use crate::session::state::Session;

fn sample_song() -> Song {
    Song {
        id: "s1".to_string(),
        title: "Titel".to_string(),
        artist: "Künstler".to_string(),
        year: 1985,
        country: "DE".to_string(),
        genre: "Pop".to_string(),
        cover_url: None,
        difficulty: Difficulty::Easy,
        mood: vec!["Chill".to_string()],
        packs: vec!["Pack".to_string()],
        hints: vec!["a".to_string(); 5],
        hint_evidence: None,
        lyrics: None,
        is_one_hit_wonder: true,
        cover_mode: None,
        preview_timestamp: None,
        supported_modes: vec!["timeline".to_string(), "vibe-check".to_string()],
        is_qr_compatible: true,
        links: Links {
            youtube: "abcdefghijk".to_string(),
            ..Links::default()
        },
    }
}

fn session_for(mode: GameMode) -> Session {
    let config = GameConfig {
        selected_modes: vec![mode],
        ..GameConfig::default()
    };
    let players = vec![Player::new("p1", "Alex"), Player::new("p2", "Sam")];
    let mut session = Session::new(
        config,
        players,
        Vec::new(),
        vec!["Künstler".to_string()],
        7,
        1_000,
    )
    .expect("session created");
    session.start_game(1_000).expect("game started");
    session
        .draw_song(sample_song(), SongSource::Random)
        .expect("song drawn");
    session
}

#[test]
fn remove_timeline_year_removes_existing_year_and_clears_offer() {
    let mut session = session_for(GameMode::Timeline);
    session
        .init_timeline(vec![1970, 1980, 1990])
        .expect("timeline initialized");
    session.state.round.progress.removal_offered = true;

    session
        .remove_timeline_year(1980)
        .expect("present year is removed");

    assert_eq!(session.state().timeline_years, vec![1970, 1990]);
    assert!(!session.state().round.progress.removal_offered);
}

#[test]
fn remove_timeline_year_rejects_missing_year_with_invalid_answer() {
    let mut session = session_for(GameMode::Timeline);
    session
        .init_timeline(vec![1970, 1980, 1990])
        .expect("timeline initialized");

    let err = session
        .remove_timeline_year(1985)
        .expect_err("missing year is rejected");

    assert_eq!(err.code(), ErrorCode::InvalidAnswer);
    assert_eq!(session.state().timeline_years, vec![1970, 1980, 1990]);
}

#[test]
fn use_cheat_rejects_cheat_from_another_mode() {
    let mut timeline_session = session_for(GameMode::Timeline);
    for wrong_cheat in [
        Cheat::HintMasterMusic,
        Cheat::SurvivorArtist,
        Cheat::VibeCheckOptions,
    ] {
        let err = timeline_session
            .use_cheat(wrong_cheat)
            .expect_err("cheat from another mode is rejected");
        assert_eq!(err.code(), ErrorCode::InvalidTransition);
        assert!(!timeline_session.state().round.progress.cheat_used);
    }

    let mut vibe_session = session_for(GameMode::VibeCheck);
    let err = vibe_session
        .use_cheat(Cheat::TimelineJoker)
        .expect_err("timeline joker is rejected in vibe-check");
    assert_eq!(err.code(), ErrorCode::InvalidTransition);
    assert!(vibe_session.state().round.progress.joker_slot.is_none());
    assert_eq!(
        vibe_session
            .state()
            .players
            .first()
            .expect("player exists")
            .score,
        0
    );
}
