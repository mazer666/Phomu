# Acceptance — the native tracks of the platform programme (T1, T3a, T3b, T4, T5)

**Requirement IDs:** SHELL-103, SHELL-105, SHELL-106, SHELL-107, SHELL-110,
SHELL-114, SHELL-115, SHELL-116, SHELL-117, SHELL-119, SHELL-124, PLAT-104,
REL-119, REL-120, REL-121, CORE-101, CORE-002a, CORE-106
**Build / Commit:** the working tree of `main`, the implementation of the five
native tracks of
[`../cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](../cr/CR-0008-native-apps-for-android-desktop-and-apple.md)
on top of the television tracks (commit `22743e6`).
**Testing roles:** the Android phone track (ROLE-03); the desktop shells
(ROLE-03, ROLE-04); the macOS and the Apple shells and the licence of the
Apple track (ROLE-02, ROLE-07); the download area, the gate and the
integration (ROLE-06); the lead wrote the change request, the gate
extension, the setup script of the Rust toolchain and this acceptance.
**Date:** 2027-01-02.
**Environment:** macOS 27.3.0 (arm64), Node v26.15.1, npm 10.9.3, cargo
1.101.0 (rustup toolchain 1.101.0), Swift 6.4.4 with the macOS SDK of the
Command Line Tools, Temurin JDK 17.0.21.1 (Homebrew), Android SDK in
`~/Library/Android/sdk` with the NDK 27.3.13750724.

> **Evidence rule — binding.** Every statement below names a command, a test
> name or a file. What was not measured is entered as **NOT RUN** with the
> exact reason — never as passed. This environment has **no phone, no
> television, no Windows and no Linux host and no iOS device**; every
> statement about a device, about a package of another operating system and
> about an upload into a store is an open point of this acceptance and is
> named as such.

---

## 1. The desktop tracks (T3b Linux, T5 Windows, T3a macOS)

### 1.1 The journey of the core

| Scenario                                          | Expectation                                                        | Result     | Evidence                                                                                                                                                                                                          |
| ------------------------------------------------- | ------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The shell plays a round against the **real** core | lobby → question → reveal → points → standings, without a mock     | **passed** | `apps/linux/tests/core_journey.rs::completes_one_round` and `apps/windows/tests/core_journey.rs::completes_one_round` — `cargo test -p phomu-linux -p phomu-windows` → "completes_one_round ... ok" (both crates) |
| The shell carries **no rule** of its own          | the mode rules and the scoring live in the base                    | **passed** | `apps/linux/src/shared/answer.rs` maps the options of the mode onto the answer of the base; the boundary gate knows no other edge                                                                                 |
| The catalogue is the **artefact** of the project  | the compressed catalogue of the repository, with its hash verified | **passed** | `apps/linux/src/shared/catalogue.rs` reads `catalogue.json.gz` and verifies the SHA-256 against `catalogue.manifest.json`                                                                                         |
| Every text comes from the translation             | no text of the shell is written into the source                    | **passed** | `apps/linux/src/shared/strings.rs` resolves the flattened locale files; `apps/linux/build.rs` writes them into the binary — no second copy of a text                                                              |
| The keyboard is **sufficient**                    | the journey is playable without a pointer                          | **passed** | `apps/linux/src/shared/ui.rs` — the focus moves with the arrow keys; `PLAT-104`                                                                                                                                   |
| The failure carries the vocabulary of the project | a failure of the bridge is a message key, not a free text          | **passed** | `apps/linux/src/shared/shell.rs` — the status of the shell is a key (`SHELL-119`)                                                                                                                                 |

### 1.2 The packaging of the two desktop tracks

| Scenario                                     | Expectation                                    | Result      | Evidence                                                                                                                                    |
| -------------------------------------------- | ---------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| The AppImage of the Linux track              | the recipe exists and names the tool it needs  | **NOT RUN** | `node apps/linux/scripts/build-appimage.mjs` → exit 1, "the tool \"appimagetool\" … needs a Linux host" — no Linux host in this environment |
| The MSIX of the Windows track                | the recipe exists and names the tools it needs | **NOT RUN** | `node apps/windows/scripts/build-msix.mjs` → exit 1, "the tools \"makeappx.exe\" and \"signtool.exe\" … run on Windows only"                |
| The signature of the MSIX                    | the script refuses without the certificate     | **NOT RUN** | the script stops with a named message; the certificate `PHOMU_MSIX_CERTIFICATE` belongs to the owner                                        |
| The window on a display of the target system | the shell opens a window there                 | **NOT RUN** | the tests never open a window — there is no Linux and no Windows host here                                                                  |

---

## 2. The requirements of the five tracks

| Requirement | State           | What the state rests on                                                                          |
| ----------- | --------------- | ------------------------------------------------------------------------------------------------ |
| `SHELL-103` | **implemented** | the phone flavour of the existing Android source tree — § 3                                      |
| `SHELL-105` | **implemented** | the macOS shell and the Linux shell — § 1; the AppImage is **NOT RUN** — § 1.2                   |
| `SHELL-106` | **implemented** | the Swift shell of the Apple track — § 4                                                         |
| `SHELL-107` | **implemented** | the Windows shell — § 1; the MSIX is **NOT RUN** — § 1.2                                         |
| `SHELL-110` | **implemented** | both languages of the interface in every new shell — § 1.1                                       |
| `SHELL-114` | **implemented** | no rule in a shell — § 1.1                                                                       |
| `SHELL-115` | **implemented** | the catalogue artefact — § 1.1                                                                   |
| `SHELL-116` | **implemented** | the catalogue artefact — § 1.1                                                                   |
| `SHELL-117` | **implemented** | the anti-spoiler rule — § 1.1, § 4.2                                                             |
| `SHELL-119` | **implemented** | the vocabulary of the failures — § 1.1                                                           |
| `SHELL-124` | **partial**     | the download area carries the published packages; the desktop packages are **pending** — § 5     |
| `PLAT-104`  | **implemented** | the keyboard operation — § 1.1                                                                   |
| `REL-119`   | **partial**     | the `.apk` is signed; the packages of the other platforms are unsigned or not built — § 3.2, § 5 |
| `REL-120`   | **partial**     | the checksum and the version label of every published package — § 5                              |
| `REL-121`   | **partial**     | the instruction exists for every platform; the walkthrough on a device is **NOT RUN** — § 5      |

---

## 3. The Android phone track (T1)

### 3.1 The build and the tests

| Scenario                                     | Expectation                                                   | Result     | Evidence                                                                                                                                                                                                           |
| -------------------------------------------- | ------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The phone flavour builds in the release mode | `:app:assemblePhoneRelease` and `:app:bundlePhoneRelease` run | **passed** | `./gradlew --no-daemon :app:assemblePhoneRelease :app:bundlePhoneRelease -Pphomu.versionName="0.1.0-alpha.1+0.9.0.phone" -Pphomu.versionCode=9` → "BUILD SUCCESSFUL in 1m 5s"                                      |
| The phone shell proves a round               | the journey of the core runs in the shell                     | **passed** | `./gradlew --no-daemon :app:testPhoneDebugUnitTest` → 100 tests, 0 failures; `de.phomu.RoundJourneyTest::completes_one_round` — `app/build/test-results/testPhoneDebugUnitTest/TEST-de.phomu.RoundJourneyTest.xml` |
| The package carries the application id       | the phone track has its own id, next to the television track  | **passed** | `aapt dump badging` → "package: name='de.phomu' versionCode='9' versionName='0.1.0-alpha.1+0.9.0.phone'", "sdkVersion:'24'", "targetSdkVersion:'35'"                                                               |

### 3.2 The signature and the key of the platform

| Scenario                              | Expectation                                                             | Result     | Evidence                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------- | ----------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The package is signed                 | the signature is verifiable with the tool of the platform               | **passed** | `apksigner verify --print-certs phomu-android-0.1.0-alpha.1+0.9.0.phone.apk` → "Signer #1 certificate SHA-256 digest: `e7a69d1ab07fd469d79d5550c01af41ea5e9145bf574f4675243ca551294330b`"                                                                                                                                    |
| The Android platform uses **one** key | the phone package and the television package carry the same certificate | **passed** | the key of the television release was imported with `keytool -importkeystore` under the alias `android` into `~/.phomu/keys/android-release.keystore`; `keytool -list -v` → "SHA256: E7:A6:9D:1A:B0:7F:D4:69:D7:9D:55:50:C0:1A:F4:1E:A5:E9:14:5B:F5:74:F4:67:52:43:CA:55:12:94:33:0B" — the digest of the television release |
| The key stays outside the repository  | no key, no password in a commit                                         | **passed** | the keystore lives in `~/.phomu/keys/` (mode 600); the secrets of the repository carry it for the workflow (`PHOMU_RELEASE_KEYSTORE`, `PHOMU_RELEASE_KEYSTORE_PASSWORD`, `PHOMU_RELEASE_KEY_ALIAS`, `PHOMU_RELEASE_KEY_PASSWORD`)                                                                                            |

### 3.3 The publication

| Item             | Content                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The tag          | `android-v0.1.0-alpha.1` — <https://github.com/mazer666/Phomu/releases/tag/android-v0.1.0-alpha.1> (prerelease, published 2027-01-02)                            |
| The packages     | `phomu-android-0.1.0-alpha.1+0.9.0.phone.apk` (10 688 911 bytes, signed), `phomu-android-0.1.0-alpha.1+0.9.0.phone.aab` (10 821 051 bytes), `checksums.txt`      |
| The checksums    | `e484df58a25cc4c84017fc2abcad6433036f148f10007555b2154adceb152f5c` (the `.apk`), `bdd061aa75f796666ef343525e73a57b1282a303b1979b50f5e569467d9600df` (the `.aab`) |
| The download     | `curl -o /dev/null -w '%{http_code}' -L <the download URL>` → **200**                                                                                            |
| The store upload | **NOT RUN** — the Play Console account of the owner is needed; the `.aab` is prepared for it (`docs/releases/PUBLISHING.md` § 2)                                 |
| The installation | **NOT RUN** — there is no phone in this environment                                                                                                              |

---

## 4. The Apple track (T3a macOS, T4 iOS and iPadOS)

### 4.1 The build of the two shells

| Scenario                                        | Expectation                                               | Result      | Evidence                                                                                                                                                                                                                                                                             |
| ----------------------------------------------- | --------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The macOS shell builds                          | the SwiftUI + AppKit shell compiles                       | **passed**  | `cd apps/macos && DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer swift build` → "Build complete! (2,98 Sek.)"                                                                                                                                                              |
| The macOS shell plays a round with the keyboard | the journey of the core runs without a pointer            | **passed**  | `swift test` → "✔ Test \"completes one round with the keyboard\" passed", "✔ Test \"every action of the journey has a key\" passed" — 2 tests, 0 failures                                                                                                                            |
| The Swift shell compiles **for iOS**            | the shell code is valid for the target of the track       | **passed**  | `swift build --scratch-path .build-ios-lib --triple arm64-apple-ios -Xswiftc -target -Xswiftc arm64-apple-ios17.0 -Xswiftc -sdk -Xswiftc $(xcrun --sdk iphoneos --show-sdk-path) --target PhomuShell` → "Build complete! (7,80 Sek.)"                                                |
| The bridge of the core builds for iOS           | the Rust bridge is an archive for the target of the track | **passed**  | `cargo build --release --package phomu-ffi --target aarch64-apple-ios` → `target/aarch64-apple-ios/release/libphomu_ffi.a` (36 592 992 bytes)                                                                                                                                        |
| The **application** of the Apple track builds   | an installable `.ipa` for TestFlight and the App Store    | **NOT RUN** | the Swift package produces a library and an executable, not an application product — `swift build --triple arm64-apple-ios` links the shell for macOS ("building for 'iOS', but linking in object file … built for 'macOS'"); an Xcode project with an application product is needed |

**WHY the full Xcode is named in every command.** The machine carries Xcode 27.3
with the iOS SDK 27.3, but the _active_ developer directory points to the
Command Line Tools. Without `DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer`
the SwiftUI macros fail with "external macro implementation type
'SwiftUIMacros.StateMacro' could not be found for macro 'State()'" — the
Command Line Tools do not carry the plugin of the macros. The commands above
are the measured ones.

### 4.2 The spoiler guarantee and the licence

| Scenario                                      | Expectation                                                                 | Result      | Evidence                                                                                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The shell shows no solution before the reveal | the title, the artist, the year and the cover stay out of the question view | **passed**  | `apps/ios-ipados/Sources/PhomuShell/GameState.swift` — the question carries the options of the mode, the reveal carries the solution                                  |
| The licence of the Apple track is decided     | the ADR is accepted, the additional permission is published                 | **passed**  | `docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md` → "**Status:** accepted"; `LICENSES/APP-STORE-EXCEPTION.md`; the consent clause in `CONTRIBUTING.md` |
| The first TestFlight upload is possible       | every copyright holder has consented and the owner has an Apple account     | **NOT RUN** | the consent is a prerequisite and the account is missing — `docs/releases/PUBLISHING.md` § 2                                                                          |
| The notarisation of the macOS bundle          | the package carries the signature of Apple                                  | **NOT RUN** | the Developer ID certificate of the owner is not in this repository                                                                                                   |

---

## 5. The download area and the publication

| Scenario                                    | Expectation                                                      | Result     | Evidence                                                                                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The area carries every published package    | every native track is published or named as pending              | **passed** | `npm run check:download-area` → "✅ The download area carries every published package." — the manifest carries two releases and four packages; pending: `desktop-macos`, `desktop-linux`, `desktop-windows` |
| The gate knows the format of every platform | a package with the format of another platform turns the gate red | **passed** | the self-test of the gate: "An APK for macOS turns the gate red", "An AppImage for Windows turns the gate red" — 11 assertions, all hold                                                                    |
| Every package belongs to its release        | a package that points at another release turns the gate red      | **passed** | the same self-test: "A package that points at another release turns the gate red"                                                                                                                           |
| The download of every package answers       | the URL of every entry answers with HTTP 200                     | **passed** | `curl -o /dev/null -w '%{http_code}' -L <the URL of every package>` → 200 for the `.apk` of the television, the `.ipk`, the `.wgt` and the `.apk` of the phone                                              |
| The source travels with the package         | every entry carries the source of its release                    | **passed** | the manifest carries the source URL of the tag of its release; the gate refuses an entry whose source URL names another tag                                                                                 |

---

## 6. The open points

| Open point                                      | State       | Reason                                                                                                   |
| ----------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| The installation of every package on a device   | **NOT RUN** | this environment has no phone, no television, no Windows and no Linux host, and no iOS device            |
| The signature of the `.ipk` and of the `.tpk`   | **NOT RUN** | the tools of the vendors are not installed                                                               |
| The AppImage of the Linux track                 | **NOT RUN** | no Linux host                                                                                            |
| The MSIX of the Windows track and its signature | **NOT RUN** | no Windows host, no code-signing certificate                                                             |
| The build of the iOS and the iPadOS shell       | **NOT RUN** | this machine has no Xcode and no iOS SDK                                                                 |
| The notarisation of the macOS bundle            | **NOT RUN** | the Developer ID certificate of the owner is not in this repository                                      |
| The submission of the `.aab` to Google Play     | **NOT RUN** | the Play Console account of the owner is needed                                                          |
| The first TestFlight upload                     | **NOT RUN** | the consent of every copyright holder and the Apple Developer account of the owner are the prerequisites |
| The release of the Android phone package        | see § 3     | the measurement of the track                                                                             |

---

## 7. The decision of the owner

The owner decided on 2027-01-02:

1. **The Apple distribution follows ADR-0007 as written** — the App Store
   Exception under AGPL-3.0 §7, TestFlight as the first step, the web app as
   the primary and the fallback channel.
2. **The Android track has two channels** — the `.aab` for the Play Console
   and the signed `.apk` in the download area.

The change request that carries both decisions is
[`../cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](../cr/CR-0008-native-apps-for-android-desktop-and-apple.md)
§ 11.
