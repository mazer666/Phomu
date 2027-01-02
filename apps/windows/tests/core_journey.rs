//! The core journey of the Windows desktop shell.
//!
//! WHY this test exists: the requirement names it — `SHELL-105` and
//! `SHELL-107` ask for `completes_one_round`, and the acceptance of the
//! track is the journey through the real core (lobby → question → reveal →
//! points → standings).
//!
//! WHY the test uses the real core and the real catalogue: a test with a
//! stub proves nothing about the shell (AGENTS.md, rule 10). The test reads
//! the catalogue artefact of the repository, checks its hash, and lets the
//! core decide the round.
//!
//! EXAMPLE: the test plays one round of the shell and proves that the
//! question carries no title of the song.

#![allow(clippy::unwrap_used, clippy::expect_used)]

use std::path::PathBuf;

use phomu_core::facade::GameMode;
use phomu_windows::shared::catalogue::load_catalogue;
use phomu_windows::shared::shell::{DesktopShell, Screen};
use phomu_windows::shared::strings::{Language, Translator};

/// The directory of the catalogue artefact of the repository.
fn catalogue_directory() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../public/data")
}

/// The shell of the test, with the catalogue of the repository.
fn shell() -> DesktopShell {
    let songs =
        load_catalogue(&catalogue_directory()).expect("the catalogue of the repository is read");
    assert!(
        songs.len() > 1000,
        "the catalogue of the repository holds its songs, not a fixture"
    );
    let translator = Translator::new(Language::English).expect("the English texts are read");
    DesktopShell::new(songs, translator, 7).expect("the session is created")
}

/// The answer of the player in the running round.
///
/// WHY the Hint-Master needs two steps: the pilot chooses how many hints he
/// gives before the table answers — the shell asks him afterwards what he
/// knew.
fn answer(shell: &mut DesktopShell) {
    if shell.question().map(|question| question.mode) == Some(GameMode::HintMaster) {
        shell.pick(0);
    }
    shell.pick(0);
}

#[test]
fn completes_one_round() {
    let mut shell = shell();

    // The lobby: the shell waits for the start.
    assert_eq!(shell.screen(), Screen::Lobby);

    // The question: the core draws the song and asks its question.
    shell.start_game();
    assert_eq!(shell.screen(), Screen::Question);
    let question = shell
        .question()
        .cloned()
        .expect("the round asks a question");
    assert_eq!(question.round_number, 1);
    assert!(!shell.options().is_empty(), "the round offers its options");
    let question_text = format!("{question:?}");

    // The answer and the reveal: the core scores the answer.
    answer(&mut shell);
    shell.reveal_round();
    assert_eq!(shell.screen(), Screen::Reveal);
    let reveal = shell
        .reveal()
        .cloned()
        .expect("the round shows its solution");
    assert_eq!(reveal.round_number, 1);

    // The points of the round.
    let points = shell.points_awarded();
    assert!(points <= question.points_possible);

    // The standings: the scoreboard of the session.
    shell.show_standings();
    assert_eq!(shell.screen(), Screen::Standings);
    let snapshot = shell.snapshot();
    assert_eq!(snapshot.current_round, 1);
    assert_eq!(snapshot.players.len(), 1);
    let score = snapshot.players.first().map(|player| player.score);
    assert_eq!(score, Some(i64::from(points)));

    // WHY the negative assertion: the question of the round must not carry
    // the identity of the song — the modes that declare it are the only
    // exception (CORE-106, SHELL-117).
    if !question.mode.reveals_identity() {
        assert!(
            !question_text.contains(&reveal.solution.title),
            "the question of the round carries the title of the song"
        );
    }
}
