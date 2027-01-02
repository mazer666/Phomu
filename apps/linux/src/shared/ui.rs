//! The window of the desktop shell.
//!
//! WHAT: the window ([`DesktopApp`]), the command line of the shell
//! ([`Options`]) and the start of the application ([`build_app`]).
//!
//! WHY the shell draws with egui: the window of a desktop system is a
//! window, and egui is the toolkit that draws into it (docs/design/BUILD-CONTRACT.md § 1).
//!
//! WHY the shell is operable with the keyboard alone: the desktop shells are
//! fully operable with the keyboard (PLAT-104). Every option of the round is
//! reachable with the arrow keys and operable with the return key, and the
//! number keys pick an option directly.
//!
//! EXAMPLE: the player presses the return key in the lobby and the shell
//! starts the game and draws the first question.

use std::path::PathBuf;

use eframe::egui;

use phomu_core::facade::GameMode;

use super::catalogue::load_catalogue;
use super::shell::{DesktopShell, Screen};
use super::strings::{Language, Translator};

/// The name of the product, as the window carries it.
const PRODUCT_NAME: &str = "Phomu";

/// The marker of the focused option.
const FOCUS_MARKER: &str = "▶";

/// The command line of the shell.
#[derive(Debug, Clone)]
pub struct Options {
    /// The directory that holds the catalogue artefact.
    pub catalogue: PathBuf,
    /// The language of the shell.
    pub language: Language,
}

impl Options {
    /// The options of the shell without a command line.
    ///
    /// WHY the directory of the executable: the packages of the desktop
    /// shells put the catalogue beside the program — the AppImage and the
    /// MSIX both carry it in the directory of the program.
    pub fn from_environment() -> Self {
        Self {
            catalogue: default_catalogue_directory(),
            language: language_from_environment(),
        }
    }

    /// The options of the shell from the arguments of the program.
    ///
    /// # Errors
    /// Returns the message of the failure when an argument names no value or
    /// an unknown language.
    pub fn from_arguments(arguments: &[String]) -> Result<Self, String> {
        let mut options = Self::from_environment();
        let mut index = 0;
        while index < arguments.len() {
            let Some(argument) = arguments.get(index) else {
                break;
            };
            match argument.as_str() {
                "--catalogue" => {
                    let Some(value) = arguments.get(index + 1) else {
                        return Err("--catalogue needs the directory of the catalogue".to_string());
                    };
                    options.catalogue = PathBuf::from(value);
                    index += 2;
                }
                "--language" => {
                    let Some(value) = arguments.get(index + 1) else {
                        return Err("--language needs de or en".to_string());
                    };
                    let Some(language) = Language::from_locale(value) else {
                        return Err(format!("the language {value} is unknown"));
                    };
                    options.language = language;
                    index += 2;
                }
                other => return Err(format!("the argument {other} is unknown")),
            }
        }
        Ok(options)
    }
}

/// The directory of the catalogue beside the program.
fn default_catalogue_directory() -> PathBuf {
    std::env::current_exe()
        .ok()
        .and_then(|path| path.parent().map(PathBuf::from))
        .unwrap_or_else(|| PathBuf::from("."))
}

/// The language of the environment of the system.
fn language_from_environment() -> Language {
    for name in ["PHOMU_LANG", "LC_ALL", "LANG"] {
        if let Ok(value) = std::env::var(name)
            && let Some(language) = Language::from_locale(&value)
        {
            return language;
        }
    }
    Language::English
}

/// The key of the name of a mode.
fn mode_label_key(mode: GameMode) -> &'static str {
    match mode {
        GameMode::Timeline => "game.header.modeLabel.timeline",
        GameMode::HintMaster => "game.header.modeLabel.hintMaster",
        GameMode::Lyrics => "game.header.modeLabel.lyrics",
        GameMode::VibeCheck => "game.header.modeLabel.vibeCheck",
        GameMode::Survivor => "game.header.modeLabel.survivor",
        GameMode::CoverConfusion => "game.header.modeLabel.coverConfusion",
        GameMode::MixTape => "game.header.modeLabel.coverConfusion",
    }
}

/// The window of the desktop shell.
pub struct DesktopApp {
    /// The state of the shell.
    shell: DesktopShell,
    /// The title of the window.
    title: String,
}

impl DesktopApp {
    /// Builds the window of a shell.
    pub fn new(shell: DesktopShell, title: &str) -> Self {
        Self {
            shell,
            title: title.to_string(),
        }
    }

    /// The state of the shell.
    pub fn shell(&self) -> &DesktopShell {
        &self.shell
    }

    /// The keys of the keyboard that the shell understands.
    fn handle_keys(&mut self, context: &egui::Context) {
        let pressed = context.input(|input| {
            (
                input.key_pressed(egui::Key::ArrowDown),
                input.key_pressed(egui::Key::ArrowUp),
                input.key_pressed(egui::Key::Enter),
                input.key_pressed(egui::Key::Space),
                input.key_pressed(egui::Key::Escape),
                input.key_pressed(egui::Key::Num1),
                input.key_pressed(egui::Key::Num2),
                input.key_pressed(egui::Key::Num3),
                input.key_pressed(egui::Key::Num4),
                input.key_pressed(egui::Key::Num5),
                input.key_pressed(egui::Key::Num6),
                input.key_pressed(egui::Key::Num7),
                input.key_pressed(egui::Key::Num8),
                input.key_pressed(egui::Key::Num9),
            )
        });
        if pressed.0 {
            self.shell.move_focus(1);
        }
        if pressed.1 {
            self.shell.move_focus(-1);
        }
        if pressed.2 || pressed.3 {
            self.activate();
        }
        if pressed.4 {
            self.shell.back_to_lobby();
        }
        let digits = [
            pressed.5, pressed.6, pressed.7, pressed.8, pressed.9, false, false, false, false,
        ];
        for (index, pressed) in digits.iter().enumerate() {
            if *pressed {
                self.shell.pick(index);
            }
        }
    }

    /// The action of the return key on the screen that is shown.
    fn activate(&mut self) {
        match self.shell.screen() {
            Screen::Lobby => self.shell.start_game(),
            Screen::Question => {
                let locked = self
                    .shell
                    .question()
                    .is_some_and(|question| question.answers_locked);
                if locked {
                    self.shell.reveal_round();
                } else {
                    self.shell.pick_focused();
                }
            }
            Screen::Reveal => self.shell.show_standings(),
            Screen::Standings => self.shell.next_round(),
        }
    }
}

impl eframe::App for DesktopApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        let context = ui.ctx().clone();
        context.send_viewport_cmd(egui::ViewportCommand::Title(self.title.clone()));
        self.handle_keys(&context);
        egui::CentralPanel::default().show(ui, |ui| {
            ui.heading(egui::RichText::new(PRODUCT_NAME).size(28.0));
            match self.shell.screen() {
                Screen::Lobby => self.draw_lobby(ui),
                Screen::Question => self.draw_question(ui),
                Screen::Reveal => self.draw_reveal(ui),
                Screen::Standings => self.draw_standings(ui),
            }
            self.draw_status(ui);
        });
    }
}

impl DesktopApp {
    /// The lobby: the game waits for its start.
    fn draw_lobby(&mut self, ui: &mut egui::Ui) {
        let translator = self.shell.translator();
        ui.label(translator.text("lobby.title"));
        for mode in GameMode::PLAYABLE {
            ui.label(translator.text(mode_label_key(*mode)));
        }
        ui.label(translator.text("lobby.startNow"));
    }

    /// The question of the running round.
    ///
    /// WHY the identity is drawn only when the base discloses it: the modes
    /// that ask for the mood of a song carry the identity in the question
    /// view model of the base (CORE-106).
    fn draw_question(&mut self, ui: &mut egui::Ui) {
        let Some(question) = self.shell.question().cloned() else {
            return;
        };
        let round = question.round_number.to_string();
        let points = question.points_possible.to_string();
        let mode_label = self
            .shell
            .translator()
            .text(mode_label_key(question.mode))
            .to_string();
        let points_label = self
            .shell
            .translator()
            .count_text(
                "common.points",
                question.points_possible,
                &[("count", &points)],
            )
            .to_string();
        ui.label(
            self.shell
                .translator()
                .text_with("game.header.round", &[("round", &round)]),
        );
        ui.label(mode_label);
        ui.label(points_label);
        if let Some(identity) = question.prompt.identity() {
            ui.label(identity.title.clone());
            ui.label(identity.artist.clone());
            ui.label(identity.year.to_string());
        }
        for hint in question.prompt.hints() {
            ui.label(hint.clone());
        }
        let focus = self.shell.focus();
        let options = self.shell.options();
        for (index, option) in options.iter().enumerate() {
            let marker = if index == focus { FOCUS_MARKER } else { "" };
            let label = format!("{marker} {option}");
            if ui.button(label).clicked() {
                self.shell.pick(index);
            }
        }
        if question.answers_locked {
            ui.label(self.shell.translator().text("game.page.revealButton"));
        }
    }

    /// The reveal of the finished round.
    fn draw_reveal(&mut self, ui: &mut egui::Ui) {
        let Some(reveal) = self.shell.reveal().cloned() else {
            return;
        };
        let points = self.shell.points_awarded();
        let count = points.to_string();
        let points_label = self
            .shell
            .translator()
            .count_text("game.reveal.pointsAwarded", points, &[("count", &count)])
            .to_string();
        ui.label(reveal.solution.title.clone());
        ui.label(reveal.solution.artist.clone());
        ui.label(reveal.solution.year.to_string());
        ui.label(points_label);
    }

    /// The scoreboard of the session.
    fn draw_standings(&mut self, ui: &mut egui::Ui) {
        let snapshot = self.shell.snapshot();
        let heading = self
            .shell
            .translator()
            .text("gameover.standings")
            .to_string();
        ui.label(heading);
        for player in &snapshot.players {
            ui.label(format!("{} — {}", player.name, player.score));
        }
        if let Some(winner) = snapshot.winner_id.as_ref() {
            let name = snapshot
                .players
                .iter()
                .find(|player| &player.id == winner)
                .map_or_else(|| winner.clone(), |player| player.name.clone());
            let text = self
                .shell
                .translator()
                .text_with("game.reveal.playerWinner", &[("name", &name)])
                .to_string();
            ui.label(text);
        }
    }

    /// The message of the last failure.
    fn draw_status(&mut self, ui: &mut egui::Ui) {
        let Some(key) = self.shell.status_key().map(str::to_string) else {
            return;
        };
        let text = self.shell.translator().text(&key).to_string();
        ui.label(text);
        if let Some(detail) = self.shell.status_detail().map(str::to_string) {
            ui.small(detail);
        }
    }
}

/// Builds the window of the shell.
///
/// # Errors
/// Returns the message of the failure when the catalogue cannot be read or
/// when the translation cannot be read.
pub fn build_app(options: &Options, title: &str) -> Result<DesktopApp, String> {
    let translator = Translator::new(options.language)
        .map_err(|error| format!("the translation cannot be read: {error:?}"))?;
    let songs = load_catalogue(&options.catalogue).map_err(|error| {
        format!(
            "{}: {}",
            translator.text(error.message_key()),
            error.detail()
        )
    })?;
    let shell = DesktopShell::new(songs, translator, 1)
        .map_err(|error| format!("the session cannot be created: {error}"))?;
    Ok(DesktopApp::new(shell, title))
}
