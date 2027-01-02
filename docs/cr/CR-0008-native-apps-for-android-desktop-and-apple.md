# CR-0008 — Native apps for Android, macOS, Linux, Windows, iOS and iPadOS

**Status:** accepted — decided by the owner on 2027-01-02, see § 11
**Date:** 2027-01-02
**Trigger:** Owner request of 2027-01-02 — native apps for Android, iOS,
iPadOS, macOS, Linux and Windows (the request of the owner, worded in German,
is summarised here in the language of the project documentation).
**Proposed by:** ROLE-01 (Product & Requirements Steward) with ROLE-02 (Chief
Architect)
**Decided by:** the owner on 2027-01-02 — three questions answered, see § 11
**Reviewed by:** ROLE-01, ROLE-02, ROLE-06 (QA & Test Engineer), ROLE-07
(Security & Privacy Manager)
**Decision:** accepted on 2027-01-02 by the owner — the five tracks of the
platform programme are activated, the download area and the installation
instructions are extended from the television tracks to **every** native track,
and the Apple distribution follows
[`../adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../adr/ADR-0007-apple-distribution-and-licensing-strategy.md)
as accepted.

---

## 1. Problem

### 1.1 What is missing

The platform programme names five native tracks. Four of them have a shell in
the specification and **no implementation**: only the web shell and the
television tracks exist in the repository.

The measured state of the repository:

| Fact                                                | Value                                                                 | Measurement                                                        |
| --------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Native shells that exist                            | **four** — `apps/android`, `apps/tenfoot`, `apps/webos`, `apps/tizen` | `ls apps/`                                                         |
| Shells of the tracks `T1`, `T3a`, `T3b`, `T4`, `T5` | **none**                                                              | `ls apps/` — no `macos`, no `ios-ipados`, no `linux`, no `windows` |
| Requirements for these tracks                       | **four** — `SHELL-103`, `SHELL-105`, `SHELL-106`, `SHELL-107`         | `docs/spec/REQUIREMENTS-PLATFORM.md` § 3                           |
| The status of these four requirements               | **all `Planned`**                                                     | the `Status:` line of each requirement                             |
| Platforms the download area knows                   | **three** — `tv-android`, `tv-webos`, `tv-tizen`                      | `scripts/check-download-area.mjs`, the table `PLATFORMS`           |
| Installation instructions that exist                | **one** — the television platforms                                    | `ls docs/guides/` → `INSTALL-SMART-TV.md`                          |

The Android shell exists for the television track and is built as such; its
**phone** flavour has never been built. The desktop, the Apple and the Windows
tracks exist as requirements only.

### 1.2 What the request contains that cannot be delivered literally

The request names six platforms. Three of them cannot be delivered on this
machine, and the reasons are technical, not a matter of effort:

| Platform         | What cannot be delivered here       | Reason                                                                                                                                            |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **iOS / iPadOS** | the build and the store upload      | this machine has the Swift compiler and the macOS SDK, but **no Xcode and no iOS SDK**; the upload needs the Apple Developer account of the owner |
| **Linux**        | the AppImage artefact               | an AppImage is built **on Linux**; there is no Linux build environment here                                                                       |
| **Windows**      | the MSIX artefact and its signature | MSIX packaging and code signing need **Windows** tooling and a code-signing certificate of the owner                                              |

What **is** deliverable here: the Android phone package (signed `.apk` and the
`.aab` for the Play Console), the macOS application (the Swift shell builds
with the macOS SDK of the Command Line Tools; the notarisation needs the Apple
account of the owner), and the complete source of the Linux and the Windows
shells with their tests — the tests run on this machine, the two artefacts do
not.

### 1.3 What the request changes in the product

The request is not only "more shells". It changes three things that the
documentation has to name:

1. **The download area stops being the television area.** It becomes the
   download channel of **every** native track — the desktop tracks have no
   store at all, the download area is their primary channel.
2. **The installation instructions stop being television instructions.** They
   cover Android phone/tablet, macOS, Linux, Windows, iOS and iPadOS.
3. **The Apple track gets a licence decision.** The App Store and AGPL-3.0
   conflict is documented in
   [`../adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../adr/ADR-0007-apple-distribution-and-licensing-strategy.md);
   the ADR was `proposed`, the owner accepts it as written.

---

## 2. Proposed change

### 2.1 The activated tracks

| Track | Platform              | Shell                             | Package                          | Channel                     |
| ----- | --------------------- | --------------------------------- | -------------------------------- | --------------------------- |
| `T1`  | Android phone, tablet | Kotlin + Compose, flavour `phone` | `.apk` (download), `.aab` (Play) | Google Play + download area |
| `T3a` | macOS                 | SwiftUI + AppKit over the bridge  | `.app` (bundle), `.dmg` (image)  | download area               |
| `T3b` | Linux                 | Rust + egui over the core facade  | `.AppImage`                      | download area               |
| `T4`  | iOS, iPadOS           | SwiftUI over the bridge           | `.ipa` (TestFlight / App Store)  | App Store, TestFlight first |
| `T5`  | Windows               | Rust + egui over the core facade  | `.msix` (installer)              | download area               |

The package format follows the operating system of the platform, exactly as
ADR-0011 decided it for the television tracks: **no `.apk` for macOS, Linux,
Windows, iOS or iPadOS**.

### 2.2 The extended requirements

Three requirements change their scope from the television tracks to **every**
native track. Their identifiers stay, their texts are extended, their count
stays at 123:

| Requirement | Before                                                          | After                                                       |
| ----------- | --------------------------------------------------------------- | ----------------------------------------------------------- |
| `REL-119`   | Television packages are signed per platform                     | Every native package is signed per platform                 |
| `SHELL-124` | Every **television** package is offered for download            | Every **native** package is offered for download            |
| `REL-121`   | The installation instructions exist per **television** platform | The installation instructions exist per **native** platform |

No requirement is weakened; the scope grows. No identifier is added and none
is removed, so the traceability and the count of 123 stay valid.

### 2.3 The extended documents

| Document                           | Change                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| `scripts/check-download-area.mjs`  | the table `PLATFORMS` learns the five new tracks and their formats                |
| `public/downloads/releases.json`   | the entries of the published packages; the pending ones for the rest              |
| `src/app/downloads/`               | the page and the translation name the native tracks, not only the television ones |
| `docs/guides/INSTALL-SMART-TV.md`  | stays as it is — the television instruction                                       |
| `docs/guides/INSTALL-APPS.md`      | **new** — the instruction per native platform                                     |
| `docs/acceptance/`                 | a new acceptance document for the tracks of this request                          |
| `docs/releases/PUBLISHING.md`      | the publication per native track and the accounts the owner has to provide        |
| `docs/releases/RELEASE-ANDROID.md` | the runbook of the phone track                                                    |

### 2.4 What stays untouched

- The rules of the game stay in the shared Rust core — a shell renders.
- The web shell stays the reference implementation and the fallback of every
  platform (`SHELL-102`).
- The television tracks and their published release stay untouched.
- No account, no telemetry, no advertising, no network requirement in any new
  shell (`CORE-011`, `CORE-115`, `PLAT-118`).

---

## 3. Rationale

The request names the platforms the party actually gathers around: the phone
in the pocket, the tablet on the table, the laptop on the sofa, the phone as
the remote of the television, and the television itself.

The five tracks are **not** a new product promise — they are the five tracks
of the platform programme, written down in
[`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md) § 0.4
and in the roadmap (`P1`, `P3`, `P4`, `P5`), with their requirements, their
rationale and their acceptance criteria. What is missing is the code, the
packages and the publication. This request activates what the programme
already names; it adds no sixth platform and no new feature.

The desktop tracks are the cheapest way to more people: the projector mode,
the print layout and the long evening live on the desktop — and the desktop
has no store channel at all, so the download area has to carry it.

---

## 4. Affected requirements

| Requirement  | Effect of this request                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| `SHELL-103`  | `Planned` → implemented in this round — the phone shell of the existing Android source tree                        |
| `SHELL-105`  | `Planned` → the macOS shell is implemented, the Linux shell is implemented; the **Linux artefact** is NOT RUN here |
| `SHELL-106`  | `Planned` → the Swift shell is implemented; the **iOS build** is NOT RUN here (no iOS SDK)                         |
| `SHELL-107`  | `Planned` → the Windows shell is implemented; the **MSIX artefact** is NOT RUN here                                |
| `SHELL-119`  | the error vocabulary of the new shells is the one of the core                                                      |
| `SHELL-124`  | the scope widens from the television packages to every native package                                              |
| `REL-119`    | the scope widens from the television packages to every native package                                              |
| `REL-120`    | the checksum and the version label of every published native package                                               |
| `REL-121`    | the scope widens from the television platforms to every native platform                                            |
| `PLAT-104`   | the desktop shells are operated with the keyboard alone                                                            |
| `BRIDGE-101` | the Swift shells consume the UniFFI bridge — the same surface the Kotlin shells consume                            |

---

## 5. Affected architecture

The topology is **not** changed. `docs/design/BUILD-CONTRACT.md` § 1 already
names the shells of this request:

```text
apps/macos            SwiftUI + AppKit shell   (UniFFI client)
apps/ios-ipados       SwiftUI shell            (UniFFI client)
apps/linux            Rust shell (egui/winit)  (Cargo client)
apps/windows          Rust shell (egui/winit)  (Cargo client)
```

and § 1.1 already allows a Rust shell to depend on `core/phomu-core` directly,
but only on its `facade` module. The gate
[`../../scripts/crate-boundaries.rules.json`](../../scripts/crate-boundaries.rules.json)
already carries the exception for `apps/linux` and `apps/windows`. No ADR is
needed for the topology; the only ADR of this round is the status of ADR-0007.

The Swift bindings are a generated artefact of the bridge, like the Kotlin
ones — generated by `uniffi-bindgen`, committed, never edited by hand.

---

## 6. Affected platforms

| Platform              | What changes                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| Android phone/tablet  | the phone flavour is built, signed and published; the `.aab` is prepared for the Play Console    |
| macOS                 | the SwiftUI + AppKit shell is new; the bundle is unsigned here, the notarisation needs the owner |
| Linux                 | the Rust shell is new; the AppImage is built on Linux, not here                                  |
| Windows               | the Rust shell is new; the MSIX is built and signed on Windows, not here                         |
| iOS / iPadOS          | the SwiftUI shell is new; the build needs Xcode, the upload needs the Apple account of the owner |
| The television tracks | nothing                                                                                          |

---

## 7. Impact on the milestones

| Milestone | Effect                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------- |
| `P1`      | from `Pending` to a release decision — the phone package is built and published                           |
| `P3`      | from `Pending` to a release decision — the macOS application is built; the Linux artefact is NOT RUN      |
| `P4`      | from `Blocked` to a release decision — the Apple distribution follows ADR-0007; the build is NOT RUN here |
| `P5`      | from `Pending` to a release decision — the Windows shell exists; the MSIX artefact is NOT RUN             |

No milestone is completed on the strength of this request: each of the four
decisions is written with the open points named.

---

## 8. Impact on acceptance and tests

- The acceptance of this request is
  [`../acceptance/P1-P5-NATIVE-ACCEPTANCE.md`](../acceptance/P1-P5-NATIVE-ACCEPTANCE.md).
- Every new shell carries a test of the core journey
  (`apps/linux/tests/core_journey.rs::completes_one_round`,
  `apps/windows/tests/core_journey.rs::completes_one_round`,
  `apps/ios-ipados/PhomuTests/CoreJourneyTests.swift::completesOneRound`,
  `apps/android/app/src/test/kotlin/de/phomu/RoundJourneyTest.kt::completes_one_round`).
- The gate of the download area learns the new platforms and its negative
  self-test proves that a wrong format for a platform turns it red.
- Every artefact that is not built here is entered as **NOT RUN** with the
  exact reason — never as passed.

---

## 9. Risks

| Risk                                                          | Countermeasure                                                                                                                                                       |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Apple licence conflict is settled on paper, not in fact   | the exception may only be published when every copyright holder has consented; the consent is a **prerequisite** of the first TestFlight upload and is named as such |
| A signed artefact is published without a verifiable signature | the manifest carries the signature information; the verification command of the platform fails with a comprehensible message when the tool is missing                |
| The download area grows into an unmaintained list             | the gate refuses a package without checksum, version label, source and installation instruction                                                                      |
| The desktop shells drift apart from the web shell             | the rules stay in the core; the shell carries no rule (`SHELL-114`); the mode list comes from the core                                                               |
| An unsigned desktop artefact is mistaken for a signed one     | the manifest names the signature state of every package ("unsigned — …") explicitly                                                                                  |

---

## 10. Rollback

Every change of this request is additive: new shells, new packages, a widened
download area. The rollback is the removal of the packages of the affected
tracks from the manifest and the deletion of the corresponding directories; the
television tracks, the web shell and the core are untouched by it.

---

## 11. Decision

The owner decided on 2027-01-02:

1. **The Apple distribution follows ADR-0007 as written.** The ADR moves from
   `proposed` to `accepted`; the project grants exactly one additional
   permission under AGPL-3.0 §7 — the _Phomu App Store Exception_, published
   in `LICENSES/APP-STORE-EXCEPTION.md` — and the Apple track is distributed
   through the App Store with **TestFlight as the first step**, the web app
   staying the primary and the fallback channel. The exception may only be
   published once every copyright holder has consented; that consent and the
   Apple Developer account of the owner are prerequisites of the first upload,
   not follow-up work.
2. **The Android track has two channels.** The `.aab` is prepared for the Play
   Console — the submission itself needs the Play account of the owner — and
   the signed `.apk` is additionally offered in the download area, exactly as
   the television packages are.
3. **All five tracks are implemented.** The Android phone shell, the macOS
   shell, the Linux shell, the Windows shell and the iOS/iPadOS shell. What
   this machine cannot build — the iOS artefact, the Linux artefact, the
   Windows artefact — is written down as **NOT RUN** with the exact reason and
   with the recipe that builds it on a machine that can.
