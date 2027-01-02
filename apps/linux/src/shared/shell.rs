//! The state of the desktop shell.
//!
//! WHAT: the screens of the shell ([`Screen`]) and the shell itself
//! ([`DesktopShell`]) — the commands of the lobby, the question, the reveal
//! and the standings.
//!
//! WHY the shell owns no rule: the shell draws the view model of the base
//! and hands it the choice of the player. The scoring, the selection of the
//! song, the validity of the answer and the end of the game are decided by
//! the core (SHELL-114).
//!
//! WHY the shell keeps the view model: the view model of the base is a value
//! that the shell may read (docs/design/BUILD-CONTRACT.md § 2.4, rule B-1).
//!
//! EXAMPLE: the shell draws the round, the player picks an option, the base
//! scores the answer and the shell draws the reveal.

use std::time::{SystemTime, UNIX_EPOCH};

use phomu_core::facade::{
    DifficultyFilter, GameConfig, GameMode, Player, QuestionView, RevealView, RoundView,
    SelectionCriteria, Session, SessionSnapshot, Song, SongSource, select_song,
};

use super::answer::{answer_for, answer_for_cover_variation, options_for};
use super::strings::Translator;

/// The screens of the desktop shell.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Screen {
    /// The lobby: the game waits for its start.
    Lobby,
    /// The question: the round asks its question.
    Question,
    /// The reveal: the round shows its solution.
    Reveal,
    /// The standings: the scoreboard of the session.
    Standings,
}

/// The time of the shell, in milliseconds since the epoch.
///
/// WHY the shell reads the clock: the core never reads a clock itself; the
/// time arrives from the shell (docs/design/BUILD-CONTRACT.md § 1.2, rule 1).
fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
        .try_into()
        .unwrap_or(u64::MAX)
}

/// The artists of the catalogue, as the pool of the session.
///
/// WHY the shell builds the pool: the Cover Confusion mode offers the
/// original artist and two other artists of the catalogue — the pool is the
/// data of the catalogue, and the mode decides which of them it offers.
fn artist_pool(catalogue: &[Song]) -> Vec<String> {
    let mut artists: Vec<String> = catalogue.iter().map(|song| song.artist.clone()).collect();
    artists.sort();
    artists.dedup();
    artists
}

/// The shell of the desktop.
pub struct DesktopShell {
    /// The translation of the shell.
    pub(crate) translator: Translator,
    /// The session of the base — the shell never changes its state.
    pub(crate) session: Session,
    /// The catalogue of the round.
    pub(crate) catalogue: Vec<Song>,
    /// The screen the shell shows.
    screen: Screen,
    /// The question of the running round.
    question: Option<QuestionView>,
    /// The reveal of the running round.
    reveal: Option<RevealView>,
    /// The index of the focused option.
    focus: usize,
    /// The level of the hints, when the pilot has chosen one.
    pub(crate) hint_level: Option<u32>,
    /// The points of the last round.
    points_awarded: u32,
    /// The key of the message of the last failure.
    status_key: Option<String>,
    /// The detail of the message of the last failure.
    status_detail: Option<String>,
}

impl DesktopShell {
    /// Builds the shell of a catalogue.
    ///
    /// # Errors
    /// Returns the failure of the base when the session cannot be created —
    /// for example when the catalogue is empty.
    pub fn new(
        catalogue: Vec<Song>,
        translator: Translator,
        seed: u64,
    ) -> Result<Self, phomu_core::facade::PhomuError> {
        let config = GameConfig {
            selected_modes: GameMode::PLAYABLE.to_vec(),
            ..GameConfig::default()
        };
        let players = vec![Player::new(
            "p1",
            translator.count_text("lobby.defaultPlayerName", 1, &[("count", "1")]),
        )];
        let pool = artist_pool(&catalogue);
        let session = Session::new(config, players, Vec::new(), pool, seed, now_ms())?;
        Ok(Self {
            translator,
            session,
            catalogue,
            screen: Screen::Lobby,
            question: None,
            reveal: None,
            focus: 0,
            hint_level: None,
            points_awarded: 0,
            status_key: None,
            status_detail: None,
        })
    }

    /// The translation of the shell.
    pub fn translator(&self) -> &Translator {
        &self.translator
    }

    /// The screen the shell shows.
    pub fn screen(&self) -> Screen {
        self.screen
    }

    /// The question of the running round, if there is one.
    pub fn question(&self) -> Option<&QuestionView> {
        self.question.as_ref()
    }

    /// The reveal of the running round, if there is one.
    pub fn reveal(&self) -> Option<&RevealView> {
        self.reveal.as_ref()
    }

    /// The state of the session, as the shell reads it.
    pub fn snapshot(&self) -> SessionSnapshot {
        self.session.snapshot()
    }

    /// The points of the last round.
    pub fn points_awarded(&self) -> u32 {
        self.points_awarded
    }

    /// The key of the message of the last failure, if there was one.
    pub fn status_key(&self) -> Option<&str> {
        self.status_key.as_deref()
    }

    /// The detail of the message of the last failure, if there was one.
    pub fn status_detail(&self) -> Option<&str> {
        self.status_detail.as_deref()
    }

    /// The index of the focused option.
    pub fn focus(&self) -> usize {
        self.focus
    }

    /// Starts the game and draws the first round.
    pub fn start_game(&mut self) {
        self.hint_level = None;
        if let Err(error) = self.session.start_game(now_ms()) {
            self.fail(error);
            return;
        }
        self.draw_round();
    }

    /// Draws a song of the catalogue and opens the question phase.
    ///
    /// WHY the criteria come from the session: the packs, the difficulty and
    /// the played songs are the state of the base, and the selection itself
    /// is the rule of the base (`select_song`).
    pub fn draw_round(&mut self) {
        self.hint_level = None;
        let state = self.session.state();
        let criteria = SelectionCriteria {
            played_ids: state.played_song_ids.clone(),
            selected_packs: state.config.selected_packs.clone(),
            difficulty: match state.config.difficulty {
                DifficultyFilter::All => None,
                DifficultyFilter::Only(difficulty) => Some(difficulty),
            },
            only_qr_compatible: state.config.only_qr_compatible,
            mode_id: Some(state.round.mode.as_str().to_string()),
        };
        let draw = self.session.rng_state();
        let Some(selection) = select_song(&self.catalogue, &criteria, draw) else {
            self.status_key = Some("errors.catalogueEmpty".to_string());
            self.status_detail = Some("the catalogue holds no song for this round".to_string());
            return;
        };
        let song = selection.song;
        if state.round.mode == GameMode::Timeline
            && state.timeline_years.is_empty()
            && let Err(error) = self.session.prepare_timeline(&self.catalogue)
        {
            self.fail(error);
            return;
        }
        match self.session.draw_song(song, SongSource::Random) {
            Ok(view) => {
                self.question = question_of(&view);
                self.reveal = None;
                self.screen = Screen::Question;
                self.focus = 0;
            }
            Err(error) => self.fail(error),
        }
    }

    /// The options the player may pick in the running round.
    pub fn options(&self) -> Vec<String> {
        let Some(question) = self.question.as_ref() else {
            return Vec::new();
        };
        options_for(
            question,
            &self.translator,
            self.hint_level,
            self.cover_variation_is_binary(),
        )
    }

    /// Whether the running Cover Confusion round asks "cover or original?".
    ///
    /// WHY the name of the variant and not its type: the facade of the base
    /// does not export the type of the variant, and the shell has to know
    /// which question it has to ask.
    fn cover_variation_is_binary(&self) -> bool {
        self.session
            .state()
            .round
            .progress
            .cover_variation
            .as_ref()
            .is_some_and(|variation| format!("{variation:?}") == "OriginalOrCover")
    }

    /// Moves the focus of the options.
    pub fn move_focus(&mut self, step: i32) {
        let count = self.options().len();
        if count == 0 {
            return;
        }
        let last = count as i32 - 1;
        let next = self.focus as i32 + step;
        self.focus = next.clamp(0, last) as usize;
    }

    /// Picks the focused option.
    pub fn pick_focused(&mut self) {
        let index = self.focus;
        self.pick(index);
    }

    /// Picks the option at an index and hands the answer to the base.
    pub fn pick(&mut self, index: usize) {
        let Some(question) = self.question.as_ref() else {
            return;
        };
        let mode = question.mode;
        let options = self.options();
        let Some(option) = options.get(index) else {
            return;
        };
        if mode == GameMode::HintMaster && self.hint_level.is_none() {
            // The pilot chooses how many hints he gives before the table
            // answers — the second step asks him what he knew.
            self.hint_level = Some(index as u32 + 1);
            return;
        }
        // WHY the invented line is read here: it is the answer of the Lyrics
        // mode, and the bridge — not the shell — compares it with the line
        // the player picked (docs/qa/QA-09-REMEDIATION-BACKLOG.md § 1.2).
        let invented = self
            .session
            .state()
            .round
            .song
            .as_ref()
            .and_then(|song| song.lyrics.as_ref())
            .and_then(|lyrics| lyrics.fake.first())
            .map(String::as_str);
        let core_answer = if mode == GameMode::CoverConfusion && self.cover_variation_is_binary() {
            answer_for_cover_variation(index == 0)
        } else {
            let Some(answer) = answer_for(mode, option, index, self.hint_level, invented) else {
                return;
            };
            answer
        };
        match self.session.submit_answer(&core_answer, None) {
            Ok(snapshot) => {
                self.points_awarded = snapshot.points_awarded;
                self.status_key = None;
                self.status_detail = None;
            }
            Err(error) => self.fail(error),
        }
    }

    /// Releases the solution of the round.
    pub fn reveal_round(&mut self) {
        match self.session.reveal() {
            Ok(view) => {
                self.reveal = reveal_of(&view);
                self.screen = Screen::Reveal;
            }
            Err(error) => self.fail(error),
        }
    }

    /// Shows the scoreboard of the session.
    pub fn show_standings(&mut self) {
        self.screen = Screen::Standings;
    }

    /// Closes the round and draws the next one.
    pub fn next_round(&mut self) {
        match self.session.next_round(now_ms()) {
            Ok(_) => self.draw_round(),
            Err(error) => {
                self.fail(error);
                self.screen = Screen::Standings;
            }
        }
    }

    /// Returns to the lobby.
    pub fn back_to_lobby(&mut self) {
        self.screen = Screen::Lobby;
        self.hint_level = None;
        self.focus = 0;
    }

    /// Remembers a failure of the base and shows its message.
    fn fail(&mut self, error: phomu_core::facade::PhomuError) {
        self.status_key = Some(error.message_key().to_string());
        self.status_detail = Some(error.to_string());
    }
}

/// The question of a view model, if the round asks one.
fn question_of(view: &RoundView) -> Option<QuestionView> {
    match view {
        RoundView::Question(question) => Some(question.clone()),
        _ => None,
    }
}

/// The reveal of a view model, if the round shows one.
fn reveal_of(view: &RoundView) -> Option<RevealView> {
    match view {
        RoundView::Reveal(reveal) => Some(reveal.clone()),
        _ => None,
    }
}
