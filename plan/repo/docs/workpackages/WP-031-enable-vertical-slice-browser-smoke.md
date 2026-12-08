# WP-031: Enable vertical-slice browser smoke

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-030](WP-030-expose-setup-and-save-menus.md), [WP-038](WP-038-calibrate-the-board-and-sprite-geometry.md) |
| Unblocks | — |
| Human checkpoint | PT-1 |
| Owned rules | `ARCH-980`, `TEST-770`, `TEST-840`, `TEST-850` |

## Scope and deliverables

Start a seeded game from the production build, play one turn and verify save/load; qualify the 30-turn human playtest separately.

- **Owns in the game repo:** `tests/e2e/smoke.spec.ts`, `tests/e2e/worker.spec.ts`, `tests/e2e/saves.spec.ts`, `tests/e2e/input.spec.ts`, `tests/acceptance/wp-031-enable-vertical-slice-browser-smoke.test.ts`, `docs/progress/log/WP-031.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.15 Test architecture

Canonical input: [architecture.md](../architecture.md#215-test-architecture).

- **ARCH-980** Playwright runs the smoke test against `npm run preview` (the production build) and every other spec against `npm run preview:e2e` (the e2e build, ARCH-880, TEST-840), in Chromium with SwiftShader WebGL (`--use-gl=angle --use-angle=swiftshader`) inside the official Playwright Docker image of version 1.65.1, at 1280 x 720 and 1920 x 1080. The smoke test: open `/?seed=42&debug=1&noanim=1&noaudio=1`, wait for `__game.ready`, found a city, set production, end 5 turns, save, reload the page, load, compare `hash()`, and assert zero console errors. Screenshot tests load fixtures and use `toHaveScreenshot` with `maxDiffPixels: 200` and `threshold: 0.2`; every UI work package adds named screenshots. The nightly job also runs the performance spec and every screenshot in the pseudo-locale.

### 2.12 Map fairness batch

Canonical input: [testing-balance.md](../design/testing-balance.md#212-map-fairness-batch).

- **TEST-770** On pull requests, map generation is covered by map.md's section-9 scenarios (TEST-270) and the determinism tests.

### 2.14 End-to-end and screenshot tests

Canonical input: [testing-balance.md](../design/testing-balance.md#214-end-to-end-and-screenshot-tests).

- **TEST-840** **Builds under test.** `smoke.spec.ts` runs against the production build (`npm run build`, served by `npm run preview` on port 4173), which contains no fixtures. Every other spec runs against the e2e build: `npm run build:e2e` (`vite build --mode e2e --outDir dist-e2e`), served by `npm run preview:e2e` (`vite preview --outDir dist-e2e --port 4174`). Only the e2e build bundles `tests/fixtures/states/**/*.json` (bench states included) and `tests/fixtures/ruleset/`, and enables the URL options `fixture=<name>` and `ruleset=fixture|shipped` (default `shipped`). `dist/` excludes them, and the size gate measures `dist/`. The e2e mode, the `ruleset` option and both scripts are architecture.md ARCH-880, ARCH-980 and Table 2.3.
- **TEST-850** Playwright specs:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-031-AC1 — Package outcome.** Start a seeded game from the production build, play one turn and verify save/load; qualify the 30-turn human playtest separately.
2. **WP-031-AC2 — `ARCH-980`, `TEST-770`, `TEST-840`, `TEST-850`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-031-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-031-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-031-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-031-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-031` and, when its browser fixture is available, `npm run e2e -- --grep WP-031`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-031.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
