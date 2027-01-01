# ADR-0011 — The smart TV tracks and their package formats

**Status:** accepted
**Date:** 2027-01-01
**Owner role:** Chief Architect (ROLE-02), on the decision of the owner
**Related requirement IDs:** `SHELL-121`, `SHELL-122`, `SHELL-123`, `SHELL-124`, `PLAT-124`, `REL-119`, `REL-120`, `REL-121`
**Extends:** [`ADR-0006-binding-platform-track-order.md`](ADR-0006-binding-platform-track-order.md)
**Basis:** [`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md)

---

## Context

`ADR-0006` fixes the binding order of the platform tracks and names **one**
television track: `T2` "Google TV / Fire TV". The owner decided on 2027-01-01
that the programme covers **five** television platforms: Android TV, Google TV,
Fire TV, LG webOS and Samsung Tizen — and that every platform receives a
packaged, installable version that is **offered as a download**, with an
instruction for sideloading and installation.

Three facts force the decision:

1. **The platforms are not one platform.** Android TV, Google TV and Fire TV
   share the operating system Android (Fire OS is Android); webOS and Tizen do
   not. The owner asked for "APKs" for all five names, but webOS and Tizen
   accept no Android package. The fact table with the sources is in
   [`../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md`](../cr/CR-0006-smart-tv-shells-and-downloadable-packages.md)
   § 1.2.
2. **The order of `ADR-0006` does not name the two new platforms.** The
   decision of the owner adds tracks; the order must name them, otherwise the
   release plan has no rule for when a track may start.
3. **The distribution is not decided.** The store channel is the reviewed one;
   a television without a store account cannot install from a store, and the
   AGPL-3.0-or-later licence obliges every recipient of a distributed version
   to obtain its source (`CORE-002a`).

What is measured today: `ls apps` returns `android` — **no television shell
exists**, no `.apk`, no `.ipk` and no `.tpk` of Phomu has been built. This ADR
decides the architecture and the formats; it does not claim an implementation.

---

## Decision

1. **The television programme covers five platforms in three tracks.**

   | Track | Platforms                      | Shell                                             | Bridge                               |
   | ----- | ------------------------------ | ------------------------------------------------- | ------------------------------------ |
   | `T2`  | Android TV, Google TV, Fire TV | Kotlin/Compose, the source tree of `apps/android` | `platform/phomu-ffi` (UniFFI)        |
   | `T2a` | LG webOS                       | webOS application with the ten-foot layout        | `platform/phomu-wasm` (wasm-bindgen) |
   | `T2b` | Samsung Tizen                  | Tizen web application with the ten-foot layout    | `platform/phomu-wasm` (wasm-bindgen) |

2. **The binding track order is extended** to
   `T1 → T2 → T2a → T2b → T3a/T3b → T4 → T5`. `T0` (web) stays a peer that
   must stay green. The rule of `ADR-0006` is unchanged: a track starts its own
   Alpha work only after the preceding track has a green release candidate.

3. **The package format follows the operating system of the platform.**

   | Platform family                | Package                                                                                           |
   | ------------------------------ | ------------------------------------------------------------------------------------------------- |
   | Android TV, Google TV, Fire TV | `.apk` (the store channel delivers an `.aab`)                                                     |
   | LG webOS                       | `.ipk`                                                                                            |
   | Samsung Tizen                  | the signed Tizen web application — the `.tpk` that the Tizen Studio builds, containing the `.wgt` |

   **No APK is offered for webOS and none for Tizen.** A download area that
   offers a format the platform rejects promises an installation that cannot
   succeed.

4. **The minimum firmware generation is part of the track definition.**

   | Platform                       | Minimum                                                             | Reason                                                                 |
   | ------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------------------------- |
   | webOS                          | **6.0** (2021 models)                                               | the webOS browser supports WebAssembly, which the WASM bridge needs    |
   | Tizen                          | **5.0** (2018 models and newer)                                     | the Tizen web engine supports WebAssembly, which the WASM bridge needs |
   | Android TV, Google TV, Fire TV | the generation with the leanback feature and a current store policy | the `sdkVersion` itself is an open check point of the release plan     |

5. **The store channel stays the primary channel** where the platform has one
   (Android TV, Google TV, Fire TV — Google Play). The **download area** is the
   additional channel of every native track and the **only** channel of the
   platforms without a third-party store route for consumer televisions
   (webOS, Tizen). The download entry carries the artifact, the SHA-256
   checksum, the version label, the signature information, the source of the
   corresponding version and the installation instruction of the platform.

6. **One signing key per platform.** The key of the Android-based
   televisions, the key of webOS and the key of Tizen are three different
   keys. A key that is compromised on one platform must not unlock another.
   The separation between the test and the release environment happens at the
   store level (a separate app id and a separate listing), not through a
   second key.

7. **The installation instruction is part of the release**, not an appendix:
   [`../guides/INSTALL-SMART-TV.md`](../guides/INSTALL-SMART-TV.md). It is
   executed on a real device of the declared generation at least once per
   release (`REL-121`).

---

## Consequences

### Positive

- The programme names the platforms that the market actually has, and every
  platform has a defined package format, a defined installation path and a
  defined distribution channel.
- The shell stays a shell: the rules remain in the shared core, so the
  ten-foot surface cannot fork the game.
- The webOS and the Tizen shell reuse the existing WASM bridge and the existing
  web rendering; only the ten-foot layout and the remote navigation are new.
- The download area satisfies the AGPL obligation on the native tracks
  (`CORE-002a`) and serves the televisions without a store account.

### Negative / Trade-offs

- Three tracks instead of one mean three build pipelines, three signing
  identities and three acceptance documents.
- The two non-Android platforms need a real device each; the team owns none
  today (risk of `CR-0006` § 9).
- The webOS and the Tizen shell depend on the browser engine of the
  television — the WASM bridge sets the minimum generation and cuts the
  device range of the older models.
- The download area is a second way into the user's device and therefore a
  second attack surface; it is signed, checksummed and carries the source.

### What the decision makes impossible

- An APK for a webOS or a Tizen television — and with it the idea of one
  installer for all five platforms.
- One signing key for all platforms.
- The store as the only distribution channel for the native tracks.
- The television programme as a single track in the order of `ADR-0006`.

---

## Rejected alternatives

- **One television track with one package format for all platforms.** Rejected
  because webOS and Tizen accept no Android package; the promise could not be
  kept at the installation.
- **A web application in the browser of the television instead of a native
  package.** Rejected because the browser of a television is not a platform the
  programme can support, and the projector surface needs a second screen.
- **The store as the only channel.** Rejected because a television without a
  store account cannot install from a store, and the source obligation of the
  AGPL needs a place.
- **The download area as the primary channel.** Rejected because the review of
  the store is a quality gate for the Android-based televisions and it must
  not be bypassed for the platforms that have one.
- **One signing key for all platforms.** Rejected because a compromised key
  would then unlock every platform at once.
- **Two keys per platform (test and release).** Rejected by the owner on
  2027-01-01 in favour of one key per platform; the separation of the
  environments happens at the store level.

---

## Verification

| Check                                            | Command / Location                                                                                                           |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| The order of the tracks names the two new tracks | `docs/releases/RELEASE-PLAN.md` § 3.2, `docs/spec/REQUIREMENTS-PLATFORM.md` § 0.4                                            |
| The package format of every platform             | `docs/releases/RELEASE-PLAN.md` § 7.2, § 7.2a, § 7.2b, § 7.8                                                                 |
| The signature of a published package             | `apksigner verify --print-certs` (Android), the webOS Dev Manager, the Tizen Studio                                          |
| The checksum of a published package              | `shasum -a 256 <artefact>` against the download entry                                                                        |
| The installation on a real device                | the walkthrough record of the track (`REL-121`)                                                                              |
| No APK for webOS or Tizen                        | `grep -rn "\.apk" docs/releases/RELEASE-SMART-TV.md docs/guides/INSTALL-SMART-TV.md` — the file endings of the tables of § 1 |
| The rules are not re-implemented in the shells   | `npm run check:conformance`                                                                                                  |
