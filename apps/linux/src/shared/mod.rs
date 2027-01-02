//! The parts of the desktop shell that the Linux shell and the Windows shell
//! share.
//!
//! WHY the module: the two shells are the same shell on two systems — the
//! window, the state and the journey are written once. The Windows crate
//! includes these files with the attribute `#[path]`; no Cargo dependency
//! between the two shells is created, because a shell must not depend on
//! another shell (docs/design/BUILD-CONTRACT.md § 1.1).
//!
//! EXAMPLE: the shell of the Linux crate and the shell of the Windows crate
//! run the same code and therefore the same game.

pub mod answer;
pub mod catalogue;
pub mod shell;
pub mod strings;
pub mod ui;
