# Changelog

All notable changes to Phomu are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
and the versioning follows [Semantic Versioning](https://semver.org/lang/de/).

The version numbers from before the reform cannot be reconstructed — until the
reform the history of the repository consisted of a single, combined commit.
The state before the reform is preserved in `specifications/archive/` as a
document state, not as a version history.

---

## [Unreleased]

### Added — The smart TV tracks: native shells with downloadable packages

- The television programme now names **five platforms**: Android TV, Google TV,
  Fire TV, LG webOS and Samsung Tizen. The binding specification splits the
  television track into three: `T2` (the Android-based televisions), `T2a`
  (LG webOS) and `T2b` (Samsung Tizen).
  (`docs/spec/REQUIREMENTS-PLATFORM.md` § 0.4, § 3)
- Eight new platform requirements: `SHELL-121` … `SHELL-124`, `PLAT-124`,
  `REL-119` … `REL-121` — the webOS shell, the Tizen shell, a signed package
  per platform in the format the platform accepts, the download area, the
  input model per platform, the signature, the checksum and the installation
  instruction. The count of the platform requirements rises from 115 to 123.
  (`docs/spec/REQUIREMENTS-PLATFORM.md` § 3, § 5)
- The release plan gains the build and signing profile of the two new tracks
  and a new section on the **download area** — the second distribution channel
  of every native track, carrying the artifact, its SHA-256 checksum, its
  version label, the source and the installation instruction.
  (`docs/releases/RELEASE-PLAN.md` § 7.2a, § 7.2b, § 7.8)
- A new runbook of the television tracks: the build of the three packages, the
  signing profile, the order of the publication and the checklist before a
  television release. (`docs/releases/RELEASE-SMART-TV.md`)
- A new installation and sideloading instruction per platform — Android TV,
  Google TV and Fire TV over ADB and over the browser of the television, LG
  webOS over the developer mode, Samsung Tizen over the Tizen Studio — with
  the verification of the download, the update, the removal and the error
  cases. (`docs/guides/INSTALL-SMART-TV.md`)
- The change request that carries the decision points of the owner: the scope
  of the television track, the role of the download area, the signing identity
  per platform and the minimum firmware generation.
  (`docs/cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`)
- The roadmap milestone `P2` is renamed and extended; the machine-readable
  project state carries the two new tracks and the download area.
  (`ROADMAP.md`, `project/project.yaml`)

### Added — The television tracks: three shells, three packages, a download area

- **The television tracks exist.** `T2` (Android TV, Google TV, Fire TV) is a
  new flavour of the Android shell — one source tree, a second application id,
  the leanback declaration, a generated banner of 320×180 and a ten-foot
  presentation with a larger type and a visible focus border.
  (`apps/android/app/src/tv/`, `apps/android/app/src/main/kotlin/de/phomu/ui/theme/TelevisionFocus.kt`)
- **`T2a` (LG webOS) and `T2b` (Samsung Tizen)** share one ten-foot web shell
  (`apps/tenfoot/`) that drives the game through the WebAssembly bridge. The
  packages are an `.ipk` and a `.wgt`; both are built without a network and
  without an account. (`apps/webos/`, `apps/tizen/`)
- The shell is shipped in **two bundles**: a module and a classic script. The
  browser engines of the older televisions do not know an `import` statement,
  and the package has to run on exactly the oldest televisions the track
  claims to support. (`apps/tenfoot/build.mjs`)
- **The download area** exists: the manifest of the published packages, the
  page `/downloads` in both languages, the gate that checks the manifest
  (with its negative self-test) and the release workflow that publishes the
  packages with their checksums and their source.
  (`public/downloads/releases.json`, `src/app/downloads/`,
  `scripts/check-download-area.mjs`, `.github/workflows/release-tv.yml`)
- The **installation instruction** per platform — ADB and the browser of the
  television, the developer mode of webOS, the Tizen Studio — with the
  verification of the download, the update, the removal and the error cases.
  (`docs/guides/INSTALL-SMART-TV.md`)
- The Java version of the Android build is **17** — the Java 27 of a current
  machine breaks the build of the Android plugin with a message that names
  only the version number. (`docs/releases/PUBLISHING.md` § 3.2)

### Added — The five native tracks of the platform programme

The owner activated the four tracks that were still plans on 2027-01-02
([`docs/cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](docs/cr/CR-0008-native-apps-for-android-desktop-and-apple.md)):
the **Android phone and tablet**, **macOS**, **Linux**, **Windows** and
**iOS/iPadOS**.

- **The Android phone track** is published: the release
  `android-v0.1.0-alpha.1` carries the signed `.apk` (10 688 911 bytes,
  application id `de.phomu`) and the `.aab` for the Play Console with their
  checksums. The signature is the certificate of the **same key** as the
  television package — one key for the Android platform, so that both
  applications of the platform can be updated later.
- **The desktop shells** (`apps/linux`, `apps/windows`) are new Rust crates
  over the shared Rust core with egui: the journey of the core is proven in
  their tests (`completes_one_round`), the keyboard is sufficient, and the
  catalogue is the artefact of the repository. The AppImage and the MSIX are
  built on their own operating systems — **NOT RUN** here.
- **The Apple shells** (`apps/macos`, `apps/ios-ipados`) are new Swift
  packages over the UniFFI bridge: the macOS shell builds and plays a round
  with the keyboard alone, the shell compiles for the iOS target. The
  application bundle for TestFlight needs an Xcode project — **NOT RUN** here.
- **The Apple licence is decided**: ADR-0007 is accepted, and the project
  grants exactly one additional permission under AGPL-3.0 §7 — the _Phomu App
  Store Exception_ in `LICENSES/APP-STORE-EXCEPTION.md`. TestFlight is the
  first distribution step.
- The **download area** carries the native tracks now: the manifest holds
  several releases, every package names the release it belongs to, and the
  gate refuses a package whose format or whose release does not fit.
- The **installation instruction** exists per platform:
  [`docs/guides/INSTALL-APPS.md`](docs/guides/INSTALL-APPS.md).

### Fixed — The CI of the Rust jobs

The Rust jobs of the CI used the cargo of the package manager, which knows
neither the WebAssembly target nor the Android targets; the step
`cargo clippy --target wasm32-unknown-unknown` failed with "can't find crate
for `core`". The nine places of the workflows that install a toolchain now
call one script, which puts the pinned rustup installation in front of the
PATH and installs the toolchain of `rust-toolchain.toml` with its components
and its targets.

### Documentation — The project describes what it publishes

- The **README** names the television apps: the five platforms with their
  package format, the published prerelease with its three artefacts and their
  sizes, the download area and the installation instruction — and names what is
  still open (the walkthrough on a television, the signatures of the two web
  packages). The catalogue is corrected to 1,616 songs (`npm run validate-catalog`).
- The **release record of the television tracks** exists: the runbook
  `docs/releases/RELEASE-SMART-TV.md` § 8 carries the published prerelease with
  the tag, the commit, the packages, the checksums, the signature — and the
  items that were not measured as open.
- The **roadmap** names the release decision of `P2`: released as a prerelease,
  with the three open points named.
- The **project description** of the repository on GitHub names the native
  television apps, the homepage points to the deployed site
  (`https://phomu.pages.dev`) and the topics carry the television platforms.
- The **machine-readable project state** describes the television apps and the
  hosting on Cloudflare Pages.

### Published — The first television prerelease

- The release **`tv-v0.1.0-alpha.1`** is public since 2027-01-02 as a
  prerelease: <https://github.com/mazer666/Phomu/releases/tag/tv-v0.1.0-alpha.1>.
  It carries the signed `.apk` of the Android-based televisions
  (10 672 573 bytes, certificate SHA-256
  `e7a69d1ab07fd469d79d5550c01af41ea5e9145bf574f4675243ca551294330b`), the
  `.ipk` of webOS (1 161 550 bytes) and the `.wgt` of Tizen (1 162 924 bytes),
  each with its checksum in `checksums.txt`.
- The **download area** names the published release: the manifest
  `public/downloads/releases.json` carries the three packages with their size,
  their SHA-256 checksum, their version label, their source URL, their
  signature and their installation instruction. All three download URLs answer
  with HTTP 200.
- The gate of the download area accepts the raw and the percent-encoded
  spelling of the `+` in the version code of the Android package — both
  address the same file on the release server.
- **Open:** the walkthrough on a real television, the signatures of the two web
  packages (no webOS SDK, no Tizen Studio) and the submission to Google Play.
  (`docs/acceptance/T2-TV-ALPHA-ACCEPTANCE.md` § 5)
- The **release key** is in the secrets of the repository
  (`PHOMU_RELEASE_KEYSTORE`, `PHOMU_RELEASE_KEYSTORE_PASSWORD`,
  `PHOMU_RELEASE_KEY_ALIAS`, `PHOMU_RELEASE_KEY_PASSWORD`) since 2027-01-02,
  so that the release workflow signs every later version with the same
  signature — an update of the installed application stays possible. The key
  itself is not in the repository. (`docs/releases/PUBLISHING.md` § 2)

### Fixed — The build of the WebAssembly module finds its compiler

- `scripts/build-wasm.mjs` resolves the cargo that carries the WebAssembly
  target and puts **its** directory in front of the PATH of the build. A
  machine with two Rust installations — a package manager build and a rustup
  build — compiled the module with the `rustc` of the other installation and
  failed with "can't find crate for `core`". The build now names the cargo it
  uses, and the error names the two commands that fix the machine.
- The Rust toolchain is **pinned** (`rust-toolchain.toml`, version 1.101.0
  with the target `wasm32-unknown-unknown`). The module of the repository is
  tracked, and with a moving "stable" it changed on every update of the
  compiler. Two consecutive builds now produce the identical checksum
  (`5ac09a9db101038f1e9ea05ec25b6ab9081867a20b498ccb63359f73bfec7c17`).
- The tracked module was rebuilt with the pinned toolchain and therefore
  differs from the previous one (692 744 bytes instead of 714 339) — the
  source of the module did not change, the compiler did.

### Decided — The smart TV programme: all five platforms, one key per platform

- The owner accepted the change request on 2027-01-01: the television
  programme covers **all five platforms** — Android TV, Google TV, Fire TV, LG
  webOS and Samsung Tizen.
- The **store stays the primary channel**, the download area is the additional
  one and the only one for webOS and Tizen.
- **One signing key per platform** — three keys. The separation between test
  and release happens at the store level, not through a second key.
- The minimum generations are confirmed: **webOS 6.0** and **Tizen 5.0** —
  the browser engine of the older generations has no WebAssembly, which the
  WASM bridge needs.
- The binding decision is the new ADR that extends the track order of
  `ADR-0006`.
  (`docs/adr/ADR-0011-smart-tv-tracks-and-package-formats.md`)

### Changed — The format of a television package follows the operating system

- webOS and Tizen accept **no APK**: webOS receives an `.ipk`, a Samsung
  television receives a Tizen web application (`.tpk` / `.wgt`). The Android-based
  televisions receive an `.apk`. The fact table with the sources is in the
  change request. (`docs/cr/CR-0006-smart-tv-shells-and-downloadable-packages.md` § 1.2)

### Fixed — The player of Amazon Music Unlimited finds the track

- The frame of the provider `amazon-music-premium` points at the widget of
  Amazon Music: `https://music.amazon.com/embed/{asin}/?marketplaceId=A1PA6795UKMFR9&musicTerritory=DE`.
  The path `/embed/track/{asin}` answers with HTTP 404 and left an empty frame
  in the game — measured on 2027-01-01 with `curl -o /dev/null -w "%{http_code}"`
  (404 for the old path, 200 for the new one).
  (`src/components/game/music/ProviderPlayers.tsx`:159)
- The unit test of the provider players checks the path of the frame and the
  negative part — the path `/embed/track/` must not appear in it.
  (`src/components/game/music/ProviderPlayers.test.tsx`:100-127)

### Fixed — The Android shell builds on the host of the runner

- The Gradle build no longer writes the prebuilt directory of the NDK down as
  `linux-x86_64`. The task `CargoLibraryTask` resolves the directory of the
  host instead (`darwin-x86_64` on macOS, `linux-x86_64` on Linux,
  `windows-x86_64` on Windows) and looks it up below
  `toolchains/llvm/prebuilt/`; the directory of the host comes first, because
  the compiler wrapper of a foreign host does not run. The other directories are
  the fallback for a host tag that the build does not know yet.
  (`apps/android/app/build.gradle.kts`)
- `apps/android/scripts/generate-bindings.sh` resolves the same directory the
  same way and reports the NDK it used.
- WHY: the job `android` of the pipeline runs on a self-hosted runner and
  failed there with `the NDK compiler wrapper
…/toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android24-clang
does not exist` — the runner is a macOS machine, and the NDK ships the
  toolchain of the host only.
- The change request `docs/cr/CR-0004-format-check-blocks-the-local-run.md`
  names the branch `main` and the commit `a688ef6` instead of the local-only
  worktree branch, because the gate `check:doc-refs` verifies that every
  branch and commit a living document names exists in git.

### Fixed — The 16 KB alignment check reads the libraries on macOS

- The reader of `llvm-objdump` cuts the exponent out of the alignment with
  `sub(/^2\*\*/, "", exponent)` instead of `split(tok, parts, "**")`. The
  `split` compiles the string `**` as a regular expression, and the awk of
  macOS (BWK awk) rejects a regular expression that starts with `*` with
  `illegal primary in regular expression`. On Linux the check never reached
  this line — `readelf` of the binutils is in the PATH there and takes the
  other reader.
- WHY: the runner of the project is a macOS machine. There `readelf` is not
  in the PATH, so the check falls back to the `llvm-objdump` of the NDK and
  reached the broken line: every library was reported as `no LOAD segments
found` and the job failed although every library was aligned to 16384 bytes.
- The script has a self-test now (`apps/android/scripts/check-16kb-alignment.sh
--self-test`, 5 assertions): it feeds the program headers of a library
  with an alignment of 16 KB and of 4 KB through both readers and proves
  that the first passes and the second fails. The self-test runs in the job
  `android` of the pipeline before the check itself.

### Changed — The dead translations of the placebo settings go away

- The translations of the placebo controls of `GAP-019` / `GAP-020` are removed
  from `src/i18n/locales/de.json` and `en.json`: the override governance, the
  hint release policy and the AI queue strategy with their labels and options
  (`settings.governance.overrideLabel`, `hintPolicyLabel`, `aiStrategyLabel`,
  `optionHost`, `optionCoHost`, `optionMajority`, `optionAutoPublish`,
  `optionManualReview`, `optionQueueRetry`, `optionFailFast`), the description
  of the governance section (`settings.sections.governanceDescription`) and the
  governance label of the reveal power menu (`game.reveal.governance`,
  `governanceHost`, `governanceCoHost`, `governanceMajority`). Both languages
  carry `1334` keys and stay parallel.
- The negative tests that pinned the removal of the placebo controls no longer
  read the deleted keys — they assert the structure instead (the governance
  page offers no form control besides the strict-mode toggle, the open power
  menu carries exactly the two round-verdict actions, the settings card
  describes only the strict mode). `src/i18n/locales.test.ts` pins that the
  removed keys stay removed and that both languages carry the same keys.

### Fixed — The cover payload of one round is inside its budget (GAP-015, CR-0005 D5)

- The `89` cover images that were above `150 KB` (`153,600 B`) were re-encoded in place:
  the same file names, the same `.jpg` extension, JPEG at quality 60–92 (mozjpeg, 4:4:4
  chroma), the large images downscaled with a Lanczos-3 kernel where the quality alone did
  not fit the budget. `0` of the `1,650` covers are now above `150 KB`, the largest one is
  `149.91 KiB` (`153,503 B`) — **PASS**. The quality of the re-encoding was measured
  against the originals with a PSNR comparison over all `89` files: minimum `38.15 dB`,
  median `47.39 dB`, mean `46.81 dB`.
- The `supportedModes` / `lyrics` invariant of `GAP-015` holds for all `1,616` songs
  (`1,554` songs with lyrics, `1,554` with the mode `lyrics`, `0` mismatches); the
  requirement row is updated to **Closed** and the invariant is gated by
  `validateOptionalSongMetadata` (`src/utils/validate-song-metadata.ts:169-181`).
- `docs/BEST_IN_CLASS.md` §3, `docs/remediation/STATUS.md` item 2.7 and
  `docs/cr/CR-0005-owner-decisions-scope-cleanup.md` D5 carry the new measurement. The
  move of the covers out of the repository stays open.

### Documentation — Six owner decisions on the open gaps (CR-0005)

- The owner decided six points and recorded them in
  [`docs/cr/CR-0005-owner-decisions-scope-cleanup.md`](docs/cr/CR-0005-owner-decisions-scope-cleanup.md).
  The code that carries the decisions follows in its own commits.
- The anti-spoiler rule of `LLM.md` is sharpened: before the answers are locked, no
  title, no artist and no album cover may be **visible**, the elements that carry them
  are **inert**, and they become reachable only after an explicit user action
  (`SwipeToShow`). The clause "in the DOM or in the state" goes away (`GAP-027`, W-34).
- The round has four phases — `drawing`, `question`, `reveal`, `scoring` — and the
  phase `locked-in` goes away (`GAP-010`).
- The placebo switch `onlyQRCompatible` and the constants that are read nowhere go
  away; the limits of the rounds match the lobby (`MIN_ROUNDS_TO_PLAY = 5`,
  `MAX_ROUNDS_TO_PLAY = 500`) (`GAP-014`, `GAP-017`, `GAP-022`, `GAP-026`).
- The base carries the limits of the rounds as well
  (`core/phomu-config/src/session.rs:57`, `:69`), and the projection of the
  Android shell follows them
  (`apps/android/scripts/generate-config-projection.mjs`).
- The soft fallback of the mode filter is documented as the intended behaviour, and
  the unused `coverLink` branch of the Cover Confusion variant is **Later**
  (`GAP-025`, `GAP-011`).
- The export budget is split: the shell of the app without the media stays at or
  below `20 MiB` (measured `4.69 MiB`), the payload of one round at or below `150 KB`
  per image (`docs/BEST_IN_CLASS.md` §3, `docs/remediation/STATUS.md` item 2.7).
- The switches that promise nothing leave the interface, while their internal types
  stay as **Later** (`GAP-019`, `GAP-020`, `GAP-024`).

### Changed — The bundle size is measured again

- The bundle size of the production build was measured again after the changes
  around ABI 1.6.0: `jsUnpacked` `1.47 MiB` (`1,545,431 B`, `36` chunks), `jsGzipped`
  `436.71 KiB` (`447,189 B`), `largestChunk` `223.95 KiB` (`229,321 B`, gzip `72,101 B`),
  `exportTotal` `142.73 MiB` (`149,664,363 B`, `1,814` files).
- The three JavaScript budgets still pass; `exportTotal` still exceeds its budget
  because of the static cover images. The headroom of `jsUnpacked` is down to `27,433 B`.
- `docs/BEST_IN_CLASS.md` §3 now carries these values and names the command and the
  commit that produced them.

### Testing — The E2E suite survives a stale cache of the bundler

- The development server of the Playwright suite starts with an empty
  persistent cache of Turbopack. A cache that was written by another state
  of the repository can hold a task that no longer exists; the bundler then
  panics ("task is missing in memory or persistent storage") and aborts the
  server, and the tests fail with a timeout and a refused connection.
- The anti-spoiler spec warms the routes it walks through up (`/browse`,
  `/game`, `/lobby`), like the projector spec does, so the cold compilation
  of a route does not eat the budget of a test.
- The helper that opens the game addresses the product through the baseURL
  of Playwright and fails loudly when there is none, instead of falling
  back to a hard-coded port.

### Security — Untrusted input of the browser

- A scanned QR code is refused when it carries no usable intent: an empty
  player name (`@`), a URL whose scheme is not `https:` or `phomu:`
  (`javascript:`, `data:`, `file:`, `http:`) and a payload longer than 512
  characters. The limits live in `src/config/security-limits.ts`.
- The link to Amazon Music is only rendered as a link when it is an HTTPS
  link, and it opens in a new tab without a reference back to the page
  (`rel="noopener noreferrer"`).

### Accessibility — Focus of the dialogs of the game

- The scoreboard and the in-game settings close on the Escape key, put the
  focus on their close button when they open, and restore the focus on the
  element that opened them when they close.
- The progress bar of the scoreboard no longer breaks when the win condition
  is zero.

### Security — The YouTube link of the catalogue is checked by its host

- Accept a YouTube value only as an HTTP or HTTPS URL whose host is one of
  `youtube.com`, `www.youtube.com`, `m.youtube.com` or `youtu.be` and whose
  path carries the video. A value that only mentions YouTube — such as
  `javascript:alert(1)//youtube.com/watch?v=123` or
  `http://evil.example/?youtube.com/watch?v=x` — is refused.

### Security — The provider link of the music dialog is only rendered as an HTTPS link

- The link to the provider reached the dialog unchecked, so a link of the
  catalogue with the scheme `javascript:`, `data:` or `http:` would run in the
  page of the game as soon as somebody clicked it. The guard of the media
  links (`isSafeExternalLink`) now decides: the link is not rendered at all
  when it is not an absolute HTTPS link.
- The negative test proves the attack: `javascript:`, `data:`, `http:` and a
  relative link of the catalogue produce no anchor in the DOM
  (`src/components/game/music/MusicPlayerDialog.test.tsx`). Requirement:
  SEC-005.

### Added — The anti-spoiler promise is checked in the browser

- `e2e/anti-spoiler.spec.ts` plays a round in the browser and proves that the
  question phase names neither the title, nor the artist, nor the year of the
  song — neither in the visible text, nor in an accessible name, nor in the
  state of the shell that survives a reload — and that the reveal names the
  song of the round.
- The comparison folds the case on both sides: the reveal sets the
  attribution of the song in capitals, and the browser applies the
  `text-transform` to the `innerText` of the page. A leak that is set in
  capitals is a leak.

### Fixed — The draw waits for the session of the core

- The promise of the session of the core is no longer dropped between two runs
  of the effect: a draw that reached the base before the session existed was
  refused ("no game is running"), the message of the failure disappeared again
  when the session finally opened, and the round stood in the drawing phase
  without a visible reason (`src/hooks/useCoreSession.ts`).
- The helper of the E2E clicks the button of the drawing phase again when the
  click was lost: the button moves into the bar of the actions while the layout
  of the page settles, and a click that lands in that very moment reaches a node
  that is already gone (`e2e/support/game.ts`). The game itself is not changed
  by this.

### Fixed — The failure of the session does not block the game any longer

- A session of the core that could not be opened no longer locks the round:
  the commands of the round run again, a step that works clears the message of
  the failure, and a step that fails names the cause — the game could not be
  started — instead of the symptom of the draw that the missing session
  caused (`src/hooks/useCoreSession.ts`).

### Fixed — The projector spec measures the session it claims to measure

- The seed of `e2e/error-states.spec.ts` read the marker of the seed from the
  scope of the test file, but the script of the initialisation runs in the
  browser and cannot see it: the reference threw a `ReferenceError`, the seed
  never ran, and the quick game of the library started with the single default
  player. The scoreboard of the projector therefore showed one player instead
  of the three of the party. The marker now travels with the argument of the
  script.
- The spec now proves the session it reads: before the projector opens, the
  saved session must carry the three players with their points and a running
  round.

### Added — The web shell persists a session

- Export `phomu_session_to_state` and `phomu_session_from_state` in the
  WebAssembly bridge. The state crosses as JSON in the same format as the
  UniFFI bridge, is bounded at 256 KiB and refuses unknown fields.
- Export `phomu_session_submit` in the UniFFI bridge as the name of the
  declaration `platform/bridge-surface.json`; `phomu_session_answer` keeps
  working unchanged.
- The web shell restores its session after a reload of the page: the state of
  the base — the scores, the state of the generator, the years of the timeline
  and the seed of the game — is written into the storage of the browser after
  every command of the round and read back when the game starts again
  (`src/core/session-bridge.ts`, `src/core/session-persistence.ts`,
  `src/core/session-storage.ts`, `src/core/session-service.ts`). A state that
  the base refuses does not stop the player: the game starts fresh and the
  broken state is removed.
- The base decides what is persisted: the question of the running round never
  reaches the storage of the shell. The played songs are therefore not part of
  the state — the base keeps them in the session and does not offer them for
  the persistence.
- Export `phomu_session_context` in the WebAssembly bridge. The module
  exported 27 of the 28 declared session operations and could not answer the
  question of the timeline on its own.
- Raise the ABI version to 1.6.0: the exported surface of the bridges grew
  (`docs/adr/ADR-0008-abi-version-and-the-exported-surface.md`).
- The bridge reaches the full parity: `npm run check:bridge-surface` reports
  `phomu-ffi 28/28 declared (43 exported)` and
  `phomu-wasm 28/28 declared (38 exported)`.

### Changed — The pipeline and the local run run the same gates

- The pipeline calls `npm run check:all` in the job `quality-gates` instead
  of the single gate steps, and every job runs on the self-hosted runners of
  the project (`runs-on: self-hosted`).
- **Every workflow** runs on the self-hosted runners of the project — the
  pipeline, the deployment, the release and the Cloudflare deployment. A
  hosted image changes under the pipeline without anyone noticing
  (`ubuntu-latest` moved to Ubuntu 26 and broke the Playwright installation
  once).
- The workflow gate `scripts/check-workflows.mjs` grows a fourth channel: it
  turns red when a job asks for a GitHub-hosted runner (`ubuntu-*`, `macos-*`,
  `windows-*`) — also when the label comes out of a matrix. The negative
  self-test `scripts/check-workflows.test.mjs` proves the channel (8/8
  assertions) and runs as part of `npm run check:all`;
  `npm run check:workflows:test` calls it alone.
- The combined run contains the self-tests of the doc reference gate, of the
  file size gate, of the crate boundary gate, of the bridge surface gate, of
  the module boundary gate, of the workflow gate, of the catalogue link
  matcher and of the gate evidence generator — 22 gates in total.
- The format check blocks the local run, exactly as the format job blocks the
  pipeline (`CR-0004`).
- The local run adds the tests of the Rust base (`cargo test --workspace
--quiet`) and the conformance comparison (`npm run check:conformance`); both
  need the Rust toolchain and are skipped with a message without `cargo`.

### Changed — Contextual game actions

- Use the same compact bottom-row position for drawing, revealing, continuing
  and opening results across game phases and modes. Move each real control with
  its original handler and disabled state; retain inline desktop placement.
- Keep Timeline decade-hint text visible on short mobile screens by restricting
  compact text hiding to the result subtitle. Allow the decade hint and joker
  once each per round, as required by GAME-021/GAME-022, in either order.

### Fixed — Timeline answer feedback

- Preserve correct/wrong feedback during quick round transitions instead of
  clearing it with the current answers. Render banners visibly before the
  animation starts and add explicit, translated result labels.

### Changed — Mobile round continuation

- Place Continue between Points and Settings in the compact game bottom bar
  after the reveal. Wider landscape screens retain the reveal action.

### Changed — Start flag

- Replace the thin pennant with a waving chequered flag and align it with the
  lobby start label in a centered row. The decorative SVG inherits theme text
  colours and stays hidden from assistive technology.

### Fixed — Mobile reveal continuation

- Keep the next-round action visible below the scrolling reveal and score list
  on narrow and short phones, including rotation. Add real WASM round regression
  coverage for every standalone mode and a longer player list (UI-023/GAME-001).

### Added — Platform expansion (specification)

Phomu grows from a web application into a **family** of applications: one
product, one shared Rust core, platform-specific frontends. The web app stays
and becomes a first-class shell — supplemented, not replaced.

Everything is specified before it is built:

- **`docs/design/PLATFORM-ARCHITECTURE.md`** — the crate topology, the
  dependency direction, what belongs in the core and what belongs in a shell,
  the bridge, the platform differences as gaps rather than special cases, the
  build chain and the honest limits.
- **`docs/design/BUILD-CONTRACT.md`** — the binding contract between core and
  shells, with the rule for incompatible bridge changes and the self-test of
  the boundary gate.
- **`docs/spec/SRS.md`** — the software requirements specification: product
  goals, system context, external interfaces, non-functional requirements,
  constraints and the traceability matrix.
- **`docs/spec/REQUIREMENTS-PLATFORM.md`** — the platform requirements in the
  same discipline as `REQUIREMENTS.md`: every requirement carries an ID, a
  rationale, acceptance criteria and a verification path.
- **`docs/spec/TRACEABILITY.md`** — requirement → design → ADR → test →
  acceptance, including an honest list of what has no test yet.
- **`docs/releases/RELEASE-PLAN.md`** — **alpha → beta → stable** per platform
  track, with gate criteria and a checkable definition of each stage.
- **`docs/releases/RELEASE-CHECKLIST.md`** — the executable checklist for a
  release.
- **`docs/licensing/APPLE-LICENSING.md`** — the licensing and distribution
  analysis for iOS/iPadOS, with 44 cited sources.
- **ADR-0005** (shared Rust core), **ADR-0006** (binding platform track
  order), **ADR-0007** (Apple distribution and licensing strategy).

The **platform track order is binding**: Android → Google TV / Fire TV →
macOS and Linux → iPadOS and iOS → Windows. A track only starts once the
previous one has a green release candidate.

The **Apple licensing question** is answered rather than dodged: the whole
codebase stays under AGPL-3.0-or-later, and exactly one narrowly scoped
AGPL-3.0 §7 additional permission — the _Phomu App Store Exception_ — removes
the conflict with app-store distribution channels while leaving every copyleft
obligation intact. The iOS/iPadOS track is **blocked** until the owner has an
Apple Developer Program account; the web application keeps working without one.

### Added — The shared Rust base (milestone P0)

The first milestone of the platform extension is implemented: the shared Rust
core, the bridges and the proof that both play the same game.

- **Cargo workspace** with the crate topology of
  [`docs/design/PLATFORM-ARCHITECTURE.md`](docs/design/PLATFORM-ARCHITECTURE.md):
  `core/phomu-{core,catalog,config,i18n,media,errors,conformance}`,
  `platform/{phomu-ffi,phomu-capi,phomu-wasm}` and the `tools/` crates.
- **The rules live in the core**: the round automaton, the six game modes as
  pure state machines, scoring, time decay, teams and the win conditions.
  The `facade` is the single surface every bridge exports.
- **The bridges**: UniFFI for Kotlin and Swift, a C-ABI for embedders,
  wasm-bindgen for the web shell, with a versioned ABI
  ([ADR-0008](docs/adr/ADR-0008-abi-version-and-the-exported-surface.md)).
- **`scripts/check-crate-boundaries.mjs`** — the dependency rule is enforced
  mechanically, with a self-test that shows the gate turning red on a
  deliberate violation and green again afterwards.
- **The conformance proof**: 70 vectors in `core/phomu-conformance/vectors/`
  run against both the web shell and the Rust core. `npm run check:conformance`
  compares them and reports: **64 portable vectors compared, 36 identical, 0
  deviating, 28 intentional deviations, 6 documented divergences**.
- **`docs/acceptance/P0-ACCEPTANCE.md`** — the honest record, including the
  divergences that are deliberate (the core is stricter than the reference) and
  the ones that are not comparable yet.
- **The CI** now has three Rust jobs: _Rust Core_ (build, test, clippy, fmt,
  doc), _Rust Boundaries_ (the dependency rule) and _Conformance_ (the shared
  core against the web shell).

### Added — the game has pictures of its own

The modes, the players, the packs and the sections of the settings have
their own drawings now: the six modes are painted in the colours of the
mode, the players wear a sticker in the colour of the player, and the
symbols of the interface are drawn instead of borrowed.

The pictures of the modes have **three variants each** — the picture of a
mode changes from game to game, and it stays the same during the game. The
lobby therefore does not look the same every time, and the mode of the
round is recognisable at a glance.

The drawings live in `public/art/modes/` (six modes, three variants each,
about 250 kB together) and in `src/components/art/` (the symbols and the
stickers of the players, drawn as SVG so that they stay sharp on every
screen and follow the colours of the theme).

### Added — no screen scrolls the page

The page fills the screen and never scrolls: the bar above stays where it
is, and the content that is too long for the screen — the list of the
songs, the text of the guide, the steps of the lobby, the timeline of the
round — scrolls in its own area. The touch targets of the interface are at
least 44 pixels high, so they can be hit with a thumb.

A new test in `e2e/overflow.spec.ts` walks through the pages of the
product on three sizes and proves that no page scrolls.

### Added — the timeline runs from left to right in the landscape

The Timeline mode draws its axis along the shape of the viewport. The
portrait reads the years from top to bottom; the landscape — a tablet on the
table — runs the timeline from left to right, with the years as the marks
on the line and the slots as the gaps between them. The mode uses the whole
width of the phase column there, and the line scrolls when the timeline
grows beyond it.

The player of the song is shorter in the landscape: it takes a sixteenth of
the width there, and the timeline would be pushed out of the screen.

### Fixed

- **A round of the Timeline mode could be released without the answer.** The
  generic button "everyone's done → reveal" was offered in the Timeline mode
  as well. It released the solution of the round **without** sending the
  answer to the base — the round was judged without a judgement: the slot
  showed a wrong placement and the year `0`. The mode has its own button,
  and it sends the answer before it releases the solution; the generic button
  belongs to the modes that have no own one. A round that is revealed
  without an answer (the round timed out, the table skipped it) now keeps
  the placement of the player and carries no judgement.
- **The quick game showed an empty screen.** Starting a song from the library
  put the shell into the phase `question` without a question — the core never
  drew a card, and the player was left in front of an empty game screen. The
  shell waits for the card of the core now, and the core draws the song the
  player chose (it owns the catalogue). A song that the player added or
  changed in the library is not in the catalogue of the core — the round
  draws a song from the catalogue instead of ending in a dead screen.
- **The Timeline mode was broken from the first card.** The shell kept the
  years of the timeline in its own state and never handed them to the shared
  core, so the core evaluated the answer against an empty timeline: every
  placement but the first was refused (`errors.invalidAnswer`), the answer
  never reached the core, and the solution of the round could not be
  released afterwards — the player saw the message _"The solution could not
  be shown."_ The shell now hands the three starting years to the core
  **before** the card is drawn (the core builds the slots and the possible
  points of the round from the timeline it knows — the round promised one
  point instead of four), and tells the core about a year the player
  removes.
- **The years of the last game survived the next game.** The years of the
  timeline are persisted, and the core starts every session with an empty
  timeline. A game after another one therefore began with a timeline that
  only the shell knew — the core evaluated the answer against years that
  were not on the screen, and the round promised one point instead of four.
  The shell throws the years away when the session of the core starts.
- **A round that nobody answered could not be closed.** The core releases
  the solution only after the answers are locked in; the shell offered the
  reveal before the answer had arrived. The reveal now falls back to the
  timeout of the core, which locks the round and releases the solution in
  one go. The timer of the round tells the core as well — a round that the
  shell only revealed on the screen stayed in the phase `question` inside
  the core, and the core refused to close it afterwards.
- The **anti-spoiler lock** was not enforced in the shared core: the lock flag
  was set but a further answer was still accepted. The lock is now enforced in
  the state machine, and the round enters the phase `locked-in`. That closes
  deviation A6 in
  [`docs/design/GAME-CONTRACT.md`](docs/design/GAME-CONTRACT.md) and the open
  decision E3 with it.
- The **E2E smoke test** no longer fails intermittently: the Playwright
  timeout was 30 s, which is too tight on a slow file system (limitation L5 in
  [`docs/acceptance/M0-ACCEPTANCE.md`](docs/acceptance/M0-ACCEPTANCE.md)).

### Changed — the address of the game

The game is reachable at **https://phomu.pages.dev** now.

The address of a Pages project is fixed when the project is created — the
subdomain cannot be changed afterwards (the known issues of the Cloudflare
documentation). The deployment workflow therefore does not rename a project
to change its address; it does the opposite: a project that carries the
wanted name but serves the wrong address gives the name back, and the upload
creates the project with the wanted name — and with the address that belongs
to it.

The project that was created as `supermazerworld` keeps its address and its
deployments of the past. It can be deleted in the dashboard once the new
project is in place. The new project has no Git integration — the GitHub
workflow is the only deployer.

### Changed — the licence is now AGPL-3.0-or-later

The project moved from **GPL-3.0-or-later** to **AGPL-3.0-or-later** by owner
decision on 2026-10-25. This is not a relicensing of the work by its
contributors — it is the adoption of a licence the work was already compatible
with, plus one obligation the GPL does not have.

- **`LICENSE`** now carries the full AGPL-3.0 text and the project notice.
- **`LICENSE.md`** (new) explains what changed, what §13 adds, and how every
  distribution channel is covered.
- **`package.json`, `Cargo.toml`** and every crate manifest declare
  `"AGPL-3.0-or-later"`.
- **The documentation and the user interface** name the same licence — including
  the German and English terms in the application.
- **`CORE-002a`** (new requirement) records the AGPL §13 obligation: everyone
  who interacts with Phomu over a network can obtain the source of the version
  they are interacting with. The web shell is a static client without a
  server-side component, so the source of the deployed version is the source in
  the repository; the legal pages link to it.
- **The Apple analysis was redone for the AGPL** in
  [`docs/licensing/APPLE-LICENSING.md`](docs/licensing/APPLE-LICENSING.md) and
  [`docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](docs/adr/ADR-0007-apple-distribution-and-licensing-strategy.md):
  §7 works exactly as in the GPL, the App Store conflict is identical, and the
  Haven precedent is an AGPL grant as well. New section 7.0 covers §13.
- **`scripts/check-license.mjs`** (new gate) verifies that the licence
  statement is identical in the licence file, both package manifests, every
  crate, the documentation and the user interface. Its negative test — a
  deliberately wrong identifier in `package.json` — turns the gate red and
  green again after the fix.

### Added — the web shell is hosted on Cloudflare Pages

The hosting question of the QA backlog is decided and prepared. The decision
and the rejected alternatives are in
[`docs/adr/ADR-0010-hosting-on-cloudflare-pages.md`](docs/adr/ADR-0010-hosting-on-cloudflare-pages.md),
the runbook is in
[`docs/deployment/CLOUDFLARE.md`](docs/deployment/CLOUDFLARE.md).

- the nine security headers have **one** source,
  `config/security-headers.mjs`. The Next.js server reads it, the deployment
  writes it into `public/_headers`, and the CI compares the two. The headers
  therefore reach the browser for the first time, which closes QA-SEC-001.
- the Content-Security-Policy allows `'wasm-unsafe-eval'` — without it the
  browser refuses to compile the WebAssembly module of the shared base and
  the game does not start.
- the base path becomes a variable: `/Phomu` on GitHub Pages, empty on a
  Pages project.
- `public/_routes.json` reserves `/api/*` for the functions that the admin API
  and the round API will become, so the static traffic stays free.
- `wrangler.toml` and a deployment workflow that builds the WebAssembly
  module, the shell and the headers together. It skips itself when the token
  is missing, so the repository stays usable without a Cloudflare account.
- a new gate `scripts/check-workflows.mjs` parses every workflow and rejects
  a job-level condition that reads the secrets context — the mistake that made
  the first version of the deployment workflow an invalid workflow file.

**Still open:** the three steps with the account (the Pages project, an API
token with the permission _Cloudflare Pages: Edit_, the two repository
secrets), the R2 bucket for the cover files, and the round API.

### Added — Documentation language gate

The project documentation and the repository are **English**. The user
interface stays German-first with a complete English translation.

- **`scripts/check-doc-language.mjs`** — a new gate that fails when German
  prose reappears in the documentation, the YAML state or the workflows.
  Quoted interface strings and acronyms are exempt.
- The gate runs in `npm run check:all` and in the CI quality-gates job.
- `specifications/archive/` is deliberately **not** covered: those files are
  verbatim snapshots of the German-language era, and translating them would
  falsify the record.

### Added — Documentation and specification

The document set was converted to the house format of **Vocument** and
**PhairPlayRust**: from a collection of loose snapshots it became a set with
roles, IDs, gates and evidence.

- **`REQUIREMENTS.md`** — 169 requirements in nine domains (`CORE`, `GAME`,
  `LOBBY`, `MEDIA`, `UI`, `I18N`, `CAT`, `SEC`, `NFR`), each with requirement,
  rationale, acceptance and verification as well as a Preset/Optional/Later label.
- **`ARCHITECTURE.md`** — layers and dependency direction, measured import graph,
  data flow of the game flow, boundaries of admin API, i18n, data and audio, file
  size measurement with all violations.
- **`ROADMAP.md`** — milestones with purpose, non-goals, acceptance criteria
  across all eight dimensions, evidence and release decision; plus a risk
  register and the open gaps.
- **`AGENTS.md`** — the working rules for agents: 20 universal rules, naming
  standard, eight roles (`ROLE-01` to `ROLE-08`) with ownership, review and
  blocking scope, workflow and handover format.
- **`QUALITY.md`** — the acceptance model across eight dimensions, with the hard
  rule that no acceptance counts on the basis of stubs or mock simulations.
- **`WHERE_TO_CHANGE.md`**, **`GLOSSARY.md`**, **`PROJECT_MANAGEMENT.md`**,
  **`PRIVACY.md`**, **`SECURITY.md`** — new in the house style.
- **`docs/`** — index (`docs/README.md`), `DOCUMENTATION_POLICY.md`,
  `GETTING-STARTED.md`, `BEST_IN_CLASS.md`, four ADRs plus template, one change
  request, the acceptance template and one acceptance record.
- **`docs/design/`** — `GAME-CONTRACT.md` (round state machine, anti-spoiler
  boundary, contracts of the six modes, persistence rules) and an index.
- **`docs/user-guide/`** — the guide for players, **once in German and once in
  English**, with an identical structure.
- **`docs/guides/`** — printing guide and troubleshooting.
- **`project/project.yaml`** — the machine-readable project state as the single
  truth for values that several documents touch.
- **`CHANGELOG.md`**, **`CONTRIBUTING.md`**, **`README.md`**, **`LLM.md`** —
  newly written or converted.

### Added — Internationalisation

Apart from four files, the interface was completely hardcoded German with
25 translation keys. Now:

- **1231 keys** in `src/i18n/locales/de.json` and `en.json`, **completely in
  parity** — checked by the gate `npm run check:i18n` and
  `npm run verify:i18n-keys` (677 used keys, 0 missing).
- **40 components** take their texts from the translation instead of JSX
  literals.
- **Real English texts** — no German copies. Proper nouns (Spotify, YouTube,
  Jackbox, mode names) deliberately remain identical.
- **Plural forms** as `_one`/`_other` in both languages.
- **Typed keys** via `src/i18n/types.ts` — a typo in a key name is now a compile
  error. The list of variant texts (reveal wordings, feedback, team names) is
  **generated** from `de.json` (`npm run generate:variant-keys`), so that keys
  and list cannot drift apart.
- **The language data has been reconstructed from the build cache.** A migration
  step had placed the leaf key `modes.timeline` over the nested object
  `modes.timeline.*` and thereby destroyed 173 mode keys in both languages.
  `scripts/recover-locales-from-build.mjs` retrieves the data from `.next/`; the
  trigger — a leaf key that is at the same time a namespace prefix — is
  documented in `scripts/seed-shared-keys.mjs` and excluded for the future.
- **`src/i18n/config.ts`** — `supportedLngs`, `load: 'languageOnly'` and
  `nonExplicitSupportedLngs`, so that a regional variant such as `de-DE` shows
  the shipped language instead of nothing.
- **`src/components/LanguageHtmlAttribute.tsx`** — the `lang` attribute of the
  document now follows the active language. Previously it stayed statically on
  German, even when English was selected.

### Added — Quality gates and CI

- **`scripts/check-i18n-completeness.mjs`** — checks DE/EN parity, empty values,
  plural forms and remaining literals in TSX files.
- **`scripts/check-doc-links.mjs`** — checks that every relative Markdown link
  in the repository resolves.
- **`scripts/check-file-size.mjs`** — target 400 lines, hard limit 550.
- **`scripts/merge-i18n-parts.mjs`** — merges the part files of the translation
  into one file per language.
- **`.github/workflows/ci.yml`** — jobs for typecheck, lint, unit tests,
  catalogue validation, quality gates and build. Until now there was only a
  deployment workflow, **no test CI**.
- **`npm run check:i18n`**, **`npm run check:doc-links`**,
  **`npm run check:file-size`**, **`npm run check:all`** — the gates locally as
  well.

### Added — Security

- **Rate limiting** for the admin API (`src/admin-api/_lib/rate-limit.ts`), with
  its own upper limit for failed authentication attempts.
- **Security headers** (CSP, `X-Content-Type-Options`, `Referrer-Policy`,
  `X-Frame-Options`, `Permissions-Policy`) in `next.config.ts`. The allowed
  origins are derived from the code, so that media playback does not break.
- **Hard limits** for text inputs (`src/utils/validate-song-limits.ts`).
- **66 new tests** for token guard, rate limit, cover retrieval, route hardening,
  security headers and input limits — throughout **negative tests** that
  actually execute the attack.

### Changed — the repository is English

- The entire documentation set was translated from German to English:
  `README.md`, `AGENTS.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `ROADMAP.md`,
  `QUALITY.md`, `WHERE_TO_CHANGE.md`, `GLOSSARY.md`, `PROJECT_MANAGEMENT.md`,
  `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md`, `PRIVACY.md`, `LLM.md` and
  the whole `docs/` tree.
- The code comments, the script output and the test names were translated too.
- `docs/user-guide/USER-GUIDE.de.md` was removed; the guide exists in English.
  The **interface** is unaffected and remains German-first with a complete
  English translation.

### Changed

- **`specifications/`** — the predecessor documentation has moved to
  `specifications/archive/` and is versioned there with a date stamp. It was
  **not** deleted. `specifications/README.md` explains the mapping from old state
  to successor.
- **`LLM.md`** — from the 170-line master specification to the short version
  with references to the binding documents. The full text is preserved as an
  archive state under `specifications/archive/`.

### Fixed

- The `lang` attribute of the HTML document no longer stays on German when
  English was selected (see Internationalisation above).
- **Three dead anchors** in `REQUIREMENTS.md` (`#offende-lücken` × 2,
  `#game-006--…`) are fixed; `npm run check:doc-links` reports 0 dead links
  in 57 Markdown files.
- **Duplicate theme values** in `NavBar.tsx` and `ThemeSwitcher.tsx` now live
  exactly once in `src/config/themes.ts` — together with the typed translation
  keys of the theme names.
- The typo "Zurueck" in `common.back` is corrected.

### Known limitations

These points are **open** and are recorded with a priority in `ROADMAP.md`:

- The coverage of the **test suite** is at 32 % of statements. The game
  mechanics (`src/stores/game-store.ts`, `src/utils/song-picker.ts`,
  `src/components/game/modes/*`) are not yet covered by unit tests.
- **Eight source files** exceed the hard limit of 550 lines. The split-up is
  described in `ARCHITECTURE.md` § 6.3 and not yet implemented. The files
  touched in this round were thereby **converted to Prettier formatting** — that
  corresponds to the `.prettierrc` of the project, but makes the files visibly
  longer (on its own `src/utils/validate-song-data.ts` grows from 493 to 817
  lines, roughly two thirds of which is pure formatting). The file size gate
  reports this as "backlog is growing"; the legacy debt is recorded as
  documented exceptions. **The conversion was deliberately not reverted**,
  because `npm run format:check` would otherwise stay permanently red for
  exactly these files.
- **318 further files** in the repository also do not follow Prettier. They were
  **not** touched in this round, because that would produce a diff that hides
  the actual change. The migration is open as its own step.
- **`src/admin-api/` has no consumers according to the import graph** — cover
  search and saving is not reachable under the target architecture.
- **Fourteen configuration keys** in `src/config/` are read by nobody.
  `src/config/` is thus one of several truths.
- The **English edition** of the user guides is a translation, but it is **not**
  proofread by an English-speaking person.
- **No E2E test** covers the six game modes; the smoke test covers only the
  basic flow.

---

## Before the reform

Until 25 October 2026 the history consisted of a single commit. The content
state is preserved in `specifications/archive/` as a document state — see the
table of contents there and the warning about the numbers that no longer apply.
