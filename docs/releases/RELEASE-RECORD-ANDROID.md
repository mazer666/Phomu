# Release record — Android track

The record of the released versions of the Android track. It is filled in
with every release and is the artefact of the quality claim of the stage
([`RELEASE-PLAN.md`](RELEASE-PLAN.md) § 2.2): the gates that are met, the
known defects that are open, the testers that play, and the way back.

---

## 1. The versions

| Version       | Tag                      | Commit | Date       | Stage | Notes                                                                                                                                                                               |
| ------------- | ------------------------ | ------ | ---------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1.0-alpha.1 | `android-v0.1.0-alpha.1` | `main` | 2027-01-02 | Alpha | the shell of the track at the first milestone — the prerelease is public: the signed `.apk` (10 688 911 bytes), the `.aab` for the Play Console (10 821 051 bytes), `checksums.txt` |

### 1.1 The prerelease of the track

| Item          | Content                                                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The release   | <https://github.com/mazer666/Phomu/releases/tag/android-v0.1.0-alpha.1> (prerelease, published 2027-01-02)                                                                                                                                              |
| The package   | `phomu-android-0.1.0-alpha.1+0.9.0.phone.apk` — application id `de.phomu`, version code 9, version name `0.1.0-alpha.1+0.9.0.phone`, minimum Android 7.0 (API 24)                                                                                       |
| The checksum  | `e484df58a25cc4c84017fc2abcad6433036f148f10007555b2154adceb152f5c`                                                                                                                                                                                      |
| The signature | the release key of the Android platform — `apksigner verify --print-certs` → certificate SHA-256 `e7a69d1ab07fd469d79d5550c01af41ea5e9145bf574f4675243ca551294330b` (the same certificate as the television package — one key for the Android platform) |
| The bundle    | `phomu-android-0.1.0-alpha.1+0.9.0.phone.aab` (10 821 051 bytes) — prepared for the Play Console; the upload needs the account of the owner                                                                                                             |
| The download  | the download area of the web app names the package with its checksum and its installation instruction                                                                                                                                                   |
| **NOT RUN**   | the installation on a real phone — no phone in the environment of the release; the submission into Google Play — no Play Console account                                                                                                                |

The scope of the track and the decisions of the owner are in
[`../cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](../cr/CR-0008-native-apps-for-android-desktop-and-apple.md);
the acceptance of the track is in
[`../acceptance/P1-P5-NATIVE-ACCEPTANCE.md`](../acceptance/P1-P5-NATIVE-ACCEPTANCE.md) § 3.

---

## 2. The gates of the Beta stage

Every gate of the stage is listed with the artefact that shows it. A gate
without an artefact is a gate that is not met.

| Gate                                                           | Met    | The artefact that shows it                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-01 … A-14 (the Alpha gates)                                  | partly | the shell runs a round from the lobby to the result; the gates that need a device are open                                                                                                                                                                                                  |
| B-01 Coverage of the core and of the shell                     | yes    | Web Vitest `87.73%` lines, Android JaCoCo `90.68%` lines (`81b6c73`), and Rust core/FFI CI are all green                                                                                                                                                                                    |
| B-02 The performance budgets measured                          | no     | the sandbox has no reference device — the budgets of `docs/BEST_IN_CLASS.md` § 1–§ 3 are open (defect 6)                                                                                                                                                                                    |
| B-03 The accessibility review executed                         | partly | WCAG 2.1 AA theme contrast and screen accessibility fixes landed in `34abc90` (plus `e2e/theme-contrast.spec.ts` 24/24 green on Web); on-device TalkBack/keyboard traversal remains open                                                                                                    |
| B-04 The device / browser matrix protocol executed             | no     | the matrix protocol does not exist yet (gap `GAP-08`)                                                                                                                                                                                                                                       |
| B-05 No open defect of the severity blocker, critical or major | yes    | all blocker and major defects (#1, #3, #5, #7) and minor defects (#2, #4) are closed and verified in CI run `52888048021` (`8e06b1d`, 13/13 jobs passed, including `Android shell (build and unit tests)` at ABI 1.4.0); only minor defect #6 (unmeasured performance budgets) remains open |
| B-06 The migration path works                                  | partly | session persistence and schema-versioned rehydration (`phomu_session_to_state` / `phomu_session_from_state`) are implemented and verified in CI run `52888048021` (`8e06b1d`, ABI 1.4.0); on-device migration testing remains open                                                          |
| B-07 The distribution channel accepts the artifact             | no     | the internal testing track of Google Play is not set up yet (Android CI build and unit tests verified in run `52888048021`, `8e06b1d`)                                                                                                                                                      |
| B-08 The feedback path is open and named                       | partly | severity definitions and tester table exist here, but channels, answering roles, and SLA are not named yet                                                                                                                                                                                  |
| B-09 The licence and distribution conditions documented        | yes    | `../../LICENSE` (`AGPL-3.0-or-later`) and [`RELEASE-ANDROID.md`](RELEASE-ANDROID.md) document the terms                                                                                                                                                                                     |
| B-10 The rollback preparation exists                           | partly | rollback procedure is written in § 5, but no signed Play artefact is archived or rollback exercised yet                                                                                                                                                                                     |
| B-11 The update path works                                     | no     | session persistence is implemented and verified in CI run `52888048021` (`8e06b1d`, defect 5 closed), but install-over-existing is not verified on a device yet                                                                                                                             |
| B-12 The store / channel metadata is filled in                 | no     | Google Play title, description, screenshots, privacy declaration, and content rating are not filled in yet                                                                                                                                                                                  |

**What this means:** the artefact of the track is a **beta build** — it is
signed, it is installable, and it is published. The _quality claim_ of the
Beta stage is **not** met yet: 9 of the 12 Beta gates (`B-01` … `B-12`) are
open (`5` `no`, `4` `partly`, `3` `yes`: `B-01`, `B-05`, `B-09`), and the Alpha
gates requiring a real device remain open (performance `B-02`, on-device
TalkBack/keyboard traversal `B-03`, and device matrix `B-04` remain open).
Commit `81b6c73` (and prior CI run `52888048021` at `8e06b1d`, 13/13 jobs
passed, including `Android shell (build and unit tests)` at ABI 1.4.0, plus
`check-16kb-alignment.sh` in `6387e80`) establishes the build, coverage, and
16 KB page-alignment baseline. The gates that need a device or a store are
listed here so that nobody has to guess what is still missing.

---

## 3. The known defects of the track

Every defect that a tester may run into. The severity follows the scheme
of the plan: a **blocker** is a crash, a spoiler leak, a state loss, a
mode that cannot be finished or an installation that fails.

| #   | What happens                                                                                                                                                                                                       | Severity | Since               | Workaround                                    | Status                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The Timeline mode and the Lyrics mode could not be answered: the question view model of the bridge carried the options as plain strings, the slots of the timeline and the flag of the invented line were missing. | major    | the first milestone | —                                             | **closed** — the base carries the context of the round with the question, and the Lyrics mode names the line the player picked                                                                                                                                                                                              |
| 2   | The catalogue screen shows the identifier of a song instead of its title: the summary of the bridge carries no title, no artist and no year.                                                                       | minor    | the first milestone | the reveal shows the title                    | **closed** — ABI 1.4.0 exports browse-safe catalogue metadata via `phomu_catalog_browse` / `PhomuCatalogEntry` in `phomu-ffi` (`platform/phomu-ffi/src/catalogue.rs`) with an active-round anti-spoiler guard (verified by `platform/phomu-ffi/tests/abi_1_4_0.rs` and CI run `52888048021` at `8e06b1d`)                   |
| 3   | The scan of a card is off: the bridge exports no entry point for the QR intent of a card, and the format of the card is a rule of the base.                                                                        | major    | the first milestone | the lobby offers the random draw              | **closed** — ABI 1.3.0 exports `phomu_qr_parse_intent` and `phomu_session_draw_by_id` in `phomu-ffi` (`platform/phomu-ffi/src/qr.rs`) backed by `phomu-qr`; verified by `core/phomu-core/tests/qr_intent.rs` and `platform/phomu-ffi/tests/persistence_qr.rs`                                                               |
| 4   | The fallback chain of the media does not run: the bridge exports the plan of the base but no way to report the outcome of a source.                                                                                | minor    | the first milestone | the player is offered the next source by hand | **closed** — ABI 1.4.0 exports media fallback outcome reporting via `phomu_media_report_outcome` / `PhomuMediaOutcomeDecision` in `phomu-ffi` (`platform/phomu-ffi/src/media.rs`) wired into Android `MediaPlaybackCoordinator` (verified by `platform/phomu-ffi/tests/abi_1_4_0.rs` and CI run `52888048021` at `8e06b1d`) |
| 5   | A session does not survive a restart: the bridge exports no `Session::from_state` rehydration or session serialisation.                                                                                            | major    | the first milestone | the game starts again                         | **closed** — ABI 1.3.0 exports `phomu_session_to_state` and `phomu_session_from_state` (`Session::to_state` / `Session::from_state`) in `phomu-ffi` (`platform/phomu-ffi/src/session_persist.rs`); verified by `core/phomu-core/tests/persistence.rs` and `platform/phomu-ffi/tests/persistence_qr.rs`                      |
| 6   | The performance budgets are not measured: the sandbox has no reference device.                                                                                                                                     | minor    | the first milestone | —                                             | open — a device is needed                                                                                                                                                                                                                                                                                                   |
| 7   | Round and media P0 crashes: `NoSongDrawn` crash, double timeline year, player wipeout on elimination, and broken-song crash.                                                                                       | blocker  | the first milestone | —                                             | **closed** — fixed in commits `6b4fc3f` and `c6d2d24`                                                                                                                                                                                                                                                                       |

---

## 4. The testers

| Who | Device | Since | What they play | What they report |
| --- | ------ | ----- | -------------- | ---------------- |
| —   | —      | —     | —              | —                |

---

## 5. The way back

A tester who cannot install a beta over the old one uninstalls it and
installs the new artefact. Session persistence (`phomu_session_to_state` /
`phomu_session_from_state`) is implemented in ABI 1.3.0 (defect 5 closed),
though uninstalling clears app-local storage.

---

## 6. The related documents

| Document                                                       | Relation                                         |
| -------------------------------------------------------------- | ------------------------------------------------ |
| [`RELEASE-ANDROID.md`](RELEASE-ANDROID.md)                     | the runbook: the build, the key, the publication |
| [`RELEASE-PLAN.md`](RELEASE-PLAN.md)                           | the stages and their gates                       |
| [`../../apps/android/README.md`](../../apps/android/README.md) | the shell of the Android track                   |
