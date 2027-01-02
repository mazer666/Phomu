//! The translation of the desktop shell.
//!
//! WHAT: the languages the shell speaks ([`Language`]) and the translator
//! that turns a key of the project into a text ([`Translator`]).
//!
//! WHY: the base carries the keys and the shell carries the texts
//! (docs/design/BUILD-CONTRACT.md § 6.1, rule L-1). The texts of the desktop
//! shell are the flattened locale files of the project, which the build
//! script of the crate writes — the shell therefore never carries a text of
//! its own (AGENTS.md, rule 11).
//!
//! EXAMPLE: the translator of the German locale answers `"Runde 3"` for the
//! key `"game.header.round"` and the argument `("round", "3")`.

use std::collections::HashMap;

use serde_json::Value;

/// The German texts of the shell.
const GERMAN: &str = include_str!(concat!(env!("OUT_DIR"), "/strings.de.json"));

/// The English texts of the shell.
const ENGLISH: &str = include_str!(concat!(env!("OUT_DIR"), "/strings.en.json"));

/// The languages the desktop shell speaks.
///
/// WHY the same two languages: the shell offers German and English like every
/// other shell (SHELL-110).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Language {
    /// German.
    German,
    /// English.
    English,
}

impl Language {
    /// The language of a locale identifier, for example `"de"` or `"en-GB"`.
    ///
    /// EXAMPLE: `"de-AT"` is the German locale.
    pub fn from_locale(locale: &str) -> Option<Self> {
        match locale
            .split(['-', '_'])
            .next()
            .unwrap_or_default()
            .to_lowercase()
            .as_str()
        {
            "de" => Some(Self::German),
            "en" => Some(Self::English),
            _ => None,
        }
    }

    /// The identifier of the language.
    ///
    /// EXAMPLE: the German locale is `"de"`.
    pub fn code(self) -> &'static str {
        match self {
            Self::German => "de",
            Self::English => "en",
        }
    }
}

/// The failure of a translation that cannot be read.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TranslatorError {
    /// The embedded texts are not a JSON object.
    Malformed {
        /// The language whose texts are broken.
        language: Language,
        /// The reason the parser gives.
        reason: String,
    },
}

/// The translator of the desktop shell.
///
/// WHY a map and not a lookup at every call: the shell asks for the same
/// keys again and again while it draws, and the map is built once.
#[derive(Debug, Clone)]
pub struct Translator {
    /// The texts of the chosen language, by key.
    entries: HashMap<String, String>,
}

impl Translator {
    /// Builds the translator of a language.
    ///
    /// # Errors
    /// Returns the failure [`TranslatorError::Malformed`] when the embedded
    /// texts are not a JSON object of strings.
    pub fn new(language: Language) -> Result<Self, TranslatorError> {
        let source = match language {
            Language::German => GERMAN,
            Language::English => ENGLISH,
        };
        let value: Value =
            serde_json::from_str(source).map_err(|error| TranslatorError::Malformed {
                language,
                reason: error.to_string(),
            })?;
        let Value::Object(entries) = value else {
            return Err(TranslatorError::Malformed {
                language,
                reason: "the texts are no object".to_string(),
            });
        };
        let mut texts = HashMap::with_capacity(entries.len());
        for (key, entry) in entries {
            let Value::String(text) = entry else {
                return Err(TranslatorError::Malformed {
                    language,
                    reason: format!("the text of {key} is no string"),
                });
            };
            texts.insert(key, text);
        }
        Ok(Self { entries: texts })
    }

    /// The text of a key.
    ///
    /// WHY the key as the fallback: a text that the locale file does not
    /// know must be visible in the interface — a missing text is a defect
    /// that the shell shows instead of hiding.
    ///
    /// EXAMPLE: the text of `"lobby.title"` is `"Lobby"`.
    pub fn text<'a>(&'a self, key: &'a str) -> &'a str {
        self.entries.get(key).map_or(key, String::as_str)
    }

    /// The text of a key with its placeholders filled in.
    ///
    /// WHY the placeholders are named: the texts of the project carry
    /// `{{name}}` placeholders, and the shell names the values.
    ///
    /// EXAMPLE: the text of `"game.header.round"` with `("round", "3")` is
    /// `"Runde 3"`.
    pub fn text_with(&self, key: &str, arguments: &[(&str, &str)]) -> String {
        let mut text = self.text(key).to_string();
        for (name, value) in arguments {
            text = text.replace(&format!("{{{{{name}}}}}"), value);
        }
        text
    }

    /// The text of a key for a number of things.
    ///
    /// WHY the two forms: the texts of the project carry the plural of
    /// i18next — the key `"common.points"` has the form `"common.points_one"`
    /// for one point and `"common.points_other"` for more. The rule of both
    /// languages of the project is the same: one is the form of the number
    /// one, "other" is the form of every other number.
    ///
    /// EXAMPLE: the text of `"common.points"` with the number two is
    /// `"Punkte"`.
    pub fn count_text(&self, key: &str, count: u32, arguments: &[(&str, &str)]) -> String {
        let form = if count == 1 { "one" } else { "other" };
        let plural_key = format!("{key}_{form}");
        let text = self
            .entries
            .get(&plural_key)
            .map_or_else(|| self.text(key), String::as_str);
        let mut text = text.to_string();
        for (name, value) in arguments {
            text = text.replace(&format!("{{{{{name}}}}}"), value);
        }
        text
    }
}

#[cfg(test)]
mod tests {
    #![allow(clippy::unwrap_used, clippy::expect_used)]

    use super::{Language, Translator};

    #[test]
    fn the_translator_answers_the_text_of_the_project() {
        let translator = Translator::new(Language::English).expect("the English texts are read");
        assert_eq!(translator.text("lobby.title"), "Lobby");
        assert_eq!(translator.text("gameover.standings"), "Standings");
    }

    #[test]
    fn the_german_translator_answers_the_german_text() {
        let translator = Translator::new(Language::German).expect("the German texts are read");
        assert_eq!(translator.text("lobby.title"), "Lobby");
        assert_eq!(
            translator.text_with("game.header.round", &[("round", "3")]),
            "Runde 3"
        );
    }

    #[test]
    fn an_unknown_key_answers_with_its_own_name() {
        let translator = Translator::new(Language::English).expect("the English texts are read");
        assert_eq!(translator.text("no.such.key"), "no.such.key");
    }

    #[test]
    fn the_plural_form_follows_the_number() {
        let translator = Translator::new(Language::English).expect("the English texts are read");
        assert_eq!(
            translator.count_text("common.points", 1, &[("count", "1")]),
            "Point"
        );
        assert_eq!(
            translator.count_text("common.points", 2, &[("count", "2")]),
            "Points"
        );
    }
}
