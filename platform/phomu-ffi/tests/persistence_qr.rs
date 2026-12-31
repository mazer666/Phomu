//! Comprehensive positive and negative tests for ABI 1.3.0 persistence and QR bridge APIs.

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]

use phomu_ffi::answer::PhomuAnswer;
use phomu_ffi::dto::{PhomuGameConfig, PhomuPlayer, PhomuTeam};
use phomu_ffi::qr::{PhomuQrIntent, phomu_qr_parse_intent, phomu_session_draw_by_id};
use phomu_ffi::session::{
    phomu_catalog_open, phomu_session_answer, phomu_session_draw, phomu_session_new,
    phomu_session_reveal, phomu_session_snapshot, phomu_session_start,
};
use phomu_ffi::session_ops::phomu_session_lock_answers;
use phomu_ffi::session_persist::{
    MAX_PERSISTED_STATE_BYTES, phomu_session_from_state, phomu_session_to_state,
};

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
      "supportedModes": ["timeline"],
      "isQRCompatible": true,
      "links": { "youtube": "https://www.youtube.com/watch?v=aaaaaaaaaaa" }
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

#[test]
fn persistence_roundtrip_and_negative_validation() {
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("catalogue opened");
    let handle = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        Vec::<PhomuTeam>::new(),
        Some(catalogue),
        42,
        1_000,
    )
    .expect("session created");
    phomu_session_start(handle, 2_000).expect("game started");
    phomu_session_draw(handle, "random".to_string(), None).expect("song drawn");
    phomu_session_answer(
        handle,
        PhomuAnswer {
            mode: "timeline".to_string(),
            timeline_slot: Some(0),
            ..PhomuAnswer::default()
        },
        None,
    )
    .expect("answer submitted");
    phomu_session_lock_answers(handle).expect("answers locked");
    phomu_session_reveal(handle).expect("revealed");

    let before = phomu_session_snapshot(handle).expect("snapshot before");
    let state_json = phomu_session_to_state(handle).expect("to_state");

    // Negative: tampered negative score, unknown schemaVersion, unknown field, >256KiB
    let neg_score = state_json.replace(
        &format!(r#""score":{}"#, before.players[0].score),
        r#""score":-1"#,
    );
    assert!(phomu_session_from_state(neg_score, Some(catalogue)).is_err());
    assert!(
        phomu_session_from_state(
            state_json.replace(r#""schemaVersion":1"#, r#""schemaVersion":99"#),
            None
        )
        .is_err()
    );
    assert!(
        phomu_session_from_state(state_json.replacen("{", r#"{"extraField":1,"#, 1), None).is_err()
    );
    assert!(phomu_session_from_state(" ".repeat(MAX_PERSISTED_STATE_BYTES + 1), None).is_err());

    let restored = phomu_session_from_state(state_json, Some(catalogue)).expect("from_state");
    let after = phomu_session_snapshot(restored).expect("snapshot after");
    assert_eq!(after.phase, "drawing");
    assert_eq!(after.round_number, before.round_number);
    assert_eq!(after.players[0].score, before.players[0].score);
}

#[test]
fn qr_intent_and_draw_by_id_negative_cases() {
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("catalogue opened");

    assert_eq!(
        phomu_qr_parse_intent(" @Ada ".to_string(), None).unwrap(),
        PhomuQrIntent::Player {
            name: "Ada".to_string()
        }
    );
    assert_eq!(
        phomu_qr_parse_intent("https://phomu.app/?session=XYZ".to_string(), None).unwrap(),
        PhomuQrIntent::Session {
            session_code: "XYZ".to_string()
        }
    );
    assert_eq!(
        phomu_qr_parse_intent("https://phomu.app/?pack=global-hits".to_string(), None).unwrap(),
        PhomuQrIntent::Pack {
            pack_id: "Global Hits 1950-2026".to_string()
        }
    );

    // PackNotFound (1204)
    let pack_err = phomu_qr_parse_intent(
        "https://phomu.app/?pack=nonexistent".to_string(),
        Some(catalogue),
    )
    .expect_err("missing pack must fail");
    assert_eq!(pack_err.code(), 1204);

    // Oversized QR payload -> InvalidConfiguration (1001)
    let oversized = format!("https://phomu.app/?session={}", "a".repeat(2049));
    assert_eq!(
        phomu_qr_parse_intent(oversized, None)
            .expect_err("oversized must fail")
            .code(),
        1001
    );

    // Draw by ID without catalogue -> CatalogueEmpty (1201)
    let no_cat = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        Vec::new(),
        None,
        1,
        0,
    )
    .unwrap();
    phomu_session_start(no_cat, 0).unwrap();
    assert_eq!(
        phomu_session_draw_by_id(no_cat, "song-one".to_string())
            .expect_err("no catalogue")
            .code(),
        1201
    );

    // Draw by ID with missing song -> SongNotFound (1202)
    let with_cat = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        Vec::new(),
        Some(catalogue),
        1,
        0,
    )
    .unwrap();
    phomu_session_start(with_cat, 0).unwrap();
    assert_eq!(
        phomu_session_draw_by_id(with_cat, "missing".to_string())
            .expect_err("missing song")
            .code(),
        1202
    );
}
