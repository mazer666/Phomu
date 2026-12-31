//! The round trip through the WebAssembly bridge.
//!
//! WHAT: a whole round, played through the functions of the bridge.
//!
//! WHY the web shell is a shell like every other shell; it reaches the
//! base through this module. A module that has never carried a session is a
//! guess (docs/design/BUILD-CONTRACT.md § 4.2).
//!
//! EXAMPLE:
//!
//! ```text
//! cargo test -p phomu-wasm
//! ```
//!
//! WHY the override of the workspace lints: a test has to fail loudly. The
//! lints that forbid `unwrap`, `expect` and the indexing exist for the code
//! of the product, where a panic is a defect; in a test they are the way a
//! failure is reported.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]
#![allow(clippy::panic)]

use phomu_wasm::session::{draw_song, new_session, next_round, reveal, start_game};
use phomu_wasm::session_answers::{submit_answer, submit_choice};
use serde_json::{Value, json};

/// The catalogue of the test.
const CATALOGUE: &str = r#"{"songs":[{"id":"song-one","title":"Titel EINS","artist":"Künstler EINS","year":1985,"country":"DE","genre":"Pop","difficulty":"easy","mood":["Epic"],"packs":["Rock Anthems"],"hints":["[XXX] sang in the eighties"],"supportedModes":["timeline"],"isQRCompatible":true,"links":{"youtube":"https://www.youtube.com/watch?v=aaaaaaaaaaa"}}]}"#;

/// A catalogue with lyric lines — the Lyrics Labyrinth needs them.
const CATALOGUE_WITH_LYRICS: &str = r#"{"songs":[{"id":"song-two","title":"Titel ZWEI","artist":"Künstler ZWEI","year":1991,"country":"DE","genre":"Pop","difficulty":"easy","mood":["Epic"],"packs":["Rock Anthems"],"hints":["[XXX] sang in the nineties"],"lyrics":{"real":["echt eins","echt zwei","echt drei"],"fake":"erfunden"},"supportedModes":["lyrics"],"isQRCompatible":true,"links":{"youtube":"https://www.youtube.com/watch?v=bbbbbbbbbbb"}}]}"#;

/// The players of the session.
fn players() -> Vec<Value> {
    vec![
        json!({ "id": "p1", "name": "Ada", "isPilot": true }),
        json!({ "id": "p2", "name": "Bob" }),
    ]
}

/// Compresses a catalogue the way the shell does.
fn compress(catalogue: &str) -> Vec<u8> {
    use std::io::Write;
    let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::best());
    encoder.write_all(catalogue.as_bytes()).unwrap();
    encoder.finish().unwrap()
}

#[test]
fn the_version_is_part_of_the_module() {
    assert_eq!(phomu_wasm::exports::phomu_abi_version(), "1.6.0");
    assert_eq!(
        phomu_wasm::exports::phomu_abi_versions(),
        vec!["1.6.0".to_string()]
    );
}

#[test]
fn a_round_runs_over_the_wasm_bridge() {
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(CATALOGUE)
        .expect("the catalogue is read");
    let songs = phomu_wasm::catalogue_exports::phomu_catalog_songs(catalogue)
        .expect("the songs are listed");
    assert_eq!(songs.len(), 1);
    // WHY no title: the summary is what a shell shows before the reveal.
    assert!(!songs[0].to_string().contains("Titel EINS"));

    let handle = new_session(&json!({}), &players(), &[], Some(catalogue), 42, 0)
        .expect("the session is created");

    let drawing = start_game(handle, 0).expect("the game starts");
    assert_eq!(drawing["phase"], "drawing");

    let question = draw_song(handle, "random").expect("a song is drawn");
    assert_eq!(question["phase"], "question");
    // The question phase carries no identity of the song.
    assert!(!question.to_string().contains("Titel EINS"));
    assert!(!question.to_string().contains("Künstler"));
    // Public anchor years may include the song's year (duplicate placement is
    // valid); the identity and the answer year itself must remain undisclosed.
    assert!(question["identity"].is_null());
    assert!(question.get("year").is_none());
    assert_eq!(
        question["context"]["timelineYears"]
            .as_array()
            .unwrap()
            .len(),
        3
    );

    let answer = phomu_core::facade::ModeAnswer::Timeline { slot: 0 };
    let score = submit_answer(handle, &answer, None).expect("the answer is scored");
    assert_eq!(score["roundNumber"], 1);

    let reveal = reveal(handle).expect("the solution is released");
    assert_eq!(reveal["phase"], "reveal");
    assert_eq!(reveal["title"], "Titel EINS");

    next_round(handle, 0).expect("the next round begins");
}

#[test]
fn the_compressed_catalogue_is_read_by_the_bridge() {
    let compressed = compress(CATALOGUE);
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open(&compressed)
        .expect("the catalogue is read");
    let songs = phomu_wasm::catalogue_exports::phomu_catalog_songs(catalogue)
        .expect("the songs are listed");
    assert_eq!(songs.len(), 1);
}

#[test]
fn the_question_payload_of_the_lyrics_mode_names_no_line() {
    let compressed = compress(CATALOGUE_WITH_LYRICS);
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open(&compressed)
        .expect("the catalogue is read");
    let config = json!({ "selectedModes": ["lyrics"] });
    let handle = new_session(&config, &players(), &[], Some(catalogue), 7, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");
    let question = draw_song(handle, "random").expect("a song is drawn");

    // The four options are the question.
    assert_eq!(question["options"].as_array().map(Vec::len), Some(4));
    // Every option is a line of text — none of them carries a marking that
    // would name the invented one.
    let options = question["options"]
        .as_array()
        .expect("the options are a list");
    for option in options {
        assert!(option.is_string(), "an option is a line of text");
    }
    let payload = question.to_string();
    assert!(!payload.contains("isFake"));
    assert!(!payload.contains("invented"));
    assert!(!payload.contains("fake"));
    // The payload names neither the song nor the year.
    assert!(!payload.contains("Titel ZWEI"));
    assert!(!payload.contains("Künstler ZWEI"));
    assert!(!payload.contains("1991"));
}

#[test]
fn the_bridge_decides_which_line_was_the_invented_one() {
    let compressed = compress(CATALOGUE_WITH_LYRICS);
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open(&compressed)
        .expect("the catalogue is read");
    let config = json!({ "selectedModes": ["lyrics"] });
    let handle = new_session(&config, &players(), &[], Some(catalogue), 7, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");
    draw_song(handle, "random").expect("a song is drawn");

    // The shell sends the line the player picked — it does not know which one
    // was invented.
    let correct = submit_choice(
        handle,
        &json!({ "kind": "lyrics", "line": "erfunden" }),
        None,
    )
    .expect("the answer is scored");
    assert_eq!(correct["score"]["isCorrect"], true);
    assert_eq!(correct["score"]["pointsAwarded"], 4);
    // The feedback names the invented line — after the answer.
    assert_eq!(correct["feedback"]["detail"]["inventedLine"], "erfunden");
}

#[test]
fn a_real_line_is_worth_nothing() {
    let compressed = compress(CATALOGUE_WITH_LYRICS);
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open(&compressed)
        .expect("the catalogue is read");
    let config = json!({ "selectedModes": ["lyrics"] });
    let handle = new_session(&config, &players(), &[], Some(catalogue), 7, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");
    draw_song(handle, "random").expect("a song is drawn");

    let wrong = submit_choice(
        handle,
        &json!({ "kind": "lyrics", "line": "echt eins" }),
        None,
    )
    .expect("the answer is scored");
    assert_eq!(wrong["score"]["isCorrect"], false);
    assert_eq!(wrong["score"]["pointsAwarded"], 0);
}

#[test]
fn a_failure_crosses_the_bridge_with_its_code_and_its_key() {
    let error = phomu_wasm::session::snapshot(4242).expect_err("the handle is unknown");
    assert_eq!(error.code, 1001);
    assert_eq!(error.message_key, "errors.invalidConfiguration");
}

#[test]
fn difficulty_filtering_is_respected_when_configured() {
    let catalogue_json = r#"{"songs":[{"id":"song-easy","title":"Easy Song","artist":"Easy Artist","year":1985,"country":"DE","genre":"Pop","difficulty":"easy","mood":["Epic"],"packs":["Rock Anthems"],"hints":["[XXX] easy"],"supportedModes":["timeline"],"isQRCompatible":true,"links":{"youtube":"https://www.youtube.com/watch?v=aaaaaaaaaaa"}},{"id":"song-hard","title":"Hard Song","artist":"Hard Artist","year":1995,"country":"DE","genre":"Pop","difficulty":"hard","mood":["Epic"],"packs":["Rock Anthems"],"hints":["[XXX] hard"],"supportedModes":["timeline"],"isQRCompatible":true,"links":{"youtube":"https://www.youtube.com/watch?v=bbbbbbbbbbb"}}]}"#;
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(catalogue_json)
        .expect("the catalogue is read");
    let config = json!({ "difficulty": "hard" });
    let handle = new_session(&config, &players(), &[], Some(catalogue), 42, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");

    let first = draw_song(handle, "random").expect("the hard song is drawn");
    assert_eq!(first["songId"], "song-hard");
    let answer = phomu_core::facade::ModeAnswer::Timeline { slot: 0 };
    submit_answer(handle, &answer, None).expect("the answer is scored");
    let revealed = reveal(handle).expect("the solution is released");
    assert_eq!(revealed["title"], "Hard Song");

    // Round 2: if difficulty were ignored, the unplayed easy song would be
    // drawn; with difficulty filtering, only the hard song remains eligible.
    next_round(handle, 0).expect("the next round begins");
    let second = draw_song(handle, "random").expect("the hard song is drawn again");
    assert_eq!(second["songId"], "song-hard");
}

#[test]
fn the_media_plan_and_message_keys_use_canonical_wire_names() {
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(CATALOGUE)
        .expect("the catalogue is read");
    let handle = new_session(&json!({}), &players(), &[], Some(catalogue), 3, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");
    draw_song(handle, "random").expect("a song is drawn");

    let plan_json = phomu_wasm::exports::phomu_media_plan(handle).expect("the media plan is built");
    let plan: Value = serde_json::from_str(&plan_json).expect("valid media plan JSON");
    assert_eq!(plan["candidates"][0]["source"], "youtube-primary");
    assert_eq!(plan["candidates"][0]["kind"], "embed");

    assert_eq!(
        phomu_wasm::exports::phomu_message_key("answer-correct"),
        "game.feedback.correct"
    );
    assert_eq!(phomu_wasm::exports::phomu_message_key("AnswerCorrect"), "");
    assert_eq!(phomu_wasm::exports::phomu_message_key("does-not-exist"), "");
}

#[test]
fn a_session_survives_the_trip_through_the_storage() {
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(CATALOGUE)
        .expect("the catalogue is read");
    let handle = new_session(&json!({}), &players(), &[], Some(catalogue), 42, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");
    draw_song(handle, "random").expect("a song is drawn");

    let state = phomu_wasm::persist::phomu_session_to_state(handle).expect("the state is written");
    let restored = phomu_wasm::persist::phomu_session_from_state(&state, Some(catalogue))
        .expect("the state is read");
    assert_ne!(
        restored, handle,
        "the restored session is a session of its own"
    );

    // The state of the restored session is the state that was written.
    let restored_state =
        phomu_wasm::persist::phomu_session_to_state(restored).expect("the state is written again");
    assert_eq!(state, restored_state);

    // The restored session carries the players of the game.
    let snapshot = phomu_wasm::exports::phomu_session_snapshot(restored)
        .expect("the state of the session is read");
    let snapshot: Value = serde_json::from_str(&snapshot).expect("valid snapshot JSON");
    assert_eq!(snapshot["players"].as_array().map(Vec::len), Some(2));
}

#[test]
fn the_context_of_the_round_reaches_the_shell() {
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(CATALOGUE)
        .expect("the catalogue is read");
    let handle = new_session(&json!({}), &players(), &[], Some(catalogue), 42, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");
    draw_song(handle, "random").expect("a song is drawn");

    let context = phomu_wasm::exports_session::phomu_session_context(handle)
        .expect("the context of the round is read");
    let context: Value = serde_json::from_str(&context).expect("valid context JSON");
    // The years of the timeline are the rule of the base.
    assert_eq!(context["timelineYears"].as_array().map(Vec::len), Some(3));
    assert_eq!(context["genre"], "Pop");
    assert_eq!(context["pack"], "Rock Anthems");
    // The context names no song of the round — it is not the solution.
    assert!(!context.to_string().contains("Titel EINS"));
    assert!(!context.to_string().contains("Künstler EINS"));
}

#[test]
fn the_context_of_a_round_without_a_song_is_refused() {
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(CATALOGUE)
        .expect("the catalogue is read");
    let handle = new_session(&json!({}), &players(), &[], Some(catalogue), 42, 0)
        .expect("the session is created");
    start_game(handle, 0).expect("the game starts");

    let error = phomu_wasm::exports_session::phomu_session_context(handle)
        .expect_err("the round has no song");
    assert_eq!(error.code, 1103);
    assert_eq!(error.message_key, "errors.noSongDrawn");
}

#[test]
fn a_state_that_is_longer_than_the_limit_is_refused() {
    // WHY the padding: the limit is checked before the document is parsed,
    // so a state that is too long never reaches the parser.
    let padding = "x".repeat(300 * 1024);
    let state = format!("{{\"padding\":\"{padding}\"}}");
    let error = phomu_wasm::persist::phomu_session_from_state(&state, None)
        .expect_err("the state is too long");
    assert_eq!(error.code, 1001);
    assert_eq!(error.message_key, "errors.invalidConfiguration");
}

#[test]
fn a_state_that_is_malformed_is_refused() {
    let error = phomu_wasm::persist::phomu_session_from_state("{\"schemaVersion\":", None)
        .expect_err("the state is not JSON");
    assert_eq!(error.code, 1001);
    assert_eq!(error.message_key, "errors.invalidConfiguration");

    let error = phomu_wasm::persist::phomu_session_from_state("{}", None)
        .expect_err("the state carries no field");
    assert_eq!(error.code, 1001);
}

#[test]
fn a_state_with_an_unknown_field_is_refused() {
    let catalogue = phomu_wasm::catalogue_exports::phomu_catalog_open_json(CATALOGUE)
        .expect("the catalogue is read");
    let handle = new_session(&json!({}), &players(), &[], Some(catalogue), 42, 0)
        .expect("the session is created");
    let state = phomu_wasm::persist::phomu_session_to_state(handle).expect("the state is written");

    let mut document: Value = serde_json::from_str(&state).expect("valid state JSON");
    document["anUnknownField"] = json!("something");
    let tampered = serde_json::to_string(&document).expect("the state is written");

    let error = phomu_wasm::persist::phomu_session_from_state(&tampered, Some(catalogue))
        .expect_err("the state carries a field the base does not know");
    assert_eq!(error.code, 1001);
    assert_eq!(error.message_key, "errors.invalidConfiguration");
}
