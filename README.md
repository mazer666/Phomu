# Phomu

**Hybrid music party game: physical QR cards meet a dynamic web app.**

Phomu is an open-source party game that combines a music quiz, social gaming and
physical QR cards in a single game. A round runs on **one** device (or on several,
when a session code is shared), and the cards come from the printer or from the
phone screen.

- **License:** AGPL-3.0-or-later
- **Stack:** Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS 4 · Zustand · i18next
- **Native shells:** Kotlin + Jetpack Compose (Android, Android TV) · a framework-free ten-foot shell for webOS and Tizen — both over the shared Rust core
- **Languages:** German (primary) and English (complete)

---

## What Phomu is

Phomu is neither a streaming client nor a music database. It is a **game**: a mix
of ordering, deduction and music-knowledge rounds, played with physical or virtual
cards.

https://phomu.pages.dev

Three things set it apart from the classic music quiz:

1. **The card is the way in.** A printed QR card leads straight into the matching
   game mode. Whoever holds the card can play — no account needed.
2. **One device, one role.** One person holds the device and leads the round
   (the "pilot"). The players answer without touching the device. That prevents
   spoilers and turns a phone into a full party setup.
3. **The mode determines the mechanic.** There is no single "quiz" but six
   different thinking tasks — from ordering to deduction.

---

## Quick start

```bash
git clone https://github.com/mazer666/Phomu.git
cd Phomu
npm ci
npm run dev
```

The app then runs on `http://localhost:3000`.

The admin interface runs entirely in the browser: it edits songs in
`localStorage` and exports them as JSON. It needs **no** token and no server.
The former server-side admin API (`src/admin-api/**`) was removed under
[`docs/cr/CR-0002-admin-api-entscheidung.md`](docs/cr/CR-0002-admin-api-entscheidung.md) (Option B).

Detailed instructions including troubleshooting:
[`docs/GETTING-STARTED.md`](docs/GETTING-STARTED.md).

---

## Choose your game

| Mode                 | Task                                                     | Validation                              |
| -------------------- | -------------------------------------------------------- | --------------------------------------- |
| **Mix-Tape**         | rotating Vibe-Check, Survivor and Cover Confusion rounds | automatic; up to three points per round |
| **Timeline**         | place songs in the right chronological order             | automatic                               |
| **Hint-Master**      | guess the song from up to five hint levels               | manual, by the pilot                    |
| **Lyrics Labyrinth** | find the faked line among real lines                     | automatic                               |
| **Vibe-Check**       | assign the song to a mood                                | automatic                               |
| **Survivor**         | one-hit wonder or career act?                            | automatic                               |
| **Cover Confusion**  | find the original behind the cover version               | automatic                               |

The main menu offers Timeline, Hint-Master, Lyrics Labyrinth and Mix-Tape. Open **More modes** to select the three short modes individually. Mix-Tape asks one question per round and rotates through the three modes; it never combines three answers into one question.

**Anti-spoiler:** during the game the interface never shows title, artist or album
cover. The solution appears only once all answers are locked. For the projector
there is a separate, equally spoiler-free projector mode.

**Scoring:** base points, an optional time decay and a configurable point cap. All
values live centrally in
[`src/config/game-config.ts`](src/config/game-config.ts) — that is where the truth
is, not in some component.

---

## The television apps

Phomu runs on the big screen too — five platforms, one game, no account:

| Platform                       | Package                                                      | Channel                     |
| ------------------------------ | ------------------------------------------------------------ | --------------------------- |
| Android TV, Google TV, Fire TV | `.apk` (signed), `.aab` for the store                        | Google Play + download area |
| LG webOS 6.0 and newer         | `.ipk`                                                       | download area               |
| Samsung Tizen 5.0 and newer    | `.wgt` (web application; `.tpk` with the tool of the vendor) | download area               |

The package format follows the operating system — webOS and Tizen accept no
Android package. The rules stay in the shared Rust core; the television shell
only renders. It is operated with the remote control alone and never shows the
solution before the answers are locked.

**The first prerelease is published:**
[Phomu Smart TV 0.1.0-alpha.1](https://github.com/mazer666/Phomu/releases/tag/tv-v0.1.0-alpha.1)
— the signed `.apk` (10 672 573 bytes), the `.ipk` (1 161 550 bytes), the `.wgt`
(1 162 924 bytes) and the checksums of the three files.

The **download area** (`/downloads` in the web shell) carries every published
package with its SHA-256 checksum, its version label, its source, its
signature and its installation instruction. The installation and the
sideloading per platform — over ADB, over the developer mode of webOS, over the
Tizen Studio — are described in
[`docs/guides/INSTALL-SMART-TV.md`](docs/guides/INSTALL-SMART-TV.md).

What is still open is named in the acceptance and not glossed over: the
walkthrough on a real television and the signatures of the two web packages
are **not measured** — the webOS SDK and the Tizen Studio are not installed
here. See
[`docs/acceptance/T2-TV-ALPHA-ACCEPTANCE.md`](docs/acceptance/T2-TV-ALPHA-ACCEPTANCE.md).

---

## The other native apps

The television is one of five native tracks. The programme names them all —
the phone and the tablet, the laptop, the desktop and the television — and the
owner activated the four that were still plans on 2027-01-02
([`docs/cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](docs/cr/CR-0008-native-apps-for-android-desktop-and-apple.md)).

| Platform                 | Shell                                      | Package                        | State                                                                                  |
| ------------------------ | ------------------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------- |
| Android phone and tablet | Kotlin + Compose (the flavour `phone`)     | `.apk`, `.aab` for Google Play | built and signed; the upload into the store needs the account of the owner             |
| macOS                    | SwiftUI + AppKit over the shared Rust core | `.app`                         | built; the notarisation needs the certificate of the owner                             |
| Linux                    | Rust + egui over the shared Rust core      | `.AppImage`                    | built and tested; the package is built **on Linux** — not here                         |
| Windows                  | Rust + egui over the shared Rust core      | `.msix`                        | built and tested; the package is built and signed **on Windows** — not here            |
| iOS and iPadOS           | SwiftUI over the shared Rust core          | `.ipa`                         | built and tested; the build needs **Xcode**, the upload the Apple account of the owner |

The rules of the game stay in the shared Rust core in every one of them — a
shell renders, it does not decide. The Apple track is distributed through the
App Store with **TestFlight as the first step**; the licence of that track is
the decision of
[`docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md)
and its additional permission under AGPL-3.0 §7 is published in
[`LICENSES/APP-STORE-EXCEPTION.md`](LICENSES/APP-STORE-EXCEPTION.md).

The installation per platform — over ADB, the Gatekeeper, the AppImage, the
MSIX installer, TestFlight — is in
[`docs/guides/INSTALL-APPS.md`](docs/guides/INSTALL-APPS.md). What was not
measured is named in
[`docs/acceptance/P1-P5-NATIVE-ACCEPTANCE.md`](docs/acceptance/P1-P5-NATIVE-ACCEPTANCE.md):
the walkthrough on a real device, the packages of the other operating systems
and the uploads into the stores are **not measured** in this environment.

---

## Features

- **Lobby:** 1–24 players, solo play, fixed teams or teams reshuffled every
  round; session code for multiple devices
- **Game flow:** Draw → Question → Lock → Reveal → Points, then the next round
- **Catalogue:** 135 packs with 1,616 songs, with schema gate and duplicate policy
- **Printing:** card layout 59 × 91 mm plus 3 mm bleed, QR code on every card
- **Themes:** Jackbox, Spotify, YouTube, Music Wall
- **Languages:** German and English, switchable, persistent
- **Accessibility:** tooltips on every control, keyboard operation, focus rings,
  `prefers-reduced-motion`
- **Television apps:** five platforms, one signed package per platform, ten-foot
  shell, download area with checksums and installation instruction per platform

---

## Quality and gates

The quality bar is set in [`QUALITY.md`](QUALITY.md). Every essential feature is
accepted across eight dimensions — functional, technical, performance, usability,
security/privacy, internationalisation, interoperability, documentation.

The checks run locally and in CI:

| Command                    | Checks                                                  |
| -------------------------- | ------------------------------------------------------- |
| `npm run typecheck`        | TypeScript strict, without emit                         |
| `npm run lint`             | ESLint                                                  |
| `npm run test`             | Vitest with coverage                                    |
| `npm run test:e2e:smoke`   | Playwright smoke test over the complete flow            |
| `npm run validate-songs`   | schema and required fields of every song                |
| `npm run validate-catalog` | catalogue gate: packs, songs, duplicates, missing years |
| `npm run check:i18n`       | parity and completeness of DE and EN                    |
| `npm run check:doc-links`  | every relative link in the repo resolves                |
| `npm run build`            | production build                                        |

`npm run local-ci` runs the checks in the order the CI runs them.

---

## Documentation

The full navigation is in [`docs/README.md`](docs/README.md).

| Document                                                                   | Content                                                        |
| -------------------------------------------------------------------------- | -------------------------------------------------------------- |
| [`REQUIREMENTS.md`](REQUIREMENTS.md)                                       | the binding requirements with IDs                              |
| [`ARCHITECTURE.md`](ARCHITECTURE.md)                                       | module boundaries and dependency direction                     |
| [`ROADMAP.md`](ROADMAP.md)                                                 | milestones, gates and status                                   |
| [`QUALITY.md`](QUALITY.md)                                                 | the acceptance model                                           |
| [`WHERE_TO_CHANGE.md`](WHERE_TO_CHANGE.md)                                 | where to change what                                           |
| [`GLOSSARY.md`](GLOSSARY.md)                                               | the domain terms                                               |
| [`AGENTS.md`](AGENTS.md)                                                   | how agents work in this project                                |
| [`SECURITY.md`](SECURITY.md)                                               | threat model and disclosure channel                            |
| [`PRIVACY.md`](PRIVACY.md)                                                 | data minimisation                                              |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)                                       | contributing                                                   |
| [`docs/user-guide/`](docs/user-guide/)                                     | guide for players, German and English                          |
| [`docs/guides/INSTALL-SMART-TV.md`](docs/guides/INSTALL-SMART-TV.md)       | installation and sideloading on the five television platforms  |
| [`docs/releases/PUBLISHING.md`](docs/releases/PUBLISHING.md)               | where every app is published and what the owner has to provide |
| [`docs/spec/REQUIREMENTS-PLATFORM.md`](docs/spec/REQUIREMENTS-PLATFORM.md) | the platform requirements with their IDs                       |

The machine-readable truth about the project state is in
[`project/project.yaml`](project/project.yaml).

---

## Deployment

The web shell is a **static export**. It is deployed to **Cloudflare Pages** —
the decision and the reasons are in
[`docs/adr/ADR-0010-hosting-on-cloudflare-pages.md`](docs/adr/ADR-0010-hosting-on-cloudflare-pages.md),
the runbook is in
[`docs/deployment/CLOUDFLARE.md`](docs/deployment/CLOUDFLARE.md).

The nine security headers have **one** source
([`config/security-headers.mjs`](config/security-headers.mjs)); the Cloudflare
deployment writes them into `public/_headers`, and the CI compares the two, so
the hosts cannot drift apart. GitHub Pages stays as the fallback host.

The native shells need no server at all: the game rules live in the shared
Rust core and run on the device.

The **television packages** are published as GitHub releases — the prerelease
`tv-v0.1.0-alpha.1` carries the signed `.apk`, the `.ipk` and the `.wgt` with
their checksums and their source. The download area of the web shell names them
with the checksum, the version label, the source, the signature and the
installation instruction; the publication is described in
[`docs/releases/PUBLISHING.md`](docs/releases/PUBLISHING.md) and the runbook of
the television tracks in
[`docs/releases/RELEASE-SMART-TV.md`](docs/releases/RELEASE-SMART-TV.md).

## Contributing

```bash
git clone https://github.com/mazer666/Phomu.git
cd Phomu
npm ci
npm run local-ci
```

Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) and
[`AGENTS.md`](AGENTS.md) first. Contributions follow the house style: clear names,
one responsibility per file, tests with every behaviour change, documentation in
the same commit, no invented numbers.

---

## License

AGPL-3.0-or-later. See [`LICENSE`](LICENSE).

The music tracks, cover images and video links referenced in the catalogue belong
to third parties; the project provides the software under AGPL-3.0-or-later, not the
content. See [`PRIVACY.md`](PRIVACY.md) and [`SECURITY.md`](SECURITY.md).
