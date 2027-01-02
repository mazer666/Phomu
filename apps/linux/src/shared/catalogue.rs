//! The catalogue artefact of the desktop shell.
//!
//! WHAT: the reader of the compressed catalogue artefact
//! ([`load_catalogue`]) and the failures it can produce
//! ([`CatalogueError`]).
//!
//! WHY the shell reads the file and the bridge reads the content: the core
//! performs no file system access, and the shell of a desktop system owns
//! the file. The *content* of the artefact is read by the bridge — the
//! bridge is the only channel for catalogue data (BRIDGE-109), and no shell
//! parses catalogue JSON at runtime (SHELL-115).
//!
//! WHY the hash is checked: the artefact carries its hash in its manifest,
//! and every shell verifies the hash before it uses the artefact
//! (SHELL-115).
//!
//! EXAMPLE: the artefact of the repository is
//! `public/data/catalogue.json.gz` beside `catalogue.manifest.json`.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use flate2::read::GzDecoder;
use phomu_core::facade::Song;
use sha2::{Digest, Sha256};

/// The name of the compressed catalogue artefact.
pub const CATALOGUE_FILE: &str = "catalogue.json.gz";

/// The name of the manifest of the catalogue artefact.
pub const MANIFEST_FILE: &str = "catalogue.manifest.json";

/// The failure of a catalogue that cannot be read.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CatalogueError {
    /// The artefact or its manifest cannot be read.
    Unreadable {
        /// The path of the file that cannot be read.
        path: PathBuf,
        /// The reason the operating system gives.
        reason: String,
    },
    /// The manifest does not carry the hash of the artefact.
    WithoutHash {
        /// The path of the manifest.
        path: PathBuf,
    },
    /// The hash of the artefact does not match the manifest.
    HashMismatch {
        /// The hash the manifest names.
        expected: String,
        /// The hash of the file that was read.
        actual: String,
    },
    /// The bridge refuses the content of the artefact.
    Invalid {
        /// The reason the bridge gives.
        reason: String,
    },
}

impl CatalogueError {
    /// The key of the message of the failure.
    ///
    /// WHY a key and not a text: the shells share one vocabulary of errors
    /// (SHELL-119), and the text of the key comes from the translation.
    ///
    /// EXAMPLE: a missing artefact answers `"errors.catalogueEmpty"`.
    pub fn message_key(&self) -> &'static str {
        match self {
            Self::Unreadable { .. } | Self::WithoutHash { .. } => "errors.catalogueEmpty",
            Self::HashMismatch { .. } | Self::Invalid { .. } => "errors.invalidSongData",
        }
    }

    /// The detail of the failure, for the log and for the screen.
    ///
    /// EXAMPLE: the name of the file that cannot be read.
    pub fn detail(&self) -> String {
        match self {
            Self::Unreadable { path, reason } => format!("{}: {reason}", path.display()),
            Self::WithoutHash { path } => {
                format!("{} carries no hash", path.display())
            }
            Self::HashMismatch { expected, actual } => {
                format!("expected {expected}, read {actual}")
            }
            Self::Invalid { reason } => reason.clone(),
        }
    }
}

/// The hash of a file, as the manifest names it.
fn hash_of(bytes: &[u8]) -> String {
    let mut digest = Sha256::new();
    digest.update(bytes);
    format!("{:x}", digest.finalize())
}

/// The hash the manifest of the artefact names.
fn expected_hash(manifest: &Path) -> Result<String, CatalogueError> {
    let raw = fs::read(manifest).map_err(|error| CatalogueError::Unreadable {
        path: manifest.to_path_buf(),
        reason: error.to_string(),
    })?;
    let value: serde_json::Value =
        serde_json::from_slice(&raw).map_err(|error| CatalogueError::Invalid {
            reason: format!("{}: {error}", manifest.display()),
        })?;
    value
        .get("sha256")
        .and_then(serde_json::Value::as_str)
        .map(str::to_string)
        .ok_or_else(|| CatalogueError::WithoutHash {
            path: manifest.to_path_buf(),
        })
}

/// The text of the compressed artefact.
fn inflate(bytes: &[u8]) -> Result<String, CatalogueError> {
    let mut text = String::new();
    let mut decoder = GzDecoder::new(bytes);
    decoder
        .read_to_string(&mut text)
        .map_err(|error| CatalogueError::Invalid {
            reason: format!("the catalogue artefact cannot be decompressed: {error}"),
        })?;
    Ok(text)
}

/// Reads the catalogue artefact of a directory.
///
/// # Errors
/// Returns the failure [`CatalogueError::Unreadable`] when the artefact or
/// its manifest cannot be read, [`CatalogueError::HashMismatch`] when the
/// hash of the artefact does not match the manifest and
/// [`CatalogueError::Invalid`] when the bridge refuses the content.
///
/// EXAMPLE: the catalogue of the repository is the one of
/// `public/data`.
pub fn load_catalogue(directory: &Path) -> Result<Vec<Song>, CatalogueError> {
    let artefact = directory.join(CATALOGUE_FILE);
    let bytes = fs::read(&artefact).map_err(|error| CatalogueError::Unreadable {
        path: artefact.clone(),
        reason: error.to_string(),
    })?;
    let expected = expected_hash(&directory.join(MANIFEST_FILE))?;
    let actual = hash_of(&bytes);
    if !actual.eq_ignore_ascii_case(&expected) {
        return Err(CatalogueError::HashMismatch { expected, actual });
    }
    let text = inflate(&bytes)?;
    let catalogue =
        phomu_ffi::catalogue::read_catalogue(&text).map_err(|error| CatalogueError::Invalid {
            reason: error.to_string(),
        })?;
    Ok(catalogue.songs)
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]

    use super::CatalogueError;

    #[test]
    fn the_failures_carry_the_keys_of_the_shared_vocabulary() {
        let missing = CatalogueError::Unreadable {
            path: "catalogue.json.gz".into(),
            reason: "not found".to_string(),
        };
        assert_eq!(missing.message_key(), "errors.catalogueEmpty");
        let broken = CatalogueError::Invalid {
            reason: "malformed".to_string(),
        };
        assert_eq!(broken.message_key(), "errors.invalidSongData");
    }
}
