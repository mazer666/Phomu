# CR-0006 — Native Smart TV shells with downloadable, installable packages

**Status:** accepted — decided by the owner on 2027-01-01, see § 11
**Date:** 2027-01-01
**Trigger:** Owner request of 2027-01-01 — "native apps for smart TVs, packaged
APKs for Fire TV, Android, Google TV, webOS, Samsung Smart TVs, offered as a
downloadable version, including instructions for sideloading and installation".
**Proposed by:** ROLE-01 (Product & Requirements Steward) with ROLE-02 (Chief
Architect)
**Decided by:** the owner on 2027-01-01 — all four questions answered, see § 11
**Reviewed by:** ROLE-01, ROLE-02, ROLE-05 (Internationalization Engineer),
ROLE-06 (QA & Test Engineer), ROLE-07 (Security & Privacy Manager)
**Decision:** accepted on 2027-01-01 by the owner — all four questions are
answered in § 11; the binding decision is
[`../adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../adr/ADR-0011-smart-tv-tracks-and-package-formats.md)

---

## 1. Problem

### 1.1 What is missing

The programme directive of 2026-10-25 names a TV track. It names **one**
television operating system family, not the smart TVs as a market. The owner now
names five platform names: Fire TV, Android TV, Google TV, LG webOS and Samsung
Tizen. The current documentation does not describe four of them.

The measured state of the repository:

| Fact                                            | Value                                          | Measurement                                                                  |
| ----------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------- |
| Native shells that exist                        | **one** — `apps/android`                       | `ls apps` → `android`                                                        |
| TV shells that exist                            | **none**                                       | `ls apps/tv` → _No such file or directory_                                   |
| Tracks defined in the platform specification    | `T0`, `T1`, `T2`, `T3a`, `T3b`, `T4`, `T5`     | [`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md) § 0.4 |
| Television platforms named in the specification | **two** — Google TV and Fire TV (both Android) | same document, § 0.4, track `T2`                                             |
| Requirements for a webOS shell                  | **none**                                       | `grep -rn "webos" docs/spec/` → no hit                                       |
| Requirements for a Tizen shell                  | **none**                                       | `grep -rn "tizen" docs/spec/` → no hit                                       |
| Runbooks for a television release               | **none**                                       | `ls docs/releases/` → `RELEASE-ANDROID.md`, no TV document                   |
| Installation instructions for a television      | **none**                                       | `ls docs/guides/` → `PRINTING-GUIDE.md`, `TROUBLESHOOTING.md`                |
| Download channel for a native package           | **none**                                       | `grep -rn "download" docs/releases/RELEASE-PLAN.md` → no download artefact   |

### 1.2 What the request contains that cannot be delivered literally

The request asks for **APKs** for all five platform names. An APK is the
package format of Android. Three of the five names are Android; two are not,
and no amount of engineering turns them into Android:

| Platform                       | Operating system             | Package format the platform accepts                                                        | Source                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Android TV, Google TV, Fire TV | Android (Fire OS is Android) | `.apk` (store: `.aab`)                                                                     | Amazon, _Connect to Fire TV through ADB_: <https://developer.amazon.com/docs/fire-tv/connecting-adb-to-device>                                                                                                                                                                                                                                                                 |
| Samsung Smart TV (Tizen)       | Tizen                        | `.wgt` (web application) / `.tpk` (the package the Tizen Studio builds) — **no APK route** | Samsung Developer, _TV Device_: <https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html>; Samsung Developer, _Application Testing Q&A_: <https://developer.samsung.com/smarttv/develop/faq/application-testing.html> — "Samsung TVs support only Web applications (\".wgt\" files). They do not support native applications (\".tpk\" files)." |
| LG Smart TV (webOS)            | webOS                        | `.ipk` (native webOS app) or a web application — **no APK route**                          | LG support, _LG Smart TV App Installation (Web OS)_: <https://www.lg.com/in/support/product-support/troubleshoot/help-library/cs-CT52006584-20153215446734LST/>                                                                                                                                                                                                                |

The honest consequence: **Phomu offers an installable package per television
platform, in the format that platform accepts** — an APK for the Android-based
televisions, a `.tpk` for Tizen, an `.ipk` for webOS. The download area carries
all of them, and the installation guide explains each path. The request is
fulfilled in substance; the word "APK" is fulfilled where it is technically
possible.

### 1.2a The minimum firmware generation per platform

The two non-Android shells reach the core over WebAssembly. A browser engine
only supports WebAssembly from Chromium 57 onwards; the older television
engines do not. The minimum is therefore (decided 2027-01-01):

| Platform                       | Proposed minimum                                                   | Reason                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| webOS                          | **6.0** (2021 models)                                              | the webOS browser is based on a Chromium version with WebAssembly                                          |
| Tizen                          | **5.0** (2018 models and newer)                                    | the Tizen web engine reaches Chromium 63 with WebAssembly                                                  |
| Android TV, Google TV, Fire TV | the generation with the leanback feature and a current Play policy | the Android platform of the televisions; the exact `sdkVersion` is an open check point of the release plan |

The minimum per platform is **decided** (2027-01-01): webOS 6.0 and Tizen 5.0
are the minimum of the two new tracks; the `sdkVersion` of the Android-based
televisions remains an open check point of the release plan.

### 1.3 What is missing besides the shells

Two things are missing even for the platform that is already named:

1. **A download channel.** Today the release plan publishes through the stores
   only ([`../releases/RELEASE-PLAN.md`](../releases/RELEASE-PLAN.md) § 7.1,
   § 7.2). A television that is not connected to an account — a hotel room, a
   bar, a rented flat — cannot install from a store. The AGPL also asks for
   the source of the distributed version to be obtainable
   (`../../REQUIREMENTS.md` `CORE-002a`); a download area is the natural place
   for that obligation on the native tracks.
2. **An installation instruction.** The owner asks for it explicitly. A
   package without an installation path is an artefact, not a distribution.

---

## 2. Proposed change

### 2.1 New tracks

| Track                     | Platforms                      | Package                                                      | Basis                                                                        |
| ------------------------- | ------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `T2` (existing, extended) | Android TV, Google TV, Fire TV | `.apk`                                                       | the Android shell extended by the leanback feature                           |
| `T2a` (**new**)           | LG webOS 6.0 and newer         | `.ipk` (webOS application over the WASM bridge)              | webOS does not accept APKs                                                   |
| `T2b` (**new**)           | Samsung Tizen 5.0 and newer    | `.tpk` / `.wgt` (Tizen web application over the WASM bridge) | Tizen does not accept APKs; the consumer televisions accept web applications |

The tracks `T2a` and `T2b` follow `T2` in the binding order of
[`../adr/ADR-0006-binding-platform-track-order.md`](../adr/ADR-0006-binding-platform-track-order.md);
the ADR that extends that order is
[`../adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../adr/ADR-0011-smart-tv-tracks-and-package-formats.md)
(accepted 2027-01-01).

### 2.2 New requirements

| ID          | Subject                                                                     |
| ----------- | --------------------------------------------------------------------------- |
| `SHELL-121` | The webOS shell is a webOS application on the shared core                   |
| `SHELL-122` | The Tizen shell is a Tizen application on the shared core                   |
| `SHELL-123` | Every television platform ships a signed package in its native format       |
| `SHELL-124` | Every television package is offered for download next to the store channel  |
| `PLAT-124`  | The remote-control input model applies to every television platform         |
| `REL-119`   | Television packages are signed per platform and the signature is verifiable |
| `REL-120`   | Every published package carries a checksum and a version label              |
| `REL-121`   | The installation instructions exist per platform and are proven on a device |

`SHELL-104` (the TV shell), `REL-110` (the TV stores) and `PERF-106` (the
package size budget) are changed: they no longer speak of one television
platform.

### 2.3 New documents

| Document                                                             | Content                                                             |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md) | the runbook of the television tracks: build, sign, publish, version |
| [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md)     | the installation and sideloading instruction per platform           |

### 2.4 What stays untouched

The web shell (`T0`), the Android phone shell (`T1`), the desktop tracks
(`T3a`, `T3b`), iOS/iPadOS (`T4`) and Windows (`T5`) are **not** changed by
this change request. `REQUIREMENTS.md` — the binding product baseline — is
**not** changed: the product behaviour is identical on every television.

---

## 3. Rationale

| Argument                                                                                                                                                           | Reference                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| A smart TV without a package cannot be used by the people who actually have one — a hotel television, a bar television, a television without a store account.      | Owner request; `CORE-002` (no forced account) |
| The AGPL obliges every recipient of the network version to obtain the corresponding source. A native package distributed outside a store needs the same treatment. | `CORE-002a`; `LICENSE.md`                     |
| The shell stays a shell: the rules remain in the shared core, so a television shell cannot fork the game.                                                          | `ADR-0005`; `SHELL-114`                       |
| The spoiler guarantee has to hold on the ten-foot surface as well, and it is cheapest to hold it structurally in the core.                                         | `CORE-005`; `CORE-106`                        |
| The packaging format is a property of the platform, not a product decision. Documenting one format for all televisions would be a false promise.                   | § 1.2 with the vendor sources                 |

---

## 4. Affected requirements

| ID                      | Impact                                                                                                                                    |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `SHELL-104`             | **changed** — the television shell requirement covers the three Android-based platforms; the two new platforms get their own requirements |
| `SHELL-121`             | **new** — the webOS shell                                                                                                                 |
| `SHELL-122`             | **new** — the Tizen shell                                                                                                                 |
| `SHELL-123`             | **new** — a signed package in the native format of every television platform                                                              |
| `SHELL-124`             | **new** — the download channel for the television packages                                                                                |
| `PLAT-103`              | **changed** — the remote-control requirement applies to every television platform                                                         |
| `PLAT-124`              | **new** — the input model of the non-Android televisions                                                                                  |
| `REL-110`               | **changed** — the store requirement per platform, including the platforms without a third-party store route                               |
| `REL-119`               | **new** — the signature of a television package                                                                                           |
| `REL-120`               | **new** — checksum and version label of a published package                                                                               |
| `REL-121`               | **new** — the installation instruction                                                                                                    |
| `PERF-106`              | **changed** — the package size budget per television package format                                                                       |
| `A11Y-107`              | **unchanged** — the pointer-free journey already covers the television                                                                    |
| `CORE-001` … `CORE-012` | **unchanged** — the product baseline is not touched                                                                                       |

---

## 5. Affected architecture

No new dependency between layers is introduced.

```text
core/phomu-core ──► platform/phomu-ffi ──► apps/tv        (Android TV, Google TV, Fire TV → .apk)
                 └► platform/phomu-wasm ─► apps/webos     (LG webOS → .ipk)
                                      └─► apps/tizen      (Samsung Tizen → .tpk)
```

- The Android-based television shell is the **same Kotlin source tree** as the
  Android phone shell with the leanback feature — no second Kotlin project
  (`SHELL-104`).
- The webOS and Tizen shells are **web shells over the WASM bridge**
  (`platform/phomu-wasm`); they reuse the rendering of the web application and
  add the ten-foot layout and the remote-control navigation. They contain no
  rule of the game (`SHELL-114`).
- The dependency direction of
  [`../design/PLATFORM-ARCHITECTURE.md`](../design/PLATFORM-ARCHITECTURE.md)
  § 3 is unchanged: the shells reach the core only through a bridge.

---

## 6. Affected platforms

| Platform                              | Affected?                                                           |
| ------------------------------------- | ------------------------------------------------------------------- |
| Web (`T0`)                            | no                                                                  |
| Android phone and tablet (`T1`)       | no — the source tree is shared with `T2`, the application id is not |
| Android TV, Google TV, Fire TV (`T2`) | yes — the leanback feature, the package, the download channel       |
| LG webOS (`T2a`)                      | yes — new track                                                     |
| Samsung Tizen (`T2b`)                 | yes — new track                                                     |
| macOS, Linux (`T3a`, `T3b`)           | no                                                                  |
| iOS/iPadOS (`T4`)                     | no                                                                  |
| Windows (`T5`)                        | no                                                                  |
| CI                                    | yes — a build matrix row per television package format (`REL-114`)  |
| Deployment of the web shell           | no                                                                  |

---

## 7. Impact on the milestones

| Milestone                    | Impact                                                                                                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P0 — Platform foundation`   | unchanged                                                                                                                                                                                       |
| `P1 — Android`               | unchanged                                                                                                                                                                                       |
| `P2 — Google TV and Fire TV` | **extended** — the milestone gains the download channel, the installation instruction and the two new platform tracks; the order within the milestone is the binding order `T2` → `T2a` → `T2b` |
| `P3` … `P5`                  | unchanged                                                                                                                                                                                       |

No milestone is postponed and no acceptance criterion is removed. The new
scope is added, with its own acceptance criteria, to the milestone that
already carries the television.

---

## 8. Impact on acceptance and tests

| Addition                                              | Form                                                                                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| A package is built for every television platform      | a CI job per package format; the artefact name and the checksum are logged                                                                 |
| The signature is verifiable                           | `apksigner verify` (Android), `tizen security-profiles` / the Tizen Studio verifier (Tizen), the webOS Dev Manager signature check (webOS) |
| The installation works                                | a walkthrough on a real device per platform, recorded in the acceptance document of the track                                              |
| The spoiler guarantee holds on the ten-foot surface   | the remote-only journey test, extended to the two new platforms                                                                            |
| The download area offers every package and the source | a check of the download page against the release record                                                                                    |

Negative tests are required for the hardening that actually executes: the
installation of an **unsigned** package, of a package of the **wrong format**
and of a package with a **broken checksum** must fail with a comprehensible
message (`REL-119`, `REL-120`).

---

## 9. Risks

| Risk                                                                                                                     | Probability | Impact                            | Countermeasure                                                                                                         | Owner   |
| ------------------------------------------------------------------------------------------------------------------------ | ----------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------- |
| The webOS and Tizen tracks cannot be proven on real devices — the team owns no such television                           | high        | the track stays unaccepted        | the reference device per track (`OPEN-05`) is extended to one webOS and one Tizen device before the Alpha of the track | ROLE-02 |
| The download area replaces the store channel and the channel loses the review of the stores                              | medium      | a device with a malicious package | the download area is signed, checksummed and carries the source; the store channel remains the recommended one         | ROLE-07 |
| The APK of the television shell is a second application id with a second version counter and drifts from the phone shell | medium      | two versions of the same product  | one source tree, one generated version from the shared core (`REL-115`)                                                | ROLE-03 |
| The `.tpk` and `.ipk` formats expire (the format of the platform, not of the product)                                    | low         | the track becomes unbuildable     | the formats are declared as a versioned capability of the platform (`OPEN-06`)                                         | ROLE-02 |
| Sideloading instructions become wrong with a firmware update                                                             | high        | the instruction misleads          | the instruction names the menu path per firmware generation and is re-checked at every release (`REL-121`)             | ROLE-08 |

---

## 10. Rollback

The change is documentation-only in this step:

1. Delete [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md)
   and [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md).
2. Remove the requirement blocks `SHELL-121` … `SHELL-124`, `PLAT-124`,
   `REL-119` … `REL-121` and the tracks `T2a`, `T2b` from
   [`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md) and
   the corresponding rows from
   [`../spec/TRACEABILITY.md`](../spec/TRACEABILITY.md).
3. Revert the rows of the release plan, the roadmap and the navigation.

No code, no configuration and no artefact is touched by this change request,
so the rollback touches documents only.

---

## 11. Decision

**Decided on 2027-01-01 by the owner.** The binding decision is
[`../adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../adr/ADR-0011-smart-tv-tracks-and-package-formats.md).

| #   | Question                                                                                                                     | The decision                                                                                                                                                                                                                                             | The consequence in the documents                                                                                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Is the scope of the television track the three Android-based platforms plus webOS and Tizen, or only the Android-based ones? | **All five platforms.** The television programme covers Android TV, Google TV, Fire TV, LG webOS and Samsung Tizen.                                                                                                                                      | Three tracks: `T2`, `T2a`, `T2b` — [`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md) § 0.4, [`../releases/RELEASE-PLAN.md`](../releases/RELEASE-PLAN.md) § 3.1 |
| 2   | May the download area be the **primary** distribution channel of the television packages, or only an additional one?         | **The recommendation is followed: the store stays the primary channel, the download area is the additional one** — and the only channel for webOS and Tizen, which have no third-party store route for consumer televisions.                             | [`../releases/RELEASE-PLAN.md`](../releases/RELEASE-PLAN.md) § 7.8 and `OD-15`; [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md) § 5                            |
| 3   | Which signing identities are used for the television packages?                                                               | **One key per platform** — three keys: the Android-based televisions, webOS, Tizen. The separation between test and release happens at the store level (a separate app id and a separate listing), not through a second key.                             | `REL-119` in [`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md); [`../releases/RELEASE-SMART-TV.md`](../releases/RELEASE-SMART-TV.md) § 4; `ADR-0011` § 6       |
| 4   | Which minimum firmware generation is supported per platform?                                                                 | **The proposal is confirmed:** webOS 6.0 and Tizen 5.0 — the browser engine of the older generations has no WebAssembly, which the WASM bridge needs. The `sdkVersion` of the Android-based televisions remains an open check point of the release plan. | [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md) § 7; [`../releases/RELEASE-PLAN.md`](../releases/RELEASE-PLAN.md) § 7.2a and § 7.2b                                |

**What the decision does not settle.** The owner has not ruled on the exact
position of the two new tracks in the binding order; the proposal of this
change request — directly after `T2`, as `T2a` and `T2b` — is adopted and is
now the binding order in `ADR-0011` § 2. The reference devices of the two new
tracks are still missing (risk of § 9) and are named in the release record of
the tracks.
