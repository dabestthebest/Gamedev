# WP-023: Integrate worker planning and replay checks

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-021](WP-021-own-the-main-thread-game-controller.md), [WP-022](WP-022-plan-bounded-early-exploration-and-settling.md) |
| Unblocks | [WP-029](WP-029-persist-reload-and-inspect-games.md), [WP-125](WP-125-run-seeded-headless-spectator-games.md), [WP-192](WP-192-play-deterministic-map-animations.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ARCH-520..ARCH-530`, `ARCH-550`, `ARCH-650`, `TEST-730` |

## Scope and deliverables

Compare a returned batch to main-thread application and hashes; surface divergence and verify the planner cannot use hidden state.

- **Owns in the game repo:** `src/host/controller.ts`, `src/host/aiHost.ts`, `src/host/workerAIHost.ts`, `src/host/syncAIHost.ts`, `src/host/ai.worker.ts`, `src/host/workerProtocol.ts`, `src/rules/memory/system.ts`, `tests/determinism/**`, `docs/architecture.md`, `tests/unit/host/controller.test.ts`, `tests/unit/host/aiHost.test.ts`, `tests/unit/host/workerAIHost.test.ts`, `tests/unit/host/syncAIHost.test.ts`, `tests/unit/host/ai.worker.test.ts`, `tests/unit/host/workerProtocol.test.ts`, `tests/unit/rules/memory/system.test.ts`, `tests/acceptance/wp-023-integrate-worker-planning-and-replay-checks.test.ts`, `docs/progress/log/WP-023.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Turn structure

Canonical input: [architecture.md](../architecture.md#29-turn-structure).

- **ARCH-520** AI phase, step by step (ADR-0006):
- **ARCH-530** If a batch's command fails validation on the main thread, or the hashes differ, the controller records a `divergence` error (shown in development, sent to `__game.errors`, failing every test), discards the rest of the worker's in-flight results, and requests a new plan from the current authoritative state starting at `meta.activeCiv`. If the worker cannot be created or crashes, the controller switches to `SyncAIHost` for the rest of the session. `SyncAIHost` runs the same loop in-process and is what Node simulations and tests use.
- **ARCH-550** The AI memory slice (`state.ai`) holds everything an AI must remember between turns (victory focus, posture, operations, war plans, city district plans, timers). It is written only by `SetAIMemory`, which the AI planner issues once per planned turn just before `EndTurn`, carrying the civilisation's complete new memory record (the human's UI never issues it; the debug `autoplay` does when the AI plays for the human). Diplomacy acceptance rules may read `state.ai[civ].motivation` and `state.ai[civ].plannedWar` (ARCH-410); nothing else in `rules` reads AI memory.

### 2.10 Determinism and randomness

Canonical input: [architecture.md](../architecture.md#210-determinism-and-randomness).

- **ARCH-650** Fog fairness is tested: for an AI civilisation, moving units of other civilisations that are outside its visible set, or changing tiles outside its explored set, does not change the commands `planCivTurn` returns (property test: `PROP_RUNS_FOG` random perturbations per AI major on the fixture state `early-medium-4` on pull requests and on `mid-large-4` nightly, TEST-280 item 9).

### 2.11 AI behaviour acceptance

Canonical input: [testing-balance.md](../design/testing-balance.md#211-ai-behaviour-acceptance).

- **TEST-730** Fog fairness is ARCH-650. `planCivTurn` on two clones of a table 3.4 state returns identical commands.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-023-AC1 — Package outcome.** Compare a returned batch to main-thread application and hashes; surface divergence and verify the planner cannot use hidden state.
2. **WP-023-AC2 — `ARCH-520`, `ARCH-530`, `ARCH-550`, `ARCH-650`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T12 (ARCH-520, ARCH-640) Worker equals in-process. Given seed 42, Small, 2 majors, when the browser test calls `__game.endTurn(10)` (`WorkerAIHost`), then `__game.hash()` equals the hash that `npm run replay` produces from the exported command log with `SyncAIHost` in Node.
3. **WP-023-AC3 — `TEST-730`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-023-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-023-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-023-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-023` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-023.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
