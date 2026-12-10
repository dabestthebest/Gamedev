# WP-021: Own the main-thread game controller

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-020](WP-020-wire-setup-dispatch-and-end-turn-blockers.md) |
| Unblocks | [WP-023](WP-023-integrate-worker-planning-and-replay-checks.md), [WP-025](WP-025-render-the-board-units-and-camera.md), [WP-026](WP-026-build-screens-map-hud-and-input-routing.md), [WP-070b](WP-070b-wire-end-turn-automation-and-unit-orders.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ARCH-140`, `ARCH-620`, `ARCH-880` |

## Scope and deliverables

Declare the signal and controller contracts for E and F, expose the debug test API only for approved builds, and bootstrap one deterministic setup.

- **Owns in the game repo:** `src/host/controller.ts`, `src/host/types.ts`, `src/client/boot/**`, `src/client/main.tsx`, `src/client/debug/**`, `src/client/state/signals.ts`, `docs/architecture.md`, `tests/unit/host/controller.test.ts`, `tests/unit/host/types.test.ts`, `tests/unit/client/boot/**`, `tests/unit/client/main.tsx`, `tests/unit/client/debug/**`, `tests/unit/client/state/signals.test.ts`, `tests/acceptance/wp-021-own-the-main-thread-game-controller.test.ts`, `docs/progress/log/WP-021.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Modules and import boundaries

Canonical input: [architecture.md](../architecture.md#23-modules-and-import-boundaries).

- **ARCH-140** `src/host` owns everything stateful and environmental that is not rendering: the `GameController` (authoritative state, dispatch, event bus, undo, autosave trigger), the `AIHost` interface with `WorkerAIHost` and `SyncAIHost`, the worker entry `ai.worker.ts`, persistence (`SaveStore`, `IdbSaveStore`, `MemorySaveStore`, gzip codec, migrations runner, file export and import), settings (localStorage behind try/catch) and performance counters. `host` uses DOM and Worker APIs but no Preact and no PixiJS, so `tools/sim.ts` and the Node tests can use it with `SyncAIHost` and `MemorySaveStore`. `AIHost` also creates games, so map generation never blocks the main thread. The worker protocol (`src/host/workerProtocol.ts`):

### 2.10 Determinism and randomness

Canonical input: [architecture.md](../architecture.md#210-determinism-and-randomness).

- **ARCH-620** The seed is a string: the text the player typed, or a random 8-character base-36 string the host draws with `crypto.getRandomValues` when none was typed (the host may use non-deterministic sources; rules never do). `meta.setup.seed` stores it; it is shown and copyable on the setup screen and in the game menu.

### 2.13 Client architecture

Canonical input: [architecture.md](../architecture.md#213-client-architecture).

- **ARCH-880** `client/boot` parses these URL options: `seed=<string>` (new game with that seed), `debug=1`, `noanim=1`, `noaudio=1`, `renderer=canvas`, `locale=pseudo`, `fixture=<name>` and `ruleset=fixture|shipped` (default `shipped`; both only in the development build and the e2e build), `size=small|medium|large`. The **e2e build** (`npm run build:e2e`, Vite mode `e2e`, output `dist-e2e/`) is the production build plus the bundled `tests/fixtures/states/**/*.json` and `tests/fixtures/ruleset/` and the two options above; `dist/` never contains them, and the size gate measures `dist/` (TEST-840). With `debug=1` (and always in tests), `client/debug` installs `window.__game` (Table 3.15). End-to-end tests drive and inspect the game only through this API, real mouse and keyboard input at coordinates from `hexToScreen`, and screenshots; they assert state through `getState()`, not pixels.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-021-AC1 — Package outcome.** Declare the signal and controller contracts for E and F, expose the debug test API only for approved builds, and bootstrap one deterministic setup.
2. **WP-021-AC2 — `ARCH-140`, `ARCH-620`, `ARCH-880`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-021-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-021-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-021-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-021-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-021` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-021.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
