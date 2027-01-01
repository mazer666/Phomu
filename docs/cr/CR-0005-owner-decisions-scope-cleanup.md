# CR-0005 — Six owner decisions on the open gaps: the anti-spoiler rule, the phase model, the dead configuration, the export budget

**Status:** approved
**Date:** 2027-01-01
**Trigger:** The owner read the open gaps of [`REQUIREMENTS.md`](../../REQUIREMENTS.md) (section "Open gaps") and the failing export budget of [`docs/BEST_IN_CLASS.md`](../BEST_IN_CLASS.md) §3, and took six decisions. The decisions were made outside the repository. This change request records them, and it makes the documentation of the product match them.
**Proposed by:** ROLE-01 (Product & Requirements Steward), ROLE-03 (Game Engine Engineer), ROLE-04 (UI/UX Engineer), ROLE-06 (QA & Test Engineer), ROLE-08 (Documentation Lead)
**Reviewed by:** ROLE-01 (owner review), ROLE-02 (Chief Architect), ROLE-07 (Security & Privacy Manager)
**Decision:** accepted — 2027-01-01, by the owner of the repository

---

## 1. Problem

Six points of the product stood open, and each of them made the documentation promise more than the code delivers. The observed state, with the evidence:

### 1.1 The anti-spoiler rule of the entry card is stricter than the product (GAP-027, W-34)

Rule 2 of [`LLM.md`](../../LLM.md) asks that before the answers are locked, no title, no artist and no album cover may lie "in the DOM or in the state". The question phase mounts the provider player in the DOM (`src/components/game/MusicPlayer.tsx:300-307`, `:361-363`), hidden behind `SwipeToShow` (`src/components/game/music/SwipeToShow.tsx:18-72`). The DOM clause of the rule is therefore not met (`REQUIREMENTS.md:1533`, W-34; `REQUIREMENTS.md:1574`, GAP-027).

Two requirements of the product already describe the behaviour that the code has: `CORE-005` asks that title, artist, cover and streaming metadata are "not visible to the guessing players" (`REQUIREMENTS.md:85`), and `MEDIA-015` asks that concealed media "stays blurred and inert behind a deliberate swipe gesture" (`REQUIREMENTS.md:830`). The entry card was the only place that asked for more.

### 1.2 The phase model declares a phase that no code path enters (GAP-010)

`src/types/game-state.ts:28-33` declares five phases, among them `locked-in` (`:31`). The store is only ever advanced to `reveal` (`src/app/game/_lib/useGameRoundActions.ts:88`, `:169`); the three places that read the name only map it (`src/components/projector/projector-meta.ts:68`, `src/components/game/GamePhaseArea.tsx:176`, `src/hooks/useGameAudioCues.ts:10`). The base keeps its own internal `RoundPhase::LockedIn` (`core/phomu-core/src/rules/phase.rs:32`).

### 1.3 A switch and a group of constants promise what they do not deliver (GAP-014, GAP-017, GAP-022, GAP-026)

- `onlyQRCompatible`: the switch of the lobby (`src/components/lobby/RulesAndExtrasStep.tsx:124-152`) filters on `isQRCompatible` (`src/utils/song-picker.ts:63-67`), but every song of the catalogue carries `isQRCompatible: true`. The filter cannot change the pool.
- `FORCE_REMOVE_DUPLICATE_YEARS` (`src/config/game-config.ts:320`): the definition is the only occurrence in the shell.
- `MIN_ROUNDS_TO_PLAY = 10` and `MAX_ROUNDS_TO_PLAY = 30` (`src/config/game-config.ts:64-65`) against the slider of the lobby (minimum 5, maximum 500, `src/components/lobby/EndingConditionStep.tsx:154-155`) and the presets 5, 10, 15 and 20 (`:12`).
- Eight further constants are read nowhere: `ALL_GAME_MODES` (`:303`), `SPOTIFY_PREVIEW_DURATION` (`:85`), `COUNTDOWN_SECONDS` (`:84`), `DEFAULT_UNLOCK_METHOD` (`:317`), `MAX_CARDS_PER_SET` (`:329`), `CARD_WIDTH_MM` (`:326`), `CARD_HEIGHT_MM` (`:327`), `CARD_BLEED_MM` (`:328`).

### 1.4 The fallback and the cover variant (GAP-025, GAP-011)

- The mode filter falls back to the full pool without any message (`src/utils/song-picker.ts:59-70`).
- `links.coverLink` is set in no song of the catalogue. The variant "Cover oder Original?" therefore never has a cover to show (`src/components/game/modes/CoverConfusionMode.tsx:55-57`, `src/utils/mode-rules.ts:197`).

### 1.5 The export budget measures the media, not the shell (item 2.7, `BEST_IN_CLASS.md` §3)

`out/covers/` holds `138.04 MiB` (`144,746,888 B`, `1,649` files) of the `142.73 MiB` export (`docs/BEST_IN_CLASS.md` §3). The single budget `exportTotal ≤ 20 MB` therefore cannot be met while the covers live inside the export, and it says nothing about the size of the shell.

### 1.6 Three more switches promise what they do not deliver (GAP-019, GAP-020, GAP-024)

- `overrideGovernance`: shown in the reveal menu (`src/components/game/RevealPowerMenu.tsx:55-61`) and in the settings (`src/app/settings/governance/page.tsx:32-34`). There is no role, no co-host identity and no majority decision anywhere in the product.
- `hintReleasePolicy` and `aiQueueStrategy`: shown in the settings (`src/app/settings/governance/page.tsx:48-67`). There is no AI hint generation in the product code.
- `chipsEnabled`: persisted in the state (`src/types/game-state.ts:102`), while the source of truth is `ENABLE_CHIPS_BETTING: false` (`src/config/game-config.ts:323`). There is no chips mechanic.

---

## 2. The six decisions

| #   | Gap                                | Decision of the owner                                                                                                                                                            | Where it lands                                                                                               |
| --- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| D1  | GAP-027, W-34                      | The anti-spoiler rule is sharpened to "not visible, inert, reachable only after an explicit user action (SwipeToShow)"                                                           | `LLM.md` rule 2, `REQUIREMENTS.md` (`CORE-005`, `MEDIA-015`, W-34, GAP-027)                                  |
| D2  | GAP-010                            | The phase model has four phases: drawing, question, reveal, scoring. `locked-in` goes away.                                                                                      | `src/types/game-state.ts`, the projector, the phase area, the audio cues                                     |
| D3  | GAP-014, GAP-017, GAP-022, GAP-026 | The placebo switch `onlyQRCompatible` goes away, the dead constants go away, and the limits of the rounds match the lobby (`MIN_ROUNDS_TO_PLAY = 5`, `MAX_ROUNDS_TO_PLAY = 500`) | `src/config/game-config.ts`, `src/components/lobby/RulesAndExtrasStep.tsx`                                   |
| D4  | GAP-025, GAP-011                   | The soft fallback is the intended behaviour and is documented as such. The unused `coverLink` branch is **Later** and goes away from the interface.                              | `src/utils/song-picker.ts`, `src/components/game/modes/CoverConfusionMode.tsx`                               |
| D5  | item 2.7, `BEST_IN_CLASS.md` §3    | The export budget is split: the shell without media stays at or below `20 MiB`, the payload of one round stays at or below `150 KB` per image                                    | `docs/BEST_IN_CLASS.md` §3, `docs/remediation/STATUS.md` item 2.7                                            |
| D6  | GAP-019, GAP-020, GAP-024          | The ineffective switches are cleaned up. The internal types stay as **Later**.                                                                                                   | `src/app/settings/governance/page.tsx`, `src/components/game/RevealPowerMenu.tsx`, `src/types/game-state.ts` |

### D1 — The anti-spoiler rule

Rule 2 of `LLM.md` reads, from now on:

> **The anti-spoiler protection is sacred.** Before the answers are locked, no title, no artist and no album cover may be **visible**. The elements that carry them are **inert**, and they become reachable only after an **explicit user action** (the swipe gesture of `SwipeToShow`). That applies to the task metadata as well, not only to the visible text.

The clause "in the DOM or in the state" goes away. The promise of the product is the one that `CORE-005` and `MEDIA-015` already carry: the identity of the song is not visible, not operable and not reachable through the accessibility tree before the reveal. `GAP-027` and W-34 are closed by this decision, with the rule and the code in agreement.

### D2 — The phase model has four phases

The round has four phases: `drawing`, `question`, `reveal`, `scoring`. The phase `locked-in` leaves the type of the shell and every place that only maps its name. The locking semantics of the Lyrics Labyrinth (W-04) are **not** a promise of the product; no locking phase is built. The base keeps its own internal state machine; the shell never enters the locking phase.

### D3 — The placebo switch and the dead constants

- The switch `onlyQRCompatible` leaves the lobby. The catalogue has no song without a physical card, so the switch cannot do what it says.
- `MIN_ROUNDS_TO_PLAY` becomes `5` and `MAX_ROUNDS_TO_PLAY` becomes `500`, so that the constants match the slider of the lobby (`min 5`, `max 500`) and the presets `5 / 10 / 15 / 20` stop contradicting each other.
- The constants that are read nowhere leave the configuration: `ALL_GAME_MODES`, `SPOTIFY_PREVIEW_DURATION`, `COUNTDOWN_SECONDS`, `DEFAULT_UNLOCK_METHOD`, `FORCE_REMOVE_DUPLICATE_YEARS`, `MAX_CARDS_PER_SET`, `CARD_WIDTH_MM`, `CARD_HEIGHT_MM`, `CARD_BLEED_MM`.

### D4 — The soft fallback and the cover variant

- The soft fallback of the mode filter is the intended behaviour: a round has to stay playable, and the pilot learns about the fallback from the documentation. `GAP-025` is closed with this wording.
- `links.coverLink` stays a **Later** type of the song, but the branch that reads it leaves the interface of the Cover Confusion variant, because no song carries the field. The label that named the state of the variant (`COVER-VERSION AKTIV`) is not shown any more. `GAP-011` is **Later** with a named condition: the variant returns when the catalogue carries cover links.

### D5 — The export budget is split

The single budget `exportTotal ≤ 20 MB` becomes two budgets:

| Budget                             | Target value                   | Current state                                                                                                                                                                    |
| ---------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The shell of the app without media | at or below `20 MiB`           | `4.69 MiB` (`4,917,475 B`) — **PASS**                                                                                                                                            |
| The payload of one round           | at or below `150 KB` per image | `0` of `1,650` covers are above `150 KB` (`153,600 B`), the largest one `149.91 KiB` (`153,503 B`) — **PASS** (the `89` oversized covers were re-encoded in place on 2027-01-01) |

The figure of the shell is the difference between the total of the export and `out/covers/` of the same run: `149,664,363 B` − `144,746,888 B` = `4,917,475 B` (`4.69 MiB`, the Turbopack build of commit `36a2d7e`, `docs/BEST_IN_CLASS.md` §3).

### D6 — The switches that promise nothing

The ineffective switches leave the interface: the switch of the override governance in the reveal menu and in the settings, the switch of the hint release policy, the switch of the AI queue strategy. The internal types stay and stay **Later** (`src/types/game-state.ts:93`, `:96`, `:99`, `:102`), so that a later version of the product can use them without a second change of the data model.

---

## 3. Rationale

- **D1** removes a promise that the product cannot keep without a second player container, and it puts the entry card in line with `CORE-005` and `MEDIA-015`, which describe the behaviour of the shell. The anti-spoiler promise stays strong: not visible, inert, and reachable only after an explicit user action.
- **D2** removes a phase that no code path enters. A phase that no code enters is a promise on paper; the browser test of the anti-spoiler promise (`e2e/anti-spoiler.spec.ts`, 2/2 green) proves the promise of the four phases.
- **D3** removes switches and constants that no path reads. A switch in the lobby that cannot change anything costs the trust of the pilot; a constant with two different values in the shell and in the lobby is a defect waiting for a report.
- **D4** keeps a round playable. A hard error would stop a party in the middle of the game, and a warning would be a new interface element without a purpose.
- **D5** makes the budget say what it should measure. The size of the shell and the size of the media are two different questions, and the party pays for both.
- **D6** keeps the data model stable and the interface honest. A switch that promises a role model and delivers nothing is worse than no switch at all.

---

## 4. Affected requirements

| ID                        | Impact                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `CORE-005`                | changed — the acceptance names the visibility, the inertness and the explicit user action (D1)                                              |
| `MEDIA-015`               | unchanged — the requirement already describes the decided behaviour (D1)                                                                    |
| `CORE-006`                | changed — the acceptance cites `PHOMU_CONFIG.ALL_GAME_MODES`, a constant that D3 removes; the citation has to be rewritten with the removal |
| `GAME-001`, `GAME-002`    | changed — the phase model of the round has four phases (D2)                                                                                 |
| `GAME-019`, `GAME-020`    | unchanged — the requirement of the year duplicates stays; the constant that never controlled it goes away (D3)                              |
| `GAME-034`, `GAME-035`    | changed — the interface branch of the Cover Confusion variant leaves the product (D4)                                                       |
| `GAME-040`                | changed — the override governance stays **Later**, the switch leaves the interface (D6)                                                     |
| `GAME-043`, `GAME-045`    | changed — the soft fallback of the mode filter is documented as the intended behaviour (D4)                                                 |
| `LOBBY-014`               | changed — the limits of the rounds are `5` and `500` and match the lobby (D3)                                                               |
| `LOBBY-023`               | changed — the switch of the QR compatibility leaves the lobby (D3)                                                                          |
| `MEDIA-001` … `MEDIA-018` | changed — the unused media constants leave the configuration (D3)                                                                           |
| `NFR-008`                 | changed — the budget of the export is split into the shell and the payload of one round (D5)                                                |
| `NFR-009`, `NFR-011`      | unchanged                                                                                                                                   |
| W-04, W-30                | closed — the locking semantics of the Lyrics Labyrinth are not a promise of the product (D2)                                                |
| W-34                      | closed — the rule of the entry card matches the code (D1)                                                                                   |
| all other requirement IDs | unchanged                                                                                                                                   |

---

## 5. Affected architecture

- The **state** of the shell loses the phase `locked-in` (`src/types/game-state.ts:28-33`). The persisted switches that promise nothing keep their type (`src/types/game-state.ts:93-108`) and lose their switch; their value stays at the default of the configuration.
- The **configuration** of the shell loses the constants that are read nowhere and gets two new values for the limits of the rounds (`src/config/game-config.ts`).
- The **components** lose the placebo switches: the lobby (`src/components/lobby/RulesAndExtrasStep.tsx`), the reveal menu (`src/components/game/RevealPowerMenu.tsx`), the settings (`src/app/settings/governance/page.tsx`) and the Cover Confusion variant (`src/components/game/modes/CoverConfusionMode.tsx`).
- The **base** keeps its own constants (`core/phomu-config/src/session.rs:55`, `:60`) and its own internal phase machine (`core/phomu-core/src/rules/phase.rs`). The projection for the native shells (`apps/android/scripts/generate-config-projection.mjs:47-48`) carries the names of the limits of the rounds and has to follow the new values.
- The dependency direction does not change. No layer reaches upward, and no constant gets a second home.

---

## 6. Affected platforms

- **Web**: the shell of the app, the lobby, the settings, the reveal menu, the Cover Confusion variant and the projector.
- **Native shells**: the projection of the configuration of the shell (`apps/android/scripts/generate-config-projection.mjs`) names `MIN_ROUNDS_TO_PLAY`, `MAX_ROUNDS_TO_PLAY` and `COUNTDOWN_SECONDS`; it has to follow the decisions D3.
- **Deployment**: the budget of the export changes its meaning (D5). The covers leave the repository and are delivered per round; that is a delivery change, not a hosting change.
- **CI**: no gate is added or removed by this change request.

---

## 7. Impact on the milestones

- **M3 (quality gates)**: the bundle budget of `docs/BEST_IN_CLASS.md` §3 gets two budgets (D5). The gate `npm run check:all` keeps its 28 gates.
- No milestone is moved, split or postponed.
- The open gaps `GAP-010`, `GAP-011`, `GAP-014`, `GAP-017`, `GAP-019`, `GAP-020`, `GAP-022`, `GAP-024`, `GAP-025`, `GAP-026` and `GAP-027` stop being open questions of the product: they are decisions now.

---

## 8. Impact on acceptance and tests

| What                                    | Where                                                                                                    | What has to happen                                                                                                                                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The anti-spoiler promise in the browser | `e2e/anti-spoiler.spec.ts` (2/2 green)                                                                   | stays green; the rule of the entry card names the same promise                                                                                                                                 |
| The four phases                         | `src/types/game-state.ts`, `src/components/projector/projector-meta.ts`, `src/hooks/useGameAudioCues.ts` | the names of the phases and their translations change; the tests of the store change with them                                                                                                 |
| The limits of the rounds                | `src/components/lobby/EndingConditionStep.tsx:154-155`                                                   | the slider and the constants agree; the base test `the_lobby_round_preset_below_the_minimum_is_documented` (`core/phomu-config/src/lib.rs:86`) has to change, because `5 < 10` no longer holds |
| The citation of `CORE-006`              | `REQUIREMENTS.md:98`                                                                                     | the acceptance no longer names `PHOMU_CONFIG.ALL_GAME_MODES`                                                                                                                                   |
| The export budget                       | `docs/BEST_IN_CLASS.md` §3                                                                               | two budgets, two measurements, two commands                                                                                                                                                    |
| The cover payload                       | `public/covers`                                                                                          | a measurement of the size of one image, with the number of images above `150 KB`                                                                                                               |

No test is skipped, ignored or commented out by this change request. Every hardening that this change request removes has a negative test in the past and loses its reason with the switch; every switch that remains keeps its test.

---

## 9. Risks

| Risk                                                                                   | Probability of occurrence | Impact                                                | Countermeasure                                                                                                                                   | Owner   |
| -------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------- |
| The base and the shell disagree about the phase names                                  | medium                    | the game refuses to start with `invalidConfiguration` | the base keeps its internal machine; the shell sends only the four phases; the gate `npm run check:config-vocabulary` compares both vocabularies | ROLE-02 |
| The limits of the rounds in the native shells keep the old values                      | medium                    | the shells disagree with the web shell                | the projection `apps/android/scripts/generate-config-projection.mjs` is updated in the same commit as the constants                              | ROLE-02 |
| A stored session of an older version carries a phase or a switch that no longer exists | medium                    | an old session cannot be read back                    | the read path of the persisted state tolerates the missing values; the change keeps the defaults of the configuration                            | ROLE-03 |
| The covers leave the repository, and a round cannot load its image                     | medium                    | the cover of the round stays empty                    | the delivery of the covers gets its own measurement before the move; the budget of `150 KB` per image stays the target                           | ROLE-04 |
| The entry card loses the strict wording of the rule                                    | low                       | a reader of the entry card believes a weaker promise  | the wording names the three concrete properties: not visible, inert, reachable only after an explicit user action                                | ROLE-08 |

---

## 10. Rollback

1. `git revert` the commits that carry the decisions.
2. The phase `locked-in` returns to `src/types/game-state.ts`, the constants return to `src/config/game-config.ts` (with `MIN_ROUNDS_TO_PLAY = 10` and `MAX_ROUNDS_TO_PLAY = 30`), the switches return to the lobby, the reveal menu and the settings, and the cover branch returns to the Cover Confusion variant.
3. The single export budget returns to `docs/BEST_IN_CLASS.md` §3 and to `docs/remediation/STATUS.md` item 2.7.
4. `npm run check:all` and `cargo test --workspace --quiet` confirm the state before the change.

---

## 11. Decision

Decided on 2027-01-01 by the owner of the repository: **accepted**.

The six decisions D1 to D6 are the state of the product from now on. The documentation that named the old behaviour is updated in the same commit: `LLM.md` (rule 2), `REQUIREMENTS.md` (the open gaps `GAP-010`, `GAP-011`, `GAP-014`, `GAP-017`, `GAP-019`, `GAP-020`, `GAP-022`, `GAP-024`, `GAP-025`, `GAP-026`, `GAP-027` and the row W-34), `docs/remediation/STATUS.md` (item 2.7), `docs/BEST_IN_CLASS.md` (§3 and §11) and `CHANGELOG.md`.

The code that carries the decisions lives in the branches that touch the shell, the configuration and the interface. This change request is the record; it does not claim that the code already carries the decisions.
