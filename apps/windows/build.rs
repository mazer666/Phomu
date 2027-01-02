//! The build script of the desktop shell.
//!
//! WHAT: it flattens the two locale files of the project into the files that
//! the shell embeds — `strings.de.json` and `strings.en.json`.
//!
//! WHY: the shell takes every visible text from the translation of the
//! project (docs/design/BUILD-CONTRACT.md § 6.1, rule L-1). The flattening
//! happens at build time and not in a checked-in copy, so that the desktop
//! shell always speaks the same language as the web shell — there is no
//! second copy of a text that could drift (AGENTS.md, rule 12).
//!
//! EXAMPLE: the value `"Runde {{round}}"` of the key `"game.header.round"`
//! becomes the entry `"game.header.round"` of the flattened file.

use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

/// The locales the shell speaks.
const LOCALES: [(&str, &str); 2] = [("de", "strings.de.json"), ("en", "strings.en.json")];

/// Stops the build with a message that names the cause.
///
/// WHY not a panic: the workspace denies `panic`, `expect` and `unwrap`, and
/// a build script that fails with a message is easier to read than one that
/// fails with a backtrace.
fn fail(message: &str) -> ! {
    eprintln!("the build script of the desktop shell failed: {message}");
    std::process::exit(1);
}

/// Flattens the nested object of a locale file into dotted keys.
///
/// WHY the sorted map: the flattened file is written to disk and compared
/// with the one of the other shell — a stable order keeps the file free of
/// noise between two builds.
fn flatten(prefix: &str, value: &Value, out: &mut BTreeMap<String, Value>) {
    match value {
        Value::Object(entries) => {
            for (key, entry) in entries {
                let path = if prefix.is_empty() {
                    key.clone()
                } else {
                    format!("{prefix}.{key}")
                };
                flatten(&path, entry, out);
            }
        }
        Value::String(text) => {
            out.insert(prefix.to_string(), Value::String(text.clone()));
        }
        other => {
            out.insert(prefix.to_string(), other.clone());
        }
    }
}

/// Writes the flattened locale file of one language.
fn write_locale(locales: &Path, out: &Path, locale: &str, name: &str) {
    let path = locales.join(format!("{locale}.json"));
    println!("cargo:rerun-if-changed={}", path.display());
    let raw = match fs::read_to_string(&path) {
        Ok(raw) => raw,
        Err(error) => fail(&format!(
            "the locale file {} cannot be read: {error}",
            path.display()
        )),
    };
    let value: Value = match serde_json::from_str(&raw) {
        Ok(value) => value,
        Err(error) => fail(&format!(
            "the locale file {} is malformed: {error}",
            path.display()
        )),
    };
    let mut flat = BTreeMap::new();
    flatten("", &value, &mut flat);
    let text = match serde_json::to_string_pretty(&Value::Object(flat.into_iter().collect())) {
        Ok(text) => text,
        Err(error) => fail(&format!(
            "the flattened locale file cannot be written: {error}"
        )),
    };
    if let Err(error) = fs::write(out.join(name), text) {
        fail(&format!(
            "the flattened locale file {} cannot be written: {error}",
            out.join(name).display()
        ));
    }
}

fn main() {
    let manifest = match env::var("CARGO_MANIFEST_DIR") {
        Ok(manifest) => PathBuf::from(manifest),
        Err(error) => fail(&format!("the directory of the crate is unknown: {error}")),
    };
    let out = match env::var("OUT_DIR") {
        Ok(out) => PathBuf::from(out),
        Err(error) => fail(&format!("the output directory is unknown: {error}")),
    };
    // The locale files of the project live in the source tree of the
    // repository; the shell of the repository is built from it.
    let locales = manifest.join("../../src/i18n/locales");
    for (locale, name) in LOCALES {
        write_locale(&locales, &out, locale, name);
    }
}
