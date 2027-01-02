//! The program of the Windows desktop shell.
//!
//! WHAT: it reads the command line, opens the window of the shell and runs
//! it until the window is closed.
//!
//! WHY the program is thin: the window is the work of the shared module and
//! the core journey is proven by the test of the crate
//! (`tests/core_journey.rs`).
//!
//! EXAMPLE: `cargo run -p phomu-windows -- --catalogue public/data`.

use phomu_windows::shared::ui::{Options, build_app};

/// The title of the window of the Windows shell.
const WINDOW_TITLE: &str = "Phomu — Windows";

fn main() {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let options = match Options::from_arguments(&arguments) {
        Ok(options) => options,
        Err(message) => {
            eprintln!("the Windows shell of Phomu cannot start: {message}");
            std::process::exit(2);
        }
    };
    let app = match build_app(&options, WINDOW_TITLE) {
        Ok(app) => app,
        Err(message) => {
            eprintln!("the Windows shell of Phomu cannot start: {message}");
            std::process::exit(1);
        }
    };
    let options = eframe::NativeOptions {
        viewport: eframe::egui::ViewportBuilder::default().with_inner_size([1024.0, 768.0]),
        ..Default::default()
    };
    if let Err(error) = eframe::run_native(
        WINDOW_TITLE,
        options,
        Box::new(|_context| Ok(Box::new(app))),
    ) {
        eprintln!("the window of the Windows shell of Phomu failed: {error}");
        std::process::exit(1);
    }
}
