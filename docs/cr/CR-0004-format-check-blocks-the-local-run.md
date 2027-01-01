# CR-0004 — The format check blocks the local run, and the pipeline runs the combined gates

**Status:** implemented
**Date:** 2026-12-31
**Trigger:** The owner of the repository asked for parity between the pipeline and the local run (branch `main`, commit `a688ef6`): the format job of the pipeline blocks the pipeline, the local run only warned about it.
**Proposed by:** ROLE-06 (QA & Test Engineer)
**Reviewed by:** ROLE-01 (Product & Requirements Steward), ROLE-06
**Decision:** accepted — 2026-12-31, by the owner of the repository

---

## 1. Problem

The observed state before the change:

1. **The local run was weaker than the pipeline.** The format job of the
   pipeline blocks the pipeline (`.github/workflows/ci.yml`, job `format`),
   but the local run reported the same check as a warning only
   (`scripts/local-ci.sh`, step 4, `run_check … "true"`). A green
   `npm run local-ci` therefore did not mean that the pipeline would be
   green.
2. **The pipeline and the local run called different gates.** The pipeline
   called the gates one after another as separate steps (i18n, doc links,
   file size, doc language, licence, Cloudflare headers, workflows,
   catalogue artefact, configuration names, link matcher, bridge surface,
   module boundaries), the local run called `npm run check:all`. Two lists
   drift apart silently.
3. **Three self-tests ran in one place only.** The self-test of the file
   size gate (`check:file-size:test`), the self-test of the bridge surface
   gate (`check:bridge-surface:test`) and the self-test of the module
   boundary gate (`check:module-boundaries:test`) were not part of
   `npm run check:all` — they were called by the pipeline only.
4. **The Rust base was untested locally.** The pipeline runs
   `cargo test --workspace --locked` and `npm run check:conformance`; the
   local run ran neither.
5. **The pipeline depended on a hosted image that changes under it.** The
   jobs ran on `ubuntu-latest`; the migration of that label to Ubuntu 26
   broke the Playwright installation once already (the comment of the
   `e2e` job names the incident).

## 2. Proposed change

- `scripts/check-all.mjs`: the combined run gets the three missing
  self-tests — `check-file-size.test.mjs`, `check-bridge-surface.mjs
--self-test`, `check-module-boundaries.test.mjs` — and the self-test of
  the link matcher (`lib/link-match.test.mjs`). Every self-test runs
  directly after the gate it belongs to.
- `.github/workflows/ci.yml`: the job `quality-gates` calls
  `npm run check:all` instead of the single steps, so that the pipeline and
  the local run execute the same list. Every job runs on
  `runs-on: self-hosted`; no job uses `ubuntu-latest` or `macos-latest`.
- `scripts/local-ci.sh`: the format check becomes blocking (the same
  behaviour as the pipeline). The run gets the tests of the Rust base
  (`cargo test --workspace --quiet`) and the conformance comparison
  (`npm run check:conformance`); both need the Rust toolchain and are
  skipped with a message on a machine without `cargo`.

## 3. Rationale

- **NFR-005** asks for one gate over the entire pipeline: a gate that
  checks only a part creates a false sense of security. The same call
  (`npm run check:all`) in both places is the shortest way to keep the
  local run and the pipeline equal.
- **NFR-006** required a format check that does not block. That
  requirement is changed by this change request — the reason is the
  difference between the two places described in section 1: a check that
  only warns in the local run teaches the opposite of what the pipeline
  teaches.
- **BUILD-CONTRACT §7.1**: a gate that has never been seen red is not a
  gate. A self-test that runs in one place only is a self-test that can
  be forgotten.
- **QUALITY.md §2**: the gates belong into the pipeline and into
  `npm run local-ci`. Both are now true of every gate of the repository.

## 4. Affected requirements

| ID                        | Impact                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `NFR-005`                 | changed — the order of the local run now includes the format check as a blocking step, the Rust core tests and the conformance comparison |
| `NFR-006`                 | changed — the format check blocks the pipeline and the local run; the scope of the files of the commit stays                              |
| `QUALITY.md §2`           | unchanged — the gates are the same, they now run in one call                                                                              |
| all other requirement IDs | unchanged                                                                                                                                 |

## 5. Affected architecture

No change of `src/`, `core/`, `platform/` or `e2e/`. The change touches
the quality gates (`scripts/check-all.mjs`), the pipeline definition
(`.github/workflows/ci.yml`), the local runner (`scripts/local-ci.sh`) and
the documentation that describes them (`REQUIREMENTS.md`, `ROADMAP.md`,
`docs/GETTING-STARTED.md`, `WHERE_TO_CHANGE.md`, `CHANGELOG.md`).

## 6. Affected platforms

- **CI**: the `quality-gates` job calls the combined run; all jobs run on
  the self-hosted runners of the project.
- **Local run**: the format check blocks; the Rust core tests and the
  conformance comparison are added.
- **Web and mobile**: unchanged.

## 7. Impact on the milestones

- **M3 (quality gates)**: the gap `GAP-01` stays open — the format check
  over the whole repository is still red. What changes is the weight of
  the gap: the per-commit gate blocks, so new code that breaks the style
  stops the run instead of warning.
- No milestone is moved, split or postponed.

## 8. Impact on acceptance and tests

| Check                            | Command                       | Result         |
| -------------------------------- | ----------------------------- | -------------- |
| Combined gates                   | `npm run check:all`           | 21 gates green |
| Workflow syntax                  | `npm run check:workflows`     | green          |
| File size of the changed files   | `npm run check:file-size`     | green          |
| Shell syntax of the local runner | `bash -n scripts/local-ci.sh` | green          |

The negative self-tests of the gates are part of `npm run check:all` after
this change; they are no longer steps of the pipeline alone.

## 9. Risks

| Risk                                                                    | Probability of occurrence | Impact                                               | Countermeasure                                                                                                  | Owner   |
| ----------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------- |
| The local run fails on a commit with a style deviation                  | high                      | the commit has to be formatted — this is the purpose | the gate only checks the files of the commit (`scripts/check-format.mjs`), the untouched files stay as they are | ROLE-06 |
| The self-hosted runner is not registered, the pipeline waits            | medium                    | the pipeline does not start                          | the runner of the project is registered with the label `self-hosted`; the fallback is `npm run local-ci`        | ROLE-06 |
| The conformance comparison needs a Rust toolchain that is not installed | medium                    | the step is skipped, the base stays untested         | the skip is printed with the reason; `cargo` is part of the setup of the runner                                 | ROLE-06 |
| The `quality-gates` job needs more time than before                     | medium                    | the job fails on the clock                           | the limit was raised to 45 minutes, the combined run measures the gates and the gate evidence                   | ROLE-06 |

## 10. Rollback

1. `git revert` the commit of this change request.
2. The format check in `scripts/local-ci.sh` returns to the non-blocking
   flag `"true"`, the three self-tests leave `scripts/check-all.mjs`, the
   pipeline returns to the single steps and to `runs-on: ubuntu-latest`,
   and the Rust core tests and the conformance comparison leave
   `scripts/local-ci.sh`.
3. `npm run check:all` and `npm run check:workflows` confirm the state
   before the change.

## 11. Decision

Decided on 2026-12-31 by the owner of the repository: **accepted**.

The requirement `NFR-006` is changed in the same commit as the change
request. `NFR-005` describes the new order of the local run. The
documentation that names the old behaviour (`ROADMAP.md` gap `GAP-01`,
`docs/GETTING-STARTED.md`, `WHERE_TO_CHANGE.md`) is updated in the same
commit.
