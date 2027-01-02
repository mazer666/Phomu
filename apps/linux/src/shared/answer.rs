//! The options of the round and the answer of the player.
//!
//! WHAT: the options the player may pick in the running round and the
//! mapping of the picked option onto the answer of the base
//! ([`options_for`], [`answer_for`]).
//!
//! WHY the mapping lives here and not in the base: the shell names what the
//! player picked, and the bridge turns it into the answer of the base — the
//! shell decides nothing (SHELL-114).
//!
//! WHY the options differ per mode: the base builds the options of a mode —
//! the slots of the timeline, the lines of the lyrics, the moods of the
//! Vibe-Check and the artists of the Cover Confusion. The shell only draws
//! them and names them.
//!
//! EXAMPLE: the Timeline mode offers the slots of the timeline, and the
//! slot the player picks travels to the base as the answer of the mode.

use phomu_core::facade::{GameMode, ModeAnswer, QuestionView};
use phomu_ffi::answer::{PhomuAnswer, to_core_answer};

use super::strings::Translator;

/// The keys of the four answers of the Hint-Master mode.
const KNEW_KEYS: [&str; 4] = [
    "modes.hint-master.knewTitle",
    "modes.hint-master.knewArtist",
    "modes.hint-master.knewBoth",
    "modes.hint-master.knewNothing",
];

/// The values of the bridge for the four answers of the Hint-Master mode.
///
/// WHY the order: the options of the shell are the texts of the four keys in
/// the same order — the shell names the field of the bridge and the bridge
/// decides what it means.
const KNEW_VALUES: [&str; 4] = ["title", "artist", "both", "none"];

/// The options the player may pick in the running round.
///
/// WHY the arguments: the options of the Hint-Master depend on the level the
/// pilot has chosen, and the options of the Cover Confusion depend on the
/// variant of the round — both are the state of the round.
///
/// EXAMPLE: the options of a Timeline round are the slots of the timeline.
pub fn options_for(
    question: &QuestionView,
    translator: &Translator,
    hint_level: Option<u32>,
    binary_variation: bool,
) -> Vec<String> {
    match question.mode {
        GameMode::Timeline => timeline_options(question, translator),
        GameMode::HintMaster => hint_master_options(question, translator, hint_level),
        GameMode::Survivor => vec![
            translator.text("modes.survivor.yes").to_string(),
            translator.text("modes.survivor.no").to_string(),
        ],
        GameMode::CoverConfusion if binary_variation => vec![
            translator.text("modes.cover-confusion.yes").to_string(),
            translator.text("modes.cover-confusion.no").to_string(),
        ],
        GameMode::Lyrics | GameMode::VibeCheck | GameMode::CoverConfusion => {
            question.prompt.options().to_vec()
        }
        GameMode::MixTape => Vec::new(),
    }
}

/// The slots of the timeline, as the options of the round.
fn timeline_options(question: &QuestionView, translator: &Translator) -> Vec<String> {
    let years = &question.context.timeline_years;
    let mut options = Vec::with_capacity(years.len() + 1);
    for slot in 0..=years.len() {
        let before = match slot.checked_sub(1).and_then(|index| years.get(index)) {
            Some(year) => year.to_string(),
            None => translator.text("modes.timeline.beginning").to_string(),
        };
        let after = match years.get(slot) {
            Some(year) => year.to_string(),
            None => translator.text("modes.timeline.end").to_string(),
        };
        let position = (slot + 1).to_string();
        options.push(translator.text_with(
            "modes.timeline.slotLabel",
            &[
                ("position", &position),
                ("before", &before),
                ("after", &after),
            ],
        ));
    }
    options
}

/// The options of the Hint-Master: the levels of the hints and the question
/// what the pilot knew.
fn hint_master_options(
    question: &QuestionView,
    translator: &Translator,
    hint_level: Option<u32>,
) -> Vec<String> {
    if hint_level.is_some() {
        return KNEW_KEYS
            .iter()
            .map(|key| translator.text(key).to_string())
            .collect();
    }
    let label = translator.text("modes.hint-master.levelLabel");
    (1..=question.prompt.hints().len().max(1) as u32)
        .map(|level| format!("{label} {level}"))
        .collect()
}

/// The answer of the player for the option at an index.
///
/// WHY the answer travels as a record of the bridge: the shell names what the
/// player picked, and the bridge turns it into the answer of the base.
///
/// WHY the invented line is an argument: it is the answer of the Lyrics mode,
/// and the bridge — not the shell — compares it with the line the player
/// picked (docs/qa/QA-09-REMEDIATION-BACKLOG.md § 1.2).
///
/// EXAMPLE: the option `2` of a Timeline round travels as the answer
/// `Timeline { slot: 2 }`.
pub fn answer_for(
    mode: GameMode,
    option: &str,
    index: usize,
    hint_level: Option<u32>,
    invented_line: Option<&str>,
) -> Option<ModeAnswer> {
    let mut answer = PhomuAnswer {
        mode: mode.as_str().to_string(),
        ..PhomuAnswer::default()
    };
    match mode {
        GameMode::Timeline => {
            answer.timeline_slot = Some(index as u32);
        }
        GameMode::HintMaster => {
            answer.hint_level = hint_level;
            answer.knew_what = KNEW_VALUES.get(index).map(|value| (*value).to_string());
        }
        GameMode::Lyrics => {
            answer.picked_line = Some(option.to_string());
        }
        GameMode::VibeCheck => {
            answer.mood = Some(option.to_string());
        }
        GameMode::Survivor => {
            answer.guessed_one_hit = Some(index == 0);
        }
        GameMode::CoverConfusion => {
            answer.picked_artist = Some(option.to_string());
        }
        GameMode::MixTape => return None,
    }
    to_core_answer(&answer, invented_line).ok()
}

/// The answer of the binary variant of the Cover Confusion mode.
///
/// WHY the answer of the base and not the record of the bridge: the UniFFI
/// bridge of the base carries the answer of the mode, but not the variant of
/// the round — the shell therefore names the answer of the variant itself.
/// The evaluation stays in the core.
///
/// EXAMPLE: the answer of the variant is `CoverConfusionVariation
/// { guess_cover: true }`.
pub fn answer_for_cover_variation(guess_cover: bool) -> ModeAnswer {
    ModeAnswer::CoverConfusionVariation { guess_cover }
}
