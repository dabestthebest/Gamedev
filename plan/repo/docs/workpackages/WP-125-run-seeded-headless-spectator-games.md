# WP-125: Run seeded headless spectator games

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-125a](WP-125a-register-simulation-constants.md), [WP-125b](WP-125b-drive-seeded-spectator-games.md) |
| Unblocks | [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md), [WP-126c](WP-126c-record-simulation-observations.md), [WP-161](WP-161-run-determinism-and-golden-suites.md) |
| Human checkpoint | PT-3 |
| Owned rules | `ARCH-970`, `TEST-400`, `TEST-440` |

## Scope and deliverables

Run identical seed ranges with different worker counts and compare reports apart from timing; keep incomplete milestone runs turn-capped.

Setup, driver and per-game capture (TEST-410 through TEST-430) are implemented
by WP-125b; authored constants are registered by WP-125a.

- **Owns in the game repo:** `tools/sim.ts`, `tools/sim/{batch,options,overrides}.ts`, `tools/validate-data.ts`, `tests/acceptance/wp-125-run-seeded-headless-spectator-games.test.ts`, `docs/progress/log/WP-125.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.15 Test architecture

Canonical input: [architecture.md](../architecture.md#215-test-architecture).

- **ARCH-970** The headless simulation CLI (`tools/sim.ts`) plays complete spectator games (VIC-105: every civilisation AI-controlled) through `SyncAIHost` and `MemorySaveStore`. Options: `--games N --seed S --size small|medium|large --civs 2..4 --type continents|pangaea --difficulty <id> --max-turns T --gate smoke|nightly|calibration|difficulty|landing --report <md> --json <file> --save-every K`, plus testing-balance.md TEST-400's options (`--only`, `--shard`, `--merge`, `--focus`, `--flags`, `--set`, `--patch`, `--check-invariants`, `--workers`, `--baseline`), whose meanings and gates TEST-400 fixes. Civilisations and seat order are drawn from `rngFor(S, 'sim', gameIndex)`. The report gives wins by civilisation and victory type, victory-turn median and interquartile range, cities, techs, policies and population at turns 50, 100 and 150, first war turn, idle settlers, exceptions, invariant failures and timing percentiles. Gates: Table 3.17 and TEST.

### 2.7 The simulation CLI

Canonical input: [testing-balance.md](../design/testing-balance.md#27-the-simulation-cli).

- **TEST-400** `tools/sim.ts` accepts ARCH-970's options, with `--gate` and `--max-turns` as below, plus these:
- **TEST-410** Game g of a batch with seed S:
- **TEST-415** `--focus preferred` sets `setup.flags.aiFocusPreferred = true` (victory-flow.md table 3.1). With it, every AI major takes its leader's preferred focus on turn 1 and skips the focus reviews (ai.md AI-115).
- **TEST-420** Simulated, golden and determinism games are spectator setups (TEST-425). Fixture states and bench states are spectator setups unless table 3.4 or TEST-810 says "seat 0 human"; save fixtures have seat 0 human (TEST-230). The sim plays each game with the TEST-425 driver until `meta.phase` is `'ended'` (outcome `victory`) or `meta.turn` reaches `--max-turns` + 1 (outcome `timeout`).
- **TEST-425** **Spectator setups and the driver.** A spectator setup (victory-flow.md VIC-105) has `human: false` on every `SetupPlayer`. Civilization 0 is then an ordinary AI-controlled major: it opens the AI phase (`phase = 'ai'` from creation and after every step 25), gets the difficulty's AI row (victory-flow.md tables 3.4 and 3.5) and the AI starting units (victory-flow.md table 3.3), has its own `state.ai[0]` like every AI major, and no human-only rule applies to any seat. `tools/lib/drive.ts` exports the one driver used by `tools/sim.ts`, `tools/golden.ts`, `tools/fixtures.ts`, `tools/bench.ts` and the determinism and golden tests: `playRounds(state, ctx, { rounds?, maxTurn?, onRound? })`.
- **TEST-430** An exception, invariant error or engine error stops that game only. The sim records `{ g, seed, turn, civ, message, stack }`, writes the command log to `artifacts/sim-fail-<g>.json` and prints `npm run sim -- --only <g> --seed <S> <original options>`.
- **TEST-440** Games run in worker threads. Apart from its `timing` block, the results JSON is byte-identical for any `--workers` value and any sharding that is merged. `meta.options` therefore excludes `--workers`, `--shard`, `--merge`, `--json`, `--report` and `--baseline`; they are recorded in `timing`. A unit test plays game 0 of seed 1 for 30 rounds with 1 and with 2 workers and compares the two outputs.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-125-AC1 — Package outcome.** Run identical seed ranges with different worker counts and compare reports apart from timing; keep incomplete milestone runs turn-capped.
2. **WP-125-AC2 — `ARCH-970`, `TEST-400`, `TEST-410`, `TEST-415`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-125-AC3 — `TEST-420`, `TEST-425`, `TEST-430`, `TEST-440`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Spectator driver (TEST-425). Given seed `"det-1"`, `mapsize.small`, `maptype.continents`, 2 majors, Prince and every `players[i].human` false, when `playRounds` plays 1 round, then `validateSetup` returns `[]`, civilization 0 has a Settler, a Warrior and a Scout, its commands end with `SetAIMemory` and `EndTurn {force: false}`, `onRound` is called once with `meta.turn` 2, and `meta.phase` is `'ai'` with `activeCiv` 0.
4. **WP-125-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-125-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-125-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-125` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-125.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
