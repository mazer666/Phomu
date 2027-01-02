//! The Windows desktop shell of Phomu.
//!
//! WHAT: the window of the shell — an egui window on the shared core — and
//! the tests that prove the core journey on it.
//!
//! WHY the shell is a thin window: the rules live in the core, and the shell
//! draws them (docs/design/BUILD-CONTRACT.md § 1.1, rule 1). The shell
//! reaches the core through the facade of the base and the bridge; it owns no
//! rule of its own (SHELL-114).
//!
//! WHY the sources of the shell live in the Linux crate: the Windows shell
//! and the Linux shell are the same shell on two systems. The code is shared
//! through the Rust module system — the attribute `#[path]` includes the very
//! same files — and not through a Cargo dependency, because a shell must not
//! depend on another shell (docs/design/BUILD-CONTRACT.md § 1.1). The
//! boundary gate accepts this: it knows the Cargo edges of the workspace,
//! and this share creates none.
//!
//! EXAMPLE: the binary of the crate opens the window of the shell:
//!
//! ```text
//! cargo run -p phomu-windows -- --catalogue public/data --language en
//! ```

#![forbid(unsafe_code)]
#![deny(missing_docs)]

#[path = "../../linux/src/shared/mod.rs"]
pub mod shared;
