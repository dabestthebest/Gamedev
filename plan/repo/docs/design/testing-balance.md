# Testing, simulation and balance (TEST)

Prefix `TEST`. architecture.md fixes the test tools (2.10, 2.15, Tables 3.16 and 3.17, ARCH-580 to ARCH-650, ARCH-890 to ARCH-990). This document fixes what those tools check: fixtures, goldens, the simulation and its gates, calibration, AI and map batches, performance tests and the human checkpoints. Per-system scenarios stay in each design document's section 9; CI file syntax belongs to the infrastructure work package. Section 6 lists the changes this document needs in other documents and in architecture.md.

## 1. Purpose and player experience

The tests keep a game built one work package at a time true to the design documents. They answer two kinds of complaint: those of franchise players and those reported about coding agents.

| Complaint (source) | Answer here |
|---|---|
| Late-game slog: "decided by the mid game", "clicking next turn" (`player-feedback.md` 2.1) | Victory-turn and victory-type gates (N02 to N08); empty-turn cadence gate (N17); PT-2 to PT-4 |
| AI turn waits, "30 s to 4 min" in Civ VI (ruling B12) | Timing gates in `sim:smoke`, nightly, `bench` and the browser performance spec (TEST-800 to TEST-830) |
| Opaque numbers, "My kingdom for a tooltip" (`tech-arch.md` 2) | Property test: every `Breakdown` sums to its total (TEST-280); tooltip checks in PT-1 |
| Micromanagement: "click here, click here" decisions (`player-feedback.md` 2.1) | PT-2 item 4: routes renew, queues repeat and automation runs without input (ruling B12) |
| Bad starts, 58% "restart button abusers" (`mapgen.md` 2) | `mapgen-batch` (MAP-900); start-seat win share (N16) |
| Weak, passive AI: piecemeal attacks, cities at 0 HP left alone (`ai.md` research 2) | AI scenario tests (table 3.9); gates on expansion, captures and sieges (N18 to N21); ai.md's headless gates mapped in table 3.13 |
| Protect the early game: "land contested until about 40% of the game" (`player-feedback.md` 3.1 P2; 3.3: free land runs out T70 to 80, sea exploration opens about T80) | Land-out gate (N24); Navigation and mainland-B WARN row (N25) |
| Entity clutter: "cap entity counts" (`player-feedback.md` 3.1 P2; 3.3: 14 to 16 military units per civilization in a 200-turn game) | Military-unit WARN row (N26); units-combat.md has no hard cap (its section 10) |
| "The lowest [difficulty] must give early wins" (`player-feedback.md` 3.1 P3) | Chieftain median in the difficulty batch (TEST-550); PT-5 plays the Learn to play preset |
| Surprise endings (`player-feedback.md` 2.1) | PT-3 and PT-4 check the ruling A16 warnings |
| Broken saves (`tech-arch.md` 3.8) | One save fixture per schema version (TEST-230) |
| Unbalanced civilizations | Civilization win share (N15) |
| "Full Civ rules on a thin UI" (Unciv 56% against Polytopia 95%) | Screenshots of every screen (TEST-850, ui-ux.md table 3.1); the art calibration gate (art-audio.md ART-700 to ART-730); AR-1 and AR-2 |
| Agents that declare work done early, edit tests or skip work (`agent-workflow.md` 2) | Read-only acceptance tests and goldens (ARCH-200); scenario coverage (TEST-270); goldens change only by declared update (TEST-330) |

## 2. Rules

### 2.1 Test types and locations

- **TEST-010** Every automated test belongs to one type in table 3.1 and lives in that row's location. Vitest projects (ARCH-930) and `playwright.config.ts` include only those locations. For ARCH-200, a "test title" counts only if its file is included.
- **TEST-020** Titles read `<criterion IDs> <rule IDs> <scenario IDs>: <behaviour>`, for example `test('WP-033-AC2 DIST-350 DIST-T4: campus adjacency 3.5', ...)`. Scenario n in a document's section 9 is cited as `<PREFIX>-T<n>`; architecture.md's scenarios are `ARCH-T1` to `ARCH-T20`.
- **TEST-030** Vitest tests are deterministic: no network, no clock, no retry. Timeouts per test: `TEST_TIMEOUT_S` in the `unit` and `acceptance` projects, `PROPERTY_TIMEOUT_S` in `property`, `DET_TIMEOUT_S` in `determinism` and `golden`. Playwright retries are covered in TEST-920.
- **TEST-040** Tests reach rules code only through `#rules/api.ts`, the systems' `selectors.ts` and `#tests/support/*`. A unit test may also import the files of the module it tests.

### 2.2 Fixture ruleset and overrides

- **TEST-100** `tests/fixtures/ruleset/` pins a byte-identical copy of `data/rules/` as it was at the last deliberate refresh (constants and manifest included), plus `FROZEN.json` (`{ sourceHash, copiedAt, wp }`). `sourceHash` is `cyrb128(canonicalJson(files))` in ARCH-630's 32-character lowercase hex form, where `files` maps the path of each copied file relative to the ruleset folder (separator `/`) to the file's text; `FROZEN.json` itself is not hashed. Only lane G content work packages refresh the copy, with `npm run fixtures:ruleset`, which copies `data/rules/` and writes `FROZEN.json`. The WP-007 acceptance test validates the pinned rules and checks the hash against the pinned bytes. Ordinary balance edits update the separate shipped snapshot (TEST-140), not this fixture or its calibration state.
- **TEST-110** `testRuleset()` is `buildRuleset` of the fixture files, built once per process and frozen.
- **TEST-120** `withRules(base, patch)` applies a patch to the base's raw JSON, validates the patched raw JSON with the `data/schema` ajv validator (ARCH-740), then runs `buildRuleset`; either failure throws `RulesetError` with every message. Patch shape: `{ "<file>.json": { "<id>": <partial record> }, "constants": { "<PREFIX>": { "<NAME>": <value> } } }`, in JSON units (ARCH-730).
  - In a rules file, objects merge field by field, arrays and scalars replace, `null` sets `null`, and a new ID needs a complete record.
  - `constants.<PREFIX>.<NAME>: v` sets the `value` field of `NAME` in `data/rules/constants/<prefix in lower case>.json` and keeps its `kind` (ARCH-760). An unknown prefix or name throws `RulesetError`.
- **TEST-130** Unit, property, acceptance, determinism, golden and screenshot tests and the fixture-state recipes use the fixture ruleset. `data:check`, the ruleset snapshot, `sim`, `bench` and its bench states (TEST-810), the browser smoke test and the performance spec use shipped `data/rules`.
- **TEST-140** The shipped-ruleset snapshot `tests/golden/ruleset-snapshot.json` holds `{ manifestVersion, files: { <file>: <cyrb128 of canonical rules JSON> }, constants: { <PREFIX>: { <NAME>: value } } }`. File hashing ignores object field order but preserves arrays and the authored order of record maps that the loader or game iterates. Fractional values are supported and constants are shown in authored units. The `golden` project's ruleset check runs in `check:fast` and fails when the canonical shipped rules differ from the snapshot. Only work packages of type `tuning` or `content` rewrite it with `npm run golden:update -- --only ruleset`. Their PR lists every changed constant (old value, new value, justifying gate or calibration step).

### 2.3 The `makeState` helper

- **TEST-150** `makeState(rows: string[], options?: MakeStateOptions): TestState` (`tests/support/makeState.ts`) returns `{ state, ctx, tiles: Record<label, TileIndex>, units: Record<label, UnitId>, cities: Record<label, CityId> }`, where `ctx = createContext(options.rules ?? testRuleset(), { checkInvariants: true, allowDebug: true })`.
- **TEST-160** Grammar:
  - Row r is map row r, north to south. Each tile is two characters, with no separator.
  - Odd rows start with exactly one space (half a hex, odd-r, ARCH-260); even rows start with none.
  - After the leading space is removed, every row has an even length, and all rows have the same length. Width (half that length) and height are each 1 to 80.
  - Errors throw `MakeStateError` with one of these messages: `row <r> must start with one space`, `row <r> must not start with a space`, `row <r> has odd length <n>`, `row <r> has <n> tiles, expected <w>`, `unknown code '<c>' at <col>,<row>`, `duplicate label '<L>'`, `unknown label '<L>' in options.<field>` (the `owner` key `*` is not a label, table 3.3).
- **TEST-170** The first character of a tile sets terrain and relief; the second sets a feature or a label (table 3.2). A `tiles` override (table 3.3) may then change any of them. `tiles[L]` is a labelled tile's index. Tiles start with no river, resource, improvement, road, owner or natural wonder. `landmass` and `waterBody` are numbered from 1 by flood fill in ascending tile order.
- **TEST-180** `makeState` builds the state in this order:
  0. `meta`: `setup` from the options (`seed`, `players` from `civs`, `flags`; every other field takes victory-flow.md table 3.1's default; `validateSetup` is not called), `turn` 1, `activeCiv` 0, `phase` `'player'` (`'ai'` when no `civs` entry is human, VIC-105); the map from the rows; the civilizations from `civs`, with the Free Cities and the barbarians appended as `createGame` does. Then every system's `init` runs in registry order, as in `createGame`, but without map generation or starting units.
  1. Tile overrides, then rivers, then ownership. A `naturalWonder` override is also recorded in the world slice as WORLD's `init` records a generated one.
  2. Cities, created by the cities system's founding function (the code `FoundCity` runs), then their field overrides.
  3. Districts and buildings.
  4. Units (`createUnit`).
  5. Techs and policies, written into their slices with no reactions.
  6. Gold, relations, then `turn` and `activeCiv` (`phase` becomes `'ai'` when `activeCiv` is not 0).
  7. The `DerivedCache` is rebuilt and `checkInvariants` runs.

  Founding and `createUnit` make their normal state changes (territory, visibility, slices); their events are discarded. Any error throws `MakeStateError` listing them all.
- **TEST-190** `makeState` emits no events. Stored RNG streams are seeded from `options.seed` (default `"test"`) as `createGame` seeds them. Equal arguments give equal `hashState`.

### 2.4 Fixture maps, states and saves

- **TEST-200** `tests/fixtures/maps/<name>.txt` holds `# <name>: <purpose>`, then `MakeStateOptions` as JSON between two `---` lines, then the rows. `loadMapFixture(name)` parses the file and calls `makeState`.
- **TEST-210** **Fixture states** are canonical-JSON `GameState` files `tests/fixtures/states/<name>.json`, produced only by `npm run fixtures:states` (`tools/fixtures.ts`), with the fixture ruleset, from recipes `tools/fixtures/recipes/<name>.ts`. Table 3.4 lists the required states. A recipe exports either `{ name, setup, seeds, steps, facts }` (a **game recipe**) or `{ name, map, steps, facts }` (a **map recipe**):
  - `setup`: a `GameSetup` without `seed`; for each seed of `seeds` (table 3.4), in order, the tool creates the game with `createGame` and applies the steps. `map`: the name of a `tests/fixtures/maps/<map>.txt` file (TEST-200); the tool builds the state once with `loadMapFixture(map)`, with no setup and no seeds.
  - `steps`, applied in order: `{ autoplay: n }` plays n rounds with the TEST-425 driver; `{ autoplayUntil: (state, ctx) => boolean, maxRounds: n }` plays one round at a time with the TEST-425 driver and stops at the first sample point (TEST-480) at which the predicate holds, and when it has not held after n rounds the seed fails as a failing fact with the text `autoplayUntil not reached in <n> rounds`; `{ script: (state, ctx) => Command[] }` returns commands that the tool applies in order with `applyCommand`, which validates each. A script may issue any command that `validateCommand` accepts at that point: `Debug`, `DeclareWar`, `Propose`, `SetResearch`, `EndTurn` (to reach a later civilization's turn) and every other kind. A script reads only `state` and `ctx`; a later step sees the IDs created by earlier ones. A refused command fails with `ERROR fixtures <name>: step <i> command <j> refused <reason>`. A map recipe has script steps only.
  - A table 3.4 row that reads "`<row>`'s seeds and steps, then ..." uses that row's `setup`, `seeds` and `steps`, followed by its own steps, and is checked against its own facts only.
  - `facts`: `{ text, holds(state, ctx): boolean }[]`. A `ui-*` recipe has one fact per clause of the "Relied on" cell of its ui-ux.md table 3.19 row, with `text` quoting the clause and `holds` as table 3.4's Facts column states it, plus the **phase fact**: `meta.phase` is `'ended'` for `ui-ended`, and `'player'` with `meta.activeCiv` 0 for every other `ui-*` recipe. Clauses about client state (camera, selection, open screen, lesson card, settings) are not facts, because they are not part of a state: the screenshot spec sets them (TEST-860). Other recipes have the facts their table 3.4 row gives, or none.

  The tool uses the first seed for which every fact holds after the last step; when none does, it fails with `ERROR fixtures <name>: <text of the first fact that fails with the last seed>`. A map recipe fails the same way when a fact does not hold. Besides ARCH Table 3.9's general kinds (`revealMap`, `grantTech`, `setGold`, `setFaith`, `spawnUnit`, `meet` and the others), the scripts use these `Debug` kinds. ARCH Table 3.9 holds each of them (`setXp`: ruling E10):
  - `setResearchProgress {civ, tech, progress: T10}`: sets the stored progress of `tech` for `civ` without completing it.
  - `addAttitudeModifier {civ, other, key, value: T10}`: stores an event modifier `key` of `civ` toward `other` (diplomacy.md DIP-110) with the decay and expiry of its table 3.2 row.
  - `completeItem {city, item: QueueItem}`: completes the item as the production step does (a district or wonder on the item's tile), with the normal events.
  - `setItemProgress {city, item: QueueItem, progress: T10}`: sets the item's stored progress in the city without completing it.
  - `setCityHp {city, hp, wallHp}`: sets the city's hit points and wall hit points.
  - `setXp {unit, xp}`: sets the unit's XP to `clamp(xp, 0, XP_MAX)` without gates and without UNIT-830's multiplier, through the units system's export `setUnitXp(state, ctx, unit, xp)` (units-combat.md UNIT-860, ARCH Table 3.1b); when this raises the unit's level, `PromotionAvailable {unit}` follows at once, as UNIT-840 says.
  - `declareWar {a: CivId, b: CivId}`: puts majors `a` and `b` at war with diplomacy.md DIP-300's effects and without its gates.
  - `propose {from: CivId, to: CivId, terms: ProposalTerms}`: creates a pending `Proposal` from the AI civilization `from` to the human `to` (ARCH-410), as if `from` had sent that `Propose`.
  - `setVillageOffer {civ: CivId, tile: TileIndex, unit: UnitId, options: VillageRewardId[]}`: sets `world.villageOffers[civ] = {tile, unit, options}` (world.md WORLD-530) and emits `VillageOfferMade {civ, tile, options}`; the hard blocker `villageReward` then applies.
  - `freeCityOffer {city: CityId, to: CivId}`: transfers `city` to the Free Cities civilization when it is not already theirs, then applies loyalty.md LOY-620 with T = `to`, which leaves a pending Free City offer to `to`.

  A recipe that needs another kind gets it through a contract work package that adds it to ARCH Table 3.9; a fact is never weakened to fit a recipe.
- **TEST-220** Fixture states and maps are regenerated, never migrated, in the same PR as a change of `CURRENT_SCHEMA_VERSION`, a fixture-ruleset refresh or a golden update. Screenshot baselines that change as a result are updated under TEST-870.
- **TEST-230** The contract work package that raises the schema version from N to N + 1 first writes `tests/fixtures/saves/v<N>.civsave`, before it changes anything. Recipe: seed `"save-v<N>"`, `mapsize.medium`, `maptype.continents`, 3 majors, seat 0 human (played by the TEST-425 driver), `diff.prince`, 50 rounds, fixture ruleset. Save fixtures are never edited. The `unit` job loads each one, runs invariants and plays 5 rounds with the TEST-425 driver (ARCH-690).

### 2.5 Unit, property and acceptance tests

- **TEST-250** Unit tests mirror the source tree: `src/<module>/<path>/x.ts` is tested by `tests/unit/<module>/<path>/x.test.ts`. One exception: `tests/unit/art/calibration.test.ts` (art-audio.md ART-700) mirrors no source file; it is a unit test (table 3.1, `unit` job) that reads the vendored terrain renders and `art/manifest.json`, and with ART-710 it gates map-rendering work packages (ART-730).
- **TEST-260** A work package's criteria live in `tests/acceptance/wp-NNN-<slug>.test.ts`, with at least one test per criterion.
  - Build the state with `makeState`, `loadMapFixture` or a fixture state.
  - Apply commands with `applyCommand` or `processRound`.
  - Assert exact event payloads, exact `Breakdown` parts, and `hashState` equality wherever the criterion says "unchanged".
  - Files are read-only after merge (ARCH-200).
- **TEST-270** Each numbered section-9 scenario of every design document and of architecture.md becomes an acceptance test, or a Playwright test when the scenario needs a browser (`ARCH-T12`), written by the package that implements its rules and cited as in TEST-020. `npm run scenario-coverage` (`tools/scenario-coverage.ts`) scans `tests/acceptance` and `tests/e2e` and lists each scenario with the test titles that cite it. It runs nightly, and RC requires 100% coverage.
- **TEST-280** Property tests (fast-check, `FC_SEED`) run `PROP_RUNS_PURE` runs for pure functions. State-level properties run `PROP_RUNS_STATE` command sequences of at most `PROP_SEQ_LEN` commands on `early-medium-4` on pull requests; the `nightly-property` job (table 3.11) runs `test:property` with the environment variable `PROP_NIGHTLY=1`, which selects `PROP_RUNS_STATE_NIGHTLY` sequences of at most `PROP_SEQ_LEN_NIGHTLY` commands on `early-medium-4` and `mid-large-4`. They cover at least:
  1. Hex: neighbour distance 1; symmetry; triangle inequality; six rotations give the identity; ring size 6N; spiral size `1 + 3N(N + 1)`; offset round trip. The pixel round trip `worldToTile(tileToWorld(t)) = t` is a fast-check property in `tests/unit/client/render/layout.test.ts`, because `tests/property` may not import client code (ARCH Table 3.1).
  2. RNG ranges; `shuffle` is a permutation; equal `rngFor` keys give equal sequences.
  3. `mulDivFloor`, `pctOf` and `roundHalfUp` match a BigInt reference.
  4. `canonicalJson` round trip; `hashState` does not depend on key order.
  5. A* cost equals brute-force Dijkstra on random 12 x 12 maps.
  6. Sequences of random `legalCommands` (of `meta.activeCiv`) from the fixture states keep every invariant; `validateCommand` never throws on them or on fuzzed command-shaped objects.
  7. On the final state of each item-6 sequence: `decodeSave(encodeSave(s))` keeps the hash, and every selector `Breakdown` sums exactly to its total.
  8. `resolve` stays within `predict`'s bounds.
  9. Fog fairness (ARCH-650): on each fixture state, for every AI major, `PROP_RUNS_FOG` random perturbations.
- **TEST-290** Every Vitest test runs with `checkInvariants: true`. Every acceptance test ends with `expectInvariants(state, ctx)`, which lists every `InvariantError`.

### 2.6 Determinism and goldens

- **TEST-300** The `determinism` project plays `DET_ROUNDS` rounds of spectator setups (TEST-425) with the TEST-425 driver, the fixture ruleset and invariants after every command. Setups: seed `"det-1"` (`mapsize.small`, `maptype.continents`, 2 majors) and seed `"det-2"` (`mapsize.medium`, `maptype.pangaea`, 4 majors). Two runs of each give equal per-round hashes. A third run saves after round `DET_SAVE_ROUND`, decodes and continues; its later hashes equal the first run's (ARCH-640).
- **TEST-310** Goldens (ARCH-950): `tests/golden/1-small.json`, `2-small.json` and `3-medium.json`, spectator setups played by the TEST-425 driver with the fixture ruleset, each `{ setup, rulesetHash, schemaVersion, hashes: string[100], summaries }`. `summaries` has one entry every 10 rounds: `{ round, civs: { cities, population, techs, policies, units }[] }`.
- **TEST-320** A failing golden prints `ERROR golden <file>: first divergence at round <r>`, then the expected and actual summaries at the last matching 10-round mark and at the next one, one line per civilization. At most 20 lines are printed.
- **TEST-330** Goldens change only through `npm run golden:update`, in a package whose document says "Goldens: change" with one of these reasons: a rules change in its scope, an AI change, a fixture-ruleset refresh, or a contract change to RNG streams, `RNG_WARMUP` or the round order. The PR includes `npm run golden:diff` output (`tools/golden.ts --diff`) and needs the `test-change-approved` label. An undeclared golden change is a defect.
- **TEST-340** A weekly job runs `test:determinism` and `test:golden` on Node 24. The results equal the Node 26 results.

### 2.7 The simulation CLI

- **TEST-400** `tools/sim.ts` accepts ARCH-970's options, with `--gate` and `--max-turns` as below, plus these:

  | Option | Effect |
  |---|---|
  | `--gate smoke\|nightly\|calibration\|difficulty\|landing` | `smoke` evaluates TEST-510; `nightly` evaluates table 3.6; `calibration` evaluates table 3.6 and exits with code 1 only when N01 fails; `difficulty` evaluates TEST-550; `landing` evaluates TEST-720 L1 to L5 |
  | `--max-turns <T>` | Default `SIM_MAX_TURNS_DEFAULT`, with or without `--gate` |
  | `--only <g>` | Run game index g alone |
  | `--shard <k>/<N>` | Run the games with `g mod N = k - 1` |
  | `--merge <json...>` | Combine shard results, evaluate gates, write the report |
  | `--focus auto\|preferred` | Default `auto` (TEST-410, TEST-415) |
  | `--flags <name>=<bool>,...` | Added to `setup.flags` |
  | `--set <PREFIX>.<NAME>=<value>` | Constant override in JSON units, applied as a TEST-120 `constants` patch; repeatable |
  | `--patch <file>` | Apply a TEST-120 patch to the shipped rules |
  | `--check-invariants off\|round\|command` | Default `round` |
  | `--workers <n>` | Default `os.availableParallelism()` |
  | `--baseline <json>` | Results of the last green nightly, for deltas |

  Unknown option names or values exit with code 2: `ERROR sim: unknown <name>`.
- **TEST-410** Game g of a batch with seed S:
  - `setup.seed` is `"sim-<S>-<g>"`.
  - Size, type and number of majors come from the options. If those are absent and the run has `--gate nightly` or `--gate calibration`, they come from row `g mod 20` of table 3.5; otherwise from victory-flow.md table 3.1's defaults.
  - Defaults: `diff.prince`; `cityStateCount` 3, 5 or 6 for 2, 3 or 4 majors (ruling B7; victory-flow.md table 3.1); barbarians `normal`; villages on; all victories on; `religionLimit` `standard`; `startQuality` `balanced`; every `players[i].human` false (TEST-425); default flags plus `--flags`.
  - `--focus auto`: seat i takes element i of `shuffle(rngFor(S, 'sim', g), <civilizations.md order>)`.
  - `--focus preferred`: seat i wants `FOCI[(g + i) mod 3]`, where `FOCI = [science, culture, domination]`, and takes the first unused civilization in that shuffled order whose leader's preferred focus (its highest `focusPref`, CIV-920) is that focus (TEST-415).
- **TEST-415** `--focus preferred` sets `setup.flags.aiFocusPreferred = true` (victory-flow.md table 3.1). With it, every AI major takes its leader's preferred focus on turn 1 and skips the focus reviews (ai.md AI-115).
- **TEST-420** Simulated, golden and determinism games are spectator setups (TEST-425). Fixture states and bench states are spectator setups unless table 3.4 or TEST-810 says "seat 0 human"; save fixtures have seat 0 human (TEST-230). The sim plays each game with the TEST-425 driver until `meta.phase` is `'ended'` (outcome `victory`) or `meta.turn` reaches `--max-turns` + 1 (outcome `timeout`).
- **TEST-425** **Spectator setups and the driver.** A spectator setup (victory-flow.md VIC-105) has `human: false` on every `SetupPlayer`. Civilization 0 is then an ordinary AI-controlled major: it opens the AI phase (`phase = 'ai'` from creation and after every step 25), gets the difficulty's AI row (victory-flow.md tables 3.4 and 3.5) and the AI starting units (victory-flow.md table 3.3), has its own `state.ai[0]` like every AI major, and no human-only rule applies to any seat. `tools/lib/drive.ts` exports the one driver used by `tools/sim.ts`, `tools/golden.ts`, `tools/fixtures.ts`, `tools/bench.ts` and the determinism and golden tests: `playRounds(state, ctx, { rounds?, maxTurn?, onRound? })`.
  - While `meta.phase` is `'ai'`, it calls `SyncAIHost.plan`, which plans each active civilization with `planCivTurn` and `rngFor(meta.setup.seed, 'ai', meta.turn, civ)` and applies its commands (ARCH-520), with the driver's turn limit (victory-flow.md section 6). After the batch that ran `processRound` it calls `onRound(state)`; that moment is the round's sample point (TEST-480).
  - While `meta.phase` is `'player'` (a recipe with seat 0 human), it calls `planCivTurn` for civilization 0 on a `structuredClone` with `rngFor(meta.setup.seed, 'ai', meta.turn, 0)` and applies the returned commands with `applyCommand`, as `__game.autoplay` does (ARCH-550); they end with `SetAIMemory` and `EndTurn {force: false}`.
  - It stops after `rounds` rounds, when `meta.turn` reaches `maxTurn` + 1, or when `meta.phase` is `'ended'`.
- **TEST-430** An exception, invariant error or engine error stops that game only. The sim records `{ g, seed, turn, civ, message, stack }`, writes the command log to `artifacts/sim-fail-<g>.json` and prints `npm run sim -- --only <g> --seed <S> <original options>`.
- **TEST-440** Games run in worker threads. Apart from its `timing` block, the results JSON is byte-identical for any `--workers` value and any sharding that is merged. `meta.options` therefore excludes `--workers`, `--shard`, `--merge`, `--json`, `--report` and `--baseline`; they are recorded in `timing`. A unit test plays game 0 of seed 1 for 30 rounds with 1 and with 2 workers and compares the two outputs.

### 2.8 Simulation report and metrics

- **TEST-450** Outputs:
  - `--json` (default `artifacts/sim-results.json`): `{ meta: { buildId, rulesetVersion, rulesetHash, options, overrides }, games: GameRecord[], timing }`. A `GameRecord` holds the setup, the outcome (`victory`, `timeout` or `error`), the winner, type and turn, and for each major its civilization, seat, focus on turn 1 and at each change (`focusTurn`), elimination turn, metric turns (TEST-470), probe values and collector rows.
  - `--report` (Markdown), in this order: header with overrides; gate summary (value, bands, status); victories by type, civilization, seat, focus and matrix row (count, median, IQR); pacing (N12's era lengths, plus every major's KM era lengths by focus, without a gate); probes; empire curve by focus at T50, T100, T150 and T200 (cities, population, techs, policies, science, culture, gold, best-city production); solvency; AI behaviour, with the siege success share (TEST-470) and table 3.13's WARN rows; cadence; timing; errors with reproduction lines; one section per design document; deltas against `--baseline`.
- **TEST-460** Statistics (computed in `tools/`, doubles allowed):
  - Median: element `floor((n - 1) / 2)` of the ascending list. Q1: element `floor((n - 1) / 4)`. Q3: element `floor(3(n - 1) / 4)`. p90, p95 and p99: element `ceil(90n / 100) - 1`, `ceil(95n / 100) - 1` or `ceil(99n / 100) - 1` (integer arithmetic).
  - Milestone medians use Kaplan-Meier: a civilization still playing at the game's end, or eliminated, is censored at that turn. On a turn with both events and censorings, the censored civilizations count as at risk for that turn's events and leave afterwards. The median is the first event turn at which survival is at most 0.5. If no turn qualifies, the result is "not reached". Survival is reported to 3 decimals.
  - Win shares: for each civilization or seat x, `E_x = sum over games containing x of 1 / majors`; the ratio is `wins_x / E_x`. The p-value is the exact Poisson-binomial tail, `P(X >= wins_x)` (upper) or `P(X <= wins_x)` (lower).
- **TEST-470** Metrics:

  | Metric | Definition |
  |---|---|
  | Victory turn | Turn of `VictoryAchieved` (domination, science or culture; there is no other victory type, victory-flow.md VIC-420 and VIC-455) |
  | Focus at victory | The winner's `state.ai[civ].focus` on that turn |
  | X-focused major (X = science, culture or domination) | A major whose `state.ai[civ].focus` is X on the turn of the metric's event, or, if the event never happens, on the turn it is censored (TEST-460). In `--focus preferred` runs this is its preferred focus |
  | Era end `E_k` (k = 0 to 5, Ancient to Modern) | Turn of the `TechResearched` that brings the civilization's known techs (Future Tech excluded) to `10 + 6k`; `E_5` is tree completion |
  | 20th policy | Turn of the civilization's 20th `PolicyAdopted` |
  | First war | First `WarDeclared` between two majors |
  | Capture | `CityTransferred` with `how` `'captured'`, `from` a major and `to` another major |
  | Siege length; units lost | AI operations of kind `siege` or `landing` that enter stage `siege`. Length: turns from the turn the operation enters `siege` to the turn of the `CityTransferred` (`how` `'captured'`) of its `targetCity` to the operation's owner. Units lost: operation members removed by `UnitRemoved` with cause `killed` in that window. An operation that ends without that capture is failed: it is excluded from N20 and counted in the siege success share (captures / operations that entered `siege`) |
  | Idle settler | A Settler on the same tile at the end of `IDLE_SETTLER_TURNS` consecutive turns of its owner; at most one event per Settler |
  | Shortfall turn; debt disband | A major's turn with `TreasuryShortfall` (CITY-770); `UnitRemoved` with cause `deficit` (CITY-780) |
  | Empty turn; empty streak | A turn from T6 on with none of table 3.6's completion events for the civilization; the longest run of empty turns. An event belongs to the civilization in its `civ` field, else to the owner of its city, unit or tile; `CivsMet` and `CombatResolved` count for both parties |
  | Land-out turn | For a major M: the first turn whose sample point (TEST-480) finds no **free site** on M's home mainland, the landmass of M's original capital. A free site for M is a tile of that landmass that, judged with full map knowledge, passes cities.md CITY-020 (a), (b) and (d) for M (the `foundingPreview` tests without (c), so a camp or village does not hide a site; (d) is `CITY_MIN_DISTANCE` from every City Center) and ai.md AI-210's junk guard (at least `SETTLE_MIN_LAND_R2` passable land tiles within distance 2, counted as AI-210 counts them). AI-210's other guards (units, promises, site score, loyalty, abilities) are not applied. A milestone: censored as TEST-460 says |
  | Military units | Units of the nine military classes (units-combat.md UNIT-020) that a major owns at a snapshot (TEST-490), embarked units included and levied city-state units (city-states.md CS-730) excluded |
  | First Navigation; mainland-B city | Per game: the turn of the first `TechResearched` of `tech.navigation` by any major (a game milestone; a game without one is censored at its last turn). Whether, at the T140 sample point, a major owns a city on mainland B (map.md MAP-250), founded or captured |

- **TEST-480** Build probes (table 3.7) give nominal turns `roundHalfUp(10 x cost10, production10) / 10`, where `cost10` is the item's base cost in tenths and `production10` is the city's production total (CITY-610's `prod`, the total of its production `Breakdown`), both without the CITY-600 and CITY-610 class modifiers. A probe is read at the **sample point** of its turn: right after `processRound` ends that turn (TEST-425). If the probe's city does not exist, or its production is 0, at the sample point, the probe is read at the first later sample point, at most `PROBE_MAX_DELAY_TURNS` turns later, where it can be read (P1: by turn 5); otherwise it is skipped. P4 takes one sample per civilization and wonder, on the turn the civilization learns the wonder's tech, grouped by the wonder's era (REG-130), whether or not the wonder is already built elsewhere. Probes only read state.
- **TEST-490** Each design document's section 12 watch list is a collector `tools/sim/metrics/<prefix>.ts` exporting `{ id, doc, collect(record, events, snapshots): Row[] }`, loaded in sorted file order. Snapshots of every major are taken at T50, T100, T150 and T200. Collector rows show their document's band and are WARN-only. A victory median that moves more than `DELTA_WARN_TURNS` from `--baseline` is a WARN.

### 2.9 Gates

- **TEST-500** Each gate has a metric, a population, a target band and a fail band. A value inside the target band is PASS; inside the fail band only, WARN; outside it, FAIL. A population below `GATE_MIN_SAMPLE`, or a median "not reached", gives N/A, which counts as WARN. A row whose fail band reads "WARN only" is never FAIL: a value outside its target is WARN. While `GATE_LAND_OUT_ACTIVE` is false, N24 reports WARN where its fail band gives FAIL; the first work package of type `tuning` sets the constant to true in the PR that ends its calibration (TEST-695), whatever N24's value is then, and N24 gates from that night on. Any FAIL makes the run exit with code 1 (except under `--gate calibration`, TEST-400). In the calibration rules (TEST-600 to TEST-695), a gate passes when its status is PASS or WARN and fails when it is FAIL.
- **TEST-510** `sim:smoke` (ARCH Table 2.3: 10 games, seed 1, `mapsize.medium`, `maptype.continents`, 4 majors, `--max-turns 350`) passes when all of these hold: 0 exceptions, invariant errors and engine errors; every game ends with `VictoryAchieved` by turn 350; and the architecture.md Table 3.16 rows that are measured by `sim` with gate "PR" hold. The job times out after `SIM_SMOKE_TIMEOUT_S`.
  - **Pre-approved fallback (ruling F2).** If 10 full games take more than 3 minutes on the CI runner (architecture.md Table 3.16; the job's wall time in the results' `timing` block, TEST-440), a work package of type `contract`, and no other kind, may switch `sim:smoke` to this form: games 0 to 3 played as above, and games 4 to 9 (seeds `"sim-1-4"` to `"sim-1-9"`, the same setup) played only until `meta.turn` reaches 101, that is, to the end of T100. It passes when the same checks hold: 0 exceptions, invariant errors and engine errors in all 10 games; each of games 0 to 3 ends with `VictoryAchieved` by turn 350 (a game of 4 to 9 that reaches turn 101 without a victory is not a failure); and the same Table 3.16 rows hold over all 10 games. That package adds the `tools/sim.ts` option that stops games 4 to 9 at T100 (ARCH-970, TEST-400) and records the new command in ARCH Table 2.3 and in this rule (ARCH-170). No other cut to `sim:smoke`'s games or turns is approved.
- **TEST-520** `sim:nightly` (200 games, seed 1000, table 3.5, `--max-turns` at its default) evaluates table 3.6, as `SIM_NIGHTLY_SHARDS` shards merged by `--merge`.
- **TEST-530** The ruling A17 pacing targets apply at every player count (ruling F1). Each of N02 to N13 is evaluated twice, with the same bands: over games with 3 or 4 majors (the gate's own row) and over 2-major games (its **2-major row**, reported as `<gate>/2M`, for example `N03/2M`). While `GATE_TWO_MAJOR_ACTIVE` is false, a 2-major row reports WARN where its fail band gives FAIL; the first work package of type `tuning` sets the constant to true in the PR that ends its calibration (TEST-695), the same PR that sets `GATE_LAND_OUT_ACTIVE` (TEST-500), whatever the 2-major rows read then, and they gate from that night on. A 2-major row's FAIL is a FAIL of its gate for TEST-540 (the issue names `<gate>/2M`) and TEST-600. If the 2-major domination median (the domination row of `N03/2M`) is below T150, the lever is the one ruling F1 names: units-combat.md adds to UNIT-630 a combat-strength bonus, as a named constant, for an original capital still held by its founder. It is a planner change, not a calibration step: no table 3.8 knob moves domination timing (TEST-695).
- **TEST-540** Each failing nightly or weekly gate opens one issue titled `nightly: <gate> FAIL (<value>; fail band <lo>-<hi>)`, with the report attached. An open issue for the same gate is updated instead of duplicated. The issue closes after `GREEN_NIGHTS_TO_CLOSE` consecutive passes.
- **TEST-550** The weekly difficulty batch (`--gate difficulty`) plays 60 games at `diff.chieftain` and 60 at `diff.emperor` (seed 9000, `mapsize.medium`, `maptype.continents`, 4 majors). Its games are spectator setups, so every seat plays the tested level's AI row. It fails on any N01 failure, an Emperor median victory turn below `GATE_EMPEROR_MEDIAN_MIN`, or a Chieftain median above `GATE_CHIEFTAIN_MEDIAN_MAX`. Everything else is report-only.

### 2.10 Calibration procedure

- **TEST-600** Calibration runs in work packages of type `tuning`, and after any nightly FAIL of N02 to N14. It changes only the knobs of table 3.8, only in `data/rules/constants/*.json` (`UTOPIA_COST` alone in `data/rules/projects.json`, as `proj.utopia`'s `baseCost`, where culture-policies.md stores it), and only by these steps, with the ruleset snapshot updated (TEST-140).
- **TEST-610** A calibration batch is `npm run sim -- --gate calibration --games 120 --seed <seed> --focus preferred` plus the iteration's overrides (`--max-turns` at its default): a `--set` per changed constant, and for `UTOPIA_COST` a `--patch` file `{ "projects.json": { "proj.utopia": { "baseCost": <value> } } }` (table 3.8). Every iteration's batch uses seed 5000; the convergence check repeats it with seed 5120 (TEST-680). Its statistics use 3- and 4-major games.
- **TEST-620** Order: (1) unit upkeep, (2) tech costs, (3) policy cost, (4) Utopia cost, (5) space component cost. One knob group changes per iteration. Every later step is re-measured after an earlier knob changes.
- **TEST-630** **Upkeep** (ruling A6): if N14 fails with `UNIT_UPKEEP_SCALE` = 100, run TEST-680's two batches (seeds 5000 and 5120) with 50. If N14 passes in both, set 50. Otherwise stop with `NEEDS HUMAN: solvency fails at UNIT_UPKEEP_SCALE 50`. No other value is used.
- **TEST-640** **Tech costs** (ruling A11):
  - Targets: `TECH_CALIB_TARGETS`, the science-focused majors' (TEST-470) KM median era ends `E_0` to `E_5`, with tolerance `TECH_CALIB_TOLERANCE`.
  - Take the earliest era k whose median `M_k` misses its target `T_k` by more than the tolerance.
  - The raw new cost is old cost x (target length / measured length), where the target length is `T_k - T_(k-1)` and the measured length is `M_k - M_(k-1)`, with `T_(-1) = M_(-1) = 0`. `TECH_COST_COL1` and `TECH_COST_COL2` take the same factor for Ancient. The new value follows TEST-685.
  - Later eras are corrected only after earlier eras are within tolerance.
- **TEST-650** **Policy cost** (ruling A12): if N11's value m is outside N11's target band, the raw value is `POLICY_COST_MULT + clamp(round((POLICY_TARGET_TURN - m) / POLICY_TURNS_PER_STEP), -POLICY_MAX_STEPS, POLICY_MAX_STEPS)`; the new value follows TEST-685.
- **TEST-660** **Utopia:** if the median `proj.utopia` build time (from `ProjectStarted` to `ProjectCompleted`) is outside `UTOPIA_TURNS_BAND`, the raw value is `UTOPIA_COST x UTOPIA_TARGET_TURNS / measured`; the new value follows TEST-685.
- **TEST-670** **Space components** (ruling A13): runs only when N09 passes. If N10's value w is outside N10's band:
  - t is N09's value; d is the median, over the victories N10 counts, of (victory turn - the winner's `E_5` turn).
  - If `d <= 0` or `SPACE_TARGET_WIN - t <= SPACE_MIN_GAP_TURNS`, stop with `NEEDS HUMAN: SPACE_COMPONENT_COST; N09 = <t>, N10 = <w>`.
  - Otherwise the raw value is `SPACE_COMPONENT_COST x (SPACE_TARGET_WIN - t) / d`; the new value follows TEST-685.
- **TEST-680** A step converges when its condition holds in both batches of one iteration (seed 5000, then seed 5120). Conditions: upkeep, N14 passes; tech costs, every era within `TECH_CALIB_TOLERANCE` of its target; policy cost, N11 inside its target band; Utopia, the median build time inside `UTOPIA_TURNS_BAND`; space, N10 inside its band. Each iteration runs the seed-5000 batch and, when the condition holds there, the seed-5120 batch; when a batch fails the condition, the next change is computed from that batch. If a step has not converged after `CALIB_MAX_ITERATIONS` iterations, or TEST-685's tuning-range clamp changes a value, stop with `NEEDS HUMAN: <knob> <value> clamped/unconverged; <gate> = <value>`. Only the tuning-range clamp counts as a clamp binding; the step limit does not stop calibration. Log each iteration (seed, overrides, gate values, decision) as a row in `docs/progress/log/WP-NNN.md`.
- **TEST-685** **New values.** A step turns its raw value into the new value in this order:
  1. Round to the knob's grid (table 3.8): grid 5 with `round5`, grid 1 with `round`, grid 25 with `round25`. `round25(x)` is the nearest multiple of 25, halves up; `round(x)` is the nearest integer, halves away from zero.
  2. Limit to the old value ± `CALIB_MAX_STEP_PCT`%: with `lo = old x (100 - CALIB_MAX_STEP_PCT) / 100` and `hi = old x (100 + CALIB_MAX_STEP_PCT) / 100`, a value below `lo` becomes the smallest grid multiple at least `lo`, and a value above `hi` the largest grid multiple at most `hi`.
  3. Clamp to the owner's tuning range (table 3.8).
- **TEST-690** Calibration never changes production costs (rulings A1 to A4), unit strengths, content lists or "Do not move" constants. A failing build probe (N13) is reported against ruling A1 or A3 with the probe table.
- **TEST-695** Calibration ends when every step's condition holds, whether it converged or held from the start. If a gate that triggered the calibration still fails then, stop with `NEEDS HUMAN: <gate> = <value>; no calibration knob` and attach the report. Domination timing (N02, N03's domination row, N05, and their 2-major rows) is referred to units-combat.md's original-capital defence: ruling F1's UNIT-630 bonus for an original capital still held by its founder (TEST-530; victory-flow.md section 12); build probes (N13) to ruling A1 or A3 (TEST-690); every other gate to the planner.

### 2.11 AI behaviour acceptance

- **TEST-700** AI work packages implement table 3.9 as acceptance tests on `tests/fixtures/maps/ai-<id>.txt`. Each test calls `planCivTurn`, or plays the stated number of the AI's own turns, and asserts the outcome. Decision logic and tie-breaks belong to ai.md.
- **TEST-710** Batch behaviour is gated by N18 to N21 and N22 (timing). Table 3.13 maps each of ai.md's headless gates (table 3.21, G1 to G20) to the gate, test or WARN row of this document that measures it; ai.md AI-970 accepts AI work packages on those.
- **TEST-720** **Naval landing test** (rulings B8 and B11). It runs weekly once the AI naval tier-2 package has merged: `--gate landing`, 50 games, seed 7000 (7050 the next week), `mapsize.medium`, `maptype.continents`, 4 majors, `--flags continentsTwoPlusTwo=true`. It passes when all of these hold:
  - L1: no exceptions or invariant errors.
  - L2: in at least `LANDING_ATTEMPT_MIN_PCT` of games, an AI `landing` operation reaches stage `land` by T180.
  - L3: in at least `LANDING_CAPTURE_MIN_PCT` of games, a major captures a city on a landmass other than its original capital's by T200.
  - L4: at most `EMBARKED_LOSS_MAX_PCT` of AI land units that embark in landing operations die while embarked.
  - L5: the median victory turn is 160 to 185.

  This is the only rule that switches `continentsTwoPlusTwo`: after two consecutive weekly passes, the planner may make it default to true (map.md MAP-120, ai.md AI-990). Rows of table 3.5 with 4 majors on Continents then use 2+2.
- **TEST-730** Fog fairness is ARCH-650. `planCivTurn` on two clones of a table 3.4 state returns identical commands.

### 2.12 Map fairness batch

- **TEST-750** The nightly `mapgen-batch` job runs `npm run mapcheck -- --seeds 100` (`tools/mapcheck.ts`) over MAP-900's 16 configurations and thresholds. It prints one row per configuration (passes without fallback, mean and p99 attempts, Large p99 time, slot-0 site value against the others, terrain shares, unfair natural-wonder sites per 100 maps (item 6, `MAPCHECK_UNFAIR_NW_PER_100`), maps with relaxed natural-wonder spacing (item 7)) and, for each failure, `ERROR mapcheck <size>/<type>/<layout>: <check> seeds <up to 10>`.
- **TEST-760** Fairness in play is gated by N16. Each seat's median site value and its share of first village finds (world.md section 12) are reported without a gate.
- **TEST-770** On pull requests, map generation is covered by map.md's section-9 scenarios (TEST-270) and the determinism tests.

### 2.13 Performance tests

- **TEST-800** `npm run bench` first produces the bench states (TEST-810), then loads `bench-early`, `bench-mid` and `bench-late` with the shipped ruleset. Each measurement runs `BENCH_WARMUP` unmeasured and `BENCH_ITERATIONS` measured iterations on fresh clones. It measures: `applyCommand` for the first 200 single-step `MoveUnit` commands of civilization 0 in `legalCommands`; `validateCommand` for the first 2,000 legal commands; `processRound`; `structuredClone`; `encodeSave`, `decodeSave` and save size; `planCivTurn` per major and per city-state; Large map generation on seeds `"bench-map-<n>"` (n = 0 to 99, alternating map types). It writes `artifacts/bench.json` (p50, p95, max) and evaluates the `bench` rows of Table 3.16.
- **TEST-810** The bench states are produced by `tools/bench.ts` with the shipped ruleset at the start of each bench run, not by fixture recipes, and written to `tests/fixtures/states/generated/` (git-ignored). They are reused while the shipped `rulesetHash` and `CURRENT_SCHEMA_VERSION` are unchanged (the CI cache key). Recipe: `mapsize.large`, `maptype.continents`, 4 majors, `diff.prince`, seat 0 human (played by the TEST-425 driver while generated), `setup.flags.noVictory = true` (no victory of any type is recorded; victory-flow.md table 3.1 and VIC-600). `bench-early`, `bench-mid` and `bench-late` are the game's state after 30, 120 and 200 rounds. Seeds `"bench"`, then `"bench-1"` to `"bench-<BENCH_SEED_TRIES - 1>"`, are tried in order; the first game in which every major is alive after round 200 is used. If none qualifies, the tool fails with `ERROR bench: no seed keeps every major alive to turn 200`.
- **TEST-820** `tests/e2e/perf.spec.ts`, at 1920 x 1080 on the e2e build (TEST-840):
  1. Open `/?fixture=bench-late&ruleset=shipped&debug=1&noaudio=1`, call `revealMap()`, then `setCamera` to the map centre at zoom 0.6.
  2. Call `perf.reset()`, then drag the mouse around a loop of `PERF_PAN_SEGMENTS` segments of `PERF_PAN_SEGMENT_PX` px, taking `PERF_PAN_SECONDS` in total at an even pace. Read the p95 of `perf.frames` and the maximum of `perf.sprites`.
  3. Call `perf.reset()`, then `endTurn(PERF_AI_TURNS)`; read the p95 of the `PERF_AI_TURNS` samples in `perf.aiPhaseMs`.
  4. Start a new game (seed `"perf-heap"`, `mapsize.large`, 4 majors, `flags.noVictory`) and run `autoplay(200)`; read `performance.memory.usedJSHeapSize`.

  The spec runs twice, and each gate takes the better run. `perf.reset()` empties `frames`, `aiPhaseMs` and `roundMs` (architecture.md Table 3.15).
- **TEST-830** Each Table 3.16 row gates where its Gate column says. Release rows are checked by hand at RC.

### 2.14 End-to-end and screenshot tests

- **TEST-840** **Builds under test.** `smoke.spec.ts` runs against the production build (`npm run build`, served by `npm run preview` on port 4173), which contains no fixtures. Every other spec runs against the e2e build: `npm run build:e2e` (`vite build --mode e2e --outDir dist-e2e`), served by `npm run preview:e2e` (`vite preview --outDir dist-e2e --port 4174`). Only the e2e build bundles `tests/fixtures/states/**/*.json` (bench states included) and `tests/fixtures/ruleset/`, and enables the URL options `fixture=<name>` and `ruleset=fixture|shipped` (default `shipped`). `dist/` excludes them, and the size gate measures `dist/`. The e2e mode, the `ruleset` option and both scripts are architecture.md ARCH-880, ARCH-980 and Table 2.3.
- **TEST-850** Playwright specs:
  - `smoke.spec.ts`: ARCH-980.
  - `worker.spec.ts`: `ARCH-T12`.
  - `saves.spec.ts`: export and import, the quota toast, the storage-unavailable banner.
  - `input.spec.ts`: every default hotkey (ui-ux.md table 3.11) performs its action; every action except those ui-ux.md UI-860 exempts (the pan keys, arrows and W A S D; Tab and Shift+Tab; Esc; Enter; digit keys inside screens) also has a visible button showing its hotkey.
  - `screens.spec.ts`: every screenshot named in ui-ux.md table 3.1 (UI-990), each added by the UI package that builds its screen.
  - `art-calibration.spec.ts`: art-audio.md ART-710, on pull requests in the `e2e` job. With `tests/unit/art/calibration.test.ts` (ART-700, `unit` job, TEST-250) it is the merge gate of ART-730 for map-rendering work packages.
  - `perf.spec.ts`: nightly only.
- **TEST-860** A `screens.spec.ts` screenshot is stored as `<screen>-<fixture>-<720|1080>.png`, where `<screen>-<fixture>` is its ui-ux.md table 3.1 name (UI-990) and `<fixture>` is a table 3.4 state or `none`. Each is taken after loading `/?fixture=<fixture>&ruleset=fixture&debug=1&noanim=1&noaudio=1` (fixture `none`: no `fixture` parameter), then `__game.waitIdle()`, then `__game.endTurn(1)` where UI-990 asks for it (notifications, turn summary, notification log), then the camera, selection, setting and screen calls it needs (`setCamera`, `select`, `setSetting`, `openScreen`). Screenshots are compared with `maxDiffPixels: 200` and `threshold: 0.2`. The nightly job repeats every screenshot with `locale=pseudo` (`<screen>-<fixture>-pseudo-<720|1080>.png`), and every screenshot marked a11y in table 3.1 once with the setting `colourBlind` Deuteranopia (`<screen>-<fixture>-deuteranopia-<720|1080>.png`) and once with `highContrast` on (`<screen>-<fixture>-contrast-<720|1080>.png`), each against its own baselines. `art-calibration.spec.ts` takes its one screenshot, `art-calibration.png`, as ART-710 says (1280 x 720 only, no nightly repeats); its baseline follows TEST-870.
- **TEST-870** Baselines in `tests/e2e/__screenshots__/` change only through `npm run e2e:update`, in a PR with the `test-change-approved` label that lists every changed baseline with its reason.
- **TEST-880** UI PRs attach their new and changed screenshots, and the agent writes one line per screenshot describing what it shows (ARCH-990). A human judges the look at AR-1 and AR-2.

### 2.15 CI jobs

- **TEST-900** CI runs the jobs of table 3.11. Required jobs run on every PR. Nightly jobs run at 03:00 UTC on `main`; weekly jobs run on Sundays at 05:00 UTC.
- **TEST-910** A failing job prints at most 20 lines of the form `ERROR <test or gate id>: <reason>` and uploads the full log and artifacts.
- **TEST-920** Playwright retries once. A test that passes only on retry is marked flaky; `FLAKY_MARKS_MAX` flaky marks for one test within `FLAKY_WINDOW_DAYS` days open an issue. Vitest never retries, and a nondeterministic Vitest test is a defect.

### 2.16 Human checkpoints

- **TEST-950** Each checkpoint is reported in `docs/playtest/<ID>.md`: date, build ID, tester, setup, seed, wall time, the table 3.12 items with pass or fail and a note each, bugs, attached saves and `__game.exportCommandLog()` output, and a verdict.
- **TEST-960** Severity levels:
  - **S1**: crash, softlock, lost save, wrong victory or elimination, or an AI phase over `S1_AI_PHASE_S` seconds.
  - **S2**: a rule that deviates from its design document, a missing or misleading number or tooltip, or a screen unusable at 1280 x 720.
  - **S3**: a minor issue with a workaround.
  - **S4**: cosmetic.

  Each S1 and S2 becomes a work package or issue before the next milestone.
- **TEST-970** A checkpoint passes when every table 3.12 item passes, there are 0 S1, and S2 stays within the checkpoint's limit. A failed checkpoint is repeated after its fixes merge.

## 3. Data tables

### 3.1 Test types

| Type | Location | Runner | Ruleset | Owner lane | Runs |
|---|---|---|---|---|---|
| Unit | `tests/unit/<module>/**`; `tests/unit/art/calibration.test.ts` (TEST-250) | Vitest `unit` | fixture (the art calibration test reads no ruleset) | module's lane | PR |
| Property | `tests/property/**` | Vitest `property` | fixture | H, systems | PR; nightly (`PROP_NIGHTLY=1`) |
| Acceptance | `tests/acceptance/wp-NNN-<slug>.test.ts` | Vitest `acceptance` | fixture | each WP | PR |
| Determinism | `tests/determinism/**` | Vitest `determinism` | fixture | H | PR |
| Golden | `tests/golden/*.test.ts`, `*.json` | Vitest `golden` | fixture; snapshot shipped | H | PR |
| Data validity | `tools/validate-data.ts` | `data:check` | shipped | H | PR |
| Fixture states | `tools/fixtures.ts`, `tools/fixtures/recipes/*.ts`, `tests/fixtures/states/*.json` | `fixtures:states` | fixture | H; a `ui-*` recipe by the UI package that needs it | on schema change, ruleset refresh or golden update (TEST-220) |
| Simulation | `tools/sim.ts`, `tools/lib/drive.ts`, `tools/sim/metrics/*.ts` | `sim`, `sim:smoke`, `sim:nightly` | shipped | H; a collector by the WP whose Owns lists it | PR, nightly, weekly |
| Map batch | `tools/mapcheck.ts` | `mapcheck` | shipped | H | nightly |
| Benchmarks | `tools/bench.ts` | `bench` | shipped | H | nightly |
| End-to-end, screenshots | `tests/e2e/*.spec.ts`, `tests/e2e/__screenshots__/` | Playwright | shipped; screenshots fixture | E, F, H | PR; perf and screenshot repeats nightly |
| Scenario coverage | `tools/scenario-coverage.ts` | `scenario-coverage` | none | H | nightly; RC |
| Human checkpoints | `docs/playtest/<ID>.md` | a person | shipped | human | M1 to M5 |

### 3.2 `makeState` legend

| First character | Terrain, relief | First character | Terrain, relief |
|---|---|---|---|
| `g` / `G` | `ter.grassland`, flat / hills | `t` / `T` | `ter.tundra`, flat / hills |
| `p` / `P` | `ter.plains`, flat / hills | `s` / `S` | `ter.snow`, flat / hills |
| `d` / `D` | `ter.desert`, flat / hills | `m` / `M` | `ter.grassland` / `ter.tundra`, mountain |
| `~` | `ter.coast` | `o` | `ter.ocean` |
| `l` | `ter.lake` | | |

Second character: `.` nothing; `w` `feat.woods`; `j` `feat.rainforest`; `k` `feat.marsh`; `y` `feat.oasis` and `f` `feat.floodplains` (desert only); `i` `feat.ice` (coast or ocean only); `A` to `Z` and `0` to `9` a label (no feature). Other terrain and relief combinations, for example a mountain on plains, use a label and a `tiles` override.

### 3.3 `MakeStateOptions`

| Field | Default | Meaning |
|---|---|---|
| `rules` | `testRuleset()` | Ruleset |
| `seed` | `"test"` | `meta.setup.seed`; stream seeding |
| `civs` (`{ civType?, kind?, cityStateType?, human? }[]`) | `civ.rome` (human), `civ.korea` | Majors and city-states in CivId order; Free Cities and barbarians appended as `createGame` does |
| `tiles` (`label -> { terrain?, relief?, feature?, resource?, improvement?, pillaged?, road?, naturalWonder? }`) | none | Tile overrides; `relief` is `flat`, `hills` or `mountain` |
| `rivers` (`[label, label][]`) | none | River on the shared edge, mirrored |
| `owner` (`label -> civ`) | none | Territory not claimed by a city. The key `*` (not a label) gives every tile without its own `owner` entry to that civilization; that civilization then sees every tile (map.md MAP-940) and draws no border edge (art-audio.md ART-280) |
| `cities` (`label -> { owner, name?, population?, capital?, buildings?, districts?: label -> DistrictTypeId, hp?, loyalty? }`) | none | A major's first city is its capital and original capital unless `capital: false` |
| `units` (`label -> spec \| spec[]`, spec `{ owner, type, hp?, xp?, moves?, promotions?, embarked? }`) | none | A list puts one military and one civilian unit on the tile |
| `techs`, `policies` (`civ -> IDs`) | none | Known techs, adopted policies |
| `gold` (`civ -> number`) | 0 | Treasury in whole gold |
| `relations` (`{ a, b, status }[]`) | all met, at peace | Major-to-major status |
| `turn`, `activeCiv` | 1, 0 | Meta fields |
| `flags` | `{}` | `meta.setup.flags` |

Example: `makeState(['g.gwgA', ' p.m.~.'])` gives a 3 x 2 map: grassland; grassland with woods; grassland labelled A (`tiles.A = 2`); plains; mountain on grassland; coast.

### 3.4 Fixture states

Recipes (TEST-210) use the fixture ruleset.

- **Seeds.** A row that names its seed tries only that seed. A row that names a first seed tries it, then `"<name>-1"` to `"<name>-<FIXTURE_SEED_TRIES - 1>"`. Any other game recipe tries `"<name>"`, then `"<name>-1"` to `"<name>-<FIXTURE_SEED_TRIES - 1>"`.
- **ui setup**: `mapsize.medium`, `maptype.continents`, 4 majors (`civ.korea` seat 0 human, `civ.greece`, `civ.rome`, `civ.arabia`), `diff.prince`, other fields victory-flow.md table 3.1 defaults. "n rounds" means `{ autoplay: n }`, which ends on turn n + 1.
- **Script terms.** "Seat 0" is civilization 0. A tile that a script picks for `spawnUnit` is the lowest-`TileIndex` tile that meets the row's condition and on which the unit may stand (units-combat.md UNIT-120 to UNIT-140, UNIT-180); each spawned unit takes its tile before the next tile is picked. "The newest <class> unit" of a civilization is the unit type of that class (units-combat.md table 3.3) whose era is latest among the types whose tech the civilization knows, or the class's earliest type when it knows none. **C** is civilization 1's non-capital city nearest seat 0's capital by hex distance (ties lower `CityId`), or its capital when it has no other city. A script whose commands use units it spawns is split into steps, because a step sees only the IDs that earlier steps created (TEST-210). A `Debug` op that names no civilization (`meet`, `setFaith`, `setGold`, `grantTech`, `revealMap`) acts for the issuing civilization, which is civilization 0 in every script of this table. Blocker names are architecture.md Table 3.11b kinds.
- **Facts.** In a `ui-*` row each fact quotes one clause of the row's ui-ux.md table 3.19 "Relied on" cell, followed by its `holds` test, and the recipe also has the phase fact (TEST-210). Other rows' facts quote the property that their user relies on. ui-ux.md table 3.19's `none` fixture has no state (TEST-860).

| Name | Recipe | Facts (clause: `holds`) | Used by |
|---|---|---|---|
| `early-medium-4` | seed `"fx-early"`; `mapsize.medium`, `maptype.continents`, 4 majors, spectator; 30 rounds | none | property tests, AI determinism (TEST-730), AI-S09 |
| `mid-large-4` | seed `"fx-mid"`; `mapsize.large`, `maptype.continents`, 4 majors, spectator; 120 rounds | none | nightly property tests, AI-S09, ui-ux.md table 3.1 screenshots `*-mid-large-4` |
| `ui-start` | ui setup (first seed `"ui-start"`); no steps | "turn 1": `meta.turn` = 1. "Korea's starting units": civilization 0 is `civ.korea` and owns exactly the units victory-flow.md table 3.3 gives a human major at `diff.prince`. "no city": civilization 0 owns no city | screenshots `*-ui-start` |
| `ui-early` | ui setup (first seed `"fx-early"`); 30 rounds; script: `spawnUnit` of each of `unit.warrior`, `unit.builder` and `unit.settler` that seat 0 does not own, on a land tile adjacent to its capital; `grantTech {tech: tech.writing}` when seat 0 knows none of `tech.astrology`, `tech.writing` and `tech.bronze_working`; `setGold {amount: 3000}` (300 gold) when seat 0 holds less | "seat-0 Warrior, Builder and Settler": civilization 0 owns at least one `unit.warrior`, one `unit.builder` and one `unit.settler`. "a city that can place a district and buy a tile": for some civilization-0 city, `validateCommand` accepts a `SetQueue` whose first item is a specialty district on some tile, and a `PurchaseTile` of some tile. "a pantheon affordable or not": `true` (either state serves) | screenshots `*-ui-early` |
| `ui-city` | ui setup with `mapsize.large` (first seed `"fx-mid"`); 120 rounds; script: `spawnUnit` of a seat-0 `unit.trader` on its capital's City Center | "seat-0 cities with every city-screen tab populated": some civilization-0 city has population at least 5, a completed specialty district holding a completed building, and at least one follower of a religion (religion.md). "a Trader for the route picker": civilization 0 owns a `unit.trader` on its capital's City Center with no trade route | screenshots `*-ui-city` |
| `ui-diplomacy` | `ui-city`'s seeds and steps, then script: `meet {other: 1}` when civilizations 0 and 1 have not met; `propose {from: 1, to: 0, terms: {kind: 'deal', give: [{kind: 'openBorders'}], take: [{kind: 'openBorders'}]}}` | "a met AI with a pending deal proposal": civilizations 0 and 1 have met, and a `Proposal` from 1 to 0 whose `terms.kind` is `'deal'` is pending | screenshots `*-ui-diplomacy` |
| `ui-war` | `ui-city`'s seeds and steps, then four scripts: (1) `meet {other: 1}` when not met; `declareWar {a: 0, b: 1}`; `completeItem {city: C, item: bld.ancient_walls}` when C has no walls building (UNIT-650); (2) `spawnUnit` of civilization 1's newest melee unit on a land tile at distance 2 from C; (3) `spawnUnit` of seat 0's newest melee unit on a land tile adjacent to that unit, and of seat 0's newest ranged unit on a land tile adjacent to C (step 1 comes first so that, at war, seat-0 units may stand in civilization 1's territory); (4) `setXp {unit: <the seat-0 melee unit of step 3>, xp: XP_THRESHOLDS[0]}` (10 XP, level 2, one pending promotion; units-combat.md UNIT-840, ruling E10) | "war with civ 1": civilizations 0 and 1 are at war. "melee and city combat previews": `validateCommand` accepts a `MeleeAttack` of a civilization-0 melee unit on a civilization-1 military unit, and a `RangedAttack` of a civilization-0 ranged unit on the City Center of a civilization-1 city whose walls stand (UNIT-650). "a seat-0 unit with a promotion available": some civilization-0 military unit has a pending promotion (units-combat.md UNIT-840), and `validateCommand` accepts a `Promote` of it with some promotion of its class (UNIT-850). "events after `__game.endTurn(1)`": civilization 0 has no hard blocker | screenshots `*-ui-war` |
| `ui-capture` | `ui-war`'s seeds and steps, then three scripts: (1) `setCityHp {city: C, hp: 1, wallHp: 0}`; `spawnUnit` of seat 0's newest siege unit and of its newest melee unit, each on a land tile adjacent to C; (2) the siege unit's `RangedAttack` on C's City Center, which leaves C at 0 HP; (3) the melee unit's `MeleeAttack` on C's City Center, which captures it (units-combat.md UNIT-740) | "a pending `captureChoice` (Liberate is shown disabled with its CITY-840 reason when the city was founded by civ 1)": civilization 0 has the hard blocker `captureChoice` for the city that step (3) took from civilization 1 | screenshots `*-ui-capture` |
| `ui-blockers` | `mapsize.small`, `maptype.continents`, 2 majors (`civ.korea` seat 0 human, `civ.rome`), `diff.prince`, other fields victory-flow.md table 3.1 defaults (first seed `"ui-blockers"`); 60 rounds; three scripts: (1) `meet {other: 1}` when not met; when seat 0 has no pantheon, `setFaith {amount: 10 x PANTHEON_COST}` and `FoundPantheon` with the lowest-ID untaken pantheon belief; `setVillageOffer {civ: 0, tile, unit, options: [reward.gold, reward.faith]}` for seat 0's land unit with the lowest `UnitId` and its tile; `propose` with `ui-diplomacy`'s payload; `SetResearch {queue: []}`; `SetQueue {city, items: []}` for seat 0's two cities with the lowest `CityId`s; (2) with k the number of seat-0 units that need orders (victory-flow.md VIC-290), when k < 3, `spawnUnit` of 3 - k seat-0 `unit.warrior`s on land tiles adjacent to its capital; (3) `SetUnitOrder {unit, order: 'sleep'}` for every seat-0 unit that needs orders except the 3 with the lowest `UnitId`s | "exactly these blockers: `villageReward` (offer with a gold reward), `chooseResearch`, `chooseProduction` (2 cities), `proposal` (Trajan, a deal), `unitsNeedOrders` (3)": `getBlockers` for civilization 0 holds `villageReward` with `reward.gold` among the offer's options, `chooseResearch`, `chooseProduction` for exactly 2 cities, `proposal` for a pending `Proposal` from civilization 1 (`civ.rome`, `ldr.trajan`) whose `terms.kind` is `'deal'`, and `unitsNeedOrders` with exactly 3 entries. "pantheon already founded": civilization 0 has a pantheon. "no other blocker": `getBlockers` for civilization 0 holds no other kind | screenshots `*-ui-blockers` |
| `ui-era` | ui setup with 3 majors (`civ.korea` seat 0 human, `civ.greece`, `civ.rome`) (first seed `"ui-era"`); `{ autoplayUntil: (s) => s.eras.world !== 'era.ancient', maxRounds: 100 }`, which stops at the sample point right after the first `processRound` that emits `WorldEraStarted` | "seat 0 with `dedicationChoice > 0`": `eras.civs[0].dedicationChoice` > 0 | screenshots `*-ui-era` |
| `ui-victory` | ui setup (first seed `"ui-victory"`); 165 rounds; script: with R the living AI major that knows the most techs (ties lower `CivId`), `completeItem` of `proj.launch_booster`, then of `proj.launch_guidance`, in R's lowest-`CityId` city with a completed Industrial Zone and Factory (no such city: no command) | "late game": `meta.turn` = 166. "a rival close to a science victory": an AI major holds exactly 2 space components (`victory.spaceComponents`, victory-flow.md). "seat-0 tech tree late": civilization 0 knows at least 28 techs, Future Tech excluded | screenshots `*-ui-victory` |
| `ui-freecity` | `ui-victory`'s seeds and steps, then script: `freeCityOffer {city, to: 0}` for civilization 2's non-capital city with the lowest `CityId` | "a pending `freeCityOffer`": civilization 0 has the hard blocker `freeCityOffer` (loyalty.md LOY-620) | screenshots `*-ui-freecity` |
| `ui-ended` | ui setup (first seed `"ui-ended"`); 171 rounds; script: `completeItem` of each of `proj.launch_booster`, `proj.launch_guidance` and `proj.launch_capsule` that seat 0 does not hold, in that order, in seat 0's lowest-`CityId` city with a completed Industrial Zone and Factory (no such city: no command); the completion that gives seat 0 its third component gives it the science victory on turn 172 | "`phase = 'ended'`": `meta.phase` = `'ended'` and `victory.winner` = 0. "history records for graphs and replay": `history.turns` holds one record for each turn 0 to `meta.turn` | screenshots `*-ui-ended` |
| `art-calibration` | map recipe (TEST-210): `map: 'art-calibration'`, no steps. `tests/fixtures/maps/art-calibration.txt` holds the options `{ "owner": { "*": 0 } }` (default civs, so seat 0 human; civilization 0 owns and sees every tile and draws no border, table 3.3) and the rows `['o.o.o.o.o.o.o.', ' o.g.o.p.o.d.o.', 'o.o.o.o.o.o.o.', ' o.o.t.o.s.o.o.', 'o.o.o.o.o.o.o.']`: 7 x 5 tiles, all `ter.ocean` except the flat probes grassland (1, 1), plains (3, 1), desert (5, 1), tundra (2, 3) and snow (4, 3) as (col, row) | "probe tiles": those five tiles have those terrains with flat relief and no feature, and every other tile is `ter.ocean`. "all visible": civilization 0 sees every tile | art-audio.md ART-710 (`art-calibration.spec.ts`) |
| `bench-early`, `bench-mid`, `bench-late` | produced by `tools/bench.ts`, not by a recipe (TEST-810) | none | `bench`, perf spec |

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
| 3, 15 | `mapsize.small` | `maptype.continents` | 2 (2-major rows, TEST-530) |
| 9 | `mapsize.medium` | `maptype.pangaea` | 2 (2-major rows, TEST-530) |

### 3.6 Nightly gates

Population: games with 3 or 4 majors unless noted. N02 to N13 also have a 2-major row each, `<gate>/2M`, with the same bands over 2-major games (TEST-530). "Majors" means every seat. "Science-focused" and "culture-focused" follow TEST-470.

| Gate | Metric | Target (PASS) | Fail band | Source |
|---|---|---|---|---|
| N01 | Exceptions, invariant and engine errors, games without a victory by T350 (all games) | 0 | 0 | ARCH 3.17 |
| N02 | Median victory turn | 160-185 | 160-185 | A17 |
| N03 | Median victory turn per type (types with at least `GATE_MIN_SAMPLE` wins) | 160-185 | 160-185 | A17 |
| N04 | Share of games won T150 to T200 | >= 80% | >= 70% | A17; decision 4 |
| N05 | Share won before T150 | <= 5% | <= 10% | A17 |
| N06 | Share won after T200 | <= 10% | <= 20% | decision 4 |
| N07 | Share of each victory type (3- and 4-major games) | 20-45% | 10-60% | decision 3 |
| N08 | Winner's focus equals the victory type | >= 80% | >= 65% | A17 |
| N09 | Science-focused majors: KM median `E_5` (tree) | 150-175 | 150-175 | A17 |
| N10 | Median turn of science victories won by science-focused majors | 165-185 | 165-185 | A13 |
| N11 | Culture-focused majors: KM median 20th policy | 150-170 | 145-175 | POL section 12 |
| N12 | Science-focused majors: era lengths from the KM medians `m_k` of `E_k`: Ancient `m_0`; Classical to Modern `m_k - m_(k-1)` | Ancient 40-45; others 22-30 | Ancient 38-47; others 20-32 | A17 |
| N13 | Build probes: median per probe and era | table 3.7 | table 3.7 | A17 |
| N14 | Majors' shortfall-turn share; debt disbands per major per game | <= 0.5%; 0 | <= 1.0%; <= 0.1 | A6; CITY section 12 |
| N15 | Civilization win ratio (all games) | 0.72-1.32 | not (> 1.5, p < 0.01) and not (< 0.5, p < 0.01) | CIV section 12; `tech-arch.md` 3.13 |
| N16 | Start-seat win ratio (all games) | <= 1.25 | not (> 1.5, p < 0.01) | MAP section 12 |
| N17 | Share of empty major turns; share of games where every major's empty streak is at most 2 | <= 15%; >= 90% | <= 25%; >= 75% | B12; `player-feedback.md` 3.3 |
| N18 | Majors alive at T60 with at least 3 cities | >= 90% | >= 80% | `ai.md` research 4 |
| N19 | Games with a capture before T100 | >= 50% | >= 30% | UNIT section 12 |
| N20 | Median siege length; median units lost per capture (successful operations, TEST-470) | <= 8; <= 2 | <= 10; <= 3 | B11 |
| N21 | Idle-settler events per Settler built | <= 1% | <= 3% | `ai.md` research 4 |
| N22 | Table 3.16 rows measured by `sim`, nightly, Large games | ARCH | ARCH | ARCH 3.16 |
| N23 | WARN only: median techs at T100 19-25; cities at T100 5-8; capital population T100 7-9, T150 11-13; non-culture majors' policies at the culture major's 20th, 10-15; pantheon by T25 | listed | WARN only | economy check Results |
| N24 | Land-out: majors' KM median land-out turn (TEST-470). WARN in place of FAIL while `GATE_LAND_OUT_ACTIVE` is false (TEST-500) | 70-90 | 60-100 | `player-feedback.md` 3.1 P2 and 3.3 |
| N25 | WARN only; Continents games with a `k+0` layout (map.md MAP-120): KM median over games of the first Navigation (TEST-470) 90-115; share of the games still running at T140 that have a mainland-B city (TEST-470) >= 50% | listed | WARN only | `player-feedback.md` 3.3; map.md MAP-410; units-combat.md UNIT-320 |
| N26 | WARN only: majors' military units (TEST-470) at the T100 snapshot and at the T150 snapshot, each: median <= 16, p90 <= 25 | listed | WARN only | `player-feedback.md` 3.3; units-combat.md section 12 |

Completion events (N17): `TechResearched`, `EurekaTriggered`, `PolicyAdopted`, `ItemProduced`, `ProjectCompleted`, `DistrictCompleted`, `BuildingCompleted`, `WonderCompleted`, `CityFounded`, `CityGrew`, `TileClaimed` (cause `culture` or `growth`), `GreatPersonRecruited`, `PantheonFounded`, `ReligionFounded`, `AgeStarted`, `CombatResolved` (as a party), `VillageEntered`, `NaturalWonderDiscovered`, `CivsMet`, `CityStateMet`, `TradeRouteStarted`, `EnvoysEarned`.

### 3.7 Build probes

Costs are base costs and production is the city's production total, without class modifiers (TEST-480).

| Probe | Sample point | Cost | Production | Target | Fail band |
|---|---|---|---|---|---|
| P1 early unit | turn 1 | `unit.warrior` 30 | capital | 3-6 | 2-7 |
| P2 current-era unit (one median per era) | turn the civilization enters the era (`CivEraEntered`) | `unit.swordsman` 70, `unit.man_at_arms` 130, `unit.musketman` 190, `unit.line_infantry` 290, `unit.infantry` 345 (generic, even with a unique) | capital | 6-9 | 5-10 |
| P3a first district | turn it first knows `tech.astrology`, `tech.writing` or `tech.bronze_working` | undiscounted specialty district base cost at the civilization's era on that turn (districts-buildings-wonders.md DIST-100 `c1`; 75 in the Ancient era) | capital | 6-8 | 5-9 |
| P3b first district, typical city | turn 50 | undiscounted Ancient specialty district base cost: DIST-100 `c1` with `B_T` = `DIST_BASE_COST` and e = 0 (75), whatever the civilization's era on turn 50 | median (TEST-460) of the productions of its non-capital cities founded by turn 30 and still owned on turn 50 (none: skipped) | 9-12 | 8-13 |
| P4 wonder (one median per era) | turn it learns the wonder's tech | wonder cost (`wonders.json`) | capital | 15-22 | 13-24 |

### 3.8 Calibration knobs

| Step | Constant (owner) | Initial | Grid (TEST-685) | Tuning range (owner's) | Gate |
|---|---|---|---|---|---|
| 1 | `UNIT_UPKEEP_SCALE` (units-combat.md) | 100 | 100 or 50 only (TEST-630) | units-combat.md | N14 (TEST-630) |
| 2 | `TECH_COST_COL1`, `TECH_COST_COL2`, `TECH_COST_CLASSICAL`, `TECH_COST_MEDIEVAL`, `TECH_COST_RENAISSANCE`, `TECH_COST_INDUSTRIAL`, `TECH_COST_MODERN` (technology.md) | 16, 40, 90, 190, 355, 675, 925 | 1 for `TECH_COST_COL1` and `TECH_COST_COL2`; 5 for the others | technology.md | `TECH_CALIB_TARGETS`; N09, N12 |
| 3 | `POLICY_COST_MULT` (culture-policies.md) | 11 | 1 | culture-policies.md | N11 |
| 4 | `UTOPIA_COST` (culture-policies.md), stored only as `proj.utopia`'s `baseCost` in `projects.json` (not in `data/rules/constants/pol.json`), so it is changed with `--patch`, not `--set` (TEST-610) | 450 | 25 | culture-policies.md | `UTOPIA_TURNS_BAND` |
| 5 | `SPACE_COMPONENT_COST` (victory-flow.md) | 500 | 25 | victory-flow.md | N10 |

### 3.9 AI scenario tests

"Within n turns" counts the AI's own turns.

| ID | Given | Then |
|---|---|---|
| AI-S01 | At war; enemy city at 0 HP; an AI Swordsman adjacent with movement left | The city is captured this turn |
| AI-S02 | Enemy Warrior at 20 HP in range of two AI Archers that together deal at least 20 at roll 90 | It is destroyed this turn |
| AI-S03 | AI Warrior at 100 HP next to an enemy Musketman whose predicted retaliation is at least 100 | No attack |
| AI-S04 | Unescorted AI Settler whose path passes within 2 tiles of a visible barbarian Spearman (barbarians field no cavalry, ruling B6) | It never ends a turn within 2 tiles of the Spearman |
| AI-S05 | At war with a met major; 1 military unit in the capital, 2 elsewhere | Within 5 turns the capital and one adjacent tile hold AI military units |
| AI-S06 | Attack posture against a city with Medieval Walls standing; 2 siege, 3 melee, 1 ranged unit | No melee unit attacks the city while its walls stand (ai.md AI-520). With Ancient Walls instead, melee attacks follow AI-580's retaliation test |
| AI-S07 | AI melee unit at 30 HP in enemy reach, no kill available | It ends the turn on a lower-danger tile or in an own city |
| AI-S08 | Empty research queue | Its turn ends with research set |
| AI-S09 | Every committed table 3.4 state made by a game recipe, except `ui-ended` (`meta.phase` `'ended'`); one round played from it with the TEST-425 driver | No command is refused, and every civilization's `planCivTurn` output (civilization 0's included when seat 0 is human) ends with `SetAIMemory`, then `EndTurn { force: false }`, which is accepted |
| AI-S10 | A Campus can go on two tiles with adjacency 3 and 1, both with equal yields, no resource and equal tile loss | It goes on the adjacency-3 tile |
| AI-S11 | City at amenities -3, with an unimproved luxury in its territory and a free Builder | Within 5 turns, amenities are at least -2 |
| AI-S12 | Barbarian within 3 tiles of a city-state's border and in reach of a city-state unit | The city-state unit attacks it |
| AI-S13 | Barbarian at 40 HP next to an improvement, no profitable attack | It pillages |
| AI-S14 | Embarked AI land unit able to reach land; visible enemy naval ranged unit covers its sea tiles | It does not end the turn embarked |
| AI-S15 | AI with gold and no free Iron slot | It queues no unit that needs Iron |
| AI-S16 | `aiFocusPreferred` true; `ldr.seondeok` | Focus `science` at turn 1 and at turn 21 |
| AI-S17 | AI at war with the owner of an enemy city 6 water tiles away on another landmass, posture `attack`, landing minimums met (line 2, siege 1, 4 land units, 2 warships), `tech.shipbuilding`, every water tile on the route Coast | Within 20 turns a `landing` operation reaches stage `land` |

### 3.10 (withdrawn: see ui-ux.md table 3.1 and TEST-850)

The screenshot list is ui-ux.md table 3.1's Screenshots column; this table no longer exists.

### 3.11 CI jobs (additions to architecture.md Table 3.17)

| Job | Trigger | Runs | On failure |
|---|---|---|---|
| guard, static, unit, determinism, golden, sim-smoke, build | PR, main, merge group | ARCH Table 3.17 | required check |
| e2e | PR, main, merge group | ARCH Table 3.17, on the builds of TEST-840 | required check |
| nightly-sim | nightly | `sim:nightly` as `SIM_NIGHTLY_SHARDS` shards, then `--merge --baseline <last green>` | issue (TEST-540) |
| nightly-property | nightly | `test:property` with `PROP_NIGHTLY=1` (TEST-280) | issue |
| mapgen-batch | nightly | TEST-750 (map.md MAP-900) | issue |
| nightly-perf | nightly | `bench` (with the bench states, TEST-810), then `build:e2e` and `perf.spec.ts` | issue |
| nightly-screens | nightly | `screens.spec.ts` with `locale=pseudo`; a11y screenshots with Deuteranopia and with high contrast (TEST-860) | issue |
| nightly-coverage | nightly | `npm run scenario-coverage` | report only |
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
| 4 | Pace | Victory in T150 to T200, or the reason recorded; at most 2.5 h (the 0.5 h above decision 4's 2 h covers the tester's logging; PT-4 item 2 checks the 2 h); no AI phase over 2 s: the maximum of `perf.aiPhaseMs`, read every 10 turns, is at most 2,000 ms each time, which also keeps its p95 within architecture.md Table 3.16's 2,000 ms (as PT-1 item 6) |

**PT-4** (after M4; 3 games, one per victory type, 3 civilizations, `diff.prince`, `diff.king`, `diff.emperor`, one per map size, 8 h; S2 at most 2)

| # | Check | Pass |
|---|---|---|
| 1 | Win turns | Each in T150 to T200 and within the latest nightly IQR ±10 turns for its type |
| 2 | Length | Turns 1 to 200 within 2 h each (decision 4) |
| 3 | Victory screen, endings | Progress for every known civilization shown all game; end screen, replay, "Keep playing" and Hall of Fame work |

**AR-2** (after M4, 4 h; S2 at most 3)

| # | Check | Pass |
|---|---|---|
| 1 | Screens | Every ui-ux.md table 3.1 screenshot at 720 and 1080: no overlap, clipping or style drift; pseudo-locale and a11y nightly screenshots unclipped |
| 2 | Icons | No content ID uses its category's fallback badge (REG-060) |
| 3 | Animation | Plays at 1x and 3x; reduce-motion makes it instant |
| 4 | Audio | Every event in art-audio.md's sound table heard; no clipping at full volume; music follows the era |

**PT-5** (after M4; a tester who has not played any build; the Learn to play preset of victory-flow.md VIC-070: `mapsize.small`, `maptype.continents`, 1 opponent, `diff.chieftain`, Tutorial lessons on, `lessonsSeen` empty; the preset's seed recorded; 1 game, 3 h; S2 at most 2)

| # | Check | Pass |
|---|---|---|
| 1 | Early win | A victory of any type by T200, with no reload |
| 2 | Lessons | Every ui-ux.md table 3.15 lesson whose trigger occurs is shown (on its trigger, or queued as UI-890 says) with the highlight outline on its named control, and none is shown twice |

**RC** (after M5, 4 h; no S1 or S2 open)

| # | Check | Pass |
|---|---|---|
| 1 | Browsers | Chrome, Firefox, Safari: 50 turns each, plus a T150 save loaded and played 10 turns |
| 2 | Determinism | `newGame({seed: "rc-hash"})` then `autoplay(20)`: equal `hash()` in all three browsers and in `npm run replay` of the exported log |
| 3 | Displays | 1280 x 720, 1920 x 1080, 3840 x 2160 at device pixel ratio 2; UI scale 75, 100 and 150% |
| 4 | Saves | Every `v<N>.civsave` loads; 10 autosave slots; export and import work |
| 5 | Release budgets | Reference desktop: pan p95 at most 16.7 ms, start-up at most 3 s; GPU textures at most 96 MB |
| 6 | Gates | Scenario coverage 100%; 3 consecutive green nightlies |

### 3.13 ai.md headless gates (ai.md table 3.21) and where they are measured

The batches named here replace ai.md's per-row game counts. In spectator games, "the human" in a G row means civilization 0. WARN rows belong to the ai.md collector `tools/sim/metrics/ai.ts` (TEST-490) and use ai.md's thresholds.

| ai.md gate | Measured by | Status |
|---|---|---|
| G1 Time | N22 (nightly, Large) and TEST-510 (PR, Medium) | gate |
| G2 Idle Settlers | N21 | gate |
| G3 Expansion | N18 | gate |
| G4 Conquest | N19 | gate |
| G5 Template | WARN row: share of launches from the Classical era with 2+ siege units | WARN |
| G6 Siege success | WARN row: share of launches that capture their first target | WARN |
| G7 Capital defence | WARN row | WARN |
| G8 Sites | WARN row | WARN |
| G9 Missionaries | WARN row | WARN |
| G10 Denunciations | WARN row | WARN |
| G11 Stalemates | WARN row | WARN |
| G12 Fair offers | WARN row | WARN |
| G13 Culture pace | N11 | gate |
| G14 Science pace | N10 | gate |
| G15 Victory window | N03 and N04 | gate |
| G16 Trees | WARN row | WARN |
| G17 Leaders | N15 | gate |
| G18 Navies | WARN row: every coastal AI has a ship by T120; at most `EMBARKED_LOSS_MAX_PCT` of all AI land units that embark die while embarked (L4's definition, widened from landing operations to every embarkation) | WARN |
| G19 Landing | TEST-720 L2, with L1 and L3 to L5 | weekly gate; the only switch rule for `continentsTwoPlusTwo` |
| G20 Determinism and fog | TEST-300 (ARCH-640) and TEST-280 item 9 (ARCH-650) | PR gate |

## 4. Constants

These are test and process constants. They live in `tools/sim/gates.ts`, `tools/bench.ts`, `tests/support/constants.ts`, `vitest.config.ts` and `playwright.config.ts`, not in `data/rules`.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `PROP_RUNS_PURE` | 200 | runs | 100-1,000 | design (CI time) |
| `PROP_RUNS_STATE` / `PROP_SEQ_LEN` | 20 / 100 | sequences / commands per sequence (PR) | 10-50 / 50-200 | design: `PROPERTY_TIMEOUT_S` and ARCH `CHECK_FAST_SECONDS` |
| `PROP_RUNS_STATE_NIGHTLY` / `PROP_SEQ_LEN_NIGHTLY` | 50 / 200 | sequences / commands per sequence (nightly) | 20-200 / 100-400 | design |
| `PROP_RUNS_FOG` | 20 | perturbations per state and AI major | fixed | ARCH-650 |
| `TEST_TIMEOUT_S` / `PROPERTY_TIMEOUT_S` / `DET_TIMEOUT_S` | 5 / 60 / 120 | s per test | 2-10 / 30-120 / 60-300 | design |
| `DET_ROUNDS` / `DET_SAVE_ROUND` | 60 / 30 | rounds | fixed | ARCH-640 |
| `SIM_MAX_TURNS_DEFAULT` | 350 | turn | fixed | N01 (decision 4 has no turn limit in play) |
| `SIM_SMOKE_TIMEOUT_S` | 600 | s | 300-900 | design |
| `SIM_NIGHTLY_SHARDS` | 8 | shards | 4-16 | design: 25 games per runner |
| `GATE_MIN_SAMPLE` | 20 | games or civilizations | 15-40 | design |
| `GREEN_NIGHTS_TO_CLOSE` | 2 | nights | 1-5 | design |
| `DELTA_WARN_TURNS` | 5 | turns | 3-10 | economy check: single-change noise ±5 |
| `IDLE_SETTLER_TURNS` | 10 | turns | fixed | `ai.md` research 4 |
| `PROBE_MAX_DELAY_TURNS` | 4 | turns | 2-10 | design: P1 by turn 5 |
| `GATE_EMPEROR_MEDIAN_MIN` | 140 | turn | 130-150 | economy check Gaps: 10 to 20 turns earlier |
| `GATE_CHIEFTAIN_MEDIAN_MAX` | 230 | turn | 210-250 | design |
| `GATE_LAND_OUT_ACTIVE` | false | boolean | false, then true once (TEST-500) | design: `player-feedback.md` 3.3's T70 to 80 is a mapping, not a measurement, so N24 only warns until the first calibration |
| `GATE_TWO_MAJOR_ACTIVE` | false | boolean | false, then true once (TEST-530) | ruling F1: 2-major rows stay WARN until the first real data, read here as the first calibration |
| `TECH_CALIB_TARGETS` | 42, 66, 89, 112, 135, 158 | turn of `E_0` to `E_5` | each ±5 | `_check-economy-pacing.md` Method (calibration targets) |
| `TECH_CALIB_TOLERANCE` | 3 | turns | 2-5 | economy check seed spread |
| `CALIB_MAX_STEP_PCT` | 30 | % per iteration | 20-40 | design |
| `CALIB_MAX_ITERATIONS` | 6 | iterations per step | 4-8 | design |
| `POLICY_TARGET_TURN` | 160 | turn | 150-170 | POL section 12 |
| `POLICY_TURNS_PER_STEP` | 5 | turns per step | 4-6 | economy check (A 6 to 10: T141 to T160) |
| `POLICY_MAX_STEPS` | 3 | steps per iteration | 2-4 | design |
| `UTOPIA_TURNS_BAND` | 9-13 | turns | fixed | POL section 12 |
| `UTOPIA_TARGET_TURNS` | 11 | turns | fixed (centre of `UTOPIA_TURNS_BAND`) | POL section 12 |
| `SPACE_TARGET_WIN` | 175 | turn | 170-180 | ruling A13 midpoint |
| `SPACE_MIN_GAP_TURNS` | 3 | turns | 2-5 | design: a smaller tree-to-win gap is within seed noise |
| `LANDING_ATTEMPT_MIN_PCT` / `LANDING_CAPTURE_MIN_PCT` | 60 / 30 | % of games | 40-80 / 20-50 | design |
| `EMBARKED_LOSS_MAX_PCT` | 30 | % of embarked units | 20-40 | units-combat.md section 12 |
| `BENCH_WARMUP` / `BENCH_ITERATIONS` | 5 / 50 | iterations | 3-10 / 20-200 | design |
| `BENCH_SEED_TRIES` | 10 | seeds | 5-20 | design |
| `FIXTURE_SEED_TRIES` | 20 | seeds | 10-50 | design |
| `PERF_PAN_SECONDS` | 10 | s | 5-20 | ARCH `PERF_FRAME_SAMPLES` (600 frames) |
| `PERF_PAN_SEGMENTS` / `PERF_PAN_SEGMENT_PX` | 8 / 400 | segments / CSS px | 4-16 / 200-800 | design |
| `PERF_AI_TURNS` | 10 | AI phases sampled | 5-20 | design: a p95 needs at least 10 samples |
| `FLAKY_MARKS_MAX` / `FLAKY_WINDOW_DAYS` | 3 / 7 | marks / days | 2-5 / 7-14 | design |
| `S1_AI_PHASE_S` | 10 | s | fixed | ruling B12 (5 x its 2 s budget) |

## 5. Edge cases

| Situation | Outcome |
|---|---|
| No victory by `--max-turns` | Outcome `timeout`; N01 or the smoke gate fails with a reproduction line |
| Every rival eliminated | No victory by itself (victory-flow.md VIC-455): domination when VIC-440 holds, otherwise play continues toward domination, science or culture, or to the turn limit (outcome `timeout`) |
| A game ends before T60 or T100 | Excluded from N18 or the T100 rows; its majors are censored in the KM medians |
| A game ends before T140, or uses the `2+2` layout or Pangaea | Excluded from N25's mainland-B share; a `2+2` or Pangaea game is also excluded from N25's Navigation median |
| A major's home mainland still has a free site when the game ends or the major is eliminated | Censored in N24 (TEST-460); if no turn brings survival to 0.5, N24 is "not reached", which is N/A (WARN) |
| A free site holds a barbarian camp or a tribal village | It still counts as free (CITY-020 (c) is not applied, TEST-470) |
| No military unit snapshot at T150 (game over) | That game adds nothing to N26's T150 values |
| A civilization is eliminated | Censored at that turn; still counted in win-share expectations |
| Civilization 0 is eliminated in a spectator game | Play continues with the next living civilization (ARCH-500 skips eliminated civilizations; step 25 makes the lowest living CivId active, victory-flow.md VIC-270) |
| An event and a censoring on the same turn | The censored major is still at risk for that turn's events (TEST-460) |
| A major changes focus between two milestones | Each milestone counts it under its focus on that milestone's turn (TEST-470) |
| No science victory by a science-focused major in a batch | N10 is N/A (WARN), and TEST-670 does not run; N07 fails if the science share is below 10% |
| A probe's city is missing or has 0 production at the sample point | Read up to `PROBE_MAX_DELAY_TURNS` turns later, else skipped (TEST-480) |
| Calibration steps all hold and the triggering gate still fails | `NEEDS HUMAN` (TEST-695) |
| Tree-to-win gap d is 0 or negative | `NEEDS HUMAN` (TEST-670) |
| No seed satisfies a fixture recipe's facts | `ERROR fixtures <name>: <fact>`; the recipe changes, never the fact (TEST-210) |
| No bench seed keeps every major alive to turn 200 | `ERROR bench: no seed keeps every major alive to turn 200` (TEST-810) |
| A shard is missing or from another build | `--merge` fails: `ERROR sim: shard <k>/<N> missing` or `build mismatch` |
| A run with `--set` or `--patch` | Labelled "calibration" with its overrides; never used as a baseline |
| A Playwright image or font change | Only a contract package changes the image; it refreshes every baseline in the same PR |

## 6. Interactions

- **architecture.md:** ARCH-200, ARCH-580 to ARCH-650, ARCH-690, ARCH-930 to ARCH-990, Tables 2.3 (with ruling F2's `sim:smoke` fallback, TEST-510), 3.1b (the units export `setUnitXp`), 3.9, 3.15, 3.16 and 3.17. This document adds sim options, metrics, gates, fixtures, the driver and jobs.
- **Every design document:** section 9 becomes acceptance tests (TEST-270); section 12 watch lists become collectors (TEST-490).
- **technology.md, culture-policies.md, units-combat.md, victory-flow.md:** own the calibrated constants and their tuning ranges (table 3.8).
- **victory-flow.md:** spectator games (VIC-105, TEST-425); `flags.aiFocusPreferred` (TEST-415); table 3.1 defaults for sim setups (TEST-410).
- **cities.md:** CITY-020 (free sites, N24), CITY-610, CITY-770 and CITY-780 (probes, N14). **districts-buildings-wonders.md:** DIST-100 and `DIST_BASE_COST` (probes P3a, P3b), wonder costs (P4).
- **map.md:** MAP-900 (TEST-750), MAP-120 and the 2+2 flag (TEST-720, N25), MAP-250's mainlands A and B (N24, N25), MAP-410 (N25), MAP-580's `EXPANSION_SITES_MIN` (section 12), seat fairness (N16).
- **units-combat.md:** UNIT-020's military classes (N26), UNIT-320's Ocean rule (N25), UNIT-630 (ruling F1's original-capital defence bonus, added if the 2-major domination median is below T150; TEST-530, TEST-695), UNIT-650 and UNIT-740 (`ui-war`, `ui-capture`), UNIT-840, UNIT-850 and UNIT-860's `setUnitXp` export (`ui-war`, TEST-210), `UNIT_UPKEEP_SCALE` (table 3.8, N26).
- **civilizations.md:** CIV-920 preferred focus (TEST-410); win shares (N15).
- **ai.md:** table 3.9, AI-115's forced focus, AI-210's junk guard (N24), `SETTLERS_IN_FLIGHT` (section 12), table 3.21's gates (table 3.13) and operation fields (section 8). **diplomacy.md:** attitude modifiers for `addAttitudeModifier` (TEST-210). **victory-flow.md:** VIC-070's Learn to play preset (PT-5), VIC-290 (`ui-blockers`), space components and `history` (`ui-victory`, `ui-ended`). **ui-ux.md:** table 3.1's screenshot list and UI-990's naming (TEST-850, TEST-860), table 3.19's fixture names and "Relied on" clauses, which the facts of table 3.4 quote (TEST-210; ruling E10: every recipe is this document's), UI-860's button exemptions (TEST-850), table 3.15 and UI-890 (PT-5). **art-audio.md:** ART-700 to ART-730 (the `art-calibration` fixture, its spec and unit test; TEST-250, TEST-850); the sound table (AR-2).

## 7. Player-facing information

None in the shipped game. Developers read the simulation, bench, map and scenario-coverage reports and the playtest reports. Testers use only architecture.md Table 3.15's debug API.

## 8. AI hooks

- **Forced focus:** with `setup.flags.aiFocusPreferred` true, every AI major follows ai.md AI-115's forced-focus clause (TEST-415).
- **Spectator setups:** in a spectator game the AI plays every seat, civilization 0 included, in the AI phase (VIC-105, TEST-425).
- **Readable memory:** `state.ai[civ].focus` and `operation` (`kind`, `stage`, `started`, `units`, `targetCity`) stay current every turn; the sim reads them for N08 to N12, N20 and L2 to L4.
- **Determinism:** equal states give equal `planCivTurn` output (TEST-730).

## 9. Test scenarios

1. **makeState.** Given `makeState(['g.gwgA', ' p.m.~.'])`, when it returns, then width is 3, height 2, `tiles.A` = 2, tile 1 has `feat.woods`, tile 4 has relief `mountain`, tile 5 is `ter.coast`, and the hex distance between tiles 2 and 4 is 1 (axial (2, 0) and (1, 1)). Given `['g.g.', 'p.p.']`, then it throws `MakeStateError: row 1 must start with one space`. Given `['g.g', ' p.p.']`, then it throws `MakeStateError: row 0 has odd length 3`.
2. **withRules.** Given the patch `{ "units.json": { "unit.warrior": { "cost": 40 } } }`, when applied to `testRuleset()`, then the new ruleset's `unit.warrior` costs 400 tenths and `testRuleset()`'s still costs 300. With a cost of 40.05, the ajv check fails (`must be multiple of 0.1`) and it throws `RulesetError`. Given `{ "constants": { "CITY": { "SETTLER_BASE_COST": 70 } } }`, then `data/rules/constants/city.json`'s record keeps its `kind` and has `value` 70.
3. **Statistics.** Given victory turns [150, 162, 170, 171, 190, 210], when summarised, then median 170, Q1 162, Q3 171, IQR 9, and p90 210 (element `ceil(540 / 100) - 1` = 5). Given milestones at 152, 158, 160, 165, 170 and civilizations censored at 161, 165, 172, then KM survival is 0.875, 0.750, 0.625 at T152, T158, T160 and 0.469 at T165 (4 at risk, the major censored at T165 included; removing it first would give 0.417), so the median is 165.
4. **Gate bands.** Given science-focused majors' N12 Ancient length of 46, when evaluated, then WARN; 48 gives FAIL; a Modern length of 21 gives WARN. Given an N02 median of 158, then FAIL. Given a 2-major median victory turn of 118 with `GATE_TWO_MAJOR_ACTIVE` false, then `N02/2M` is WARN and N02, which counts only 3- and 4-major games, is unchanged; once the constant is true, 118 gives `N02/2M` FAIL (TEST-530).
5. **Win share.** Given Korea in 120 four-major and 40 two-major games with 80 wins, when N15 runs, then `E` = 120/4 + 40/2 = 50, the ratio is 1.6, upper p = 3.0 x 10^-7: FAIL. With 70 wins (ratio 1.4): WARN.
6. **Probes.** Given capital production 55 tenths at the turn-1 sample point, when P1 is read, then `roundHalfUp(3000, 55) / 10` = 5.5: PASS. Given a civilization whose capital is founded on turn 2, then P1 is read at turn 2's sample point. Given a Medieval wonder of 415 and capital production 24.0 at unlock, then P4 = `roundHalfUp(41500, 240) / 10` = 17.3. Given a Classical-era civilization on turn 50 whose non-capital cities founded by turn 30 produce 6.0, 8.5 and 7.0, then P3b's production is the median 7.0 (element 1 of [60, 70, 85] tenths) and P3b = `roundHalfUp(7500, 70) / 10` = 10.7: PASS; pricing the district at its Classical cost of 120 would read 17.1 and FAIL.
7. **Tech calibration.** Given science-focused medians `E_0` 44, `E_1` 67, `E_2` 95, when TEST-640 runs, then `E_0` and `E_1` are within ±3 of 42 and 66 and `E_2` misses 89; the measured length is 28, the target 23, and the raw value 190 x 23 / 28 = 156.1 gives `round5` 155, inside the step limit 133 to 247 and the range 150 to 220, so `TECH_COST_MEDIEVAL` becomes 155 (-18.4%).
8. **Policy clamp.** Given N11 = 146 and `POLICY_COST_MULT` 13, when TEST-650 runs, then steps = round(14 / 5) = 3, the raw value 16 is inside the step limit (9.1 to 16.9), the range 6 to 14 clamps it to 14, and the package stops with `NEEDS HUMAN: POLICY_COST_MULT 14 clamped; N11 = 146`.
9. **Space calibration.** Given N09 = 158, N10 = 188, d = 30 and cost 500, when TEST-670 runs, then the raw value 500 x 17 / 30 = 283.3 gives `round25` 275, below the step limit's 350, so the new cost is 350; the range 350 to 700 does not change it, and calibration continues. Given N09 = 173 instead, then 175 - 173 = 2 <= 3 and it stops with `NEEDS HUMAN: SPACE_COMPONENT_COST; N09 = 173, N10 = 188`.
10. **Upkeep.** Given a shortfall share of 3.2% at 100, and 0.6% and 0.9% in the seed-5000 and seed-5120 batches at 50 with no debt disbands, when TEST-630 runs, then N14 is WARN, which passes, in both, and it sets 50. Given 1.4% in either batch at 50, then it stops with `NEEDS HUMAN: solvency fails at UNIT_UPKEEP_SCALE 50`.
11. **Matrix.** Given `sim:nightly`, when game 37 is set up, then it uses row 17 (`mapsize.medium`, `maptype.continents`, 4 majors), seed `"sim-1000-37"`, `cityStateCount` 6, every `players[i].human` false, and shard 6/8. With `--focus preferred`, seats 0 to 3 want culture, domination, science, culture, and `setup.flags.aiFocusPreferred` is true.
12. **Cadence.** Given a major with completion events on T6, on T10 and on every turn from T11 on, and none on T7 to T9, when N17 runs, then its empty streak is 3 and the game counts against N17's second metric.
13. **Golden divergence.** Given a change that alters a combat roll in round 43, when `test:golden` runs, then it prints `ERROR golden 2-small.json: first divergence at round 43` and the summaries for rounds 40 and 50.
14. **New-value order (TEST-685).** Given `UTOPIA_COST` 450 and a median Utopia build of 7 turns, when TEST-660 runs, then the raw value 450 x 11 / 7 = 707.1 gives `round25` 700, the step limit's upper bound 585 brings it to 575 (the largest multiple of 25 at most 585), and the range 350 to 600 keeps it: `UTOPIA_COST` becomes 575 and calibration continues.
15. **Spectator driver (TEST-425).** Given seed `"det-1"`, `mapsize.small`, `maptype.continents`, 2 majors, Prince and every `players[i].human` false, when `playRounds` plays 1 round, then `validateSetup` returns `[]`, civilization 0 has a Settler, a Warrior and a Scout, its commands end with `SetAIMemory` and `EndTurn {force: false}`, `onRound` is called once with `meta.turn` 2, and `meta.phase` is `'ai'` with `activeCiv` 0.
16. **Siege metric.** Given an AI `siege` operation that enters stage `siege` on T80, loses one member killed and one reassigned, and whose owner captures its `targetCity` on T86, when TEST-470 runs, then its siege length is 6 and its units lost 1. A second operation that enters `siege` on T120 and ends on T131 without the capture is excluded from N20 and makes the siege success share 1 of 2.
17. **Land-out (TEST-470, N24).** Given a Continents `3+0` game whose major M has, at T83's sample point, exactly one free site t on its home mainland (unowned flat grassland, 9 passable land tiles within distance 2, 5 tiles from the nearest City Center), when a rival founds a city 3 tiles from t during T84, then at T84's sample point t fails CITY-020 (d) (`CITY_MIN_DISTANCE` 4), no free site remains and M's land-out turn is 84. A tile with 7 passable land tiles within distance 2 never counts (junk guard, `SETTLE_MIN_LAND_R2` 8), and a tile holding a barbarian camp still counts. With `GATE_LAND_OUT_ACTIVE` false, an N24 median of 104 reports WARN; once it is true, 104 is FAIL and 95 is WARN.
18. **Smoke fallback (TEST-510).** Given the fallback in force, games 0 to 3 won on T171, T178, T190 and T204, games 4 to 9 stopped when `meta.turn` reached 101 without a victory, no exception, invariant error or engine error, and the Table 3.16 PR rows holding over all 10 games, when the smoke gate runs, then it passes. Given game 2 still without a victory when `meta.turn` reaches 351, then it fails; given an invariant error in game 7 on T64, then it fails.

## 10. Out of scope

- CI file syntax, runner sizes, caching (infrastructure work package); per-system scenarios (each section 9) and AI decision logic (ai.md).
- Automated Firefox and Safari runs (manual at RC), touch and mobile (ruling D8).
- Mutation testing, coverage gates beyond `COVERAGE_RULES_MIN`, AI-judged screenshots, telemetry.
- Automatic balance search; calibration moves one knob at a time by fixed rules.
- Score-victory metrics (ruling A15), multiplayer.

## 11. Derivation

- **Layers** follow `tech-arch.md` 3.13 and `agent-workflow.md` 3.7 and 3.8, as fixed by architecture.md. Golden hashes follow the Factorio CRC pattern; the 200-game nightly follows Unciv's "200-400 sims is usually a good baseline" (`tech-arch.md` 1.3).
- **Gates.** N02, N03, N09, N10 and N13 take their numbers from rulings A17 and A13. Where A17 says "about" (era lengths) or gives typical build times, the target band is the ruling's number and the fail band adds 2 turns (eras, wonders) or 1 turn (units, districts). Reason: the economy check's profiles end the Ancient era from T43 to T50, its current-era unit times run from 5.8 (Classical) to 9.4 (Industrial), and its 10-seed spread is about ±8 turns; P2 is expected to WARN in the Classical and Industrial eras until AI play differs from the model. Era ends count techs (10 + 6k), as the economy check's era table did. N04 to N08 make decisions 3 and 4 measurable. The 1.5 win-share limit with a p-value is `tech-arch.md` 3.13; 0.72 to 1.32 is civilizations.md's 12 to 22% at a fair share of 16.7%.
- **N12's population** is the science-focused majors because tech calibration (TEST-640) steers only them toward T42/66/89/112/135/158. In the economy check the science-focused civilization ends the Ancient era at T43 and later eras take 21 to 23 turns, while culture- and domination-focused civilizations end it at T49 and T50; an all-majors median would sit in or beyond the WARN band with no knob to move. The Modern era (`E_5 - E_4`, 23 turns in that profile) is a later era under ruling A17 and is gated with the others. Era lengths of every major by focus stay in the report.
- **P3b's cost** is the Ancient specialty district cost because ruling A17's 9 to 12 turns and the economy check's 11.1 turns (median city at T50) were both measured with the Ancient base. In the economy check the science-focused civilization ends the Ancient era at T43 and the others at T49 and T50 (N12's note above), so pricing at the civilization's era on T50 would charge the science-focused civilization the Classical cost, 60% dearer (120 instead of 75) than the others pay, and fail it for a reason unrelated to city production. P3a keeps the civilization's era because its sample turn, the first district tech, falls in the Ancient era.
- **Land-out (N24)** answers `player-feedback.md` 3.1 P2 ("land contested until about 40% of the game"), which 3.3 maps to free land running out at T70 to 80 in a 200-turn game. The report marks that row as a mapping, not a measurement, so the target adds 10 turns above it and the gate only warns until the first calibration (`GATE_LAND_OUT_ACTIVE`). A free site uses the perspective-free part of ai.md AI-210 (founding legality and the junk guard) so that every major's value is measured the same way.
- **Navigation and mainland B (N25).** 3.3 opens sea exploration at about T80. Here Ocean opens only with `tech.navigation` (map.md MAP-410, units-combat.md UNIT-320), a Renaissance tech, so the first discovery should fall between the science-focused Medieval and Renaissance ends of `TECH_CALIB_TARGETS` (T89 and T112); the mainland-B share checks that the opened sea is used (MAP-650 puts half the city-states there for the Renaissance landings).
- **Military units (N26).** 3.3 gives 14 to 16 military units per civilization for a 200-turn game, and units-combat.md section 12 watches about 25 Modern units per AI. units-combat.md section 10 rules out a hard cap, so N26 only warns.
- **"X-focused" at the event's turn** gives every milestone one well-defined population when AIs change focus at ai.md's reviews; `--focus preferred` runs keep it fixed.
- **2-major games** keep the A17 targets (ruling F1) but on rows of their own, WARN until the first calibration (`GATE_TWO_MAJOR_ACTIVE`), because the economy check's domination model gives T90 against one rival and T108 against two: pooled with 3- and 4-major games they would pull N02 to N05 early, and no real game has measured them yet. The check's Gaps section names original-capital defence, not economy costs, as the lever; ruling F1 places it in UNIT-630 as a named-constant bonus for an original capital still held by its founder, added only if the 2-major domination median is below T150.
- **The smoke fallback** (ruling F2) keeps 4 full games, so every PR still sees victories and late-game AI cost, and the 6 games to T100 keep 10 seeds of early-game coverage, where most rules first run.
- **Kaplan-Meier** is used because the first victory ends the game and censors slower civilizations. A plain median of completed milestones would bias tree and policy turns early. Counting same-turn censorings as at risk is the standard convention.
- **Calibration** reuses the economy check's method (`calibrate.py`: damped multiplicative per-era corrections toward T42/66/89/112/135/158; bisection on A). The order follows dependency: treasury affects every AI decision, tech pace shifts policy timing, and space time follows tree completion. The 30% step limit and two-seed convergence keep ±5-turn noise from causing oscillation. Rounding before the step limit, then limiting on the same grid, keeps a step from exceeding the limit through rounding (675 x 1.3 = 877.5 would round to 880; limiting on the grid gives 875). The space step scales the winners' own tree-to-win time, because winners finish the tree earlier than the median science-focused major and the difference of the two medians can be 0 or negative.
- **Spectator setups** put every seat on the same difficulty row, so N16 measures the map, and they use the engine path of a real game (VIC-105). `aiFocusPreferred` gives every calibration game a science, a culture and a domination major. Bench states keep a human seat because the browser performance spec ends human turns.
- **Fixture recipes** are code because ui-ux.md table 3.19's states need wars, deals, research progress and attitudes that autoplay alone does not produce; checking each clause as a fact keeps the screenshots honest.
- **AI scenarios** cover the most repeated tactical complaints (`ai.md` research 2) and rulings B11 and C. The landing thresholds are design values that make overseas AIs a threat (`mapgen.md` 2: "AIs on another continent can't do anything").
- **Checkpoints** follow `agent-workflow.md` 3.10, with numeric pass criteria. "Never 3 empty turns" comes from `player-feedback.md` 3.3; 1.5 to 2 h is decision 4. PT-5 answers 3.1 P3 ("the lowest must give early wins", Meier; Johnson): TEST-550's Chieftain batch has no human seat and no lessons, so only a new tester on the Learn to play preset checks that a first game can be won and that the lessons fire.

## 12. Tuning notes

- **Watch:** `sim:smoke` wall time (10 full games, about 1,800 rounds, in 3 minutes on 4 cores needs an average round near 400 ms per core; TEST-510's fallback plays about 1,320 rounds, 600 of them in the 6 games stopped at T100); nightly shard time; `test:property` time on pull requests (above 30 s, lower `PROP_RUNS_STATE` to 10); gates sitting in WARN for 5 or more nights; the N/A share; flaky Playwright marks; the share of seeds a fixture recipe or the bench needs.
- **Move first:** to cut smoke time, raise runner parallelism before cutting games; the only approved cut is TEST-510's fallback, switched on by a contract package. For WARN/PASS flapping, raise the nightly to 400 games and 16 shards before widening bands. If calibration oscillates, lower `CALIB_MAX_STEP_PCT` to 20.
- **Land and clutter:** if N24 lands late, raise ai.md's `SETTLERS_IN_FLIGHT` (`SETTLERS_IN_FLIGHT_LARGE` on Large) first; if early, raise map.md's `EXPANSION_SITES_MIN` (more guaranteed sites per major, MAP-580) first, then lower `SETTLERS_IN_FLIGHT_LARGE` (`SETTLERS_IN_FLIGHT` is already at its floor of 1). If N25's mainland-B share stays below 50%, report it against ai.md's settling and naval landing rules rather than moving tech costs. If N26 warns while `UNIT_UPKEEP_SCALE` is 50, the planner reviews TEST-630's choice first; N26 never changes the scale by itself, because TEST-630 alone sets it.
- **2-major domination:** the 2-major rows draw on 30 of the nightly's 200 games (table 3.5), so `N03/2M`'s domination row is N/A (WARN) on any night with fewer than `GATE_MIN_SAMPLE` 2-major domination wins. While it is N/A, the planner reads ruling F1's median from the report's victories by type and matrix row (TEST-450) before asking units-combat.md for the UNIT-630 bonus. Early 2-major domination also shows as `N02/2M` and `N05/2M` failing, which TEST-695 refers to the same lever.
- **After PT-4:** if the human games end more than 10 turns from the nightly medians, compare human and AI pace before calibrating against the simulation alone. The economy check notes that its AI was a settler pump and did no chopping.
- **Do not move:** the A17 and A13 bands of N02, N03, N09 and N10 (a planner decision); `FC_SEED`, `RNG_WARMUP` and the golden seeds (each change rewrites every golden).
