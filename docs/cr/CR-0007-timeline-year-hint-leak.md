# CR-0007 — The base hands out the answer of the Timeline mode in the hints

**Status:** proposed
**Date:** 2027-01-01
**Trigger:** Found by ROLE-03 (Game Engine Engineer) during the implementation
of the television tracks, 2027-01-01, in the work on the ten-foot shell.
**Proposed by:** ROLE-03 with ROLE-06 (QA & Test Engineer)
**Decision:** open — the owner decides

---

## 1. The finding

### 1.1 What the base does

The base censors the hints of a question against the **artist** and the
**title** of the song:

```rust
// core/phomu-core/src/session/prompt.rs:150
let hints: Vec<String> = song
    .hints
    .iter()
    .map(|hint| censor_hint(hint, &song.artist, &song.title))
    .collect();
```

`censor_hint` replaces every token of the artist or of the title with
`[XXX]` (`core/phomu-core/src/spoiler/censor.rs:26`). It knows nothing about
the **year**.

In the Timeline mode the answer of the round **is** the year of the song: the
players place the song on the timeline (`core/phomu-core/src/modes/timeline.rs`).
A hint that names the release year therefore carries the solution of the
round — and the base hands it out.

### 1.2 The measurement

How many songs carry their own release year in a hint? Measured over the
whole catalogue of the repository:

```bash
node -e "…src/data/songs/*.json…"
```

| Fact                                                   | Value    |
| ------------------------------------------------------ | -------- |
| Songs in the catalogue                                 | **1616** |
| Songs whose hints contain the release year of the song | **1422** |
| Share                                                  | **88 %** |

Examples from the catalogue:

| Song             | The hint of the catalogue (the catalogue carries it in German; the translation is shown here)       |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `Can I Kick It?` | "Recorded **1989**, when the three band members were only 18 or 19 years old."                      |
| `Take On Me`     | "The Norwegian band formed in **1982** in Oslo and later moved to London …"                         |
| `Back In Black`  | "The album was recorded over seven weeks from April to May **1980** at the Compass Point Studios …" |

### 1.3 What the user sees today: nothing

**No shell exploits this today.** Both shells keep the text hints of the
Timeline mode away from the screen:

- the **web shell** shows its own decade hints
  (`src/components/game/modes/timeline-hints.ts` — a generic hint of the
  decade, chosen from the translation), never the text hints of the song;
- the **ten-foot shell** shows no hint at all in the Timeline mode
  (`apps/tenfoot/src/hints.ts`).

So there is **no user-visible spoiler today**. The finding is about the
**contract**: the base hands a shell the solution of the round, and a shell
that renders the hints — a third-party shell, a future mode of the television
shell, a debugging view — would show the answer before the reveal.

`CORE-106` says that the solution must not reach the interface before the
answers are locked. The guarantee today rests on the discipline of two shells,
not on the base.

## 2. The proposed change

**The base censors the release year from the hints in the modes whose answer
is the year.**

```rust
// core/phomu-core/src/session/prompt.rs — the proposal
let hints: Vec<String> = song
    .hints
    .iter()
    .map(|hint| {
        let censored = censor_hint(hint, &song.artist, &song.title);
        if mode == GameMode::Timeline {
            censor_year(&censored, song.year)
        } else {
            censored
        }
    })
    .collect();
```

`censor_year` replaces the exact year — and only the year of the song — with
the same replacement as the artist and the title. The other years in a hint
stay: a hint that mentions the year 2015 is harmless when the song is from 1975.

**Why only the Timeline mode:** in the other modes the year is not the answer,
and a hint with a year is a good hint (it places the song in its epoch).

## 3. The alternatives

| Alternative                                         | Why it is not proposed                                                                                                                                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The base censors **every** year in every hint       | it destroys the hints: „Aufgenommen 1989" becomes „Aufgenommen [XXX]" in every mode, and the hints lose their meaning                                                                                              |
| The base delivers **no** hints in the Timeline mode | it takes the decision away from the players who want the textual hint; the decade hint is the cheat of the mode (`Cheat::TimelineDecadeHint`), not the replacement for the text hints                              |
| Nothing changes; the two shells keep the discipline | the guarantee rests on the memory of every shell that is written later — the base is the only place where the guarantee can be structural (`SHELL-114`)                                                            |
| The base rewrites the hints into decade hints       | that is a rule of a mode in the base, and it belongs to the Timeline mode — but it changes the text of the hints for every player and every mode, and the translation of the decade hints lives in the shell today |

## 4. The impact

| Field                         | Impact                                                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `CORE-106`                    | unchanged — the change **strengthens** the guarantee                                                                          |
| `CORE-109` (the base censors) | the censorship grows by one token: the release year in the Timeline mode                                                      |
| The web shell                 | no change — it does not render the text hints of the Timeline mode today                                                      |
| The ten-foot shell            | no change — it shows no hint in the Timeline mode                                                                             |
| The conformance corpus        | the vectors that compare the question of a Timeline round have to be checked: a changed hint payload is a changed observation |
| The catalogue                 | no change — the hints stay as they are; the base hides the year                                                               |

## 5. The work

1. `censor_year` in `core/phomu-core/src/spoiler/censor.rs` with a unit
   test: the year is replaced, another year stays, a year in a longer number
   is not replaced.
2. The call in `core/phomu-core/src/session/prompt.rs` guarded by the mode.
3. A test of the question view of a Timeline round: the hints carry no
   release year of the song.
4. The conformance vectors of the Timeline mode are replayed
   (`npm run check:conformance`); a divergence that the change causes is
   documented, not hidden.

## 6. The risk

| Risk                                                         | Probability | Impact                                        | Countermeasure                                                                     |
| ------------------------------------------------------------ | ----------- | --------------------------------------------- | ---------------------------------------------------------------------------------- |
| A hint becomes unreadable through the censorship of the year | medium      | the hint of the Timeline mode loses its value | the censorship replaces only the exact year of the song; the decade stays readable |
| The conformance corpus diverges                              | low         | the gate turns red                            | the vectors are replayed in the same change; a divergence is documented            |
| The change is not wanted                                     | low         | the base stays as it is                       | the owner decides — the change is proposed, not applied                            |

## 7. The decision

Decided on — by —: **open**.

| #   | Question                                                                    | Options                                                                                                                      | Recommendation                                                                            |
| --- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 1   | Shall the base censor the release year from the hints of the Timeline mode? | (a) yes, the guarantee belongs into the base; (b) no, the shells keep the discipline; (c) only the exact year, in every mode | **(a)** — the guarantee must be structural; the shells may be forgotten, the base cannot. |
