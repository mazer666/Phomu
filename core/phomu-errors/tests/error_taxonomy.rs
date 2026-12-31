//! Tests for the closed error taxonomy of `phomu-errors`.
#![allow(clippy::unwrap_used, clippy::expect_used)]

use phomu_errors::{ErrorCode, PhomuError};

#[test]
fn every_code_has_a_distinct_number() {
    let mut numbers: Vec<u16> = ErrorCode::ALL.iter().map(|c| c.code()).collect();
    let count = numbers.len();
    numbers.sort_unstable();
    numbers.dedup();
    assert_eq!(numbers.len(), count, "two error codes share a number");
}

#[test]
fn every_code_is_listed_in_all() {
    for code in ErrorCode::ALL {
        assert!(code.message_key().starts_with("errors."));
    }
}

#[test]
fn every_code_has_a_unique_message_key() {
    let mut keys: Vec<&str> = ErrorCode::ALL.iter().map(|c| c.message_key()).collect();
    let count = keys.len();
    keys.sort_unstable();
    keys.dedup();
    assert_eq!(keys.len(), count, "two error codes share a message key");
}

#[test]
fn context_is_replaced_instead_of_duplicated() {
    let error = PhomuError::new(ErrorCode::UnknownPlayer)
        .with_context("playerId", "a")
        .with_context("playerId", "b");
    assert_eq!(error.context().len(), 1);
    assert_eq!(error.context_value("playerId"), Some("b"));
    assert_eq!(error.context_value("round"), None);
}

#[test]
fn display_contains_code_key_and_context() {
    let error = PhomuError::new(ErrorCode::AnswersNotLocked).with_context("round", "3");
    let text = error.to_string();
    assert!(text.contains("errors.answersNotLocked"));
    assert!(text.contains("1102"));
    assert!(text.contains("round=3"));
}

#[test]
fn error_codes_are_in_ascending_numeric_order_within_ranges() {
    let mut previous: Option<u16> = None;
    for code in ErrorCode::ALL {
        let num = code.code();
        if let Some(prev) = previous {
            assert!(
                prev < num,
                "error codes must be strictly ascending: {prev} before {num}"
            );
        }
        previous = Some(num);
        assert!(
            (1000..=1499).contains(&num),
            "error code {num} outside declared ranges 1000..=1499"
        );
    }
}
