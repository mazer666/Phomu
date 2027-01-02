# Publishing the Phomu apps

**Status:** the publication path of the television tracks is implemented and the
first public release of the television packages is **published** (the tag
`tv-v0.1.0-alpha.1`, 2027-01-02). The tracks of the request
[`../cr/CR-0008-native-apps-for-android-desktop-and-apple.md`](../cr/CR-0008-native-apps-for-android-desktop-and-apple.md)
— the Android phone, macOS, Linux, Windows, iOS and iPadOS — are added with
§ 1 and § 2 of this document.
**Owner:** Release Manager (`ROLE-06`), with ROLE-07 (Security & Privacy
Manager) for the keys.
**Basis:** [`./RELEASE-PLAN.md`](./RELEASE-PLAN.md) § 7, § 7.8,
[`./RELEASE-SMART-TV.md`](./RELEASE-SMART-TV.md),
[`../adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../adr/ADR-0011-smart-tv-tracks-and-package-formats.md),
[`../adr/ADR-0007-apple-distribution-and-licensing-strategy.md`](../adr/ADR-0007-apple-distribution-and-licensing-strategy.md),
[`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md),
[`../guides/INSTALL-APPS.md`](../guides/INSTALL-APPS.md).

---

## 1. Where each package goes

| Track                                 | Package                                    | Primary channel                                           | Second channel                           |
| ------------------------------------- | ------------------------------------------ | --------------------------------------------------------- | ---------------------------------------- |
| `T1` — Android phone, tablet          | `.apk` (store: `.aab`)                     | Google Play, as the application id `de.phomu`             | the GitHub release and the download page |
| `T2` — Android TV, Google TV, Fire TV | `.apk` (store: `.aab`)                     | Google Play, as a **separate application id** (`REL-110`) | the GitHub release and the download page |
| `T2a` — LG webOS                      | `.ipk`                                     | — (no third-party store route for consumer televisions)   | the GitHub release and the download page |
| `T2b` — Samsung Tizen                 | `.wgt` (signed by the vendor tool: `.tpk`) | — (no third-party store route for consumer televisions)   | the GitHub release and the download page |
| `T3a` — macOS                         | `.app` (image: `.dmg`)                     | — (no store for the desktop)                              | the GitHub release and the download page |
| `T3b` — Linux                         | `.AppImage`                                | — (no store for the desktop)                              | the GitHub release and the download page |
| `T4` — iOS, iPadOS                    | `.ipa`                                     | the App Store, **TestFlight as the first step**           | — (no public download of the App Store)  |
| `T5` — Windows                        | `.msix`                                    | — (no store for the desktop)                              | the GitHub release and the download page |

The store stays the primary channel where the platform has one; the download
area serves the platforms without a store account and carries the source of
the version (`CORE-002a`). Both channels point at the same tag.

**The package format follows the operating system** (`ADR-0011`,
`SHELL-123`): no `.apk` for macOS, Linux, Windows, iOS or iPadOS, and no
`.app`, `.AppImage` or `.msix` for Android.

---

## 2. What the owner has to provide

| What                                                                                                                                        | Where it is used                                 | What happens without it                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| A Google Play developer account, with the television application id registered                                                              | the submission of the Android-based televisions  | the `.aab` is built but not submitted; the download area still carries the `.apk`    |
| A Google Play developer account, with the phone application id `de.phomu` registered                                                        | the submission of the Android phone track        | the `.aab` is built but not submitted; the download area still carries the `.apk`    |
| An Apple Developer Program account                                                                                                          | TestFlight and the App Store of the Apple track  | the shell is built and tested, but it is not uploaded; the web app stays the channel |
| The consent of every copyright holder                                                                                                       | the publication of the App Store Exception       | the exception may not be published and the first TestFlight upload is not possible   |
| A Developer ID certificate of Apple and the notarisation credentials                                                                        | the signature of the macOS application           | the `.app` is published unsigned; the release notes say so                           |
| A code-signing certificate                                                                                                                  | the signature of the Windows package (`.msix`)   | the `.msix` is published unsigned; the release notes say so                          |
| A build host with Linux                                                                                                                     | the AppImage of the Linux track                  | the shell is built and tested, the artefact is not; the release names it as open     |
| A build host with Windows                                                                                                                   | the MSIX of the Windows track                    | the shell is built and tested, the artefact is not; the release names it as open     |
| The release keystore (`PHOMU_RELEASE_KEYSTORE`, `PHOMU_RELEASE_KEYSTORE_PASSWORD`, `PHOMU_RELEASE_KEY_ALIAS`, `PHOMU_RELEASE_KEY_PASSWORD`) | the signature of the `.apk`                      | the workflow stops with a named error — **no unsigned artefact is published**        |
| An LG developer account and the webOS SDK                                                                                                   | the signature of the `.ipk` with `ares-package`  | the `.ipk` is published **unsigned** and the release notes say so                    |
| A Samsung account and the Tizen Studio                                                                                                      | the signature of the `.wgt` with `tizen-signing` | the `.wgt` is published **unsigned** and the release notes say so                    |
| A self-hosted runner with the Android SDK, the NDK and the Rust toolchain                                                                   | the build of the packages                        | the workflow cannot run                                                              |

The keys live outside the repository — in the secrets of the repository and in
the secret store of the owner. No key, no password and no credential of a
store account enters the repository, a log or a commit (ROLE-07).

**The release keystore of the television track is set since 2027-01-02** — the
four secrets of the table above are in the secrets of the repository
`mazer666/Phomu` (`gh secret list`). The key was created on the machine of
the owner and stays in `~/.phomu/keys/tv-release.keystore` (mode 600); the
secret `PHOMU_RELEASE_KEYSTORE` carries it base64-encoded, so that the
workflow signs every later version with the same signature. A version that is
signed with another key cannot update an installed application.

---

## 3. The release of the television tracks

### 3.1 On the runner — the workflow

```text
.github/workflows/release-tv.yml
```

It is started manually (workflow dispatch) with the version of the release,
e.g. `0.1.0-alpha.1`, and it:

1. checks that the commit has a **green CI run** — a release is only made from
   a checked state;
2. builds the WebAssembly bridge, the ten-foot shell and the three packages;
3. signs the `.apk` with the release keystore and verifies the signature;
4. writes `checksums.txt` over every artefact;
5. creates the GitHub release `tv-v<version>` with the packages, the
   checksums and the source of the tag;
6. writes the manifest of the download area (`public/downloads/releases.json`)
   with the measured size and the SHA-256 checksum of every published file;
7. checks the manifest with the gate `npm run check:download-area` and commits
   it to `main`.

### 3.2 Locally — the same artefacts

```bash
cd /Users/volker/Documents/Repos/Phomu
export PATH="$HOME/.cargo/bin:$PATH"   # the build needs the rustup toolchain

npm run build:wasm                     # the bridge of the base
node apps/tenfoot/build.mjs            # the ten-foot shell

cd apps/android
cat > local.properties <<EOF
sdk.dir=$HOME/Library/Android/sdk
ndk.dir=$HOME/Library/Android/sdk/ndk/27.3.13750724
EOF
./gradlew --no-daemon :app:assembleTvRelease :app:bundleTvRelease

cd /Users/volker/Documents/Repos/Phomu
node apps/webos/scripts/build-ipk.mjs
node apps/tizen/scripts/build-wgt.mjs
node apps/tizen/scripts/build-tpk.mjs  # stops with a message when the vendor tool is missing
```

### 3.3 The manifest of the download area

```bash
node scripts/write-download-manifest.mjs \
  --release=<description.json> \
  --out=public/downloads/releases.json

npm run check:download-area
```

The writer measures the artefacts itself — the checksum of the entry is the
checksum of the file that is published, not a number a human copied.

---

## 4. The download page

The page `/downloads` of the web shell reads the manifest and shows, for every
published package: the platform, the version label, the size, the SHA-256
checksum, the signature information, the minimum version of the platform, the
link to the package, the link to the source and the link to the installation
instruction. Both languages of the interface come from the translation.

The page shows the empty state as long as no package is published — that is
the truth, and it is not dressed up as a download that exists.

---

## 5. The submission to Google Play

The Android-based televisions go to Google Play as a **separate application
id** — the store reviews a television application separately, and the rules of
the leanback manifest apply (`REL-110`, release plan § 7.2).

```bash
# the bundle of the television track
apps/android/app/build/outputs/bundle/tvRelease/app-tv-release.aab
```

The upload needs the Play Console account of the owner; the credentials are
secrets of the repository, not files in the working tree. The upload is a
manual step in the Play Console or through the official upload API with the
service account of the owner.

---

## 6. What is **not** proven here

| Statement                                     | State                                                                     | Reason                                                                                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| The installation on a real television         | **NOT RUN**                                                               | there is no television in this environment — neither an LG webOS nor a Samsung Tizen nor a Fire TV                             |
| The signature of the `.ipk` and of the `.wgt` | **NOT RUN**                                                               | the webOS SDK and the Tizen Studio are not installed on the runner; the packages of these two platforms are published unsigned |
| The submission to Google Play                 | **NOT RUN**                                                               | it needs the Play Console account of the owner                                                                                 |
| The D-pad journey                             | measured in the automated test on the emulator/jsdom, not on a television | see the acceptance document of the track                                                                                       |

A statement without evidence is a claim, not a result. The acceptance
documents of the tracks live in [`../acceptance/`](../acceptance/).

---

## 7. The rollback of a published release

1. Delete the release: `gh release delete tv-v<version> --yes` — the assets
   disappear from the download area with it.
2. Reset the manifest to the empty state:
   `node scripts/write-download-manifest.mjs --release=<empty description> --out=public/downloads/releases.json`
   and commit it.
3. The store submission is withdrawn in the Play Console; the download of an
   update of an already installed application only stops when the
   application is removed from the store.
4. **The key is not rolled back.** A key that was used for a published
   version stays the key of the track — a new version has to be signed with
   it, or the installed applications cannot be updated in place. A key that
   was compromised is replaced, and the track restarts with a new application
   id.

---

## 8. Related documents

| Document                                                                         | Content                                                               |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [`./RELEASE-PLAN.md`](./RELEASE-PLAN.md)                                         | the release model, the gates, the build and signing profile per track |
| [`./RELEASE-SMART-TV.md`](./RELEASE-SMART-TV.md)                                 | the runbook of the television tracks                                  |
| [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md)                 | the installation and sideloading instruction per platform             |
| [`../design/PLATFORM-ARCHITECTURE.md`](../design/PLATFORM-ARCHITECTURE.md) § 7.4 | the three television platforms and their package formats              |
| [`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md)           | `SHELL-121` … `SHELL-124`, `REL-119` … `REL-121`                      |
