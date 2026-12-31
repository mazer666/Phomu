//! Integration tests for ABI 1.4.0: browse-safe catalogue metadata and
//! media fallback outcome reporting.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use phomu_ffi::answer::PhomuAnswer;
use phomu_ffi::catalogue::phomu_catalog_browse;
use phomu_ffi::dto::{PhomuGameConfig, PhomuPlayer, PhomuTeam};
use phomu_ffi::media::{PhomuMediaOutcomeDecision, phomu_media_plan, phomu_media_report_outcome};
use phomu_ffi::qr::phomu_session_draw_by_id;
use phomu_ffi::session::{
    phomu_catalog_open, phomu_session_answer, phomu_session_end, phomu_session_new,
    phomu_session_reveal, phomu_session_start,
};
use phomu_ffi::session_ops::phomu_session_lock_answers;

const CATALOGUE: &str = r#"{
  "songs": [
    {
      "id": "song-one",
      "title": "Titel EINS",
      "artist": "Künstler EINS",
      "year": 1985,
      "country": "DE",
      "genre": "Pop",
      "difficulty": "easy",
      "mood": ["Epic"],
      "packs": ["Rock Anthems"],
      "hints": ["[XXX] sang in the eighties"],
      "hintEvidence": ["evidence"],
      "lyrics": { "real": ["real line"], "fake": ["fake line"] },
      "supportedModes": ["timeline"],
      "isQRCompatible": true,
      "links": {
        "youtube": "https://www.youtube.com/watch?v=aaaaaaaaaaa",
        "spotifyFreePreview": "https://p.scdn.co/mp3-preview/1",
        "amazonPrimePreview": "https://music.amazon.example/preview/1"
      }
    },
    {
      "id": "song-two",
      "title": "Titel ZWEI",
      "artist": "Künstler ZWEI",
      "year": 1991,
      "country": "DE",
      "genre": "Rock",
      "difficulty": "medium",
      "mood": ["Epic"],
      "packs": ["Rock Anthems"],
      "hints": ["[XXX] sang at the turn of the decade"],
      "supportedModes": ["timeline"],
      "isQRCompatible": false,
      "links": { "youtube": "https://www.youtube.com/watch?v=bbbbbbbbbbb" }
    }
  ],
  "packs": {
    "Rock Anthems": { "pack": "Rock Anthems" }
  }
}"#;

fn players() -> Vec<PhomuPlayer> {
    vec![PhomuPlayer {
        id: "p1".to_string(),
        name: "Ada".to_string(),
        team_id: None,
        is_spectator: false,
        is_pilot: true,
        color: None,
        avatar: None,
    }]
}

fn teams() -> Vec<PhomuTeam> {
    Vec::new()
}

fn collect_field_names(value: &serde_json::Value, names: &mut Vec<String>) {
    match value {
        serde_json::Value::Object(map) => {
            for (k, v) in map {
                names.push(k.clone());
                collect_field_names(v, names);
            }
        }
        serde_json::Value::Array(items) => {
            for item in items {
                collect_field_names(item, names);
            }
        }
        _ => {}
    }
}

#[test]
fn phomu_catalog_browse_anti_spoiler_guard() {
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read");

    // Idle (no session yet): browse succeeds and never carries spoiler fields.
    let idle_entries =
        phomu_catalog_browse(catalogue, Vec::new()).expect("browse succeeds when idle");
    assert_eq!(idle_entries.len(), 2);
    let json = serde_json::to_value(&idle_entries).expect("serializable");
    let mut names = Vec::new();
    collect_field_names(&json, &mut names);
    for forbidden in ["hints", "lyrics", "hintEvidence", "revealPrompt"] {
        assert!(
            !names.iter().any(|name| name == forbidden),
            "browse payload must not contain {forbidden}"
        );
    }

    // Drawing phase: browse still succeeds.
    let handle = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        teams(),
        Some(catalogue),
        42,
        0,
    )
    .expect("created");
    phomu_session_start(handle, 0).expect("started");
    assert!(phomu_catalog_browse(catalogue, vec!["Rock Anthems".to_string()]).is_ok());

    // Question phase: browse refuses with 1101 (errors.notAvailableInPhase).
    phomu_session_draw_by_id(handle, "song-one".to_string()).expect("drawn");
    let question_err = phomu_catalog_browse(catalogue, Vec::new()).unwrap_err();
    assert_eq!(question_err.code(), 1101);
    assert_eq!(question_err.message_key(), "errors.notAvailableInPhase");

    // LockedIn phase: browse still refuses with 1101.
    phomu_session_answer(
        handle,
        PhomuAnswer {
            mode: "timeline".to_string(),
            timeline_slot: Some(0),
            ..PhomuAnswer::default()
        },
        None,
    )
    .expect("answered");
    phomu_session_lock_answers(handle).expect("locked");
    let locked_err = phomu_catalog_browse(catalogue, Vec::new()).unwrap_err();
    assert_eq!(locked_err.code(), 1101);
    assert_eq!(locked_err.message_key(), "errors.notAvailableInPhase");

    // Reveal phase: browse succeeds again.
    phomu_session_reveal(handle).expect("revealed");
    assert!(phomu_catalog_browse(catalogue, Vec::new()).is_ok());

    // Ended session: browse succeeds even if a round was previously active.
    phomu_session_end(handle, None).expect("ended");
    assert!(phomu_catalog_browse(catalogue, Vec::new()).is_ok());
}

#[test]
fn media_report_outcome_advances_within_kind_exhausts_and_rejects_invalid_inputs() {
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).unwrap();
    let config = PhomuGameConfig {
        preferred_music_provider: "spotify-free".to_string(),
        ..PhomuGameConfig::default()
    };
    let handle = phomu_session_new(config, players(), teams(), Some(catalogue), 42, 0).unwrap();
    phomu_session_start(handle, 0).unwrap();

    // Negative: no song drawn yet -> NoSongDrawn (1103).
    let no_song_err = phomu_media_report_outcome(handle, 0, "unavailable".to_string()).unwrap_err();
    assert_eq!(no_song_err.code(), 1103);
    assert_eq!(no_song_err.message_key(), "errors.noSongDrawn");

    phomu_session_draw_by_id(handle, "song-one".to_string()).unwrap();
    let plan = phomu_media_plan(handle).unwrap();
    assert_eq!(plan.candidates[0].source, "spotify-preview");
    assert_eq!(plan.candidates[1].source, "youtube-primary");
    assert_eq!(plan.candidates[2].source, "amazon-preview");

    // Positive: "played" returns Played.
    assert_eq!(
        phomu_media_report_outcome(handle, 0, "played".to_string()).unwrap(),
        PhomuMediaOutcomeDecision::Played
    );

    // Positive: failing spotify-preview (index 0) skips youtube-primary (index 1, Embed)
    // and advances to amazon-preview (index 2, PreviewAudio).
    let decision = phomu_media_report_outcome(handle, 0, "unavailable".to_string()).unwrap();
    assert_eq!(
        decision,
        PhomuMediaOutcomeDecision::TryNext {
            next_index: 2,
            candidate: plan.candidates[2].clone(),
            failure_message_key: "game.media.unavailable".to_string(),
        }
    );

    // Positive: failing amazon-preview (index 2) exhausts PreviewAudio cleanly.
    let exhausted = phomu_media_report_outcome(handle, 2, "timedOut".to_string()).unwrap();
    assert_eq!(
        exhausted,
        PhomuMediaOutcomeDecision::Exhausted {
            message_key: "errors.mediaProvidersExhausted".to_string(),
            auto_skip_seconds: Some(10),
        }
    );

    // Negative: unknown outcome -> InvalidConfiguration (1001).
    let bad_outcome = phomu_media_report_outcome(handle, 0, "bogus".to_string()).unwrap_err();
    assert_eq!(bad_outcome.code(), 1001);

    // Negative: out-of-bounds index -> InvalidConfiguration (1001).
    let oob = phomu_media_report_outcome(handle, 99, "failed".to_string()).unwrap_err();
    assert_eq!(oob.code(), 1001);
}
