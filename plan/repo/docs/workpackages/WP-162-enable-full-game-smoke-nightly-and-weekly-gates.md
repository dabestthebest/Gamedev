# WP-162: Enable full-game smoke, nightly and weekly gates

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md), [WP-156](WP-156-record-victory-warnings-score-and-replay-history.md), [WP-157](WP-157-apply-difficulty-to-simulation-and-setup.md), [WP-161](WP-161-run-determinism-and-golden-suites.md) |
| Unblocks | [WP-163](WP-163-qualify-complete-game-ai-behaviours.md), [WP-197](WP-197-tune-upkeep-and-technology-pacing.md) |
| Human checkpoint | PT-4 |
| Owned rules | `TEST-500..TEST-550`, `TEST-900`, `TEST-920` |

## Scope and deliverables

Check each gate population and disposition; retain F1's two-major WARN and use F2's fallback only after the timed reference-runner trigger and contract approval.

- **Owns in the game repo:** `.github/workflows/nightly.yml`, `.github/workflows/weekly.yml`, `.github/workflows/ci.yml`, `tools/sim/**`, `docs/architecture.md`, `tests/acceptance/wp-162-enable-full-game-smoke-nightly-and-weekly-gates.test.ts`, `docs/progress/log/WP-162.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Gates

Canonical input: [testing-balance.md](../design/testing-balance.md#29-gates).

- **TEST-500** Each gate has a metric, a population, a target band and a fail band. A value inside the target band is PASS; inside the fail band only, WARN; outside it, FAIL. A population below `GATE_MIN_SAMPLE`, or a median "not reached", gives N/A, which counts as WARN. A row whose fail band reads "WARN only" is never FAIL: a value outside its target is WARN. While `GATE_LAND_OUT_ACTIVE` is false, N24 reports WARN where its fail band gives FAIL; the first work package of type `tuning` sets the constant to true in the PR that ends its calibration (TEST-695), whatever N24's value is then, and N24 gates from that night on. Any FAIL makes the run exit with code 1 (except under `--gate calibration`, TEST-400). In the calibration rules (TEST-600 to TEST-695), a gate passes when its status is PASS or WARN and fails when it is FAIL.
- **TEST-510** `sim:smoke` (ARCH Table 2.3: 10 games, seed 1, `mapsize.medium`, `maptype.continents`, 4 majors, `--max-turns 350`) passes when all of these hold: 0 exceptions, invariant errors and engine errors; every game ends with `VictoryAchieved` by turn 350; and the architecture.md Table 3.16 rows that are measured by `sim` with gate "PR" hold. The job times out after `SIM_SMOKE_TIMEOUT_S`.
- **TEST-520** `sim:nightly` (200 games, seed 1000, table 3.5, `--max-turns` at its default) evaluates table 3.6, as `SIM_NIGHTLY_SHARDS` shards merged by `--merge`.
- **TEST-530** The ruling A17 pacing targets apply at every player count (ruling F1). Each of N02 to N13 is evaluated twice, with the same bands: over games with 3 or 4 majors (the gate's own row) and over 2-major games (its **2-major row**, reported as `<gate>/2M`, for example `N03/2M`). While `GATE_TWO_MAJOR_ACTIVE` is false, a 2-major row reports WARN where its fail band gives FAIL; the first work package of type `tuning` sets the constant to true in the PR that ends its calibration (TEST-695), the same PR that sets `GATE_LAND_OUT_ACTIVE` (TEST-500), whatever the 2-major rows read then, and they gate from that night on. A 2-major row's FAIL is a FAIL of its gate for TEST-540 (the issue names `<gate>/2M`) and TEST-600. If the 2-major domination median (the domination row of `N03/2M`) is below T150, the lever is the one ruling F1 names: units-combat.md adds to UNIT-630 a combat-strength bonus, as a named constant, for an original capital still held by its founder. It is a planner change, not a calibration step: no table 3.8 knob moves domination timing (TEST-695).
- **TEST-540** Each failing nightly or weekly gate opens one issue titled `nightly: <gate> FAIL (<value>; fail band <lo>-<hi>)`, with the report attached. An open issue for the same gate is updated instead of duplicated. The issue closes after `GREEN_NIGHTS_TO_CLOSE` consecutive passes.
- **TEST-550** The weekly difficulty batch (`--gate difficulty`) plays 60 games at `diff.chieftain` and 60 at `diff.emperor` (seed 9000, `mapsize.medium`, `maptype.continents`, 4 majors). Its games are spectator setups, so every seat plays the tested level's AI row. It fails on any N01 failure, an Emperor median victory turn below `GATE_EMPEROR_MEDIAN_MIN`, or a Chieftain median above `GATE_CHIEFTAIN_MEDIAN_MAX`. Everything else is report-only.

### 2.15 CI jobs

Canonical input: [testing-balance.md](../design/testing-balance.md#215-ci-jobs).

- **TEST-900** CI runs the jobs of table 3.11. Required jobs run on every PR. Nightly jobs run at 03:00 UTC on `main`; weekly jobs run on Sundays at 05:00 UTC.
- **TEST-920** Playwright retries once. A test that passes only on retry is marked flaky; `FLAKY_MARKS_MAX` flaky marks for one test within `FLAKY_WINDOW_DAYS` days open an issue. Vitest never retries, and a nondeterministic Vitest test is a defect.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-162-AC1 — Package outcome.** Check each gate population and disposition; retain F1's two-major WARN and use F2's fallback only after the timed reference-runner trigger and contract approval.
2. **WP-162-AC2 — `TEST-500`, `TEST-510`, `TEST-520`, `TEST-530`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Smoke fallback (TEST-510). Given the fallback in force, games 0 to 3 won on T171, T178, T190 and T204, games 4 to 9 stopped when `meta.turn` reached 101 without a victory, no exception, invariant error or engine error, and the Table 3.16 PR rows holding over all 10 games, when the smoke gate runs, then it passes. Given game 2 still without a victory when `meta.turn` reaches 351, then it fails; given an invariant error in game 7 on T64, then it fails.
3. **WP-162-AC3 — `TEST-540`, `TEST-550`, `TEST-900`, `TEST-920`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-162-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-162-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-162-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run sim:smoke` and `npm run sim:nightly`; retain gate output and failed seeds.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-162.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
