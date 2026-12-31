//! The anti-spoiler contract of the bridge.
//!
//! WHAT: a whole round, played through the exported functions of the bridge,
//! and every payload of the round searched for the answer of the round.
//!
//! WHY the test exists: the question of a Timeline round once carried the
//! slots in which the song may be placed. Those slots depend on the year of
//! the song, and the year of the song is the answer of the round — the
//! question handed out the solution. The check of the base looked for the
//! year as a *text*, and a number that encodes the answer slipped through
//! it.
//!
//! WHY the check looks at the field names and not only at the values: a
//! field that carries the solution is a structural fault, and the name of
//! the field is what a reader of the wire sees.
//!
//! WHY the commands that release an answer on purpose are not part of the
//! check: the reveal releases the solution — that is its job. The
//! disclosure of the identity is asked for by the mode that needs it, and
//! the decade hint is the help the player pays points for. A check that
//! forbade them would forbid the product.
//!
//! EXAMPLE:
//!
//! ```text
//! cargo test -p phomu-ffi --test anti_spoiler_bridge
//! ```

#![allow(clippy::unwrap_used, clippy::expect_used, clippy::indexing_slicing)]
#![allow(clippy::panic)]

use phomu_ffi::answer::PhomuAnswer;
use phomu_ffi::dto::{PhomuCapabilities, PhomuGameConfig, PhomuPlayer, PhomuTeam};
use phomu_ffi::session::{
    phomu_catalog_open, phomu_catalog_packs, phomu_catalog_songs, phomu_session_answer,
    phomu_session_draw, phomu_session_new, phomu_session_next_round, phomu_session_reveal,
    phomu_session_snapshot, phomu_session_start,
};
use phomu_ffi::session_admin::phomu_session_advance_phase;
use phomu_ffi::session_ops::{
    phomu_session_add_timeline_year, phomu_session_context, phomu_session_init_timeline,
    phomu_session_lock_answers, phomu_session_remove_timeline_year,
};
use phomu_ffi::version::phomu_capabilities;

/// A catalogue with two songs — one of 1985, one of 1991.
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
    },
    {
      "id": "song-two",
      "title": "Titel ZWEI",
      "artist": "Künstler ZWEI",
      "year": 1991,
      "country": "DE",
      "genre": "Pop",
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

/// The fields that may not carry the answer of the round.
///
/// WHY the names and not only the values: a field that carries the solution
/// is a structural fault. The name of the field is what a reader of the
/// wire sees, and a number that encodes the answer slips through a search
/// for texts.
const VERBOTENE_FELDER: &[&str] = &[
    "timelineSlots",
    "validSlots",
    "correctSlot",
    "pickedFake",
    "pickedLine",
    "inventedLine",
    "songYear",
    "correctYear",
];

/// The players of the session.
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

/// The teams of the session.
fn teams() -> Vec<PhomuTeam> {
    Vec::new()
}

/// The payload of a value, as the shell receives it over the wire.
///
/// WHY the JSON and not the debug format: the shell receives the JSON, and
/// only the JSON is the wire.
fn payload_of<T: serde::Serialize>(value: &T) -> String {
    serde_json::to_string(value).expect("the payload is a document")
}

/// Collect the names of the fields of a JSON payload.
///
/// WHY the names: a field that carries the solution is a structural fault,
/// and the name is what the reader of the wire sees.
fn field_names(payload: &str) -> Vec<String> {
    let mut names = Vec::new();
    if let Ok(document) = serde_json::from_str::<serde_json::Value>(payload) {
        collect_names(&document, &mut names);
    }
    names
}

/// The names of the fields of a JSON document, with the path of the field.
///
/// @param document The document to walk
/// @param names The names that were found so far
fn collect_names(document: &serde_json::Value, names: &mut Vec<String>) {
    match document {
        serde_json::Value::Object(fields) => {
            for (name, value) in fields {
                names.push(name.clone());
                collect_names(value, names);
            }
        }
        serde_json::Value::Array(items) => {
            for item in items {
                collect_names(item, names);
            }
        }
        _ => {}
    }
}

/// The names of the fields of a JSON payload that may not carry the answer.
fn verbotene_felder_in(payload: &str) -> Vec<String> {
    field_names(payload)
        .into_iter()
        .filter(|name| VERBOTENE_FELDER.contains(&name.as_str()))
        .collect()
}

#[test]
fn the_question_of_a_round_carries_no_answer_over_the_bridge() {
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read");
    let handle = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        teams(),
        Some(catalogue),
        42,
        0,
    )
    .expect("the session is created");

    // The years of the timeline carry neither 1985 nor 1991 — so the year of
    // the song is a token that only the answer carries.
    phomu_session_init_timeline(handle, vec![1970, 1980, 1990]).expect("the timeline has years");

    let drawing = phomu_session_start(handle, 0).expect("the game starts");
    let question = phomu_session_draw(handle, "random".to_string(), None).expect("a song is drawn");

    // Every payload of the question phase, as the shell receives it.
    let mut payloads: Vec<(&str, String)> = vec![
        ("the drawing", payload_of(&drawing)),
        ("the question", payload_of(&question)),
    ];
    payloads.push((
        "the snapshot",
        payload_of(&phomu_session_snapshot(handle).expect("the snapshot is read")),
    ));
    payloads.push((
        "the context",
        payload_of(&phomu_session_context(handle).expect("the context is read")),
    ));
    payloads.push((
        "the capabilities",
        payload_of(&phomu_capabilities(PhomuCapabilities::default())),
    ));
    payloads.push((
        "the packs",
        payload_of(
            &phomu_catalog_packs(
                phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read"),
            )
            .expect("the packs are listed"),
        ),
    ));
    payloads.push((
        "the songs",
        payload_of(
            &phomu_catalog_songs(
                phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read"),
                Vec::new(),
            )
            .expect("the songs are listed"),
        ),
    ));

    // The answer of the round — the core judges it, and the shell learns
    // from it whether its placement was right.
    let answer = PhomuAnswer {
        mode: "timeline".to_string(),
        timeline_slot: Some(2),
        ..PhomuAnswer::default()
    };
    phomu_session_answer(handle, answer, None).expect("the answer is scored");
    phomu_session_lock_answers(handle).expect("the answers are locked in");
    let reveal = phomu_session_reveal(handle).expect("the solution is released");

    // WHY the answer is read from the reveal: the reveal is the only phase
    // that may name the song. If the reveal does not name it, the check
    // below would prove nothing.
    let title = reveal.title.clone();
    let artist = reveal.artist.clone();
    let year = reveal.year;
    assert!(!title.is_empty(), "the reveal names the song");
    assert!(!artist.is_empty(), "the reveal names the artist");

    for (name, payload) in &payloads {
        assert!(
            !payload.contains(&title),
            "the payload of {name} names the title of the song: {payload}"
        );
        assert!(
            !payload.contains(&artist),
            "the payload of {name} names the artist of the song: {payload}"
        );
        // WHY the year as a number and as a text: the year may reach the
        // wire as a value or as a part of a text.
        assert!(
            !payload.contains(&format!("{year}")),
            "the payload of {name} names the year of the song: {payload}"
        );
        let forbidden = verbotene_felder_in(payload);
        assert!(
            forbidden.is_empty(),
            "the payload of {name} carries the fields {forbidden:?} — they may encode the answer"
        );
    }

    // The payload of the reveal may name the song — that is its job.
    let revealed = payload_of(&reveal);
    assert!(revealed.contains(&title));
}

#[test]
fn the_command_that_ends_a_round_without_an_answer_reaches_the_reveal() {
    // WHY the test: a round that nobody answered has to be closable. A
    // shell that cannot close it stops at the second round — and the shell
    // of the Android track is exactly such a shell.
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read");
    let handle = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        teams(),
        Some(catalogue),
        7,
        0,
    )
    .expect("the session is created");
    phomu_session_start(handle, 0).expect("the game starts");
    phomu_session_draw(handle, "random".to_string(), None).expect("a song is drawn");

    let reveal = phomu_ffi::session_ops::phomu_session_timeout(handle).expect("the round ends");
    assert!(
        !reveal.title.is_empty(),
        "the timeout releases the solution"
    );
    assert!(!reveal.artist.is_empty());
}

#[test]
fn the_timeline_of_the_round_grows_and_shrinks_over_the_bridge() {
    let handle = phomu_session_new(PhomuGameConfig::default(), players(), teams(), None, 11, 0)
        .expect("the session is created");
    phomu_session_start(handle, 0).expect("the game starts");

    let years = phomu_session_init_timeline(handle, vec![1970, 1980, 1990])
        .expect("the timeline has its years");
    assert_eq!(years, vec![1970, 1980, 1990]);

    let years = phomu_session_add_timeline_year(handle, 1985).expect("the year joins the timeline");
    assert_eq!(years, vec![1970, 1980, 1985, 1990]);

    let years =
        phomu_session_remove_timeline_year(handle, 1985).expect("the year leaves the timeline");
    assert_eq!(years, vec![1970, 1980, 1990]);
}

#[test]
fn the_round_moves_into_another_phase_over_the_bridge() {
    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read");
    let handle = phomu_session_new(
        PhomuGameConfig::default(),
        players(),
        teams(),
        Some(catalogue),
        13,
        0,
    )
    .expect("the session is created");
    phomu_session_start(handle, 0).expect("the game starts");
    phomu_session_draw(handle, "random".to_string(), None).expect("a song is drawn");
    // WHY the answer: the round expects one answer, and the answers may
    // only be locked in when they are in.
    phomu_session_answer(
        handle,
        PhomuAnswer {
            mode: "timeline".to_string(),
            timeline_slot: Some(2),
            ..PhomuAnswer::default()
        },
        None,
    )
    .expect("the answer is scored");
    phomu_session_lock_answers(handle).expect("the answers are locked in");

    let snapshot =
        phomu_session_advance_phase(handle, "reveal".to_string()).expect("the round advances");
    assert_eq!(snapshot.phase, "reveal");

    // The next round closes the round that was revealed.
    let next = phomu_session_next_round(handle, 0).expect("the next round begins");
    assert_eq!(next.phase(), "drawing");
}

#[test]
fn persisted_state_and_draw_by_id_preserve_anti_spoiler() {
    use phomu_ffi::qr::phomu_session_draw_by_id;
    use phomu_ffi::session_persist::{
        MAX_PERSISTED_STATE_BYTES, phomu_session_from_state, phomu_session_to_state,
    };
    use phomu_ffi::view::PhomuRoundView;

    let catalogue = phomu_catalog_open(CATALOGUE.to_string()).expect("the catalogue is read");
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
    let PhomuRoundView::Question {
        hints,
        options,
        context,
        ..
    } = phomu_session_draw_by_id(handle, "song-one".to_string()).expect("drawn by id")
    else {
        panic!("expected Question view");
    };
    let wire = format!("{hints:?} {options:?} {context:?}");
    for secret in ["Titel EINS", "Künstler EINS"] {
        assert!(!wire.contains(secret), "draw_by_id leaked {secret}");
    }
    for field in VERBOTENE_FELDER {
        assert!(!wire.contains(field), "forbidden field {field}");
    }
    let state_json = phomu_session_to_state(handle).expect("state exported");
    for forbidden in ["currentSong", "currentAnswers", "roundPhase", "Titel EINS"] {
        assert!(!state_json.contains(forbidden), "leaked {forbidden}");
    }
    let injected = state_json.replacen("{", r#"{"currentSong":{"id":"evil"},"#, 1);
    assert!(phomu_session_from_state(injected, None).is_err());
    assert!(phomu_session_from_state(" ".repeat(MAX_PERSISTED_STATE_BYTES + 1), None).is_err());
}
