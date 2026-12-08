# WP-010: Define tiles and map generation inputs

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-009](WP-009-specify-round-order-and-simulation-interfaces.md) |
| Unblocks | [WP-011](WP-011-generate-playable-land-and-climate.md) |
| Human checkpoint | PT-1 |
| Owned rules | `MAP-010..MAP-150`, `TILE-010..TILE-140` |

## Scope and deliverables

Validate each size and map type, tile access and fresh-water/coast classification from concrete map fixtures.

- **Owns in the game repo:** `src/rules/map/**/!(slice|commands|events).ts`, `src/rules/mapgen/**/!(slice|commands|events).ts`, `src/rules/tiles/**/!(slice|commands|events).ts`, `tests/unit/rules/map/**/!(slice|commands|events).test.ts`, `tests/unit/rules/mapgen/**/!(slice|commands|events).test.ts`, `tests/unit/rules/tiles/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-010-define-tiles-and-map-generation-inputs.test.ts`, `docs/progress/log/WP-010.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/map.md](../design/map.md), [docs/design/tiles-improvements.md](../design/tiles-improvements.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Conventions and definitions

Canonical input: [map.md](../design/map.md#21-conventions-and-definitions).

- **MAP-010** Coordinates, directions, neighbours, distance, rings, `TileIndex` and the absence of wrap follow ARCH-260 exactly; this document never restates them. Tiles outside the map do not exist; a rule that counts tiles counts only existing tiles.
- **MAP-020** Terms used in this document and exported as selectors by `rules/map` (ARCH Table 3.1b row 10):
- **MAP-030** `mapgen` writes every `Tile` field of `map.tiles`, `map.rivers` and `map.starts` (ARCH Table 3.6). After `createGame`, `terrain`, `relief`, `rivers`, `naturalWonder`, `landmass` and `waterBody` never change; `feature` and `resource` change only through tiles-improvements.md (feature removal and harvesting, TILE-700 and TILE-760), cities.md (founding, which calls TILE-780's `clearTileForSite`) and districts-buildings-wonders.md (district and wonder placement, which calls `clearTileForSite`); every other field belongs to the systems ARCH names.
- **MAP-040** Exports. Each module below sits at its ARCH Table 3.1b order and imports values only from earlier systems (ARCH-100); it reads other systems' slices only through their types.

### 2.2 Sizes, types, layouts and the generator contract

Canonical input: [map.md](../design/map.md#22-sizes-types-layouts-and-the-generator-contract).

- **MAP-100** The three map sizes and two map types are the rows of tables 3.1 and 3.2. A game's size fixes width, height, the allowed number of major civilizations, the default and maximum city-state counts and the start distance `D` (`START_MIN_DISTANCE` per size).
- **MAP-110** `createGame` refuses a setup (error `ERR_MAPGEN_SETUP`, naming the field) when the number of majors is outside the size's `civsMin` to `civsMax`, when `cityStateCount` is outside 0 to `cityStatesMax`, or when `mapType` is not `maptype.continents` or `maptype.pangaea`. A "Random" map type or civilization offered by the setup screen (victory-flow.md) is resolved with the `setup` stream before generation; `mapgen` always receives concrete types. The default `cityStateCount` is ruling B7's: 3, 5, 6 for 2, 3, 4 majors.
- **MAP-120** Layouts. On Pangaea every major starts on the single mainland. On Continents the layout depends on the number of majors (ruling B8): 2 majors `2+0`, 3 majors `3+0`, 4 majors `4+0`, except that 4 majors use `2+2` when `setup.flags.continentsTwoPlusTwo` is true. `k+0` puts all majors on mainland A and leaves mainland B unclaimed; `2+2` puts two start tiles on each mainland, and MAP-600 decides which majors take them. Layout parameters are table 3.3. The flag defaults to false. The planner makes it default to true only after gate G19 (ai.md AI-990) has passed two consecutive weekly runs (testing-balance.md TEST-720; rulings B8 and B11).
- **MAP-130** Generator contract: `generateMap(setup, majors: { civ: CivId; civType: CivTypeId }[], rules) => MapGenResult` with `MapGenResult = { map: MapState; cityStateSites: TileIndex[]; naturalWonders: Record<NaturalWonderId, TileIndex[]>; villages: TileIndex[]; log: MapGenLog }`. `map.starts[civ]` is the start tile of each major; `createGame` founds no city there (the first Settler stands on it). The j-th selected city-state (0-based; city-states.md owns the selection, CS-070) is founded on `cityStateSites[j]`. WORLD's `init` copies `naturalWonders` and `villages` into the world slice. `MapGenLog = { landAttempts, landMaps, placementAttempts, fallback: boolean, failedChecks: string[], relaxedStartDistance: number | null, nwSpacingRelaxed: number, shortfalls: Record<ContentId, number> }`, where `landAttempts` counts every land attempt made (MAP-260), `landMaps` counts the land maps that placements ran on (MAP-890), and `placementAttempts` counts every placement generated across all land maps, fallback placements included (MAP-890). It holds no time: rules code reads no clock (ruling D2, ARCH-580), and `tools/mapcheck.ts` measures `generateMap` with `performance.now()` outside rules code (MAP-900). It is not stored in `GameState`; the debug API exposes it as `__game.mapLog` and the batch test reads it.
- **MAP-140** Determinism: generation reads only its inputs and draws randomness only from `rngFor(seed, 'map', key, attempt)` (ARCH Table 3.12) with the keys of table 3.14; it uses no floating point and no clock. Noise is the integer `fbm` of MAP-145, sampled at `x = 8·col + 4·(row & 1)`, `y = 7·row` (one column is 8 units, one row 7 units, which approximates the hex aspect ratio within 1%), with the octaves and wavelength of table 3.4; a wavelength in tiles is passed as `wl = 8 × tiles` units. The four seed words of a field are the first four `nextU32` draws of `rngFor(seed, 'map', 'noise:' + field, a)`. A field is computed only for the tiles of its table 3.4 "Normalised over" column and is normalised over exactly those tiles to permille: `pm = trunc(1000 × (v − vmin) / (vmax − vmin))`, with `vmin` and `vmax` taken over those tiles, or 0 everywhere when `vmax = vmin`; other tiles have no value for that field and no rule reads one. Same setup, same map: `hashState` of the created game is identical across runs and engines.
- **MAP-145** Noise function. `src/core/noise.ts` (the integer value noise of ARCH-610) implements exactly this. All operations marked 32-bit use JavaScript's 32-bit integer semantics (`^`, `>>>`, `Math.imul`), and a result marked unsigned is taken `>>> 0`; every other operation is exact integer arithmetic below 2^53.
- **MAP-150** Pipeline. Stages 1 to 6 make a **land map** (attempt index `a`); stages 7 to 13 make a **placement** on it (attempt index `p = 100·a + b`):

### 2.1 Tiles, terrain, features and rivers

Canonical input: [tiles-improvements.md](../design/tiles-improvements.md#21-tiles-terrain-features-and-rivers).

- **TILE-010** Every tile has exactly one terrain (`Tile.terrain`, architecture.md 3.6): a base land terrain (`ter.grassland`, `ter.plains`, `ter.desert`, `ter.tundra`, `ter.snow`) or a water terrain (`ter.coast`, `ter.ocean`, `ter.lake`). A land tile also has a relief (`Tile.relief`): `flat`, `hills` (the content item `ter.hills`) or `mountain` (`ter.mountain`). Water tiles always have relief `flat`.
- **TILE-020** A tile has at most one feature (`Tile.feature`). A feature may exist only on the terrain, relief and feature combinations of table 3.2 ("Valid on"); map.md generates only those, and the content check of section 9 test 1 enforces it on every generated map.
- **TILE-030** Rivers lie on tile edges (`Tile.rivers`, a 6-bit mask, bit d = river on the edge toward direction d, mirrored on the neighbour). `riverBetween(a, b)` is true when tiles a and b are adjacent and the edge between them carries a river. `hasRiver(t)` is true when any of the six edges of t carries a river. Rivers are placed by map.md.
- **TILE-040** These tiles are impassable to every unit: relief `mountain`, feature `feat.ice`, and every tile of a natural wonder that world.md marks impassable (`nw.mount_kilimanjaro`, `nw.torres_del_paine`, `nw.matterhorn`, `nw.cerro_de_potosi`, `nw.uluru`). Which units may enter water, foreign territory or tiles holding other units is units-combat.md's.
- **TILE-050** A tile is **workable** (may be worked by a city's citizen, cities.md) when it is a land tile with relief `flat` or `hills` and no impassable natural wonder, or a water tile without `feat.ice`; and it holds no City Center, district or wonder (districts-buildings-wonders.md). Mountains and ice are never workable.
- **TILE-060** Natural wonder tiles never hold an improvement, a road or a district. Their own yields and the effects they give to adjacent tiles are world.md's; this document applies them through effects (TILE-200).

### 2.2 Fresh water and coast

Canonical input: [tiles-improvements.md](../design/tiles-improvements.md#22-fresh-water-and-coast).

- **TILE-100** A land tile has **fresh water** when at least one of these holds: `hasRiver(t)`; a neighbour is a `ter.lake` tile (this includes `nw.crater_lake`); a neighbour has `feat.oasis`. Nothing else gives fresh water: mountains, coast and ocean do not. Selector: `hasFreshWater(state, tile)`.
- **TILE-110** A land tile is **coastal** when at least one neighbour is a `ter.coast` or `ter.ocean` tile. A lake neighbour does not make a tile coastal (it gives fresh water instead). Selector: `isCoastal(state, tile)`. This is the predicate used by the Sailing eureka (TECH table 3.5, `found_coastal_city`), coastal housing (cities.md) and coastal unit production (units-combat.md).
- **TILE-120** **Shallow water** is `ter.coast` or `ter.lake`. Every water tile adjacent to a land tile is shallow water (map.md, coast = water next to land); `ter.ocean` is never adjacent to land. A lake is a water body of at most 9 tiles (map.md); its tiles are `ter.lake`.
- **TILE-130** Fresh water, rivers and coast give no tile yield (TILE-260). They are read by housing (cities.md), Aqueduct and Harbor placement and Commercial Hub adjacency (districts-buildings-wonders.md), wonder placement (districts-buildings-wonders.md) and movement (TILE-300).
- **TILE-140** The predicates of TILE-030, TILE-100 and TILE-110 are selectors of `rules/map` (architecture Table 3.1b: rivers and adjacency helpers), so that every later system can import them: `riverBetween(state, a, b)`, `hasRiver(state, tile)`, `hasFreshWater(state, tile)`, `isCoastal(state, tile)`, `isShallowWater(state, tile)`, `isPassable(state, tile)`, `isWorkable(state, tile)`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-010-AC1 — Package outcome.** Validate each size and map type, tile access and fresh-water/coast classification from concrete map fixtures.
2. **WP-010-AC2 — `MAP-010`, `MAP-020`, `MAP-030`, `MAP-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-010-AC3 — `MAP-100`, `MAP-110`, `MAP-120`, `MAP-130`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Setup limits (MAP-110). Given `mapsize.large` with 2 majors, `createGame` fails with `ERR_MAPGEN_SETUP` naming the number of majors; given `mapsize.medium` with `cityStateCount` 8, it fails naming the city-state count; given Medium with 7, it succeeds.
4. **WP-010-AC4 — `MAP-140`, `MAP-145`, `MAP-150`, `TILE-010`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Determinism (MAP-140). Given seed `"map-t16"`, Medium, Pangaea, 3 majors, default options, when `createGame` runs twice (and once in a Web Worker in the e2e job), then the three state hashes are equal.
5. **WP-010-AC5 — `TILE-020`, `TILE-030`, `TILE-040`, `TILE-050`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-010-AC6 — `TILE-060`, `TILE-100`, `TILE-110`, `TILE-120`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
7. **WP-010-AC7 — `TILE-130`, `TILE-140`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-010` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-010.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
