# WP-008: Build deterministic test fixtures and helpers

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-007](WP-007-transcribe-the-vertical-slice-ruleset-and-strings.md) |
| Unblocks | [WP-009](WP-009-specify-round-order-and-simulation-interfaces.md), [WP-172](WP-172-separate-balance-snapshot-from-fixtures.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-940`, `TEST-040`, `TEST-100..TEST-130`, `TEST-150..TEST-230`, `TEST-280..TEST-290` |

## Scope and deliverables

Prove makeState ASCII parsing, seeded entities, read-only fixture overrides and invariant-backed test dispatch.

- **Owns in the game repo:** `tests/support/**`, `tests/fixtures/maps/**`, `tests/fixtures/states/**`, `tests/fixtures/saves/**`, `tests/property/**`, `tools/fixtures.ts`, `docs/testing.md`, `docs/architecture.md`, `tests/acceptance/wp-008-build-deterministic-test-fixtures-and-helpers.test.ts`, `docs/progress/log/WP-008.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.15 Test architecture

Canonical input: [architecture.md](../architecture.md#215-test-architecture).

- **ARCH-940** Mechanics tests use `testRuleset()`, the frozen copy of the ruleset in `tests/fixtures/ruleset/` (refreshed only by content work packages of lane G), plus inline overrides through `withRules(base, patch)`, so balance changes in `data/rules` never break mechanics tests. Shipped numbers are covered by `data:check` and by a snapshot test that only tuning work packages update. `makeState(rows: string[], options)` in `tests/support` builds a `GameState` from an ASCII hex map (one character pair per tile, odd rows indented by one space, legend in `tests/support/README.md`), placing cities, units and improvements from the options.

### 2.1 Test types and locations

Canonical input: [testing-balance.md](../design/testing-balance.md#21-test-types-and-locations).

- **TEST-040** Tests reach rules code only through `#rules/api.ts`, the systems' `selectors.ts` and `#tests/support/*`. A unit test may also import the files of the module it tests.

### 2.2 Fixture ruleset and overrides

Canonical input: [testing-balance.md](../design/testing-balance.md#22-fixture-ruleset-and-overrides).

- **TEST-100** `tests/fixtures/ruleset/` is a byte-identical copy of `data/rules/` (constants and manifest included), plus `FROZEN.json` (`{ sourceHash, copiedAt, wp }`). `sourceHash` is `cyrb128(canonicalJson(files))` in ARCH-630's 32-character lowercase hex form, where `files` maps the path of each copied file relative to the ruleset folder (separator `/`) to the file's text; `FROZEN.json` itself is not hashed. Only lane G content work packages refresh the copy, with `npm run fixtures:ruleset`, which copies `data/rules/` and writes `FROZEN.json`. The unit test `tests/unit/support/frozenRuleset.test.ts` recomputes `sourceHash` over `tests/fixtures/ruleset/` and fails if it differs from the value in `FROZEN.json`.
- **TEST-110** `testRuleset()` is `buildRuleset` of the fixture files, built once per process and frozen.
- **TEST-120** `withRules(base, patch)` applies a patch to the base's raw JSON, validates the patched raw JSON with the `data/schema` ajv validator (ARCH-740), then runs `buildRuleset`; either failure throws `RulesetError` with every message. Patch shape: `{ "<file>.json": { "<id>": <partial record> }, "constants": { "<PREFIX>": { "<NAME>": <value> } } }`, in JSON units (ARCH-730).
- **TEST-130** Unit, property, acceptance, determinism, golden and screenshot tests and the fixture-state recipes use the fixture ruleset. `data:check`, the ruleset snapshot, `sim`, `bench` and its bench states (TEST-810), the browser smoke test and the performance spec use shipped `data/rules`.

### 2.3 The `makeState` helper

Canonical input: [testing-balance.md](../design/testing-balance.md#23-the-makestate-helper).

- **TEST-150** `makeState(rows: string[], options?: MakeStateOptions): TestState` (`tests/support/makeState.ts`) returns `{ state, ctx, tiles: Record<label, TileIndex>, units: Record<label, UnitId>, cities: Record<label, CityId> }`, where `ctx = createContext(options.rules ?? testRuleset(), { checkInvariants: true, allowDebug: true })`.
- **TEST-160** Grammar:
- **TEST-170** The first character of a tile sets terrain and relief; the second sets a feature or a label (table 3.2). A `tiles` override (table 3.3) may then change any of them. `tiles[L]` is a labelled tile's index. Tiles start with no river, resource, improvement, road, owner or natural wonder. `landmass` and `waterBody` are numbered from 1 by flood fill in ascending tile order.
- **TEST-180** `makeState` builds the state in this order:
- **TEST-190** `makeState` emits no events. Stored RNG streams are seeded from `options.seed` (default `"test"`) as `createGame` seeds them. Equal arguments give equal `hashState`.

### 2.4 Fixture maps, states and saves

Canonical input: [testing-balance.md](../design/testing-balance.md#24-fixture-maps-states-and-saves).

- **TEST-200** `tests/fixtures/maps/<name>.txt` holds `# <name>: <purpose>`, then `MakeStateOptions` as JSON between two `---` lines, then the rows. `loadMapFixture(name)` parses the file and calls `makeState`.
- **TEST-210** **Fixture states** are canonical-JSON `GameState` files `tests/fixtures/states/<name>.json`, produced only by `npm run fixtures:states` (`tools/fixtures.ts`), with the fixture ruleset, from recipes `tools/fixtures/recipes/<name>.ts`. Table 3.4 lists the required states. A recipe exports either `{ name, setup, seeds, steps, facts }` (a **game recipe**) or `{ name, map, steps, facts }` (a **map recipe**):
- **TEST-220** Fixture states and maps are regenerated, never migrated, in the same PR as a change of `CURRENT_SCHEMA_VERSION`, a fixture-ruleset refresh or a golden update. Screenshot baselines that change as a result are updated under TEST-870.
- **TEST-230** The contract work package that raises the schema version from N to N + 1 first writes `tests/fixtures/saves/v<N>.civsave`, before it changes anything. Recipe: seed `"save-v<N>"`, `mapsize.medium`, `maptype.continents`, 3 majors, seat 0 human (played by the TEST-425 driver), `diff.prince`, 50 rounds, fixture ruleset. Save fixtures are never edited. The `unit` job loads each one, runs invariants and plays 5 rounds with the TEST-425 driver (ARCH-690).

### 2.5 Unit, property and acceptance tests

Canonical input: [testing-balance.md](../design/testing-balance.md#25-unit-property-and-acceptance-tests).

- **TEST-280** Property tests (fast-check, `FC_SEED`) run `PROP_RUNS_PURE` runs for pure functions. State-level properties run `PROP_RUNS_STATE` command sequences of at most `PROP_SEQ_LEN` commands on `early-medium-4` on pull requests; the `nightly-property` job (table 3.11) runs `test:property` with the environment variable `PROP_NIGHTLY=1`, which selects `PROP_RUNS_STATE_NIGHTLY` sequences of at most `PROP_SEQ_LEN_NIGHTLY` commands on `early-medium-4` and `mid-large-4`. They cover at least:
- **TEST-290** Every Vitest test runs with `checkInvariants: true`. Every acceptance test ends with `expectInvariants(state, ctx)`, which lists every `InvariantError`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-008-AC1 — Package outcome.** Prove makeState ASCII parsing, seeded entities, read-only fixture overrides and invariant-backed test dispatch.
2. **WP-008-AC2 — `ARCH-940`, `TEST-040`, `TEST-100`, `TEST-110`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-008-AC3 — `TEST-120`, `TEST-130`, `TEST-150`, `TEST-160`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-008-AC4 — `TEST-170`, `TEST-180`, `TEST-190`, `TEST-200`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-008-AC5 — `TEST-210`, `TEST-220`, `TEST-230`, `TEST-280`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-008-AC6 — `TEST-290`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-008` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-008.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
