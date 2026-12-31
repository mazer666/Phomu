//! Pure-Rust QR payload intent parser for Phomu.
//!
//! WHAT: classifies a scanned QR payload into [`QrIntent`] without external
//! dependencies, matching `src/utils/qr-intent.ts`.
//!
//! WHY: every shell (web, Android, iOS, desktop) must classify QR codes
//! identically and enforce [`MAX_QR_PAYLOAD_BYTES`] before touching the
//! catalogue or session state.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

/// Maximum permitted byte length of a raw QR payload.
pub const MAX_QR_PAYLOAD_BYTES: usize = 2048;

/// The classified intent of a scanned QR payload.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum QrIntent {
    /// A player badge (`@Name`).
    Player {
        /// The trimmed player name without the leading `@`.
        name: String,
    },
    /// A session invite link (`?session=...`).
    Session {
        /// The session code from the `session` query parameter.
        session_code: String,
    },
    /// A pack link (`?pack=...`).
    Pack {
        /// The pack identifier from the `pack` query parameter.
        pack_id: String,
    },
    /// A legacy song link (`?id=...`).
    UnsupportedSongLink {
        /// The song identifier from the `id` query parameter.
        song_id: String,
    },
    /// Any payload that does not match a known intent.
    Unknown {
        /// The trimmed raw payload (empty if it exceeded [`MAX_QR_PAYLOAD_BYTES`]).
        raw: String,
    },
}

/// Parses a raw QR payload into a [`QrIntent`].
///
/// Payloads exceeding [`MAX_QR_PAYLOAD_BYTES`] are rejected as
/// [`QrIntent::Unknown`] with an empty `raw` string.
pub fn parse_qr_intent(raw: &str) -> QrIntent {
    if raw.len() > MAX_QR_PAYLOAD_BYTES {
        return QrIntent::Unknown { raw: String::new() };
    }

    let trimmed = raw.trim();
    if let Some(rest) = trimmed.strip_prefix('@') {
        return QrIntent::Player {
            name: rest.trim().to_string(),
        };
    }

    let Some(query) = extract_url_query(trimmed) else {
        return QrIntent::Unknown {
            raw: trimmed.to_string(),
        };
    };

    let mut session_code: Option<String> = None;
    let mut pack_id: Option<String> = None;
    let mut song_id: Option<String> = None;

    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (raw_key, raw_val) = match pair.split_once('=') {
            Some((k, v)) => (k, v),
            None => (pair, ""),
        };
        let key = percent_decode(raw_key);
        let val = percent_decode(raw_val);
        if val.is_empty() {
            continue;
        }
        match key.as_str() {
            "session" if session_code.is_none() => session_code = Some(val),
            "pack" if pack_id.is_none() => pack_id = Some(val),
            "id" if song_id.is_none() => song_id = Some(val),
            _ => {}
        }
    }

    if let Some(code) = session_code {
        return QrIntent::Session { session_code: code };
    }
    if let Some(id) = pack_id {
        return QrIntent::Pack { pack_id: id };
    }
    if let Some(id) = song_id {
        return QrIntent::UnsupportedSongLink { song_id: id };
    }

    QrIntent::Unknown {
        raw: trimmed.to_string(),
    }
}

/// Validates a `scheme://authority...` URL and returns its query slice (if any).
fn extract_url_query(input: &str) -> Option<&str> {
    let (scheme, rest) = input.split_once("://")?;
    let mut scheme_chars = scheme.chars();
    let first = scheme_chars.next()?;
    if !first.is_ascii_alphabetic() {
        return None;
    }
    if !scheme_chars.all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.')) {
        return None;
    }

    // Authority must be non-empty before `/`, `?`, or `#`.
    let authority_end = rest.find(['/', '?', '#']).unwrap_or(rest.len());
    let authority = rest.get(..authority_end)?;
    if authority.is_empty() || authority.chars().any(char::is_whitespace) {
        return None;
    }

    let after_authority = rest.get(authority_end..)?;
    let without_fragment = match after_authority.split_once('#') {
        Some((before, _)) => before,
        None => after_authority,
    };
    let (_, query) = without_fragment.split_once('?')?;
    Some(query)
}

/// Decodes `application/x-www-form-urlencoded` percent-encoding (`+` and `%XX`).
fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while let Some(&b) = bytes.get(i) {
        if b == b'+' {
            out.push(b' ');
            i += 1;
        } else if b == b'%' {
            if let (Some(&hi), Some(&lo)) = (bytes.get(i + 1), bytes.get(i + 2)) {
                if let (Some(h), Some(l)) = (hex_val(hi), hex_val(lo)) {
                    out.push((h << 4) | l);
                    i += 3;
                    continue;
                }
            }
            out.push(b'%');
            i += 1;
        } else {
            out.push(b);
            i += 1;
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Converts an ASCII hex digit to its 4-bit value.
fn hex_val(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}
