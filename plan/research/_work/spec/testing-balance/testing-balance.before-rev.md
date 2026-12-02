# Testing, simulation and balance (TEST)

Prefix `TEST`. architecture.md fixes the test tools (2.10, 2.15, Tables 3.16 and 3.17, ARCH-580 to ARCH-650, ARCH-890 to ARCH-990). This document fixes what those tools check: fixtures, goldens, the simulation and its gates, calibration, AI and map batches, performance tests and the human checkpoints. Per-system scenarios stay in each design document's section 9; CI file syntax belongs to the infrastructure work package.

## 1. Purpose and player experience

The tests keep a game built one work package at a time true to the design documents. They answer two kinds of complaint: those of franchise players and those reported about coding agents.

| Complaint (source) | Answer here |
|---|---|
| Late-game slog: "decided by the mid game", "clicking next turn" (`player-feedback.md` 2.1) | Victory-turn and victory-type gates (N02 to N08); empty-turn cadence gate (N17); PT-2 to PT-4 |
| AI turn waits, "30 s to 4 min" in Civ VI (ruling B12) | Timing gates in `sim:smoke`, nightly, `bench` and the browser performance spec (TEST-800 to TEST-830) |
| Opaque numbers, "My kingdom for a tooltip" (`tech-arch.md` 2) | Property test: every `Breakdown` sums to its total (TEST-280); tooltip checks in PT-1 |
| Micromanagement: "click here, click here" decisions (`player-feedback.md` 2.1) | PT-2 item 4: routes renew, queues repeat and automation runs without input (ruling B12) |
| Bad starts, 58% "restart button abusers" (`mapgen.md` 2) | `mapgen-batch` (MAP-900); start-seat win share (N16) |
| Weak, passive AI: piecemeal attacks, cities at 0 HP left alone (`ai.md` research 2) | AI scenario tests (table 3.9); gates on expansion, captures and sieges (N18 to N21) |
| Surprise endings (`player-feedback.md` 2.1) | PT-3 and PT-4 check the ruling A16 warnings |
| Broken saves (`tech-arch.md` 3.8) | One save fixture per schema version (TEST-230) |
| Unbalanced civilizations | Civilization win share (N15) |
| "Full Civ rules on a thin UI" (Unciv 56% against Polytopia 95%) | Screenshots of every screen (TEST-850); AR-1 and AR-2 |
| Agents that declare work done early, edit tests or skip work (`agent-workflow.md` 2) | Read-only acceptance tests and goldens (ARCH-200); scenario coverage (TEST-270); goldens change only by declared update (TEST-330) |

## 2. Rules

### 2.1 Test types and locations

- **TEST-010** Every automated test belongs to one type in table 3.1 and lives in that row's location. Vitest projects (ARCH-930) and `playwright.config.ts` include only those locations. For ARCH-200, a "test title" counts only if its file is included.
- **TEST-020** Titles read `<criterion IDs> <rule IDs> <scenario IDs>: <behaviour>`, for example `test('WP-033-AC2 DIST-350 DIST-T4: campus adjacency 3.5', ...)`. Scenario n in a document's section 9 is cited as `<PREFIX>-T<n>`; architecture.md's scenarios are `ARCH-T1` to `ARCH-T16`.
- **TEST-030** Vitest tests are deterministic: no network, no clock, no retry. Timeouts: 5 s per test; 120 s in the `determinism` and `golden` projects. Playwright retries are covered in TEST-920.
- **TEST-040** Tests reach rules code only through `#rules/api.ts`, the systems' `selectors.ts` and `#tests/support/*`. A unit test may also import the files of the module it tests.

### 2.2 Fixture ruleset and overrides

- **TEST-100** `tests/fixtures/ruleset/` is a byte-identical copy of `data/rules/` (constants and manifest included), plus `FROZEN.json` (`{ sourceHash, copiedAt, wp }`). Only lane G content work packages refresh it, by running `node tools/fixtures.ts --refresh-ruleset`. The unit test `tests/unit/support/frozenRuleset.test.ts` fails if any file differs from the copy recorded in `FROZEN.json`.
- **TEST-110** `testRuleset()` is `buildRuleset` of the fixture files, built once per process and frozen.
- **TEST-120** `withRules(base, patch)` applies a patch to the base's raw JSON and rebuilds it with `buildRuleset`, which throws `RulesetError` on invalid input. Patch shape: `{ "<file>.json": { "<id>": <partial record> }, "constants": { "<PREFIX>": { "<NAME>": <value> } } }`, in JSON units (ARCH-730). Objects merge field by field. Arrays and scalars replace. `null` sets `null`. A new ID needs a complete record.
- **TEST-130** Unit, property, acceptance, determinism, golden and screenshot tests use the fixture ruleset. `data:check`, the ruleset snapshot, `sim`, `bench`, the browser smoke test and the performance spec use shipped `data/rules`.
- **TEST-140** The shipped-ruleset snapshot `tests/golden/ruleset-snapshot.json` holds `{ manifestVersion, files: { <file>: <cyrb128 of canonicalJson> }, constants: { <PREFIX>: { <NAME>: value } } }`. The `golden` project fails when `data/rules` differs from it. Only work packages of type `tuning` or `content` rewrite it, with `npm run golden:update -- --only ruleset`. Their PR lists every changed constant (old value, new value, justifying gate or calibration step).

### 2.3 The `makeState` helper

- **TEST-150** `makeState(rows: string[], options?: MakeStateOptions): TestState` (`tests/support/makeState.ts`) returns `{ state, ctx, tiles: Record<label, TileIndex>, units: Record<label, UnitId>, cities: Record<label, CityId> }`, where `ctx = createContext(options.rules ?? testRuleset(), { checkInvariants: true, allowDebug: true })`.
- **TEST-160** Grammar:
  - Row r is map row r, north to south. Each tile is two characters, with no separator.
  - Odd rows start with exactly one space (half a hex, odd-r, ARCH-260); even rows start with none.
  - After the leading space is removed, every row has the same length. Width (half that length) and height are each 1 to 80.
  - Errors throw `MakeStateError` with one of these messages: `row <r> must start with one space`, `row <r> must not start with a space`, `row <r> has <n> tiles, expected <w>`, `unknown code '<c>' at <col>,<row>`, `duplicate label '<L>'`, `unknown label '<L>' in options.<field>`.
- **TEST-170** The first character of a tile sets terrain and relief; the second sets a feature or a label (table 3.2). `tiles[L]` is a labelled tile's index. Tiles start with no river, resource, improvement, road, owner or natural wonder. `landmass` and `waterBody` are numbered from 1 by flood fill in ascending tile order.
- **TEST-180** Options (table 3.3) apply in this order:
  1. Civilizations.
  2. Tile overrides, then rivers, then ownership.
  3. Cities, created by the cities system's founding function (the code `FoundCity` runs), then their field overrides.
  4. Districts and buildings.
  5. Units (`createUnit`).
  6. Techs and policies, written into their slices with no reactions.
  7. Gold, relations, then turn.

  Each system's derived state is then initialised as `createGame` does after map generation, and `checkInvariants` runs. Any error throws `MakeStateError` listing them all.
- **TEST-190** `makeState` emits no events. Stored RNG streams are seeded from `options.seed` (default `"test"`) as `createGame` seeds them. Equal arguments give equal `hashState`.

### 2.4 Fixture maps, states and saves

- **TEST-200** `tests/fixtures/maps/<name>.txt` holds `# <name>: <purpose>`, then `MakeStateOptions` as JSON between two `---` lines, then the rows. `loadMapFixture(name)` parses the file and calls `makeState`.
- **TEST-210** `tests/fixtures/states/<name>.json` is a canonical-JSON `GameState`, produced only by `node tools/fixtures.ts --make-states` from `tests/fixtures/states/recipes.json` (`{ name, setup, autoplayRounds, debugOps }`, fixture ruleset). Table 3.4 lists the required states.
- **TEST-220** Fixture states and maps are regenerated, never migrated, in the same PR as a change of `CURRENT_SCHEMA_VERSION`, a fixture-ruleset refresh or a golden update. Screenshot baselines that change as a result are updated under TEST-870.
- **TEST-230** The contract work package that raises the schema version from N to N + 1 first writes `tests/fixtures/saves/v<N>.civsave`, before it changes anything. Recipe: seed `"save-v<N>"`, `mapsize.medium`, `maptype.continents`, 3 majors, `diff.prince`, 50 autoplay rounds, fixture ruleset. Save fixtures are never edited. The `unit` job loads each one, runs invariants and plays 5 rounds (ARCH-690).

### 2.5 Unit, property and acceptance tests

- **TEST-250** Unit tests mirror the source tree: `src/<module>/<path>/x.ts` is tested by `tests/unit/<module>/<path>/x.test.ts`.
- **TEST-260** A work package's criteria live in `tests/acceptance/wp-NNN-<slug>.test.ts`, with at least one test per criterion.
  - Build the state with `makeState`, `loadMapFixture` or a fixture state.
  - Apply commands with `applyCommand` or `processRound`.
  - Assert exact event payloads, exact `Breakdown` parts, and `hashState` equality wherever the criterion says "unchanged".
  - Files are read-only after merge (ARCH-200).
- **TEST-270** Each numbered section-9 scenario of every design document and of architecture.md becomes an acceptance test, written by the package that implements its rules and cited as in TEST-020. `node tools/scenario-coverage.ts` lists each scenario and the test titles that cite it. It runs nightly, and RC requires 100% coverage.
- **TEST-280** Property tests (fast-check, `FC_SEED`; `PROP_RUNS_PURE` runs for pure functions, `PROP_RUNS_STATE` for state-level properties) cover at least:
  1. Hex: neighbour distance 1; symmetry; triangle inequality; six rotations give the identity; ring size 6N; spiral size `1 + 3N(N + 1)`; offset and pixel round trips.
  2. RNG ranges; `shuffle` is a permutation; equal `rngFor` keys give equal sequences.
  3. `mulDivFloor`, `pctOf` and `roundHalfUp` match a BigInt reference.
  4. `canonicalJson` round trip; `hashState` does not depend on key order.
  5. A* cost equals brute-force Dijkstra on random 12 x 12 maps.
  6. Sequences of up to 200 random `legalCommands` from `early-medium-4` and `mid-large-4` keep every invariant; `validateCommand` never throws on them or on fuzzed command-shaped objects.
  7. On item 6's states: `decodeSave(encodeSave(s))` keeps the hash, and every selector `Breakdown` sums exactly to its total.
  8. `resolve` stays within `predict`'s bounds.
  9. Fog fairness (ARCH-650), with `PROP_RUNS_FOG` perturbations.
- **TEST-290** Every Vitest test runs with `checkInvariants: true`. Every acceptance test ends with `expectInvariants(state, ctx)`, which lists every `InvariantError`.

### 2.6 Determinism and goldens

- **TEST-300** The `determinism` project plays `DET_ROUNDS` rounds with `SyncAIHost`. Every seat is AI-controlled (TEST-420), the fixture ruleset is used and invariants run after every command. Setups: seed `"det-1"` (`mapsize.small`, `maptype.continents`, 2 majors) and seed `"det-2"` (`mapsize.medium`, `maptype.pangaea`, 4 majors). Two runs of each give equal per-round hashes. A third run saves after round `DET_SAVE_ROUND`, decodes and continues; its later hashes equal the first run's (ARCH-640).
- **TEST-310** Goldens (ARCH-950): `tests/golden/1-small.json`, `2-small.json` and `3-medium.json`, fixture ruleset, each `{ setup, rulesetHash, schemaVersion, hashes: string[100], summaries }`. `summaries` has one entry every 10 rounds: `{ round, civs: { cities, population, techs, policies, units }[] }`.
- **TEST-320** A failing golden prints `ERROR golden <file>: first divergence at round <r>`, then the expected and actual summaries at the last matching 10-round mark and at the next one, one line per civilization. At most 20 lines are printed.
- **TEST-330** Goldens change only through `npm run golden:update`, in a package whose document says "Goldens: change" with one of these reasons: a rules change in its scope, an AI change, a fixture-ruleset refresh, or a contract change to RNG streams, `RNG_WARMUP` or the round order. The PR includes `node tools/golden.ts --diff` output and needs the `test-change-approved` label. An undeclared golden change is a defect.
- **TEST-340** A weekly job runs `test:determinism` and `test:golden` on Node 24. The results equal the Node 26 results.

### 2.7 The simulation CLI

- **TEST-400** `tools/sim.ts` accepts ARCH-970's options plus these:

  | Option | Effect |
  |---|---|
  | `--only <g>` | Run game index g alone |
  | `--shard <k>/<N>` | Run the games with `g mod N = k - 1` |
  | `--merge <json...>` | Combine shard results, evaluate gates, write the report |
  | `--focus auto\|preferred` | Default `auto` |
  | `--flags <name>=<bool>,...` | Added to `setup.flags` |
  | `--set <PREFIX>.<NAME>=<value>` | Constant override in JSON units; repeatable |
  | `--patch <file>` | Apply a TEST-120 patch to the shipped rules |
  | `--check-invariants off\|round\|command` | Default `round` |
  | `--workers <n>` | Default `os.availableParallelism()` |
  | `--baseline <json>` | Results of the last green nightly, for deltas |

  Unknown names exit with code 2: `ERROR sim: unknown <name>`.
- **TEST-410** Game g of a batch with seed S:
  - `setup.seed` is `"sim-<S>-<g>"`.
  - Size, type and number of majors come from the options. If those are absent and the run has `--gate nightly|calibration|weekly`, they come from row `g mod 20` of table 3.5.
  - Defaults: `diff.prince`, the size's default city-state count, barbarians `normal`, villages on, all victories on, `religionLimit` `standard`, `startQuality` `balanced`, default flags plus `--flags`.
  - `--focus auto`: seat i takes element i of `shuffle(rngFor(S, 'sim', g), <civilizations.md order>)`.
  - `--focus preferred`: seat i wants `FOCI[(g + i) mod 3]`, where `FOCI = [science, culture, domination]`, and takes the first unused leader with that `victoryFocus.preferred` (CIV-920) in the shuffled order. The run also sets `setup.flags.aiFocusPreferred = true` (section 8).
- **TEST-420** Every seat of a simulated, golden, determinism, bench or fixture game is AI-controlled: every `SetupPlayer` has `human: false`, unless a table 3.4 recipe says otherwise. The sim drives play with `SyncAIHost` until `meta.phase` is `'ended'` or the turn limit is reached.
- **TEST-430** An exception, invariant error or engine error stops that game only. The sim records `{ g, seed, turn, civ, message, stack }`, writes the command log to `artifacts/sim-fail-<g>.json` and prints `npm run sim -- --only <g> --seed <S> <original options>`.
- **TEST-440** Games run in worker threads. Apart from its `timing` block, the results JSON is byte-identical for any `--workers` value and any sharding that is merged. A unit test plays game 0 of seed 1 for 30 rounds with 1 and with 2 workers and compares the two outputs.

### 2.8 Simulation report and metrics

- **TEST-450** Outputs:
  - `--json` (default `artifacts/sim-results.json`): `{ meta: { buildId, rulesetVersion, rulesetHash, options, overrides }, games: GameRecord[], timing }`. A `GameRecord` holds the setup, the outcome (`victory`, `timeout` or `error`), the winner, type and turn, and for each major its civilization, seat, focus at each re-evaluation, elimination turn, metric turns (TEST-470), probe values and collector rows.
  - `--report` (Markdown), in this order: header with overrides; gate summary (value, bands, status); victories by type, civilization, seat, focus and matrix row (count, median, IQR); pacing; probes; empire curve by focus at T50, T100, T150 and T200 (cities, population, techs, policies, science, culture, gold, best-city production); solvency; AI behaviour; cadence; timing; errors with reproduction lines; one section per design document; deltas against `--baseline`.
- **TEST-460** Statistics (computed in `tools/`, doubles allowed):
  - Median: element `floor((n - 1) / 2)` of the ascending list. Q1: element `floor((n - 1) / 4)`. Q3: element `floor(3(n - 1) / 4)`. p95 and p99: element `ceil(0.95n) - 1` or `ceil(0.99n) - 1`.
  - Milestone medians use Kaplan-Meier: a civilization still playing at the game's end, or eliminated, is censored at that turn. The median is the first event turn at which survival is at most 0.5. If no turn qualifies, the result is "not reached".
  - Win shares: for each civilization or seat x, `E_x = sum over games containing x of 1 / majors`; the ratio is `wins_x / E_x`. The p-value is the exact Poisson-binomial tail, `P(X >= wins_x)` (upper) or `P(X <= wins_x)` (lower).
- **TEST-470** Metrics:

  | Metric | Definition |
  |---|---|
  | Victory turn | Turn of `VictoryAchieved`; `conquest` counts as domination |
  | Focus at victory | The winner's `state.ai[civ].focus` on that turn |
  | Era end `E_k` (k = 0 to 5, Ancient to Modern) | Turn of the `TechResearched` that brings the civilization's known techs (Future Tech excluded) to `10 + 6k`; `E_5` is tree completion |
  | 20th policy | Turn of the civilization's 20th `PolicyAdopted` |
  | First war | First `WarDeclared` between two majors |
  | Capture | `CityTransferred` caused by a major taking another major's city by force |
  | Siege length; units lost | From an AI `siege` operation entering stage `siege` until capture or operation end; operation units removed meanwhile |
  | Idle settler | A Settler on the same tile at the end of `IDLE_SETTLER_TURNS` consecutive turns of its owner |
  | Shortfall turn; debt disband | A major's turn with `TreasuryShortfall` (CITY-770); `UnitRemoved` with cause `deficit` (CITY-780) |
  | Empty turn; empty streak | A turn from T6 on with none of table 3.6's completion events for the civilization; the longest run of empty turns |

- **TEST-480** Build probes (table 3.7) give nominal turns `roundHalfUp(10 x cost10, production10) / 10`, where `production10` is the total of the city's production `Breakdown`. A probe is sampled at the **sample point** of its turn: right after `processRound` ends that turn. Probes only read state.
- **TEST-490** Each design document's section 12 watch list is a collector `tools/sim/metrics/<prefix>.ts` exporting `{ id, doc, collect(record, events, snapshots): Row[] }`, loaded in sorted file order. Snapshots of every major are taken at T50, T100, T150 and T200. Collector rows show their document's band and are WARN-only. A victory median that moves more than `DELTA_WARN_TURNS` from `--baseline` is a WARN.

### 2.9 Gates

- **TEST-500** Each gate has a metric, a population, a target band and a fail band. A value inside the target band is PASS; inside the fail band only, WARN; outside it, FAIL. A population below `GATE_MIN_SAMPLE`, or a median "not reached", gives N/A, which counts as WARN. Any FAIL makes the run exit with code 1.
- **TEST-510** `sim:smoke` (ARCH Table 2.3: 10 games, seed 1, `mapsize.medium`, `maptype.continents`, 4 majors, `--max-turns 350`) passes when all of these hold: 0 exceptions, invariant errors and engine errors; every game ends with `VictoryAchieved` by turn 350; and the architecture.md Table 3.16 rows that are measured by `sim` with gate "PR" hold. The job times out after `SIM_SMOKE_TIMEOUT_S`.
- **TEST-520** `sim:nightly` (200 games, seed 1000, table 3.5) evaluates table 3.6, as `SIM_NIGHTLY_SHARDS` shards merged by `--merge`.
- **TEST-530** The ruling A17 pacing gates (N02 to N13) use games with 3 or 4 majors. 2-major games get the same rows as WARN only (section 11).
- **TEST-540** Each failing nightly or weekly gate opens one issue titled `nightly: <gate> FAIL (<value>; fail band <lo>-<hi>)`, with the report attached. An open issue for the same gate is updated instead of duplicated. The issue closes after `GREEN_NIGHTS_TO_CLOSE` consecutive passes.
- **TEST-550** The weekly difficulty batch plays 60 games at `diff.chieftain` and 60 at `diff.emperor` (seed 9000, `mapsize.medium`, `maptype.continents`, 4 majors). It fails on any N01 failure, an Emperor median victory turn below `GATE_EMPEROR_MEDIAN_MIN`, or a Chieftain median above `GATE_CHIEFTAIN_MEDIAN_MAX`. Everything else is report-only.

### 2.10 Calibration procedure

- **TEST-600** Calibration runs in work packages of type `tuning`, and after any nightly FAIL of N02 to N14. It changes only the knobs of table 3.8, only in `data/rules/constants/*.json`, and only by these steps, with the ruleset snapshot updated (TEST-140).
- **TEST-610** A calibration batch is `npm run sim -- --gate calibration --games 120 --seed <seed> --focus preferred --max-turns 350` plus the iteration's `--set` overrides. Its statistics use 3- and 4-major games.
- **TEST-620** Order: (1) unit upkeep, (2) tech costs, (3) policy cost, (4) Utopia cost, (5) space component cost. One knob group changes per iteration. Every later step is re-measured after an earlier knob changes.
- **TEST-630** **Upkeep** (ruling A6): if N14 fails with `UNIT_UPKEEP_SCALE` = 100, run one batch with 50. If N14 passes, set 50. Otherwise stop with `NEEDS HUMAN: solvency fails at UNIT_UPKEEP_SCALE 50`. No other value is used.
- **TEST-640** **Tech costs** (ruling A11):
  - Targets: `TECH_CALIB_TARGETS`, the science-focused majors' KM median era ends `E_0` to `E_5`, with tolerance `TECH_CALIB_TOLERANCE`.
  - Take the earliest era k whose median `M_k` misses its target `T_k` by more than the tolerance.
  - New cost = old cost x (target length / measured length), where the target length is `T_k - T_(k-1)` and the measured length is `M_k - M_(k-1)`, with `T_(-1) = M_(-1) = 0`.
  - The change is limited to `CALIB_MAX_STEP_PCT`, rounded to 5 (to 1 for `TECH_COST_COL1` and `TECH_COST_COL2`, which scale together for Ancient), and clamped to technology.md's tuning range.
  - Later eras are corrected only after earlier eras are within tolerance.
- **TEST-650** **Policy cost** (ruling A12): if N11's value m is outside 150 to 170, change `POLICY_COST_MULT` by `round((POLICY_TARGET_TURN - m) / POLICY_TURNS_PER_STEP)` steps. The change is at most ±3 steps per iteration and is clamped to 6 to 12.
- **TEST-660** **Utopia:** if the median `proj.utopia` build time (from `ProjectStarted` to `ProjectCompleted`) is outside `UTOPIA_TURNS_BAND`, set `UTOPIA_COST` to `round25(UTOPIA_COST x 11 / measured)`. The change is limited to `CALIB_MAX_STEP_PCT` and clamped to 350 to 600.
- **TEST-670** **Space components** (ruling A13): runs only when N09 passes. If N10's value w is outside 165 to 185, and t is N09's value, set `SPACE_COMPONENT_COST` to `round25(cost x (SPACE_TARGET_WIN - t) / (w - t))`. The change is limited to `CALIB_MAX_STEP_PCT` and clamped to victory-flow.md's tuning range.
- **TEST-680** A step converges when its gate passes in two consecutive batches with seeds 5000 and 5120. If a step has not converged after `CALIB_MAX_ITERATIONS` iterations, or a clamp binds, stop with `NEEDS HUMAN: <knob> <value> clamped/unconverged; <gate> = <value>`. Log each iteration (seed, overrides, gate values, decision) as a row in `docs/progress/log/WP-NNN.md`.
- **TEST-690** Calibration never changes production costs (rulings A1 to A4), unit strengths, content lists or "Do not move" constants. A failing build probe (N13) is reported against ruling A1 or A3 with the probe table.

### 2.11 AI behaviour acceptance

- **TEST-700** AI work packages implement table 3.9 as acceptance tests on `tests/fixtures/maps/ai-<id>.txt`. Each test calls `planCivTurn`, or plays the stated number of the AI's own turns, and asserts the outcome. Decision logic and tie-breaks belong to ai.md.
- **TEST-710** Batch behaviour is gated by N18 to N21 and N22 (timing).
- **TEST-720** **Naval landing test** (rulings B8 and B11). It runs weekly once the AI naval tier-2 package has merged: 50 games, seed 7000 (7050 the next week), `mapsize.medium`, `maptype.continents`, 4 majors, `--flags continentsTwoPlusTwo=true`. It passes when all of these hold:
  - L1: no exceptions or invariant errors.
  - L2: in at least `LANDING_ATTEMPT_MIN_PCT` of games, an AI `landing` operation reaches stage `land` by T180.
  - L3: in at least `LANDING_CAPTURE_MIN_PCT` of games, a major captures a city on a landmass other than its original capital's by T200.
  - L4: at most `EMBARKED_LOSS_MAX_PCT` of AI land units that embark in landing operations die while embarked.
  - L5: the median victory turn is 160 to 185.

  After two consecutive weekly passes, the planner may make `continentsTwoPlusTwo` default to true (MAP-120). Rows of table 3.5 with 4 majors on Continents then use 2+2.
- **TEST-730** Fog fairness is ARCH-650. `planCivTurn` on two clones of a table 3.4 state returns identical commands.

### 2.12 Map fairness batch

- **TEST-750** The nightly `mapgen-batch` job runs `node tools/mapcheck.ts --seeds 100` over MAP-900's 16 configurations and thresholds. It prints one row per configuration (passes without fallback, mean and p99 attempts, Large p99 time, slot-0 site value against the others, terrain shares, unfair natural wonders per map) and, for each failure, `ERROR mapcheck <size>/<type>/<layout>: <check> seeds <up to 10>`.
- **TEST-760** Fairness in play is gated by N16. Each seat's median site value and its share of first village finds (world.md section 12) are reported without a gate.
- **TEST-770** On pull requests, map generation is covered by map.md's section-9 scenarios (TEST-270) and the determinism tests.

### 2.13 Performance tests

- **TEST-800** `npm run bench` loads `bench-early`, `bench-mid` and `bench-late` with the shipped ruleset. Each measurement runs `BENCH_WARMUP` unmeasured and `BENCH_ITERATIONS` measured iterations on fresh clones. It measures: `applyCommand` for the first 200 single-step `MoveUnit` commands of civilization 0 in `legalCommands`; `validateCommand` for the first 2,000 legal commands; `processRound`; `structuredClone`; `encodeSave`, `decodeSave` and save size; `planCivTurn` per major and per city-state; Large map generation on seeds `"bench-map-<n>"` (n = 0 to 99, alternating map types). It writes `artifacts/bench.json` (p50, p95, max) and evaluates the `bench` rows of Table 3.16.
- **TEST-810** Bench states are generated with all victories off, so `bench-late` always reaches turn 200 (table 3.4).
- **TEST-820** `tests/e2e/perf.spec.ts`, at 1920 x 1080 on the production preview:
  1. Open `/?fixture=bench-late&debug=1&noaudio=1`, call `revealMap()`, then `setCamera` to the map centre at zoom 0.6.
  2. Drag the mouse around a loop of 8 segments of 400 px, each taking 1.25 s (`PERF_PAN_SECONDS` in total). Read the p95 of `perf.frames` and the maximum of `perf.sprites`.
  3. `endTurn(3)`; read the p95 of `perf.aiPhaseMs`.
  4. Start a new game (seed `"perf-heap"`, `mapsize.large`, 4 majors) and run `autoplay(200)`; read `performance.memory.usedJSHeapSize`.

  The spec runs twice, and each gate takes the better run.
- **TEST-830** Each Table 3.16 row gates where its Gate column says. Release rows are checked by hand at RC.

### 2.14 End-to-end and screenshot tests

- **TEST-850** Playwright specs:
  - `smoke.spec.ts`: ARCH-980.
  - `worker.spec.ts`: `ARCH-T12`.
  - `saves.spec.ts`: export and import, the quota toast, the storage-unavailable banner.
  - `input.spec.ts`: every default hotkey performs its action; every action also has a button.
  - `screens.spec.ts`: table 3.10, plus at least one screenshot per screen in ui-ux.md, each added by the UI package that builds the screen.
  - `perf.spec.ts`: nightly only.
- **TEST-860** Screenshots are named `<screen>-<state>-<720|1080>.png`. Each is taken after loading `/?fixture=<state>&ruleset=fixture&debug=1&noanim=1&noaudio=1` (state `none` means no `fixture` parameter), then `__game.waitIdle()`, then `__game.openScreen`. They are compared with `maxDiffPixels: 200` and `threshold: 0.2`. The nightly job repeats them with `locale=pseudo` against pseudo-locale baselines.
- **TEST-870** Baselines in `tests/e2e/__screenshots__/` change only through `npm run e2e:update`, in a PR with the `test-change-approved` label that lists every changed baseline with its reason.
- **TEST-880** UI PRs attach their new and changed screenshots, and the agent writes one line per screenshot describing what it shows (ARCH-990). A human judges the look at AR-1 and AR-2.

### 2.15 CI jobs

- **TEST-900** CI runs the jobs of table 3.11. Required jobs run on every PR. Nightly jobs run at 03:00 UTC on `main`; weekly jobs run on Sundays at 05:00 UTC.
- **TEST-910** A failing job prints at most 20 lines of the form `ERROR <test or gate id>: <reason>` and uploads the full log and artifacts.
- **TEST-920** Playwright retries once. A test that passes only on retry is marked flaky; three flaky marks for one test within 7 days open an issue. Vitest never retries, and a nondeterministic Vitest test is a defect.

### 2.16 Human checkpoints

- **TEST-950** Each checkpoint is reported in `docs/playtest/<ID>.md`: date, build ID, tester, setup, seed, wall time, the table 3.12 items with pass or fail and a note each, bugs, attached saves and `__game.exportCommandLog()` output, and a verdict.
- **TEST-960** Severity levels:
  - **S1**: crash, softlock, lost save, wrong victory or elimination, or an AI phase over 10 s.
  - **S2**: a rule that deviates from its design document, a missing or misleading number or tooltip, or a screen unusable at 1280 x 720.
  - **S3**: a minor issue with a workaround.
  - **S4**: cosmetic.

  Each S1 and S2 becomes a work package or issue before the next milestone.
- **TEST-970** A checkpoint passes when every table 3.12 item passes, there are 0 S1, and S2 stays within the checkpoint's limit. A failed checkpoint is repeated after its fixes merge.

## 3. Data tables

### 3.1 Test types

| Type | Location | Runner | Ruleset | Owner lane | Runs |
|---|---|---|---|---|---|
| Unit | `tests/unit/<module>/**` | Vitest `unit` | fixture | module's lane | PR |
| Property | `tests/property/**` | Vitest `property` | fixture | H, systems | PR |
| Acceptance | `tests/acceptance/wp-NNN-<slug>.test.ts` | Vitest `acceptance` | fixture | each WP | PR |
| Determinism | `tests/determinism/**` | Vitest `determinism` | fixture | H | PR |
| Golden | `tests/golden/*.test.ts`, `*.json` | Vitest `golden` | fixture; snapshot shipped | H | PR |
| Data validity | `tools/validate-data.ts` | `data:check` | shipped | H | PR |
| Simulation | `tools/sim.ts`, `tools/sim/metrics/*.ts` | `sim`, `sim:smoke`, `sim:nightly` | shipped | H; a collector by the WP whose Owns lists it | PR, nightly, weekly |
| Map batch | `tools/mapcheck.ts` | node | shipped | H | nightly |
| Benchmarks | `tools/bench.ts` | `bench` | shipped | H | nightly |
| End-to-end, screenshots | `tests/e2e/*.spec.ts`, `tests/e2e/__screenshots__/` | Playwright | shipped; screenshots fixture | E, F, H | PR; perf nightly |
| Scenario coverage | `tools/scenario-coverage.ts` | node | none | H | nightly; RC |
| Human checkpoints | `docs/playtest/<ID>.md` | a person | shipped | human | M1 to M5 |

### 3.2 `makeState` legend

| First character | Terrain, relief | First character | Terrain, relief |
|---|---|---|---|
| `g` / `G` | `ter.grassland` flat / `ter.hills` | `t` / `T` | `ter.tundra` flat / `ter.hills` |
| `p` / `P` | `ter.plains` flat / `ter.hills` | `s` / `S` | `ter.snow` flat / `ter.hills` |
| `d` / `D` | `ter.desert` flat / `ter.hills` | `m` / `M` | `ter.mountain` on `ter.grassland` / `ter.tundra` |
| `~` | `ter.coast` | `o` | `ter.ocean` |
| `l` | `ter.lake` | | |

Second character: `.` nothing; `w` `feat.woods`; `j` `feat.rainforest`; `k` `feat.marsh`; `y` `feat.oasis` and `f` `feat.floodplains` (desert only); `i` `feat.ice` (coast or ocean only); `A` to `Z` and `0` to `9` a label (no feature).

### 3.3 `MakeStateOptions`

| Field | Default | Meaning |
|---|---|---|
| `rules` | `testRuleset()` | Ruleset |
| `seed` | `"test"` | `meta.setup.seed`; stream seeding |
| `civs` (`{ civType?, kind?, cityStateType?, human? }[]`) | `civ.rome` (human), `civ.korea` | Majors and city-states in CivId order; Free Cities and barbarians appended as `createGame` does |
| `tiles` (`label -> { feature?, resource?, improvement?, pillaged?, road?, naturalWonder? }`) | none | Tile overrides |
| `rivers` (`[label, label][]`) | none | River on the shared edge, mirrored |
| `owner` (`label -> civ`) | none | Territory not claimed by a city |
| `cities` (`label -> { owner, name?, population?, capital?, buildings?, districts?: label -> DistrictTypeId, hp?, loyalty? }`) | none | A major's first city is its capital and original capital unless `capital: false` |
| `units` (`label -> spec \| spec[]`, spec `{ owner, type, hp?, xp?, moves?, promotions?, embarked? }`) | none | A list puts one military and one civilian unit on the tile |
| `techs`, `policies` (`civ -> IDs`) | none | Known techs, adopted policies |
| `gold` (`civ -> number`) | 0 | Treasury in whole gold |
| `relations` (`{ a, b, status }[]`) | all met, at peace | Major-to-major status |
| `turn`, `activeCiv`, `flags` | 1, 0, `{}` | Meta fields |

Example: `makeState(['g.gwgA', ' p.m.~.'])` gives a 3 x 2 map: grassland; grassland with woods; grassland labelled A (`tiles.A = 2`); plains; mountain; coast.

### 3.4 Fixture states

| Name | Recipe (fixture ruleset, AI seats unless noted) | Used by |
|---|---|---|
| `early-medium-4` | `"fx-early"`, `mapsize.medium`, `maptype.continents`, 4 majors, 30 rounds | properties, AI determinism, screenshots |
| `mid-large-4` | `"fx-mid"`, `mapsize.large`, `maptype.continents`, 4 majors, 120 rounds | properties, screenshots |
| `bench-early`, `bench-mid`, `bench-late` | `"bench"`, `mapsize.large`, `maptype.continents`, 4 majors, victories off; 30, 120, 200 rounds | `bench`, perf spec |
| `ui-city` | as `mid-large-4` with seat 0 human (autoplayed while generated), camera on its capital | city, production, purchase |
| `ui-war` | `"fx-war"`, `mapsize.small`, 2 majors, seat 0 human, 90 rounds; debug ops `meet`, war, units within 3 tiles of a civ-1 city | combat preview, turn summary |
| `ui-diplomacy` | as `ui-city` with one pending AI deal proposal | diplomacy, deal |
| `ui-victory` | `"fx-vic"`, `mapsize.medium`, 3 majors, seat 0 human, 170 rounds; civ 1 granted every tech | victory screen, warnings |
| `ui-ended` | `ui-victory` played until `GameEnded` | end screen, replay map |

### 3.5 Nightly matrix (row = game index mod 20)

| Rows | Size | Type | Majors |
|---|---|---|---|
| 0, 5, 10, 17, 19 | `mapsize.medium` | `maptype.continents` | 4 |
| 1, 8, 14 | `mapsize.medium` | `maptype.continents` | 3 |
| 2, 11, 18 | `mapsize.large` | `maptype.continents` | 4 |
| 4, 13 | `mapsize.medium` | `maptype.pangaea` | 4 |
| 6, 12 | `mapsize.small` | `maptype.pangaea` | 3 |
| 7 | `mapsize.large` | `maptype.continents` | 3 |
| 16 | `mapsize.large` | `maptype.pangaea` | 3 |
| 3, 15 | `mapsize.small` | `maptype.continents` | 2 (WARN only) |
| 9 | `mapsize.medium` | `maptype.pangaea` | 2 (WARN only) |

### 3.6 Nightly gates

Population: games with 3 or 4 majors unless noted. "Majors" means every seat.

| Gate | Metric | Target (PASS) | Fail band | Source |
|---|---|---|---|---|
| N01 | Exceptions, invariant and engine errors, games without a victory by T350 (all games) | 0 | 0 | ARCH 3.17 |
| N02 | Median victory turn | 160-185 | 160-185 | A17 |
| N03 | Median victory turn per type (types with at least `GATE_MIN_SAMPLE` wins) | 160-185 | 160-185 | A17 |
| N04 | Share of games won T150 to T200 | >= 80% | >= 70% | A17; decision 4 |
| N05 | Share won before T150 | <= 5% | <= 10% | A17 |
| N06 | Share won after T200 | <= 10% | <= 20% | decision 4 |
| N07 | Share of each victory type (all games) | 20-45% | 10-60% | decision 3 |
| N08 | Winner's focus equals the victory type | >= 80% | >= 65% | A17 |
| N09 | Science-focused majors: KM median `E_5` (tree) | 150-175 | 150-175 | A17 |
| N10 | Median turn of science victories | 165-185 | 165-185 | A13 |
| N11 | Culture-focused majors: KM median 20th policy | 150-170 | 145-175 | POL section 12 |
| N12 | Era lengths from all majors' KM medians `m_k` of `E_k`: Ancient `m_0`; Classical to Industrial `m_k - m_(k-1)` | Ancient 40-45; others 22-30 | Ancient 38-47; others 20-32 | A17 |
| N13 | Build probes: median per probe and era | table 3.7 | table 3.7 | A17 |
| N14 | Majors' shortfall-turn share; debt disbands per major per game | <= 0.5%; 0 | <= 1.0%; <= 0.1 | A6; CITY section 12 |
| N15 | Civilization win ratio (all games) | 0.72-1.32 | not (> 1.5, p < 0.01) and not (< 0.5, p < 0.01) | CIV section 12; `tech-arch.md` 3.13 |
| N16 | Start-seat win ratio (all games) | <= 1.25 | not (> 1.5, p < 0.01) | MAP section 12 |
| N17 | Share of empty major turns; share of games where every major's empty streak is at most 2 | <= 15%; >= 90% | <= 25%; >= 75% | B12; `player-feedback.md` 3.3 |
| N18 | Majors alive at T60 with at least 3 cities | >= 90% | >= 80% | `ai.md` research 4 |
| N19 | Games with a capture before T100 | >= 50% | >= 30% | UNIT section 12 |
| N20 | Median siege length; median units lost per capture | <= 8; <= 2 | <= 10; <= 3 | B11 |
| N21 | Idle-settler events per Settler built | <= 1% | <= 3% | `ai.md` research 4 |
| N22 | Table 3.16 rows measured by `sim`, nightly, Large games | ARCH | ARCH | ARCH 3.16 |
| N23 | WARN only: median techs at T100 19-25; cities at T100 5-8; capital population T100 7-9, T150 11-13; non-culture majors' policies at the culture major's 20th, 10-15; pantheon by T25 | listed | WARN only | economy check Results |

Completion events (N17): `TechResearched`, `EurekaTriggered`, `PolicyAdopted`, `ItemProduced`, `ProjectCompleted`, `DistrictCompleted`, `BuildingCompleted`, `WonderCompleted`, `CityFounded`, `CityGrew`, `TileClaimed` (cause `culture` or `growth`), `GreatPersonRecruited`, `PantheonFounded`, `ReligionFounded`, `AgeStarted`, `CombatResolved` (as a party), `VillageEntered`, `NaturalWonderDiscovered`, `CivsMet`, `CityStateMet`, `TradeRouteStarted`, `EnvoysEarned`.

### 3.7 Build probes

| Probe | Sample point | Cost | Production | Target | Fail band |
|---|---|---|---|---|---|
| P1 early unit | turn 1 | `unit.warrior` 30 | capital | 3-6 | 2-7 |
| P2 current-era unit (one median per era) | turn the civilization enters the era (`CivEraEntered`) | `unit.swordsman` 70, `unit.man_at_arms` 130, `unit.musketman` 190, `unit.line_infantry` 290, `unit.infantry` 345 (generic, even with a unique) | capital | 6-9 | 5-10 |
| P3a first district | turn it first knows `tech.astrology`, `tech.writing` or `tech.bronze_working` | undiscounted district base cost at its era (DIST) | capital | 6-8 | 5-9 |
| P3b first district, typical city | turn 50 | the same at its era on turn 50 | median of its non-capital cities founded by turn 30 (none: skipped) | 9-12 | 8-13 |
| P4 wonder (one median per era) | turn it learns the wonder's tech | wonder cost (`wonders.json`) | capital | 15-22 | 13-24 |

### 3.8 Calibration knobs

| Step | Constant (owner) | Initial | Gate |
|---|---|---|---|
| 1 | `UNIT_UPKEEP_SCALE` (units-combat.md) | 100 | N14 (TEST-630) |
| 2 | `TECH_COST_COL1`, `TECH_COST_COL2`, `TECH_COST_CLASSICAL`, `TECH_COST_MEDIEVAL`, `TECH_COST_RENAISSANCE`, `TECH_COST_INDUSTRIAL`, `TECH_COST_MODERN` (technology.md) | 16, 40, 75, 180, 340, 600, 925 | `TECH_CALIB_TARGETS`; N09, N12 |
| 3 | `POLICY_COST_MULT` (culture-policies.md) | 10 | N11 |
| 4 | `UTOPIA_COST` (culture-policies.md) | 450 | `UTOPIA_TURNS_BAND` |
| 5 | `SPACE_COMPONENT_COST` (victory-flow.md) | 500 | N10 |

### 3.9 AI scenario tests

"Within n turns" counts the AI's own turns.

| ID | Given | Then |
|---|---|---|
| AI-S01 | At war; enemy city at 0 HP; an AI Swordsman adjacent with movement left | The city is captured this turn |
| AI-S02 | Enemy Warrior at 20 HP in range of two AI Archers that together deal at least 20 | It is destroyed this turn |
| AI-S03 | AI Warrior at 100 HP next to an enemy Musketman whose predicted retaliation is at least 100 | No attack |
| AI-S04 | Unescorted AI Settler whose path passes within 2 tiles of a visible barbarian Horseman | It never ends a turn within 2 tiles of the Horseman |
| AI-S05 | At war with a met major; 1 military unit in the capital, 2 elsewhere | Within 5 turns the capital and one adjacent tile hold AI military units |
| AI-S06 | Attack posture against a walled city; 2 siege, 3 melee, 1 ranged | No melee attack on the city while walls stand unless a siege unit bombarded it that turn |
| AI-S07 | AI melee unit at 30 HP in enemy reach, no kill available | It ends the turn on a lower-danger tile or in an own city |
| AI-S08 | Empty research queue | Its turn ends with research set |
| AI-S09 | Every table 3.4 state, every AI civilization | `planCivTurn` ends with `SetAIMemory`, then `EndTurn { force: false }`, which is accepted |
| AI-S10 | A Campus can go on tiles with adjacency 3 and 1 | It goes on an adjacency-3 tile |
| AI-S11 | City at amenities -3 | Within 5 turns, amenities are at least -2 |
| AI-S12 | Barbarian within 3 tiles of a city-state's border and in reach of a city-state unit | The city-state unit attacks it |
| AI-S13 | Barbarian at 40 HP next to an improvement, no profitable attack | It pillages |
| AI-S14 | Embarked AI land unit able to reach land; visible enemy naval ranged unit covers its sea tiles | It does not end the turn embarked |
| AI-S15 | AI with gold and no free Iron slot | It queues no unit that needs Iron |
| AI-S16 | `aiFocusPreferred` true; `ldr.seondeok` | Focus `science` at turn 1 and at turn 21 |
| AI-S17 | AI army and ships; enemy city 6 water tiles away on another landmass; `tech.shipbuilding` | Within 20 turns a `landing` operation reaches stage `land` |

### 3.10 Required screenshots (`<screen>-<state>`)

| Screens | Viewports |
|---|---|
| `map-early-medium-4`, `map-strategic-mid-large-4` (zoom 0.25), `city-ui-city`, `production-ui-city`, `purchase-ui-city`, `district-placement-ui-city`, `tech-tree-mid-large-4`, `policies-mid-large-4`, `victory-ui-victory`, `end-ui-ended`, `setup-none`, `saves-none`, `options-none`, `civilopedia-none` (on `unit.warrior`) | 720, 1080 |
| `diplomacy-ui-diplomacy`, `deal-ui-diplomacy`, `city-states-mid-large-4`, `religion-mid-large-4`, `great-people-mid-large-4`, `trade-routes-mid-large-4`, `eras-mid-large-4`, `combat-preview-ui-war`, `turn-summary-ui-war`, `reports-mid-large-4` | 1080 |

### 3.11 CI jobs (additions to architecture.md Table 3.17)

| Job | Trigger | Runs | On failure |
|---|---|---|---|
| guard, static, unit, determinism, golden, sim-smoke, e2e, build | PR, main, merge group | ARCH Table 3.17 | required check |
| nightly-sim | nightly | 8 shards x 25 games, `--merge --baseline <last green>` | issue (TEST-540) |
| mapgen-batch | nightly | TEST-750 (map.md MAP-900) | issue |
| nightly-perf | nightly | `bench`, `perf.spec.ts` | issue |
| nightly-screens | nightly | `screens.spec.ts`, `locale=pseudo` | issue |
| nightly-coverage | nightly | `node tools/scenario-coverage.ts` | report only |
| weekly-difficulty | weekly | TEST-550 | issue |
| weekly-landing | weekly, after the naval tier-2 package | TEST-720 | issue; pass record |
| weekly-node24 | weekly | TEST-340 | issue |

### 3.12 Human checkpoint checklists

**PT-1** (after M1; `mapsize.small`, 2 majors, `diff.prince`, seed `"pt-1"`, 30 turns, 2 h; S2 at most 5)

| # | Check | Pass |
|---|---|---|
| 1 | Start | `__game.ready` within 8 s; `__game.errors` empty all session |
| 2 | Opening | Capital on turn 1; a Scout or Warrior queued on turn 1 is complete by turn 7 |
| 3 | Numbers | 10 random numbers: each tooltip's parts sum to the total |
| 4 | End turn | In 5 cases the button names the blocker and jumps to it |
| 5 | Movement, combat | Paths show turn counts; 5 combats land inside the preview's 0.9 to 1.1 band |
| 6 | AI phase | Never over 2 s (`perf.aiPhaseMs`) |
| 7 | Saves | Save on turn 15, reload, load: `hash()` unchanged; a harmless move can be undone |

**AR-1** (after M1, 1 h; S2 at most 3)

| # | Check | Pass |
|---|---|---|
| 1 | Terrain at zoom 0.3, 0.6, 1.0 | 15 of 16 random tiles (terrains, reliefs, features) named without tooltips |
| 2 | Unit badges at zoom 0.6 | 18 of 20 named |
| 3 | Colours | 4 civilizations told apart in normal and every colour-blind setting |
| 4 | Text and licences | Readable at 1280 x 720, UI scale 75%; `licence:check` green; credits list every asset source |

**PT-2** (after M2; `mapsize.medium`, 3 majors, 100 turns, 3 h; S2 at most 5)

| # | Check | Pass |
|---|---|---|
| 1 | Cadence | Never 3 turns in a row without a table 3.6 completion event after turn 5 (tester's turn log) |
| 2 | Districts | 5 placements: the lens adjacency equals the adjacency after placement |
| 3 | Growth | Housing and amenities agree between banner, city screen and tooltip in 5 cities |
| 4 | Less micromanagement | Routes renew; repeat queues repeat; builder automation runs 10 turns without input |
| 5 | Time | 100 turns within 60 min |

**PT-3** (after M3; `mapsize.medium`, `maptype.continents`, 4 majors, full game, 4 h; S2 at most 3)

| # | Check | Pass |
|---|---|---|
| 1 | AI legibility | Attitude numbers with reasons; every AI war declaration preceded by the troops-massing warning and naming a reason (DIP) |
| 2 | Systems | City-states, religion, loyalty, great people, ages and deals each used without error |
| 3 | Ending | Reaches a victory with no reload; a ruling A16 warning at least 1 turn before the end |
| 4 | Pace | Victory in T150 to T200, or the reason recorded; at most 2.5 h; median AI phase at most 2 s |

**PT-4** (after M4; 3 games, one per victory type, 3 civilizations, `diff.prince`, `diff.king`, `diff.emperor`, one per map size, 8 h; S2 at most 2)

| # | Check | Pass |
|---|---|---|
| 1 | Win turns | Each in T150 to T200 and within the latest nightly IQR ±10 turns for its type |
| 2 | Length | Turns 1 to 200 within 2 h each (decision 4) |
| 3 | Victory screen, endings | Progress for every known civilization shown all game; end screen, replay, "Keep playing" and Hall of Fame work |

**AR-2** (after M4, 4 h; S2 at most 3)

| # | Check | Pass |
|---|---|---|
| 1 | Screens | Every table 3.10 screen at 720 and 1080: no overlap, clipping or style drift; pseudo-locale nightly screenshots unclipped |
| 2 | Icons | No content ID uses its category's fallback badge (REG-060) |
| 3 | Animation | Plays at 1x and 3x; reduce-motion makes it instant |
| 4 | Audio | Every event in art-audio.md's sound table heard; no clipping at full volume; music follows the era |

**RC** (after M5, 4 h; no S1 or S2 open)

| # | Check | Pass |
|---|---|---|
| 1 | Browsers | Chrome, Firefox, Safari: 50 turns each, plus a T150 save loaded and played 10 turns |
| 2 | Determinism | `newGame({seed: "rc-hash"})` then `autoplay(20)`: equal `hash()` in all three browsers and in `npm run replay` of the exported log |
| 3 | Displays | 1280 x 720, 1920 x 1080, 3840 x 2160 at device pixel ratio 2; UI scale 75, 100 and 150% |
| 4 | Saves | Every `v<N>.civsave` loads; 10 autosave slots; export and import work |
| 5 | Release budgets | Reference desktop: pan p95 at most 16.7 ms, start-up at most 3 s; GPU textures at most 96 MB |
| 6 | Gates | Scenario coverage 100%; 3 consecutive green nightlies |

## 4. Constants

These are test and process constants. They live in `tools/sim/gates.ts`, `tools/bench.ts` and `tests/support/constants.ts`, not in `data/rules`.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `PROP_RUNS_PURE` / `PROP_RUNS_STATE` | 200 / 50 | runs | 100-1,000 / 20-200 | design (CI time) |
| `PROP_RUNS_FOG` | 20 | perturbations per state | fixed | ARCH-650 |
| `DET_ROUNDS` / `DET_SAVE_ROUND` | 60 / 30 | rounds | fixed | ARCH-640 |
| `SIM_SMOKE_TIMEOUT_S` | 600 | s | 300-900 | design |
| `SIM_NIGHTLY_SHARDS` | 8 | shards | 4-16 | design: 25 games per runner |
| `GATE_MIN_SAMPLE` | 20 | games or civilizations | 15-40 | design |
| `GREEN_NIGHTS_TO_CLOSE` | 2 | nights | 1-5 | design |
| `DELTA_WARN_TURNS` | 5 | turns | 3-10 | economy check: single-change noise ±5 |
| `IDLE_SETTLER_TURNS` | 10 | turns | fixed | `ai.md` research 4 |
| `GATE_EMPEROR_MEDIAN_MIN` | 140 | turn | 130-150 | economy check Gaps: 10 to 20 turns earlier |
| `GATE_CHIEFTAIN_MEDIAN_MAX` | 230 | turn | 210-250 | design |
| `TECH_CALIB_TARGETS` | 42, 66, 89, 112, 135, 158 | turn of `E_0` to `E_5` | each ±5 | `_check-economy-pacing.md` Method (calibration targets) |
| `TECH_CALIB_TOLERANCE` | 3 | turns | 2-5 | economy check seed spread |
| `CALIB_MAX_STEP_PCT` | 30 | % per iteration | 20-40 | design |
| `CALIB_MAX_ITERATIONS` | 6 | iterations per step | 4-8 | design |
| `POLICY_TARGET_TURN` | 160 | turn | 150-170 | POL section 12 |
| `POLICY_TURNS_PER_STEP` | 5 | turns per step | 4-6 | economy check (A 6 to 10: T141 to T160) |
| `UTOPIA_TURNS_BAND` | 9-13 | turns | fixed | POL section 12 |
| `SPACE_TARGET_WIN` | 175 | turn | 170-180 | ruling A13 midpoint |
| `LANDING_ATTEMPT_MIN_PCT` / `LANDING_CAPTURE_MIN_PCT` | 60 / 30 | % of games | 40-80 / 20-50 | design |
| `EMBARKED_LOSS_MAX_PCT` | 30 | % of embarked units | 20-40 | units-combat.md section 12 |
| `BENCH_WARMUP` / `BENCH_ITERATIONS` | 5 / 50 | iterations | 3-10 / 20-200 | design |
| `PERF_PAN_SECONDS` | 10 | s | 5-20 | ARCH `PERF_FRAME_SAMPLES` (600 frames) |

## 5. Edge cases

| Situation | Outcome |
|---|---|
| No victory by `--max-turns` | Outcome `timeout`; N01 or the smoke gate fails with a reproduction line |
| Every rival eliminated | `conquest`, counted as domination |
| A game ends before T60 or T100 | Excluded from N18 or the T100 rows; its majors are censored in the KM medians |
| A civilization is eliminated | Censored at that turn; still counted in win-share expectations |
| No science victory in a batch | N10 is N/A (WARN); N07 fails if the share is below 10% |
| A shard is missing or from another build | `--merge` fails: `ERROR sim: shard <k>/<N> missing` or `build mismatch` |
| A run with `--set` or `--patch` | Labelled "calibration" with its overrides; never used as a baseline |
| A Playwright image or font change | Only a contract package changes the image; it refreshes every baseline in the same PR |

## 6. Interactions

- **architecture.md:** ARCH-200, ARCH-580 to ARCH-650, ARCH-690, ARCH-930 to ARCH-990, Tables 2.3, 3.15, 3.16 and 3.17. This document adds sim options, metrics, gates, fixtures and jobs.
- **Every design document:** section 9 becomes acceptance tests (TEST-270); section 12 watch lists become collectors (TEST-490).
- **technology.md, culture-policies.md, units-combat.md, victory-flow.md:** own the calibrated constants and their ranges (table 3.8).
- **cities.md:** CITY-770 and CITY-780 events (N14). **districts-buildings-wonders.md:** district and wonder costs (probes P3, P4).
- **map.md:** MAP-900 (TEST-750), MAP-120 and the 2+2 flag (TEST-720), seat fairness (N16).
- **civilizations.md:** CIV-920 preferred focus (TEST-410); win shares (N15).
- **ai.md:** table 3.9, the `aiFocusPreferred` flag and operation fields (section 8). **ui-ux.md, art-audio.md:** the screen list and the sound table (TEST-850, AR-2).

## 7. Player-facing information

None in the shipped game. Developers read the simulation, bench, map and scenario-coverage reports and the playtest reports. Testers use only architecture.md Table 3.15's debug API.

## 8. AI hooks

- **Forced focus:** with `setup.flags.aiFocusPreferred` true, every AI takes its leader's `victoryFocus.preferred` on turn 1 and skips the 20-turn re-evaluation (ruling B11).
- **Spectator setups:** the AI plays every seat of a setup with no human (TEST-420).
- **Readable memory:** `state.ai[civ].focus` and `operation` (`kind`, `stage`, `started`, `units`) stay current every turn; the sim reads them for N08, N09, N11, N20 and L2 to L4.
- **Determinism:** equal states give equal `planCivTurn` output (TEST-730).

## 9. Test scenarios

1. **makeState.** Given `makeState(['g.gwgA', ' p.m.~.'])`, when it returns, then width is 3, height 2, `tiles.A` = 2, tile 1 has `feat.woods`, tile 4 has relief `mountain`, tile 5 is `ter.coast`, and the hex distance between tiles 2 and 4 is 1 (axial (2, 0) and (1, 1)). Given `['g.g.', 'p.p.']`, then it throws `MakeStateError: row 1 must start with one space`.
2. **withRules.** Given the patch `{ "units.json": { "unit.warrior": { "cost": 40 } } }`, when applied to `testRuleset()`, then the new ruleset's `unit.warrior` costs 400 tenths and `testRuleset()`'s still costs 300. With a cost of 40.05, it throws `RulesetError`.
3. **Statistics.** Given victory turns [150, 162, 170, 171, 190, 210], when summarised, then median 170, Q1 162, Q3 171, IQR 9. Given milestones at 152, 158, 160, 165, 170 and civilizations censored at 161, 165, 172, then KM survival is 0.875, 0.75, 0.625 at T152, T158, T160 and 0.469 at T165, so the median is 165.
4. **Gate bands.** Given an N12 Ancient length of 46, when evaluated, then WARN; 48 gives FAIL. Given an N02 median of 158, then FAIL.
5. **Win share.** Given Korea in 120 four-major and 40 two-major games with 80 wins, when N15 runs, then `E` = 120/4 + 40/2 = 50, the ratio is 1.6, upper p = 3.0 x 10^-7: FAIL. With 70 wins (ratio 1.4): WARN.
6. **Probes.** Given capital production 55 tenths at the turn-1 sample point, when P1 is read, then `roundHalfUp(3000, 55) / 10` = 5.5: PASS. Given a Medieval wonder of 415 and capital production 24.0 at unlock, then P4 = 17.3.
7. **Tech calibration.** Given science-focused medians `E_0` 44, `E_1` 67, `E_2` 95, when TEST-640 runs, then `E_0` and `E_1` are within ±3 of 42 and 66 and `E_2` misses 89; the measured length is 28, the target 23, and `TECH_COST_MEDIEVAL` becomes round5(180 x 23 / 28) = round5(147.9) = 150 (-16.7%, within 30% and the range 150 to 220).
8. **Policy clamp.** Given N11 = 146 and `POLICY_COST_MULT` 10, when TEST-650 runs, then steps = round(14 / 5) = 3, 13 clamps to 12, and the package stops with `NEEDS HUMAN: POLICY_COST_MULT 12 clamped; N11 = 146`.
9. **Space calibration.** Given N09 = 158, N10 = 188 and cost 500, when TEST-670 runs, then round25(500 x 17 / 30) = 275 is limited to a 30% cut: the new cost is 350.
10. **Upkeep.** Given a shortfall share of 3.2% at 100 and 0.6% at 50, when TEST-630 runs, then it sets 50. Given 1.4% at 50, then it stops with `NEEDS HUMAN: solvency fails at UNIT_UPKEEP_SCALE 50`.
11. **Matrix.** Given `sim:nightly`, when game 37 is set up, then it uses row 17 (`mapsize.medium`, `maptype.continents`, 4 majors), seed `"sim-1000-37"`, and shard 6/8. With `--focus preferred`, seats 0 to 3 want culture, domination, science, culture.
12. **Cadence.** Given a major whose completion events fall on T6 and T10 only, when N17 runs, then T7 to T9 are an empty streak of 3 and the game counts against N17's second metric.
13. **Golden divergence.** Given a change that alters a combat roll in round 43, when `test:golden` runs, then it prints `ERROR golden 2-small.json: first divergence at round 43` and the summaries for rounds 40 and 50.

## 10. Out of scope

- CI file syntax, runner sizes, caching (infrastructure work package); per-system scenarios (each section 9) and AI decision logic (ai.md).
- Automated Firefox and Safari runs (manual at RC), touch and mobile (ruling D8).
- Mutation testing, coverage gates beyond `COVERAGE_RULES_MIN`, AI-judged screenshots, telemetry.
- Automatic balance search; calibration moves one knob at a time by fixed rules.
- Score-victory metrics (ruling A15), multiplayer.

## 11. Derivation

- **Layers** follow `tech-arch.md` 3.13 and `agent-workflow.md` 3.7 and 3.8, as fixed by architecture.md. Golden hashes follow the Factorio CRC pattern; the 200-game nightly follows Unciv's "200-400 sims is usually a good baseline" (`tech-arch.md` 1.3).
- **Gates.** N02, N03, N09, N10 and N13 take their numbers from rulings A17 and A13. Where A17 says "about" (era lengths) or gives typical build times, the target band is the ruling's number and the fail band adds 2 turns (eras, wonders) or 1 turn (units, districts). Reason: the economy check's profiles span Ancient 43 to 50 and Classical unit times 5.8 to 9.4, with a 10-seed spread of about ±8 turns. Era ends count techs (10 + 6k), as the economy check's era table did. N04 to N08 make decisions 3 and 4 measurable. The 1.5 win-share limit with a p-value is `tech-arch.md` 3.13; 0.72 to 1.32 is civilizations.md's 12 to 22% at a fair share of 16.7%.
- **2-major games** are WARN-only because the economy check's domination model gives T90 against one rival and T108 against two. Its Gaps section names original-capital defence, not economy costs, as the lever.
- **Kaplan-Meier** is used because the first victory ends the game and censors slower civilizations. A plain median of completed milestones would bias tree and policy turns early.
- **Calibration** reuses the economy check's method (`calibrate.py`: damped multiplicative per-era corrections toward T42/66/89/112/135/158; bisection on A). The order follows dependency: treasury affects every AI decision, tech pace shifts policy timing, and space time follows tree completion. The 30% step limit and two-seed convergence keep ±5-turn noise from causing oscillation.
- **Spectator setups** put every seat on the same difficulty row, so N16 measures the map. `aiFocusPreferred` gives every calibration game a science, a culture and a domination major.
- **AI scenarios** cover the most repeated tactical complaints (`ai.md` research 2) and rulings B11 and C. The landing thresholds are design values that make overseas AIs a threat (`mapgen.md` 2: "AIs on another continent can't do anything").
- **Checkpoints** follow `agent-workflow.md` 3.10, with numeric pass criteria. "Never 3 empty turns" comes from `player-feedback.md` 3.3; 1.5 to 2 h is decision 4.

## 12. Tuning notes

- **Watch:** `sim:smoke` wall time (10 full games in 3 minutes needs an average round near 60 ms per core on 4 cores), nightly shard time, gates sitting in WARN for 5 or more nights, the N/A share, flaky Playwright marks.
- **Move first:** to cut smoke time, raise runner parallelism before cutting games. For WARN/PASS flapping, raise the nightly to 400 games and 16 shards before widening bands. If calibration oscillates, lower `CALIB_MAX_STEP_PCT` to 20.
- **After PT-4:** if the human games end more than 10 turns from the nightly medians, compare human and AI pace before calibrating against the simulation alone. The economy check notes that its AI was a settler pump and did no chopping.
- **Do not move:** the A17 and A13 bands of N02, N03, N09 and N10 (a planner decision); `FC_SEED`, `RNG_WARMUP` and the golden seeds (each change rewrites every golden).
