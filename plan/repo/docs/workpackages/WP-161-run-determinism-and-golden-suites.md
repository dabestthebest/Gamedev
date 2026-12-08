# WP-161: Run determinism and golden suites

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-125](WP-125-run-seeded-headless-spectator-games.md), [WP-156](WP-156-record-victory-warnings-score-and-replay-history.md), [WP-157](WP-157-apply-difficulty-to-simulation-and-setup.md) |
| Unblocks | [WP-162](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md), [WP-195](WP-195-measure-performance-and-release-budgets.md) |
| Human checkpoint | PT-4 |
| Owned rules | `ARCH-640`, `ARCH-950`, `ARCH-960`, `TEST-140`, `TEST-300..TEST-340` |

## Scope and deliverables

Run equal-seed games and expected hashes; use only the sanctioned golden-update command and verify clean reruns and meaningful divergence output.

- **Owns in the game repo:** `tests/determinism/**`, `tests/golden/**`, `tools/golden.ts`, `tests/acceptance/wp-161-run-determinism-and-golden-suites.test.ts`, `docs/progress/log/WP-161.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Determinism and randomness

Canonical input: [architecture.md](../architecture.md#210-determinism-and-randomness).

- **ARCH-640** Determinism is tested on every PR (`test:determinism`): the same spectator setup (VIC-105) and seed played for 60 rounds by `SyncAIHost` twice gives identical per-round hashes; saving at round 30, loading and continuing gives the same hashes as the uninterrupted run; invariants hold after every command. The comparison of `WorkerAIHost` with `SyncAIHost` (identical hashes for 10 rounds) runs in the e2e job, because Vitest has no worker (section 9, T12). Goldens (`test:golden`) store per-round hashes and summaries for 3 seeds x 100 rounds (ARCH-950).

### 2.15 Test architecture

Canonical input: [architecture.md](../architecture.md#215-test-architecture).

- **ARCH-950** Golden tests: `tests/golden/<seed>-<size>.json` holds, for seed 1 (Small, 2 civilisations), seed 2 (Small, 3 civilisations) and seed 3 (Medium, 4 civilisations), all on Continents, the hash after each of 100 rounds of a spectator game (VIC-105) played by `SyncAIHost`, plus a summary per 10 rounds (cities, population, techs, policies, units per civilisation). They change only through `npm run golden:update` in a work package that declares golden changes and explains them in the PR (the Factorio CRC pattern, `agent-workflow.md` 3.8).
- **ARCH-960** The unit project covers `src/core`, `src/data` and `src/rules` with at least `COVERAGE_RULES_MIN` line coverage on `src/rules` (CI fails below). Property tests cover at least: hex identities (distance to a neighbour is 1; six rotations are the identity); A* path cost equals brute-force Dijkstra on random maps; `canonicalJson` round trip; random command sequences drawn from `legalCommands` keep every invariant and never make `validateCommand` throw; after every command and every round step of such sequences, each memoised `DerivedCache` selector equals the value from a fresh `createDerivedCache` (ARCH-290). The pixel round trip `worldToTile(tileToWorld(t)) = t` is a property in `tests/unit/client/render/layout.test.ts` (TEST-280 item 1), because rules code has no pixels.

### 2.2 Fixture ruleset and overrides

Canonical input: [testing-balance.md](../design/testing-balance.md#22-fixture-ruleset-and-overrides).

- **TEST-140** The shipped-ruleset snapshot `tests/golden/ruleset-snapshot.json` holds `{ manifestVersion, files: { <file>: <cyrb128 of canonicalJson> }, constants: { <PREFIX>: { <NAME>: value } } }`. The `golden` project fails when `data/rules` differs from it. Only work packages of type `tuning` or `content` rewrite it, with `npm run golden:update -- --only ruleset`. Their PR lists every changed constant (old value, new value, justifying gate or calibration step).

### 2.6 Determinism and goldens

Canonical input: [testing-balance.md](../design/testing-balance.md#26-determinism-and-goldens).

- **TEST-300** The `determinism` project plays `DET_ROUNDS` rounds of spectator setups (TEST-425) with the TEST-425 driver, the fixture ruleset and invariants after every command. Setups: seed `"det-1"` (`mapsize.small`, `maptype.continents`, 2 majors) and seed `"det-2"` (`mapsize.medium`, `maptype.pangaea`, 4 majors). Two runs of each give equal per-round hashes. A third run saves after round `DET_SAVE_ROUND`, decodes and continues; its later hashes equal the first run's (ARCH-640).
- **TEST-310** Goldens (ARCH-950): `tests/golden/1-small.json`, `2-small.json` and `3-medium.json`, spectator setups played by the TEST-425 driver with the fixture ruleset, each `{ setup, rulesetHash, schemaVersion, hashes: string[100], summaries }`. `summaries` has one entry every 10 rounds: `{ round, civs: { cities, population, techs, policies, units }[] }`.
- **TEST-320** A failing golden prints `ERROR golden <file>: first divergence at round <r>`, then the expected and actual summaries at the last matching 10-round mark and at the next one, one line per civilization. At most 20 lines are printed.
- **TEST-330** Goldens change only through `npm run golden:update`, in a package whose document says "Goldens: change" with one of these reasons: a rules change in its scope, an AI change, a fixture-ruleset refresh, or a contract change to RNG streams, `RNG_WARMUP` or the round order. The PR includes `npm run golden:diff` output (`tools/golden.ts --diff`) and needs the `test-change-approved` label. An undeclared golden change is a defect.
- **TEST-340** A weekly job runs `test:determinism` and `test:golden` on Node 24. The results equal the Node 26 results.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-161-AC1 — Package outcome.** Run equal-seed games and expected hashes; use only the sanctioned golden-update command and verify clean reruns and meaningful divergence output.
2. **WP-161-AC2 — `ARCH-640`, `ARCH-950`, `ARCH-960`, `TEST-140`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T3 (ARCH-640) Same seed, same game; save and load are invisible. Given setup seed `"arch-t3"`, Small, Continents, a spectator setup of 2 AI-controlled majors (VIC-105), when 60 rounds are played twice with `SyncAIHost`, then the 60 per-round hashes are identical. When a third run encodes and decodes the save after round 30 (`encodeSave`, `decodeSave`, `migrateSave`) and continues to round 60, its hashes for rounds 31 to 60 equal the first run's.
3. **WP-161-AC3 — `TEST-300`, `TEST-310`, `TEST-320`, `TEST-330`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-161-AC4 — `TEST-340`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-161-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-161-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:determinism`, `npm run test:golden` and `npm run golden:diff` for sanctioned changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-161.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
