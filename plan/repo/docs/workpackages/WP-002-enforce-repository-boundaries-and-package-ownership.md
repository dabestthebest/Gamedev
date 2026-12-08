# WP-002: Enforce repository boundaries and package ownership

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-001](WP-001-scaffold-the-game-repository.md) |
| Unblocks | [WP-003](WP-003-build-deterministic-core-utilities.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-090..ARCH-120`, `ARCH-200`, `ARCH-580`, `TEST-250..TEST-270`, `TEST-910` |

## Scope and deliverables

Exercise the guard with wrong-lane paths, protected tests, missing criterion IDs and invalid imports; leave gameplay checks to the packages that enable them.

- **Owns in the game repo:** `tools/guard.ts`, `tools/check-imports.ts`, `tools/import-dag.json`, `tools/scenario-coverage.ts`, `.github/workflows/ci.yml`, `docs/architecture.md`, `tests/acceptance/wp-002-enforce-repository-boundaries-and-package-ownership.test.ts`, `docs/progress/log/WP-002.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Modules and import boundaries

Canonical input: [architecture.md](../architecture.md#23-modules-and-import-boundaries).

- **ARCH-090** The source is split into the modules of Table 3.1. Each module has one responsibility and a fixed list of modules it may import. The module dependency graph is a DAG:
- **ARCH-100** Inside `rules`, the order of Table 3.1b is a total order of systems: a system may import **values** (functions, constants) only from systems earlier in the order and from `rules/state`, `rules/engine` and `rules/effects`. Any rules file may `import type` from any system's contract files (`slice.ts`, `commands.ts`, `events.ts`), and any system may read any slice of `GameState` directly through those types. `rules/api.ts` and the values exported by `rules/_generated/registry.ts` sit above every system; no file inside `rules` imports them, except that any rules file may `import type` from the registry (types such as `Command`, `GameEvent` and `GameState` are erased at run time). Other systems' logic is reached through their `selectors.ts` (pure reads) or through events and reactions (ARCH-440).
- **ARCH-110** The boundaries are enforced in CI, not by convention:
- **ARCH-120** Each rules system lives in `src/rules/<system>/` with this fixed file set:

### 2.4 Parallel work: lanes, hot spots, generated registries

Canonical input: [architecture.md](../architecture.md#24-parallel-work-lanes-hot-spots-generated-registries).

- **ARCH-200** The guard job (`tools/guard.ts`) reads the work-package ID from the branch name `wp/WP-NNN-slug` and fails the PR when: a changed path is outside the package's `owns` list in `docs/workpackages/index.json`; a file under `tests/acceptance/`, `tests/golden/`, `tests/e2e/__screenshots__/` (TEST-870) or `tests/fixtures/saves/` (never edited, TEST-230) that exists on `main` is modified or deleted without the human label `test-change-approved`; a hot-spot file (Table 3.3) changes in a package whose type is not `contract`; the diff adds, inside `src/`, `tools/` or `tests/`, the text `TODO`, `FIXME`, `stub`, `not implemented`, `.skip`, `.only` or `test.todo`; an acceptance criterion `WP-NNN-ACn` of the package does not appear in any test title; `package.json` dependencies change without a new ADR file in the same diff; or the changed-line count, excluding `data/`, `_generated/`, `tests/` and `public/assets/`, exceeds `MAX_CHANGED_LINES` (D7). Each failure prints one line `ERROR guard: <reason>`.

### 2.10 Determinism and randomness

Canonical input: [architecture.md](../architecture.md#210-determinism-and-randomness).

- **ARCH-580** `src/core`, `src/data`, `src/rules` and `src/ai` are deterministic (ADR-0002): they never use `Math.random`, `Date`, timers, `Intl`, locale-aware comparison, the `**` operator or transcendental or implementation-approximated `Math` functions (the full ban list is ARCH-110 item 3). Allowed `Math` functions: `floor`, `ceil`, `round`, `trunc`, `abs`, `sign`, `min`, `max`, `imul`, `clz32`. Floating-point numbers may be used in AI scoring and in client code, never in `GameState`, never in rules decisions; AI scores that are compared use only `+ - * /` and comparisons, with ID tie-breaks.

### 2.5 Unit, property and acceptance tests

Canonical input: [testing-balance.md](../design/testing-balance.md#25-unit-property-and-acceptance-tests).

- **TEST-250** Unit tests mirror the source tree: `src/<module>/<path>/x.ts` is tested by `tests/unit/<module>/<path>/x.test.ts`. One exception: `tests/unit/art/calibration.test.ts` (art-audio.md ART-700) mirrors no source file; it is a unit test (table 3.1, `unit` job) that reads the vendored terrain renders and `art/manifest.json`, and with ART-710 it gates map-rendering work packages (ART-730).
- **TEST-260** A work package's criteria live in `tests/acceptance/wp-NNN-<slug>.test.ts`, with at least one test per criterion.
- **TEST-270** Each numbered section-9 scenario of every design document and of architecture.md becomes an acceptance test, or a Playwright test when the scenario needs a browser (`ARCH-T12`), written by the package that implements its rules and cited as in TEST-020. `npm run scenario-coverage` (`tools/scenario-coverage.ts`) scans `tests/acceptance` and `tests/e2e` and lists each scenario with the test titles that cite it. It runs nightly, and RC requires 100% coverage.

### 2.15 CI jobs

Canonical input: [testing-balance.md](../design/testing-balance.md#215-ci-jobs).

- **TEST-910** A failing job prints at most 20 lines of the form `ERROR <test or gate id>: <reason>` and uploads the full log and artifacts.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-002-AC1 — Package outcome.** Exercise the guard with wrong-lane paths, protected tests, missing criterion IDs and invalid imports; leave gameplay checks to the packages that enable them.
2. **WP-002-AC2 — `ARCH-090`, `ARCH-100`, `ARCH-110`, `ARCH-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T6 (ARCH-110) Import and determinism bans fail lint. Given `src/rules/cities/yields.ts` importing `#client/ui/i18n/t.ts`, `npm run lint` fails with `ERROR src/rules/cities/yields.ts: rules may not import client/ui`. Given `src/rules/districts/adjacency.ts` importing a value from `#rules/cities/growth.ts`, it fails with `ERROR src/rules/districts/adjacency.ts: rules/districts (90) may not import rules/cities (110)`. Given `Math.sqrt(2)` in `src/ai/maps/danger.ts`, ESLint reports `no-restricted-properties`.
3. **WP-002-AC3 — `ARCH-200`, `ARCH-580`, `TEST-250`, `TEST-260`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-002-AC4 — `TEST-270`, `TEST-910`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-002-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-002-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-002` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-002.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
