//! Unit and negative tests for `phomu-qr::parse_qr_intent`.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use phomu_qr::{MAX_QR_PAYLOAD_BYTES, QrIntent, parse_qr_intent};

#[test]
fn parses_player_badge_with_trimming() {
    assert_eq!(
        parse_qr_intent("  @  Ada Lovelace  "),
        QrIntent::Player {
            name: "Ada Lovelace".to_string()
        }
    );
}

#[test]
fn parses_session_pack_and_legacy_song_links_in_priority_order() {
    assert_eq!(
        parse_qr_intent("https://phomu.app/join?session=ROOM42"),
        QrIntent::Session {
            session_code: "ROOM42".to_string()
        }
    );
    assert_eq!(
        parse_qr_intent("https://phomu.app/?pack=global-hits"),
        QrIntent::Pack {
            pack_id: "global-hits".to_string()
        }
    );
    assert_eq!(
        parse_qr_intent("https://phomu.app/?id=song-123"),
        QrIntent::UnsupportedSongLink {
            song_id: "song-123".to_string()
        }
    );
    assert_eq!(
        parse_qr_intent("https://phomu.app/?id=song-1&pack=rock&session=S1"),
        QrIntent::Session {
            session_code: "S1".to_string()
        }
    );
}

#[test]
fn decodes_percent_encoded_query_values() {
    assert_eq!(
        parse_qr_intent("https://phomu.app/?pack=Rock+Anthems%202"),
        QrIntent::Pack {
            pack_id: "Rock Anthems 2".to_string()
        }
    );
}

#[test]
fn returns_unknown_for_invalid_urls_empty_params_and_oversized_payloads() {
    assert_eq!(
        parse_qr_intent("not a url"),
        QrIntent::Unknown {
            raw: "not a url".to_string()
        }
    );
    assert_eq!(
        parse_qr_intent("https://phomu.app/?session="),
        QrIntent::Unknown {
            raw: "https://phomu.app/?session=".to_string()
        }
    );

    let oversized = format!(
        "https://phomu.app/?session={}",
        "a".repeat(MAX_QR_PAYLOAD_BYTES)
    );
    assert!(oversized.len() > MAX_QR_PAYLOAD_BYTES);
    assert_eq!(
        parse_qr_intent(&oversized),
        QrIntent::Unknown { raw: String::new() }
    );
}
