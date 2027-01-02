# Phomu — Release Runbook: the Smart TV tracks

**Status:** Planned — no television package exists yet.
**Scope:** `T2` (Android TV, Google TV, Fire TV), `T2a` (LG webOS), `T2b`
(Samsung Tizen).
**Owner:** Release Manager (`ROLE-06` in [`../../AGENTS.md`](../../AGENTS.md)),
with ROLE-02 (Chief Architect) for the build and signing profile.
**Basis:** [`../adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../adr/ADR-0011-smart-tv-tracks-and-package-formats.md)
(accepted 2027-01-01); [`./RELEASE-PLAN.md`](./RELEASE-PLAN.md) § 3, § 7, § 7.2,
§ 7.2a, § 7.2b, § 7.8; [`../spec/REQUIREMENTS-PLATFORM.md`](../spec/REQUIREMENTS-PLATFORM.md)
`SHELL-123`, `SHELL-124`, `REL-119`, `REL-120`, `REL-121`;
[`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md).

> **Nothing in this document describes an artefact that exists today.**
> The measured state is: `ls apps` → `android`; no television shell has been
> built, no `.apk`, no `.ipk` and no `.tpk` of Phomu exists. This runbook is
> the binding procedure for the day the first television package is built.

---

## 1. What is released per television track

| Track | Platforms                      | Package         | Store channel                                 | Download channel                    |
| ----- | ------------------------------ | --------------- | --------------------------------------------- | ----------------------------------- |
| `T2`  | Android TV, Google TV, Fire TV | `.apk`          | Google Play (separate app id)                 | yes — `.apk`, signed, with checksum |
| `T2a` | LG webOS 6.0 and newer         | `.ipk`          | no third-party route for consumer televisions | yes — the documented path           |
| `T2b` | Samsung Tizen 5.0 and newer    | `.tpk` / `.wgt` | no third-party route for consumer televisions | yes — the documented path           |

**The format follows the operating system.** webOS and Tizen are not Android
and do not accept an APK; offering an APK for them would be a promise that
cannot be kept. The fact table and its sources are in
[`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md)
§ 1.2.

---

## 2. The version label of a television package

Every published package carries the same three numbers as every other track
([`./RELEASE-PLAN.md`](./RELEASE-PLAN.md) § 5) plus the platform:

```text
<shellVersion>+<coreVersion>.<platform>.<format>
```

| Example                 | Meaning                                        |
| ----------------------- | ---------------------------------------------- |
| `1.4.0+0.9.0.tv.apk`    | TV shell 1.4.0, core 0.9.0, Android TV, APK    |
| `1.4.0+0.9.0.webos.ipk` | TV shell 1.4.0, core 0.9.0, LG webOS, IPK      |
| `1.4.0+0.9.0.tizen.tpk` | TV shell 1.4.0, core 0.9.0, Samsung Tizen, TPK |

The version is generated from the shared core and the shared shell source tree
— the television package of version `1.4.0` and the phone package of version
`1.4.0` carry the **same core version**, and the check of the release pipeline
compares them (`REL-115`).

---

## 3. The build of the three packages

### 3.1 `T2` — the Android-based televisions

```bash
# 1. The TV flavour of the Android shell — same source tree as the phone shell
./gradlew :app:bundleTvRelease          # → .aab for the store
./gradlew :app:assembleTvRelease        # → .apk for the download channel
#    the flavour-specific names are the price of the second application id:
#    :app:assemblePhoneRelease and :app:assembleTvRelease are two artefacts

# 2. The signature of the artifact
apksigner verify --print-certs app/build/outputs/apk/tv/release/app-tv-release.apk

# 3. The checksum of the published file
shasum -a 256 app/build/outputs/apk/tv/release/app-tv-release.apk
```

Requirements of the artifact, checked by the pipeline:

- `android.software.leanback` declared as required,
- a `LEANBACK_LAUNCHER` intent filter,
- the TV banner in the required sizes,
- the 16 KB page-size check of [`./RELEASE-PLAN.md`](./RELEASE-PLAN.md) § 7.1.

### 3.2 `T2a` — LG webOS

```bash
# 1. The shared ten-foot shell and the package of the webOS shell
node apps/tenfoot/build.mjs                     # → apps/tenfoot/dist/
cd apps/webos && node scripts/build-ipk.mjs      # → apps/webos/build/phomu-webos.ipk

# 2. The installation and the signature check on the device
ares-install --device <device> apps/webos/build/phomu-webos.ipk
```

The television must be in **developer mode**; the path to it differs per
webOS generation and is documented per generation in
[`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md).

### 3.3 `T2b` — Samsung Tizen

```bash
# 1. The package of the Tizen shell
cd apps/tizen && node scripts/build-wgt.mjs   # → apps/tizen/build/phomu-tizen.wgt
cd apps/tizen && node scripts/build-tpk.mjs   # → apps/tizen/build/phomu-tizen.tpk
#    the .tpk needs the signing tool of the vendor; without it the script
#    stops with a named message and writes no file

# 2. The installation and the signature check on the device
#    (Tizen Studio, "Run on device"; the television is in developer mode)
```

The Tizen Studio verifies the signature of the `.tpk`; the installation log
is part of the release record.

---

## 4. The signing profile

| Track | Key                                                          | Where the key lives                          | Verification command                          |
| ----- | ------------------------------------------------------------ | -------------------------------------------- | --------------------------------------------- |
| `T2`  | upload key of the TV app id (separate from the phone app id) | keystore of the project, in the secret store | `apksigner verify --print-certs`              |
| `T2a` | webOS developer certificate (private key)                    | secret store, never in the repository        | the Dev Manager of the webOS Developer Center |
| `T2b` | Tizen author and distributor certificate                     | secret store, never in the repository        | the Tizen Studio                              |

**Rules.**

1. **One key per platform** (`REL-119`, decided 2027-01-01): three keys — the
   Android-based televisions, webOS, Tizen. A key that is compromised on one
   platform must not unlock another. The separation between test and release
   happens at the store level (a separate app id and a separate listing), not
   through a second key.
2. No private key, no keystore password and no credential of a store account
   enters the repository, a log or a commit (ROLE-07).
3. The verification command runs **before** the publication and its output
   goes into the release record.
4. The negative test — an artifact that is unsigned or signed with a foreign
   key — must fail with a comprehensible message and must not be published.

---

## 5. The download area

The download area is the second channel of every native track
([`./RELEASE-PLAN.md`](./RELEASE-PLAN.md) § 7.8). Its entry per package
carries:

| Field             | Content                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------- |
| The artifact      | the `.apk`, the `.ipk` or the `.tpk`                                                                 |
| The checksum      | the SHA-256 checksum of the published file                                                           |
| The version label | the string of § 2                                                                                    |
| The platform      | the television platform and the minimum firmware generation                                          |
| The signature     | the information of § 4, enough to verify the file                                                    |
| The source        | the source of the corresponding version (`CORE-002a`)                                                |
| The installation  | the link to the platform section of [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md) |

**The order of the publication** (the same for all three tracks):

```bash
# 1. Build, sign, verify — § 3 and § 4
# 2. Compare the checksum of the file with the checksum of the entry
shasum -a 256 <artefact>
# 3. The negative tests: unsigned, wrong format, broken checksum → must fail
# 4. Publish the artifact, the checksum, the version label and the source
# 5. Write the entry into the release record
```

The store channel remains the primary channel where the platform has one
(`OD-15`).

---

## 6. The release record

The release record of a television release contains, beyond the general part
([`./RELEASE-PLAN.md`](./RELEASE-PLAN.md) § 6.3):

| Item                  | Content                                                                      |
| --------------------- | ---------------------------------------------------------------------------- |
| The artifact          | file name, size, SHA-256 checksum                                            |
| The signature         | the verification output of the platform command                              |
| The build             | the commit, the core version and the shell version                           |
| The device            | the model and the firmware generation on which the installation was executed |
| The walkthrough       | the result of the installation instruction (`REL-121`)                       |
| The store status      | the submission status, where the platform has a store                        |
| The open check points | the items that are still open, named as open                                 |

---

## 7. The checklist before a television release

```text
[ ] The core version of the package is identical to the core version of the phone package
[ ] The package is signed and the verification command exits 0
[ ] The checksum of the file and the checksum of the entry are identical
[ ] The installation instruction of the platform was executed on a real device
[ ] The projector view of the package shows no solution before the reveal
[ ] The core journey is completable with the remote only
[ ] The download entry carries the artifact, the checksum, the version, the source and the installation link
[ ] The negative tests (unsigned, wrong format, broken checksum) fail as expected
[ ] The store status and the open check points are named in the release record
```

---

## 8. The published television releases

The record of the published television releases. It is filled in with every
release and names what was not measured as open.

### 8.1 `tv-v0.1.0-alpha.1` — the first prerelease

| Item             | Content                                                                                                                                                                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The tag          | `tv-v0.1.0-alpha.1` — <https://github.com/mazer666/Phomu/releases/tag/tv-v0.1.0-alpha.1> (prerelease, published 2027-01-02, target `main`)                                                                                                     |
| The commit       | `22743e6`                                                                                                                                                                                                                                      |
| The packages     | `phomu-tv-0.1.0-alpha.1+0.9.0.tv.apk` (10 672 573 bytes), `phomu-webos.ipk` (1 161 550 bytes), `phomu-tizen.wgt` (1 162 924 bytes)                                                                                                             |
| The checksums    | `0c6821fe86f7175e7c32226cf154d8b2cf80d9e1dacb3ba902a506dc06398831`, `de34c2174aa7093ff54de0e10231acb2f7b6c8c7e4f1e5a9d28e34e613ce2e01`, `64978041b0a9ac54f0b54eb991d0e300e126122828674e13d8d88eb43e9458a7` (in `checksums.txt` of the release) |
| The signature    | the `.apk` is signed — `apksigner verify --print-certs` → certificate SHA-256 `e7a69d1ab07fd469d79d5550c01af41ea5e9145bf574f4675243ca551294330b`; the `.ipk` and the `.wgt` are **unsigned** (no webOS SDK, no Tizen Studio)                   |
| The device       | **NOT RUN** — there is no television in the environment of the acceptance                                                                                                                                                                      |
| The walkthrough  | **NOT RUN** — the installation was not executed on a device (`REL-121`)                                                                                                                                                                        |
| The store status | the `.aab` is not submitted — the Play Console account of the owner is missing                                                                                                                                                                 |
| The open points  | the walkthrough on a device, the signatures of the two web packages, the submission to Google Play — [`../acceptance/T2-TV-ALPHA-ACCEPTANCE.md`](../acceptance/T2-TV-ALPHA-ACCEPTANCE.md) § 5                                                  |

---

## 9. Related documents

| Document                                                                                                                   | Content                                                               |
| -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [`./RELEASE-PLAN.md`](./RELEASE-PLAN.md)                                                                                   | the release model, the gates, the build and signing profile per track |
| [`./RELEASE-ANDROID.md`](./RELEASE-ANDROID.md)                                                                             | the runbook of the phone and tablet track `T1`                        |
| [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md)                                                           | the installation and sideloading instruction per platform             |
| [`../design/PLATFORM-ARCHITECTURE.md`](../design/PLATFORM-ARCHITECTURE.md) § 7.4                                           | the three television platforms and their package formats              |
| [`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md) | the change request that introduced the two new tracks                 |
