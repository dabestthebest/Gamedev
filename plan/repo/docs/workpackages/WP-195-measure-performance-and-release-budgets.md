# WP-195: Measure performance and release budgets

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-161](WP-161-run-determinism-and-golden-suites.md), [WP-165](WP-165-mix-game-audio-and-music.md), [WP-192](WP-192-play-deterministic-map-animations.md) |
| Unblocks | — |
| Human checkpoint | RC |
| Owned rules | `ARCH-890..ARCH-920`, `TEST-800..TEST-830` |

## Scope and deliverables

Generate named bench states and compare runtime, frame, memory and bundle measurements to the specified gate tiers.

- **Owns in the game repo:** `tools/bench.ts`, `tests/e2e/perf.spec.ts`, `tests/acceptance/wp-195-measure-performance-and-release-budgets.test.ts`, `docs/progress/log/WP-195.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.14 Performance budgets

Canonical input: [architecture.md](../architecture.md#214-performance-budgets).

- **ARCH-890** The performance budgets are Table 3.16. Each row names how it is measured and whether it gates a PR, the nightly job or the human release check.
- **ARCH-900** Rules and AI timings are measured in Node by `npm run bench` (fixed fixture states: early, mid and late game on Large with 4 civilisations) and by `npm run sim` (per-civilisation planning time, `processRound` time, main-thread application time; p50, p95 and max per game). Browser timings are measured by the nightly Playwright performance spec through `__game.perf` (frame times from `requestAnimationFrame`, AI-phase wall time, memory from `performance.memory` in Chromium). Host code measures with `performance.now()`; rules and AI code never measure time.
- **ARCH-910** Rendering rules that keep the frame budget (`tech-arch.md` 3.12): no per-frame `Text` creation (yield and resource numbers are atlas glyphs cached per chunk; changing numbers use `BitmapText`); no full redraw on state change, only dirty chunks; no DOM node per tile (DOM only for panels and at most 60 city banners, positioned with one CSS transform per banner per camera change); panels render at most once per animation frame; listeners and caches are released when a screen closes.
- **ARCH-920** Memory and size: the AI worker receives the state by structured clone (budget in Table 3.16); `Civ.seen` stores only tiles that left visibility; the event log keeps `LOG_KEEP_TURNS` turns of logged events only; history stores ownership deltas, not full ownership arrays (`_check-completeness.md` G4).

### 2.13 Performance tests

Canonical input: [testing-balance.md](../design/testing-balance.md#213-performance-tests).

- **TEST-800** `npm run bench` first produces the bench states (TEST-810), then loads `bench-early`, `bench-mid` and `bench-late` with the shipped ruleset. Each measurement runs `BENCH_WARMUP` unmeasured and `BENCH_ITERATIONS` measured iterations on fresh clones. It measures: `applyCommand` for the first 200 single-step `MoveUnit` commands of civilization 0 in `legalCommands`; `validateCommand` for the first 2,000 legal commands; `processRound`; `structuredClone`; `encodeSave`, `decodeSave` and save size; `planCivTurn` per major and per city-state; Large map generation on seeds `"bench-map-<n>"` (n = 0 to 99, alternating map types). It writes `artifacts/bench.json` (p50, p95, max) and evaluates the `bench` rows of Table 3.16.
- **TEST-810** The bench states are produced by `tools/bench.ts` with the shipped ruleset at the start of each bench run, not by fixture recipes, and written to `tests/fixtures/states/generated/` (git-ignored). They are reused while the shipped `rulesetHash` and `CURRENT_SCHEMA_VERSION` are unchanged (the CI cache key). Recipe: `mapsize.large`, `maptype.continents`, 4 majors, `diff.prince`, seat 0 human (played by the TEST-425 driver while generated), `setup.flags.noVictory = true` (no victory of any type is recorded; victory-flow.md table 3.1 and VIC-600). `bench-early`, `bench-mid` and `bench-late` are the game's state after 30, 120 and 200 rounds. Seeds `"bench"`, then `"bench-1"` to `"bench-<BENCH_SEED_TRIES - 1>"`, are tried in order; the first game in which every major is alive after round 200 is used. If none qualifies, the tool fails with `ERROR bench: no seed keeps every major alive to turn 200`.
- **TEST-820** `tests/e2e/perf.spec.ts`, at 1920 x 1080 on the e2e build (TEST-840):
- **TEST-830** Each Table 3.16 row gates where its Gate column says. Release rows are checked by hand at RC.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-195-AC1 — Package outcome.** Generate named bench states and compare runtime, frame, memory and bundle measurements to the specified gate tiers.
2. **WP-195-AC2 — `ARCH-890`, `ARCH-900`, `ARCH-910`, `ARCH-920`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-195-AC3 — `TEST-800`, `TEST-810`, `TEST-820`, `TEST-830`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-195-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-195-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-195-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-195` and, when its browser fixture is available, `npm run e2e -- --grep WP-195`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-195.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
