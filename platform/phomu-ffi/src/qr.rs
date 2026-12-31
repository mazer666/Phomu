//! QR intent parsing and draw-by-ID bridge functions.
//!
//! WHAT: exposes [`PhomuQrIntent`], [`phomu_qr_parse_intent`], and
//! [`phomu_session_draw_by_id`] over UniFFI.
//!
//! WHY: closes Major Defect #3 so every shell classifies QR codes identically
//! through `phomu-qr` and draws physical-card songs by ID from the session's
//! attached catalogue without exposing song records across the bridge.

use phomu_catalog::normalize_pack_ids;
use phomu_core::facade::{ErrorCode, GameMode, SongSource};
use phomu_qr::{MAX_QR_PAYLOAD_BYTES, QrIntent, parse_qr_intent};

use crate::core_api::from_core_round_view;
use crate::dto::{PhomuCatalogHandle, PhomuSessionHandle};
use crate::error::{PhomuError, failure, to_bridge_error};
use crate::registry::{catalogue_of, session_of};
use crate::view::PhomuRoundView;

/// The classified intent of a scanned QR payload.
#[derive(Debug, Clone, PartialEq, Eq, uniffi::Enum)]
pub enum PhomuQrIntent {
    /// A player badge (`@Name`).
    Player {
        /// The player name without the leading `@`.
        name: String,
    },
    /// A session invite link (`?session=...`).
    Session {
        /// The session code.
        session_code: String,
    },
    /// A pack link (`?pack=...`).
    Pack {
        /// The normalized pack identifier.
        pack_id: String,
    },
    /// A legacy song link (`?id=...`).
    UnsupportedSongLink {
        /// The song identifier.
        song_id: String,
    },
    /// Any payload that does not match a known intent.
    Unknown {
        /// The trimmed raw payload.
        raw: String,
    },
}

/// Parses a raw QR payload into a [`PhomuQrIntent`].
///
/// When `catalogue` is `Some` and the intent is a `Pack`, the pack ID is
/// normalized via `normalize_pack_ids` and verified against the catalogue.
///
/// # Errors
/// Returns `InvalidConfiguration` when `raw` exceeds `MAX_QR_PAYLOAD_BYTES`
/// or the catalogue handle is unknown, and `PackNotFound` when `catalogue` is
/// `Some` and does not contain the normalized pack.
#[uniffi::export]
pub fn phomu_qr_parse_intent(
    raw: String,
    catalogue: Option<PhomuCatalogHandle>,
) -> Result<PhomuQrIntent, PhomuError> {
    if raw.len() > MAX_QR_PAYLOAD_BYTES {
        return Err(failure(
            ErrorCode::InvalidConfiguration,
            &[("reason", "qr payload exceeds 2048 bytes")],
        ));
    }

    let intent = parse_qr_intent(&raw);
    match intent {
        QrIntent::Player { name } => Ok(PhomuQrIntent::Player { name }),
        QrIntent::Session { session_code } => Ok(PhomuQrIntent::Session { session_code }),
        QrIntent::Pack { pack_id } => {
            let normalized = normalize_pack_ids(&[pack_id])
                .into_iter()
                .next()
                .unwrap_or_default();
            if let Some(handle) = catalogue {
                let registry = catalogue_of(handle.id)?;
                let Some(cat) = registry.catalogues.get(&handle.id) else {
                    return Err(failure(
                        ErrorCode::InvalidConfiguration,
                        &[("catalogue", &handle.id.to_string())],
                    ));
                };
                let exists = cat.packs.iter().any(|p| p.id == normalized)
                    || cat
                        .songs
                        .iter()
                        .any(|s| s.packs.iter().any(|p| p == &normalized));
                if !exists {
                    return Err(failure(ErrorCode::PackNotFound, &[("packId", &normalized)]));
                }
            }
            Ok(PhomuQrIntent::Pack {
                pack_id: normalized,
            })
        }
        QrIntent::UnsupportedSongLink { song_id } => {
            Ok(PhomuQrIntent::UnsupportedSongLink { song_id })
        }
        QrIntent::Unknown { raw } => Ok(PhomuQrIntent::Unknown { raw }),
    }
}

/// Draws a specific song by ID from the session's attached catalogue using
/// `SongSource::Qr`.
///
/// # Errors
/// Returns `InvalidConfiguration` when the session or catalogue handle is
/// unknown, `CatalogueEmpty` when no catalogue is attached to the session,
/// `SongNotFound` when `song_id` is absent from the catalogue, or the
/// underlying `Session::draw_song` error.
#[uniffi::export]
pub fn phomu_session_draw_by_id(
    handle: PhomuSessionHandle,
    song_id: String,
) -> Result<PhomuRoundView, PhomuError> {
    let mut registry = session_of(handle.id)?;
    let (core_song, timeline_catalogue) = {
        let Some(entry) = registry.sessions.get(&handle.id) else {
            return Err(failure(
                ErrorCode::InvalidConfiguration,
                &[("session", &handle.id.to_string())],
            ));
        };
        let catalogue_id = entry
            .catalogue_id
            .ok_or_else(|| failure(ErrorCode::CatalogueEmpty, &[("reason", "no catalogue")]))?;
        let Some(catalogue) = registry.catalogues.get(&catalogue_id) else {
            return Err(failure(
                ErrorCode::InvalidConfiguration,
                &[("catalogue", &catalogue_id.to_string())],
            ));
        };
        let song = catalogue
            .songs
            .iter()
            .find(|s| s.id == song_id)
            .cloned()
            .ok_or_else(|| failure(ErrorCode::SongNotFound, &[("songId", &song_id)]))?;
        let timeline_songs = if entry.session.state().round.mode == GameMode::Timeline
            && entry.session.state().timeline_years.is_empty()
        {
            catalogue.songs.clone()
        } else {
            Vec::new()
        };
        (song, timeline_songs)
    };

    let Some(entry) = registry.sessions.get_mut(&handle.id) else {
        return Err(failure(
            ErrorCode::InvalidConfiguration,
            &[("session", &handle.id.to_string())],
        ));
    };
    entry
        .session
        .prepare_timeline(&timeline_catalogue)
        .map_err(|error| to_bridge_error(&error))?;
    let view = entry
        .session
        .draw_song(core_song, SongSource::Qr)
        .map_err(|error| to_bridge_error(&error))?;
    from_core_round_view(&view)
}
