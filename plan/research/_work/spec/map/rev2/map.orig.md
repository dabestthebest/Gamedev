# Map generation, start placement and visibility (MAP)

How a map is made from a seed (sizes, types, land, relief, climate, water, rivers, features, resources), where the major civilizations, city-states, natural wonders and tribal villages are placed, how starts are made fair and checked automatically, where barbarian camps may appear, and what each civilization can see. Content IDs come from `content-registry.md`; code names (state fields, events, systems `mapgen`, `map` and `visibility`) come from `architecture.md` (ARCH).

## 1. Purpose and player experience

The map is the first thing the player judges, and the franchise's best-documented complaints are about it:

- **"Restart simulator."** 58% of 113 CivFanatics poll voters call themselves restart abusers; "about one in ten [starts] is playable" (Steam). The top triggers are desert or tundra around the capital, no fresh water, a peninsula tip, a neighbour too close and too little land (mapgen.md 2). Answer: hard start filters (MAP-530), yield floors and score balancing (MAP-820 to MAP-840), strategic and luxury guarantees (MAP-730, MAP-740), even land shares and at least 5 more city sites per major (MAP-570, MAP-580), all enforced by an automated acceptance test on every generated map (MAP-880).
- **"The game just crams everyone together."** Starts are at least 12 tiles apart on Small maps and 11 on Medium and Large (canonical ruling section C), so capitals are outside each other's loyalty range (ruling B2).
- **"AIs on another continent can't do anything"** and island maps are "a lot easier" because the AI is weak at sea. Answer: every major shares its landmass with at least one rival (ruling B8 layouts); the 2+2 Continents layout is behind a flag until the AI landing test passes.
- **A strong natural wonder next to a start "decides games"** (Paititi, Matterhorn). Answer: wonders are at least 6 tiles from every start and placed as evenly between the two nearest majors as the map allows (MAP-680).
- **Exploration is the best-loved phase** (fog, huts and discovery rated "Highest" in player-feedback.md; Ozymandias criticised for having no fog). Answer: real fog of war with line of sight and terrain heights (MAP-930), an unclaimed second continent with city-states and villages on most Continents maps, one village near every start (MAP-860).
- **Fairness without sameness.** "The weird starts are the fun ones!" Answer: the Standard start-quality option skips balancing; Balanced (default) floors the bad starts rather than making every start identical.
- **Opaque numbers.** The seed is always shown, the map layout is named, every site value and sight radius has a `Breakdown` (section 7).

## 2. Rules

Notation: `roundHalfUp(a, b)`, `isqrt` and `idiv` are ARCH-220 helpers; `trunc(a / b)` is integer division toward zero. Shares written in permille are integers (`400` = 40.0%). "Distance" is hex distance (ARCH-260); "path distance" is the number of steps between neighbouring passable land tiles, ignoring movement costs, rivers and units. Ring d of tile t is the set of tiles at distance exactly d; "rings 1 to 3" is distances 1 to 3.

### 2.1 Conventions and definitions

- **MAP-010** Coordinates, directions, neighbours, distance, rings, `TileIndex` and the absence of wrap follow ARCH-260 exactly; this document never restates them. Tiles outside the map do not exist; a rule that counts tiles counts only existing tiles.
- **MAP-020** Terms used in this document and exported as selectors by `rules/map` (ARCH Table 3.1b row 10):

| Term | Definition |
|---|---|
| Land tile | `terrain` is grassland, plains, desert, tundra or snow (any relief) |
| Water tile | `terrain` is `ter.coast`, `ter.ocean` or `ter.lake` |
| Impassable tile | relief `mountain`, or a natural wonder whose WORLD definition is impassable, or feature `feat.ice` |
| Passable land tile | land tile that is not impassable |
| Coastal tile | land tile adjacent to at least one `ter.coast` or `ter.ocean` tile (a lake does not count; TECH `found_coastal_city` uses this) |
| Fresh water | land tile with at least one river edge, or adjacent to a `ter.lake` tile, or adjacent to a tile with `feat.oasis` (`hasFreshWater`; cities.md housing reads it) |
| River tile | land tile with at least one river edge (`Tile.rivers != 0`) |
| Landmass | maximal set of land tiles connected through neighbours; `Tile.landmass` is its id (MAP-270) |
| Mainland | the landmass a layout assigns majors to (MAP-120); one on Pangaea, two on Continents (A and B) |
| Island | any landmass that is not a mainland |
| Share of a start | the passable land tiles whose path distance to that start is smaller than to every other start (ties go to the start earlier in CivId order, or in the combination's tile order before assignment) |

- **MAP-030** `mapgen` writes every `Tile` field of `map.tiles`, `map.rivers` and `map.starts` (ARCH Table 3.6). After `createGame`, `terrain`, `relief`, `rivers`, `naturalWonder`, `landmass` and `waterBody` never change; `feature` and `resource` change only through tiles-improvements.md (chopping, harvesting); every other field belongs to the systems ARCH names.
- **MAP-040** `rules/map` exports, for every system and the AI: `isLand`, `isWater`, `isImpassable`, `isPassableLand`, `isCoastal`, `hasFreshWater`, `riverEdges(tile)`, `hasRiverBetween(a, b)`, `pathDistances(state, sources, maxSteps)`, `landmassSize(state, id)`, `isLegalCampSite(state, ctx, tile)` (MAP-870) and `siteValue(state, ctx, civ, tile)` (MAP-540). `rules/visibility` exports `isVisible(ctx, civ, tile)`, `isExplored(state, civ, tile)`, `seenTile(state, civ, tile)`, `visibleTiles(ctx, civ)`, `refreshCiv(state, ctx, civ)` and `revealTiles(state, ctx, civ, tiles)` (MAP-930 to MAP-990).

### 2.2 Sizes, types, layouts and the generator contract

- **MAP-100** The three map sizes and two map types are the rows of tables 3.1 and 3.2. A game's size fixes width, height, the allowed number of major civilizations, the default and maximum city-state counts and the start distance `D` (`START_MIN_DISTANCE` per size).
- **MAP-110** `createGame` refuses a setup (error `ERR_MAPGEN_SETUP`, naming the field) when the number of majors is outside the size's `civsMin` to `civsMax`, when `cityStateCount` is outside 0 to `cityStatesMax`, or when `mapType` is not `maptype.continents` or `maptype.pangaea`. A "Random" map type or civilization offered by the setup screen (victory-flow.md) is resolved with the `setup` stream before generation; `mapgen` always receives concrete types. The default `cityStateCount` is ruling B7's: 3, 5, 6 for 2, 3, 4 majors.
- **MAP-120** Layouts. On Pangaea every major starts on the single mainland. On Continents the layout depends on the number of majors (ruling B8): 2 majors `2+0`, 3 majors `3+0`, 4 majors `4+0`, except that 4 majors use `2+2` when `setup.flags.continentsTwoPlusTwo` is true. `k+0` puts all majors on mainland A and leaves mainland B unclaimed; `2+2` puts two start tiles on each mainland, and MAP-600 decides which majors take them. Layout parameters are table 3.3. The flag defaults to false and is switched on only by the work package whose headless AI landing test passes (ruling B11, ai.md).
- **MAP-130** Generator contract: `generateMap(setup, majors: { civ: CivId; civType: CivTypeId }[], rules) => MapGenResult` with `MapGenResult = { map: MapState; cityStateSites: TileIndex[]; naturalWonders: Record<NaturalWonderId, TileIndex[]>; villages: TileIndex[]; log: MapGenLog }`. `map.starts[civ]` is the start tile of each major; `createGame` founds no city there (the first Settler stands on it). The k-th selected city-state (city-states.md owns the selection) is founded on `cityStateSites[k]`. WORLD's `init` copies `naturalWonders` and `villages` into the world slice. `MapGenLog = { landAttempts, placementAttempts, fallback: boolean, failedChecks: string[], relaxedStartDistance: number | null, nwSpacingRelaxed: number, csSpacingRelaxed: boolean, shortfalls: Record<ContentId, number>, ms: number }`; it is not stored in `GameState`; the debug API exposes it as `__game.mapLog` and the batch test reads it.
- **MAP-140** Determinism: generation reads only its inputs and draws randomness only from `rngFor(seed, 'map', key, attempt)` (ARCH Table 3.12) with the keys of table 3.14; it uses no floating point. Noise comes from ARCH's integer `fbm` in `src/core/noise.ts` with persistence 1/2 and lacunarity 2, sampled at `x = 8·col + 4·(row & 1)`, `y = 7·row` (one column is 8 units, one row 7 units, which approximates the hex aspect ratio within 1%); wavelengths are in tiles and are passed as `8 × tiles` units; the four seed words of a field are the first four `nextU32` draws of `rngFor(seed, 'map', 'noise:' + field, attempt)`. Every noise field is normalised over the tiles it is computed for to permille: `pm = trunc(1000 × (v − vmin) / (vmax − vmin))`, or 0 everywhere when `vmax = vmin`. Same setup, same map: `hashState` of the created game is identical across runs and engines.
- **MAP-150** Pipeline. Stages 1 to 6 make a **land map** (attempt index `a`); stages 7 to 13 make a **placement** on it (attempt index `p = 100·a + b`):

| # | Stage | Rules | Key(s) |
|---|---|---|---|
| 1 | Land mask, cleanup, small lakes, landmass check | MAP-200 to MAP-260 | `land` |
| 2 | Relief and passes | MAP-300, MAP-310 | `relief` |
| 3 | Climate and base terrain | MAP-340, MAP-350 | `climate` |
| 4 | Extra lakes, coast and ocean, landmass and water-body ids | MAP-400, MAP-410, MAP-270 | `lakes` |
| 5 | Rivers and floodplains | MAP-420 to MAP-470 | `rivers` |
| 6 | Ice, rainforest, marsh, woods, oasis | MAP-480 to MAP-500 | `features` |
| 7 | Start positions and assignment | MAP-530 to MAP-610 | `starts`, `assign` |
| 8 | City-state sites | MAP-630 to MAP-650 | `citystates` |
| 9 | Natural wonders | MAP-670 to MAP-690 | `wonders` |
| 10 | Resources | MAP-700 to MAP-790 | `resources` |
| 11 | Normalisation | MAP-800 to MAP-850 | none (no randomness) |
| 12 | Tribal villages | MAP-860 | `villages` |
| 13 | Acceptance | MAP-880, MAP-890 | none |

### 2.3 Land mask

- **MAP-200** Border water: tiles with `row < P` or `row >= H − P` where `P = idiv(H, POLAR_ROW_DIVISOR)`, and tiles with `col < EDGE_WATER_COLUMNS` or `col >= W − EDGE_WATER_COLUMNS`, are forced water. On Continents, the band `|col − sc| <= SPLIT_BAND_HALF_WIDTH` is also forced water, where `sc = roundHalfUp(W × split, 1000)` and `split` is the layout's permille (table 3.3).
- **MAP-210** Shape coordinates in permille: `fx = trunc(1000 × (2·col + (row & 1) + 1) / (2W))`, `fy = trunc(1000 × (2·row + 1) / (2H))`. The ellipse distance to centre `(cx, cy)` with radii `(rx, ry)` is `dE = isqrt(dx² + dy²)` with `dx = trunc(1000 × (fx − cx) / rx)` and `dy = trunc(1000 × (fy − cy) / ry)`; `shape = max(0, 1000 − dE)`.
- **MAP-220** Pangaea elevation: `e = 3 × nLand + shape` with the single ellipse `cx = 500, cy = 500, rx = PANGAEA_RX, ry = SHAPE_RY`. Continents elevation: `e = nLand + shape`, where a tile with `col < sc` uses ellipse A (`cx = trunc(500 × sc / W)`, `rx = trunc(500 × (sc − 4) / W)`) and a tile with `col > sc` uses ellipse B (`cx = trunc(500 × (W + sc + 1) / W)`, `rx = trunc(500 × (W − sc − 5) / W)`), both with `cy = 500, ry = SHAPE_RY`. `nLand` is the `land` noise field (table 3.4).
- **MAP-230** Land cut: the land target is `L0 = roundHalfUp(W × H × LAND_SHARE, 1000)` (table 3.2). On Pangaea the `L0` non-forced tiles with the highest `e` become land. On Continents, side A (non-forced tiles with `col < sc`) gets `LA = roundHalfUp(L0 × shareA, 1000)` land tiles and side B (`col > sc`) gets `L0 − LA`, each the highest-`e` tiles of its side. Ties in `e` go to the lower `TileIndex`. Every other tile is water.
- **MAP-240** Cleanup: every landmass of at most `TINY_ISLAND_MAX` tiles becomes water. Then every connected water region (neighbour-connected water tiles) of at most `LAKE_MAX_TILES` tiles becomes `ter.lake`.
- **MAP-250** Landmass acceptance, with `L` the land count after cleanup:
  - Pangaea: the largest landmass holds at least `PANGAEA_MAINLAND_MIN` of `L`; it is the mainland.
  - Continents: mainland A is the largest landmass on side A and holds at least `CONTINENT_A_MAINLAND_MIN` of side A's land; mainland B is the largest on side B and holds at least `CONTINENT_B_MAINLAND_MIN` of side B's land (`CONTINENT_A_MAINLAND_MIN` for both in `2+2`).
  - Every island has at most `ISLAND_MAX_TILES` land tiles, and all islands together hold at most `ISLANDS_TOTAL_MAX` of `L`.
- **MAP-260** A land attempt that fails MAP-250 is discarded and stage 1 reruns with `a + 1`, up to `LAND_ATTEMPTS_MAX` attempts in total (MAP-890).
- **MAP-270** At the end of stage 4, landmasses are numbered 1, 2, ... by size descending, ties by their lowest `TileIndex`; `Tile.landmass` is 0 for water. Water regions are numbered the same way into `Tile.waterBody` (0 for land). Mainland ids are recorded for the later stages. Natural wonder placement changes no id except Crater Lake (MAP-690).

### 2.4 Relief

- **MAP-300** `ridge = 1000 − |2 × nRelief − 1000|` (the `relief` noise field). Land tiles are ranked by `ridge` descending, ties by lower `TileIndex`: the first `roundHalfUp(L × MOUNTAIN_SHARE, 1000)` get relief `mountain`, the next `roundHalfUp(L × HILLS_SHARE, 1000)` get `hills`, the rest `flat`. Mountain chains follow the ridges.
- **MAP-310** Passes: for each landmass in ascending id, while its passable land tiles form more than one connected component: among the components other than the largest (most tiles, ties by lowest `TileIndex`), take the one holding the lowest `TileIndex`; search breadth-first from all its tiles through mountain tiles of the same landmass (neighbours in direction order 0 to 5, first in first out) until a tile of the largest component is reached; every mountain on that path becomes `hills`. Afterwards every landmass's passable tiles are connected.

### 2.5 Climate and base terrain

- **MAP-340** Latitude in permille: `lat(row) = trunc(1000 × |2·row − (H − 1)| / (H − 1))` (0 at the equator, 1000 at the top and bottom rows). Perturbed latitude: `latP = lat + trunc(2 × LAT_JITTER × nTemp / 1000) − LAT_JITTER`.
- **MAP-350** Base terrain of every land tile (mountains and hills included), with exact counts taken from `L` (table 3.5):
  1. Rank land tiles by `latP` descending (ties lower `TileIndex`): the first `n(SNOW_SHARE)` become snow, the next `n(TUNDRA_SHARE)` tundra, where `n(s) = roundHalfUp(L × s, 1000)`.
  2. Of the rest, tiles with `DESERT_LAT_MIN <= latP <= DESERT_LAT_MAX` are ranked by `1000 − nMoist` descending (driest first); the first `n(DESERT_SHARE)` (or all of them if fewer) become desert.
  3. Of the rest, rank by `nPlains` descending; the first `n(PLAINS_SHARE)` become plains.
  4. All remaining land tiles become grassland.

### 2.6 Lakes, coast and rivers

- **MAP-400** Extra lakes: `idiv(L, LAND_PER_EXTRA_LAKE)` lakes. For each, draw a seed tile uniformly from the flat land tiles at distance at least 2 from every water tile and at least 3 from every lake tile (list sorted by `TileIndex`), draw a size `rng.int(1, EXTRA_LAKE_MAX_TILES)`, and add tiles one at a time: the next tile is the lowest-index flat land neighbour of the lake that is at distance at least 2 from every non-lake water tile. Lake tiles get `ter.lake`, relief flat, no feature. A lake whose tiles would split the passable tiles of its landmass is undone and not retried. No seed tile: stop.
- **MAP-410** Every non-lake water tile adjacent to a land tile is `ter.coast`; every other non-lake water tile is `ter.ocean`. On Continents the central three columns of the split band are therefore always ocean, so no coast path joins A and B (coast-only ships and embarked units cross only after `tech.navigation`).
- **MAP-420** River geometry. Rivers lie on edges between two land tiles. Corner `K(t, d)` of tile `t` is the corner between its edges toward `Dir d` and `Dir (d + 1) mod 6`; it is shared by `t`, `n_d = nb(t, d)` and `n_{d+1} = nb(t, d + 1)` (it is also `K(n_d, d + 2)` and `K(n_{d+1}, d + 4)`). The three edges at `K(t, d)` are `(t, d)`, `(t, d + 1)` and `(n_d, d + 2)`; edge `(t, d)` joins corners `K(t, d − 1)` and `K(t, d)`. A corner is identified by the set of its tiles; a corner that touches a missing (off-map) tile or a water tile is a **water corner**.
- **MAP-430** River elevation: `elev(t) = landPm(t) + RIVER_HILL_ELEV × [hills] + RIVER_MOUNTAIN_ELEV × [mountain]`, where `landPm` is `e` (MAP-220) normalised to permille over land tiles; corner elevation is the sum of `elev` over its three tiles. `dW(corner)` is the smallest distance from any of its tiles to a water tile. Sources are land tiles with relief hills or mountain at distance at least `RIVER_SOURCE_WATER_DIST` from every water tile and at least `RIVER_SOURCE_RIVER_DIST` from every river tile, shuffled with the `rivers` stream (list sorted by `TileIndex` first); a tile stops being a source once it fails these conditions.
- **MAP-440** River walk from source `s`: the start corner is the corner of `s` with the highest corner elevation (ties lowest `d`). At each corner the candidate edges are the edges at that corner, except the edge just used; an edge is valid when both its tiles are land, it carries no river yet and this river has not used it. Among valid candidates choose the one whose far corner has the lowest elevation; ties the lower `dW`; ties the lower canonical edge key (lower `TileIndex` of its two tiles, then the direction from that tile). Take the edge and move to its far corner. The walk ends with a **mouth** when the new corner is a water corner, with a **join** when the new corner touches an edge of an earlier river, with a **dead end** when no candidate is valid, or when the river has `RIVER_MAX_EDGES` edges.
- **MAP-450** A river is kept when it ended with a mouth or a join and has at least `RIVER_MIN_EDGES` edges; otherwise it is discarded and its edges are not written. Sources are tried in order until the river tiles reach `roundHalfUp(L × RIVER_TILE_SHARE, 1000)` or the sources run out.
- **MAP-460** A kept river sets bit `d` of `Tile.rivers` on `t` and bit `(d + 3) mod 6` on `nb(t, d)` for each edge `(t, d)`, and appends `RiverPath { id, edges }` to `map.rivers` (ids 1, 2, ... in creation order; edges source to mouth, each as `[lower TileIndex, direction from it]`).
- **MAP-470** Every flat desert tile with at least one river edge and no feature gets `feat.floodplains`.

### 2.7 Features

- **MAP-480** Ice: every `ter.ocean` tile in row 0 or row `H − 1` gets `feat.ice`; every other `ter.ocean` tile with `row < P` or `row >= H − P` gets ice when its `ice` noise is at least `ICE_NOISE_MIN`. Coast tiles never get ice.
- **MAP-490** Land features, in this order, each with an exact count `n(RAINFOREST_SHARE)`, `n(MARSH_SHARE)`, `n(WOODS_SHARE)`, `n(OASIS_SHARE)` (table 3.6) or all eligible tiles if fewer: rainforest (eligible: flat or hills, grassland or plains, `lat < RAINFOREST_LAT_MAX`, no feature; ranked by `nRain` descending), marsh (flat grassland, no feature; ranked by `nMoist` descending), woods (flat or hills, grassland, plains or tundra, no feature; ranked by `nWoods` descending), oasis (flat desert, no feature, no river edge, not adjacent to water or to another oasis; drawn in order with the `features` stream). Ties go to the lower `TileIndex`. Mountains, snow, lakes and other water never get a land feature.
- **MAP-500** Band cap: while rainforest and then woods are chosen, rows are grouped into bands (`band = idiv(row, FEATURE_BAND_ROWS)`); a tile is skipped when woods plus rainforest already chosen in its band equal `trunc(FEATURE_BAND_CAP × landTilesInBand / 1000)`. Skipped counts are not made up elsewhere; the log records any shortfall.

### 2.8 Start positions

- **MAP-530** Start candidates. A tile is a candidate when all of these hold:
  1. It is on a mainland that the layout gives majors to, is passable land, its relief is flat or hills and its terrain is not snow.
  2. `trunc(START_ROW_EXCLUSION × H / 1000) <= row < H − trunc(START_ROW_EXCLUSION × H / 1000)`.
  3. It has fresh water or is coastal.
  4. Ring 1 holds at most `START_R1_IMPASSABLE_MAX` impassable tiles, at most `START_R1_WATER_MAX` water tiles (a missing tile counts as water), at most `START_R1_WATER_IMPASSABLE_MAX` of both together, at most `START_R1_DESERT_MAX` desert tiles without floodplains and no snow.
  5. Rings 1 and 2 hold at most `START_R12_COLD_MAX` tundra or snow tiles.
  6. At least `START_REACH_MIN` passable land tiles (itself included) are within path distance `START_REACH_STEPS`.
  No civilization is exempt from these limits; start biases only choose among accepted sites (MAP-600).
- **MAP-540** Tile value and site value. `v(t) = 3 × food + 3 × production + gold` of the tile's base yields as tiles-improvements.md defines them (terrain, relief, feature and resource, every resource counted whether or not it is visible; no improvement, no adjacency, no river gold); an impassable tile, a snow tile or an ice tile has `v = −2`. The site value of tile `s` is `S(s) = 3 × Σ v(ring 1) + 2 × Σ v(ring 2) + Σ v(ring 3) + SITE_FRESH_WATER_BONUS × [fresh water] + SITE_COASTAL_BONUS × [coastal] + SITE_HILLS_BONUS × [relief hills]`. The selector `siteValue(state, ctx, civ, tile)` computes the same formula from what `civ` knows (tiles it has not explored count 0; strategic resources it cannot see count as absent) and returns it as a `Breakdown` (section 7).
- **MAP-550** Candidate list per start mainland: candidates sorted by `S + jitter` descending (ties lower `TileIndex`), taken greedily while skipping any tile at distance less than `START_CANDIDATE_SPACING` from one already taken, up to `START_CANDIDATES` tiles. `jitter` is 0 in placement attempt `b = 0`, and `rng.int(0, START_JITTER)` per candidate (`starts` stream, drawn in `TileIndex` order) for `b >= 1`.
- **MAP-560** Combination search: every set of start tiles with the layout's count per mainland, one tile per major, drawn from the candidate lists (for `2+2`, every pair from A combined with every pair from B), whose smallest pairwise distance `dmin` is at least `D`. Each set gets `O = 10 × min(dmin, D + START_DMIN_CAP) + Smin − 2 × (Smax − Smin)`, with `S` including jitter. Sets are sorted by `O` descending, ties by their tile lists (sorted ascending) compared lexicographically, and checked in that order against MAP-570 and MAP-580, at most `START_COMBOS_EVALUATED` sets. The first set that passes is chosen. If none passes, the placement attempt fails (MAP-890). `D` is relaxed only in the fallback of MAP-890.
- **MAP-570** Land share: assign every passable land tile at path distance at most `LAND_SHARE_STEPS` from some start of the set to its nearest start (share ties as in MAP-020) and count, per start, the tiles with `v >= 3`. The set passes when `100 × max <= LAND_SHARE_RATIO_MAX × min`.
- **MAP-580** Expansion room: for each start, walk the tiles of its share (no distance limit) in order of path distance, ties lower `TileIndex`, and mark a tile as a city site when it is passable land, not snow, at distance at least `CITY_SITE_SPACING` from the start and from every site already marked for that start, and has at least `CITY_SITE_MIN_PASSABLE` passable land tiles within distance 2 (itself included). The set passes when every start has at least `EXPANSION_SITES_MIN` sites and `100 × max <= EXPANSION_RATIO_MAX × min`.
- **MAP-590** The chosen set's site values without jitter are recorded for MAP-840 and the log.
- **MAP-600** Assignment of majors to the chosen tiles (all mainlands together): majors with a start bias (civilizations.md, schema table 3.10) go first, ordered by their strongest tier (1 before 2 before 3), then CivId; each takes the free tile with the highest bias score, ties lower `TileIndex`. Majors without a bias then go in CivId order; each takes the free tile at index `rng.int(0, free − 1)` of the free tiles sorted by `TileIndex` (`assign` stream). Bias score = Σ over the civilization's bias entries of `BIAS_TIER_WEIGHT[tier] × matches`, with `matches` from table 3.10. The human is assigned like any other major.
- **MAP-610** `map.starts[civ]` is the assigned tile. The tiles that produced a positive `matches` for the assigned civilization's biases are **bias tiles** of that start; normalisation never changes them (MAP-810).

### 2.9 City-state sites

- **MAP-630** City-state sites are placed after starts, `k = setup.cityStateCount` of them.
- **MAP-640** A tile is a legal city-state site when: it is passable land with relief flat or hills, not snow; it is on a landmass of at least `CS_MIN_LANDMASS` tiles; it satisfies MAP-530 item 2; ring 1 holds at most `CS_R1_IMPASSABLE_MAX` impassable and at most `CS_R1_WATER_MAX` water tiles; and it is at distance at least `CS_MIN_DIST_MAJOR` from every start and at least `CS_MIN_DIST_CS` from every placed city-state site.
- **MAP-650** Order: in a `k+0` Continents layout the first `ceil(k / 2)` sites must be on mainland B; the remaining sites may be anywhere. For each site, every legal tile scores `100 × min(dmin, CS_SPREAD_CAP) + rng.int(0, 99)` (`citystates` stream, tiles in `TileIndex` order), where `dmin` is the distance to the nearest start or placed site; the highest score wins, ties lower `TileIndex`. If no legal tile exists, the remaining sites are placed with `CS_MIN_DIST_MAJOR − 1` and `CS_MIN_DIST_CS − 1` (`csSpacingRelaxed` in the log); if still none, fewer sites are placed and acceptance fails (MAP-880 F10). A site's own tile loses its feature.

### 2.10 Natural wonders

- **MAP-670** The number of natural wonders is the number of majors plus 1 (ruling B7). The seven wonders of the registry are shuffled with the `wonders` stream (in registry order first) and tried in that order; a wonder with no legal site is skipped; placement stops when the number is reached. Skipped wonders are tried again with the fallback spacing `NW_MIN_DIST_NW_FALLBACK` if the number is not reached (`nwSpacingRelaxed` counts them). If the number is still not reached, acceptance fails (MAP-880 F11).
- **MAP-680** Every tile of a natural wonder site must: satisfy that wonder's row in table 3.9; be at distance at least `NW_MIN_DIST_START` from every start and at least `NW_MIN_DIST_CS` from every city-state site; be at distance at least `NW_MIN_DIST_NW` from every tile of every placed natural wonder; carry no river edge if it is land; the site as a whole must have at least `NW_MIN_ADJ_PASSABLE` passable land tiles adjacent to it; and after placement the passable tiles of every landmass must still be connected (an impassable wonder or Crater Lake may not cut a pass). A site is **fair** when, with `d1 <= d2` the two smallest distances from its first tile to starts, `d2 − d1 <= NW_FAIR_GAP` (always fair with one start). Two-tile sites are ordered pairs `(t, u)` of adjacent tiles with `t < u`; the first tile is `t`.
- **MAP-690** Choice: among the legal sites (only the fair ones if any are fair), score `100 × min(dNW, NW_SPREAD_CAP) + rng.int(0, 99)`, with `dNW` the distance to the nearest placed natural wonder tile (`NW_SPREAD_CAP` if none); highest wins, ties lower first tile. The wonder's tiles get `naturalWonder`, lose feature and resource, and change as table 3.9 says; Crater Lake's tile gets `landmass` 0 and a new `waterBody` id one above the highest.

### 2.11 Resources

- **MAP-700** Totals per map, from `E` = land tiles that are not mountains and not natural wonders, and `C` = `ter.coast` tiles, counted after stage 9: land luxuries `roundHalfUp(E × LUXURY_SHARE, 1000)`, strategic `roundHalfUp(E × STRATEGIC_SHARE, 1000)`, land bonus `roundHalfUp(E × BONUS_SHARE, 1000)`, sea luxuries `roundHalfUp(C, COAST_PER_SEA_LUXURY)`, sea bonus `roundHalfUp(C, COAST_PER_SEA_BONUS)`. Expected values are in table 3.8. `res.cinnamon` and `res.cloves` are never placed (city-states.md).
- **MAP-710** A tile is legal for a resource when it matches the resource's row in table 3.7, has no resource, is not a start, city-state site or natural wonder tile, and is not excluded: no resource is placed at distance 1 of a start except by MAP-820 and MAP-840; the luxury and strategic fills (MAP-760 second sentence, MAP-770, MAP-780) exclude distances 1 to 3 of every start. "A random legal tile" is the tile at index `rng.int(0, n − 1)` of the legal tiles sorted by `TileIndex` (`resources` stream; all draws of stage 10 come from this one stream in rule order). A resource with no legal tile left is skipped and counted in `shortfalls`.
- **MAP-720** Luxury types: for each start in CivId order, its **regional type** is drawn uniformly (by `rng.int` over the candidates sorted by registry order) from the land luxury types that are not already a regional type and have at least `START_REGIONAL_COPIES` legal tiles at distance 2 to 3 of the start (if none has enough, the type with the most such tiles, ties registry order). Then `WORLD_LUXURY_TYPES` **world types** are drawn the same way from the land luxury types that are nobody's regional type.
- **MAP-730** Start luxuries: each start gets `START_REGIONAL_COPIES` copies of its regional type and 1 copy of world type number `(start's CivId mod WORLD_LUXURY_TYPES)` (if it has no legal tile, the next world type that has one), each on a random legal tile at distance 2 to 3. Legendary quality adds `LEGENDARY_EXTRA_LUXURY` more regional copies there.
- **MAP-740** Start strategics: each start gets one `res.horses` and one `res.iron` on random legal tiles at distance 2 to 3, and one `res.niter`, `res.coal` and `res.oil` on random legal land tiles of its own mainland at distance 3 to `STRATEGIC_GUARANTEE_RADIUS`, chosen from its share when its share has a legal tile, otherwise from the whole range. If a guaranteed resource has no legal tile in its range, the poorest conversion tile in the range (MAP-800) is first changed to a legal tile: hills by "convert to hills" for Iron and Coal; terrain plains with no feature for Horses and Niter; terrain grassland with `feat.marsh` for Oil.
- **MAP-750** City-state luxuries: each city-state site, in order, gets 1 copy of world type number `(site index mod WORLD_LUXURY_TYPES)` on a random legal tile at distance 1 to 2 (if none, the next world type with a legal tile there).
- **MAP-760** Luxury fill: each start gets `REGIONAL_EXTRA_COPIES` copies of its regional type on random legal tiles of its share at distance 4 to 8. Then the remaining land luxuries (total minus placed, if positive) are placed one at a time, cycling through the world types in drawn order, each on a random legal tile at distance at least 2 from every copy of the same type.
- **MAP-770** Sea luxuries: the sea luxury total is placed alternately as `res.pearls` and `res.whales` (Pearls first) on random legal coast tiles at distance at least 3 from every other sea luxury.
- **MAP-780** Strategic fill: the remaining strategic total `r` (if positive) is split over `res.iron`, `res.horses`, `res.niter`, `res.coal`, `res.oil` in that order, type `i` (0 to 4) getting `idiv(r, 5) + [i < r mod 5]`; each copy goes on a random legal tile at distance at least 2 from every copy of the same type.
- **MAP-790** Bonus fill: the land bonus total is split over the land bonus types by the weights of table 3.7 (`floor(total × weight / 100)`, the remainder one each in table order), and the sea bonus total into `res.fish` `roundHalfUp(total × 60, 100)` and `res.crabs` the rest. Each copy goes on a random tile among the legal tiles with the fewest adjacent resources (MAP-710 applies; bonus fills exclude distance 1 of starts only). If a type runs out of legal tiles its remaining copies move to the next type in table order (after Copper comes Wheat; Fish and Crabs swap).

### 2.12 Normalisation

- **MAP-800** Start quality (`setup.startQuality`): `balanced` (default) runs MAP-810 to MAP-840; `standard` runs MAP-810 and MAP-820 only; `legendary` runs MAP-810 to MAP-850. Starts are processed in CivId order within each rule. A **conversion tile** at distance d of a start is a passable land tile at that distance with relief flat, no resource, no river edge, no natural wonder, not snow, not the start and not a bias tile of that start; "the poorest" is the one with the lowest `v`, ties lower `TileIndex`. **Convert to hills** means relief hills, feature removed, and terrain plains if it was desert or tundra. **Add a food bonus** at distance d means: among the tiles at distance d with no resource on which at least one of `res.wheat`, `res.rice`, `res.cattle`, `res.sheep`, `res.bananas`, `res.fish` is legal (table 3.7), take the one with the lowest `v` (ties lower `TileIndex`) and place the first legal type of that list; this ignores MAP-710's start exclusions.
- **MAP-810** Every quality: a mountain (not a natural wonder) at distance at most `CHOKE_RADIUS` of a start and adjacent to a water tile becomes hills; the start tile loses its feature unless it is floodplains.
- **MAP-820** Every quality: if no ring-1 tile has base production at least 2, convert the poorest ring-1 conversion tile to hills. If fewer than `FOOD_TILES_MIN` tiles at distance 1 to 2 have base food at least 3, add food bonuses at distance 2 (then 1) until there are `FOOD_TILES_MIN`.
- **MAP-830** Balanced and Legendary: a **good tile** is a passable land or non-ice water tile with base food plus production at least 3. While ring d has fewer good tiles than `GOOD_TILE_FLOOR[d]` (2, 3, 4 for d = 1, 2, 3), convert the poorest conversion tile of ring d to hills; stop for that ring when it has no conversion tile.
- **MAP-840** Balanced and Legendary: recompute `S` (no jitter) for every start. While `1000 × Smin < SCORE_BALANCE_PERMILLE × Smax`: take the lowest-scoring start that still has actions (ties CivId); if its total base food at distance 1 to 2 is at most its total base production there, add a food bonus at distance 2 (then 3), otherwise convert the poorest conversion tile at distance 2 (then 3) to hills; that counts one action. A start stops having actions after `NORMALIZE_MAX_ACTIONS` actions or when neither action is possible. The loop ends when no start has actions.
- **MAP-850** Legendary: each start also gets `LEGENDARY_FOOD_BONUSES` food bonuses at distance 2 to 3.

### 2.13 Tribal villages and barbarian camp sites

- **MAP-860** When `setup.villages` is true, the map gets `roundHalfUp(landTiles × VILLAGE_SHARE, 1000)` villages (ruling B7; `landTiles` counted after stage 11). A legal village tile is passable land with no resource, no natural wonder and no village at distance less than `VILLAGE_SPACING`, at distance at least `VILLAGE_SPACING` from every start and every city-state site. First, each start in CivId order gets one village on a random legal tile of its mainland at distance 3 to `VILLAGE_NEAR_START_MAX`; then the rest go on random legal tiles anywhere (`villages` stream). What a village gives is world.md's.
- **MAP-870** `isLegalCampSite(state, ctx, tile)` is true when all hold (world.md owns when and where among legal tiles a camp is created; no camp exists at generation, ruling B6): the tile is passable land on a landmass of at least `CAMP_MIN_LANDMASS` tiles; it has no owner, resource (hidden strategics included), improvement, district, city, unit, village or camp; it is at distance at least `CAMP_MIN_DIST_CITY` from every city of any civilization; at least `CAMP_MIN_DIST_CAMP` from every camp; more than `CAMP_BLOCK_RADIUS` from every tile in `world.campBlocks` whose block turn is at least the current turn; and it is not in the visible set of any living civilization other than the barbarians.

### 2.14 Acceptance, retries and the batch test

- **MAP-880** Every placement is checked against table 3.13 (checks F1 to F14) after stage 12. A placement passes when every check that applies to its options passes.
- **MAP-890** Retries: a failed placement reruns stages 7 to 13 with `b + 1` on the same land map, up to `PLACEMENT_ATTEMPTS_MAX` placements per land map; then a new land map is made from the next land attempt; at most `LAND_MAPS_MAX` land maps and `LAND_ATTEMPTS_MAX` land attempts are used. If nothing passes, **fallback**: on the land map whose best placement failed the fewest checks, placement is rerun with `D − 1`, then `D − 2`, down to `START_MIN_DISTANCE_FLOOR` (attempt indices `b = PLACEMENT_ATTEMPTS_MAX`, `PLACEMENT_ATTEMPTS_MAX + 1`, ...), keeping the first that passes every other check (`relaxedStartDistance`); if still none, the placement with the fewest failed checks is used (ties: earliest attempt), `fallback` is true and `failedChecks` lists them. The game always starts (ARCH section 5).
- **MAP-900** Batch test (CI nightly job `mapgen-batch`, `tools/mapcheck.ts`): for every size, type and allowed number of majors, plus both 4-major Continents layouts, 100 seeds `"mapcheck-<n>"` with default city-states, villages on and Balanced starts, generated in Node. It fails unless: at least 99% of maps pass without fallback (so at full `D`); mean placement attempts are below 3 and the 99th percentile below 10; Large generation time p99 is at most `MAPGEN_P99_MS`; the mean start site value of CivId slot 0 is within 3% of the mean of the other slots; every terrain share mean (table 3.5) is within half its tolerance of target; and natural wonder sites that are not fair average at most 0.5 per map. It also reports, without gating, the share of maps where each biased civilization got a positive bias score.

### 2.15 Sight and visibility

- **MAP-910** Sight radius: each unit type's base sight is table 3.11's value (UNIT copies it into `units.json` `sight`); a unit's sight is its base sight plus the sum of its `sight.flat` effects (promotions, abilities, great people), at least 1. An embarked unit's sight is `EMBARKED_SIGHT` and ignores `sight.flat`.
- **MAP-920** Heights: a viewer's height `hv` is 1 when its tile has relief hills and 0 otherwise. A tile's blocking height `h(t)` is 0 for flat land and every water tile (ice and passable natural wonders included), 1 for hills, `MOUNTAIN_HEIGHT` for mountains and impassable natural wonders, plus `FEATURE_HEIGHT` for `feat.woods` or `feat.rainforest`.
- **MAP-930** Line of sight for a viewer on tile `v` with sight `R`: ring 1 is visible. For `d` from 2 to `R`, a ring-d tile `c` is visible when it has a neighbour `b` in ring `d − 1` that is visible from `v` and satisfies (`h(b) <= hv` or `h(c) > h(b)`). A ring-`(R + 1)` tile `c` is visible when it has a neighbour `b` in ring `R` that is visible from `v` and satisfies (`h(c) > h(b)` and `h(c) > hv`). The viewer's own tile is visible. Line of sight affects vision only; ranged attacks need only a visible target (ruling B9, units-combat.md).
- **MAP-940** A civilization's visible set is the union of: the line of sight of each of its units; every tile it owns and every tile adjacent to one (no line of sight); for barbarians, line of sight with radius `CAMP_SIGHT` from every camp tile; and the vision grants other documents define, each `{ from: CivId, kind: 'territory' | 'full' }` (a city-state's suzerain gets `territory` from it, city-states.md; diplomacy.md may grant either kind). `territory` adds the giver's owned tiles and their neighbours; `full` adds the giver's units' and territory vision, never its own grants.
- **MAP-950** Explored and memory (ARCH-320): a tile in a major's visible set becomes explored permanently (`Civ.explored` bit). When a tile leaves a major's visible set, `Civ.seen[tile]` gets a `SeenTile` snapshot of the tile's current state with `turn = meta.turn`; when it enters, the entry is deleted. City-states, Free Cities and barbarians keep `explored = ''` and `seen = {}` but have visible sets.
- **MAP-960** Fog states per major and tile: **unexplored** (not explored), **fogged** (explored, not visible) and **visible**. What each shows is table 3.12; units are shown only on visible tiles.
- **MAP-970** Recompute: `refreshCiv` recomputes one civilization's visible set and applies MAP-950. The movement system calls it after every step of a `MoveUnit` for the mover's civilization (and for any civilization whose vision grants include the mover). At the end of every command and every round step, the visibility system's reaction refreshes every living civilization in CivId order. For each major whose set changed it emits `VisibilityChanged {civ}`, and for each major that explored new tiles `TilesRevealed {civ, tiles}` (newly explored tiles in ascending order), both with scope `{ tiles: [], civs: [civ], global: false }`, so only that civilization sees them. Implementations may refresh only affected civilizations if a property test shows identical states and events against refreshing all.
- **MAP-980** `revealTiles(state, ctx, civ, tiles)` explores the given tiles for a major without vision (village map reward, world.md; debug `revealMap`; any later document): every tile not already explored becomes explored and, unless visible, gets a `SeenTile` snapshot; `TilesRevealed` is emitted for the newly explored tiles.
- **MAP-990** Invariants (registered by `visibility`, ARCH-310): for every major, every explored tile that is not visible has a `seen` entry, no visible or unexplored tile has one, and `explored` has exactly `W × H` bits. At `createGame` the visibility system computes every civilization's visible set after starting units and city-states exist and marks those tiles explored without emitting events; MAP-680 and MAP-640 distances keep natural wonders and other civilizations out of every starting sight radius (a starting unit stands on or next to the start; sight 3 plus the ring-4 rule reaches distance 5).

## 3. Data tables

### 3.1 Map sizes (`mapsize.*`, `maps.json`)

| ID | Width x height | Tiles | Majors (min-max, default) | City-states default by majors (B7) | City-states max | Natural wonders | `START_MIN_DISTANCE` (D) | Polar rows P |
|---|---|---|---|---|---|---|---|---|
| `mapsize.small` | 44 x 26 | 1,144 | 2-3, 2 | 2: 3, 3: 5 | 5 | majors + 1 | 12 | 2 |
| `mapsize.medium` | 54 x 32 | 1,728 | 2-4, 3 | 2: 3, 3: 5, 4: 6 | 7 | majors + 1 | 11 | 2 |
| `mapsize.large` | 60 x 38 | 2,280 | 3-4, 4 | 3: 5, 4: 6 | 8 | majors + 1 | 11 | 2 |

`MapSizeDef = { id, width, height, civsMin, civsMax, civsDefault, cityStatesDefault: Record<number, number>, cityStatesMax, startMinDistance }`.

### 3.2 Map types (`maptype.*`)

| ID | Land share (permille of all tiles) | Shape | Mainlands | Expected land tiles Small / Medium / Large |
|---|---|---|---|---|
| `maptype.continents` (default) | 400 | `nLand + shape`, two side ellipses, split band | A and B (table 3.3) | 458 / 691 / 912 |
| `maptype.pangaea` | 420 | `3 x nLand + shape`, one ellipse | one | 480 / 726 / 958 |

`MapTypeDef = { id, landShare, layouts: Record<string, { civsA, civsB, split, shareA }> }` (Pangaea has none).

### 3.3 Continents layouts

| Majors | Layout | Majors on A / B | `split` (permille of W) | `shareA` (permille of land) | Split column Small / Medium / Large | Mainland B minimum |
|---|---|---|---|---|---|---|
| 2 | `2+0` | 2 / 0 | 580 | 620 | 26 / 31 / - | 700 |
| 3 | `3+0` | 3 / 0 | 620 | 660 | 27 / 33 / 37 | 700 |
| 4 (flag off) | `4+0` | 4 / 0 | 660 | 720 | - / 36 / 40 | 700 |
| 4 (flag on) | `2+2` | 2 / 2 | 500 | 500 | - / 27 / 30 | 850 |

### 3.4 Noise fields

| Field | Used by | Octaves | Wavelength (tiles) |
|---|---|---|---|
| `land` | MAP-220 | 6 | `trunc(45 × W / 100)` |
| `relief` | MAP-300 | 4 | 8 |
| `temp` | MAP-340 | 3 | 6 |
| `moist` | MAP-350 desert, MAP-490 marsh | 4 | 10 |
| `plains` | MAP-350 | 4 | 6 |
| `rain` | MAP-490 rainforest | 1 | 3 |
| `woods` | MAP-490 woods | 1 | 3 |
| `ice` | MAP-480 | 2 | 3 |

### 3.5 Terrain and relief targets (share of land tiles)

| Item | Target (permille) | Acceptance tolerance (F13) | Civ VI reference (mapgen.md) |
|---|---|---|---|
| `ter.grassland` | 410 (the remainder: mapgen.md's 36% plus the 5 points its table leaves unassigned) | ±40 | about 40% |
| `ter.plains` | 330 | ±40 | about 28% |
| `ter.desert` | 100 | ±30 | about 9% |
| `ter.tundra` | 120 | ±30 | about 18% |
| `ter.snow` | 40 | ±20 | about 6% |
| relief `hills` | 180 | ±30 | not measured |
| relief `mountain` | 80 | ±20 | not measured |
| land share of all tiles | table 3.2 | ±20 | 38 to 42% |

### 3.6 Features

| ID | Share of land (permille) | Eligible tiles | Ranked by |
|---|---|---|---|
| `feat.rainforest` | 100 | flat or hills, grassland or plains, `lat < 350` | `rain` noise |
| `feat.marsh` | 30 | flat grassland | `moist` noise |
| `feat.woods` | 180 | flat or hills, grassland, plains or tundra | `woods` noise |
| `feat.oasis` | 10 | flat desert, no river edge, not adjacent to water or another oasis | `features` stream draw |
| `feat.floodplains` | every eligible tile | flat desert with a river edge | rule MAP-470 |
| `feat.ice` | every eligible tile | ocean in polar rows (MAP-480) | `ice` noise |

### 3.7 Resource placement (all 31 resources)

"Flat" and "hills" are relief; "no feature" means the tile has no feature. tiles-improvements.md must allow each resource's improvement on every tile type listed here (keeping or removing the feature as it specifies).

| ID | Class | Legal tiles | Bonus weight |
|---|---|---|---|
| `res.wheat` | bonus | flat plains, no feature; flat desert with floodplains | 15 |
| `res.rice` | bonus | flat grassland, no feature or marsh | 10 |
| `res.cattle` | bonus | flat grassland, no feature | 15 |
| `res.sheep` | bonus | hills on grassland, plains, desert or tundra, no feature | 15 |
| `res.deer` | bonus | woods on any terrain; flat tundra, no feature | 15 |
| `res.bananas` | bonus | rainforest | 10 |
| `res.stone` | bonus | flat grassland or plains, no feature; hills on grassland, no feature | 10 |
| `res.copper` | bonus | hills on grassland, plains or desert, no feature | 10 |
| `res.fish` | sea bonus | coast; lake | (60% of sea bonus) |
| `res.crabs` | sea bonus | coast | (40% of sea bonus) |
| `res.wine` | luxury | flat or hills, grassland or plains, no feature | |
| `res.silk` | luxury | woods on grassland or plains | |
| `res.spices` | luxury | rainforest | |
| `res.incense` | luxury | flat plains or desert, no feature | |
| `res.cotton` | luxury | flat grassland or plains, no feature; floodplains | |
| `res.dyes` | luxury | rainforest; woods | |
| `res.furs` | luxury | woods on tundra or plains; flat tundra, no feature | |
| `res.ivory` | luxury | flat plains, no feature; rainforest; woods on plains | |
| `res.salt` | luxury | flat plains, desert or tundra, no feature | |
| `res.silver` | luxury | flat or hills, desert or tundra, no feature | |
| `res.diamonds` | luxury | rainforest; hills on plains or desert, no feature | |
| `res.marble` | luxury | flat or hills, grassland or plains, no feature | |
| `res.pearls` | sea luxury | coast | |
| `res.whales` | sea luxury | coast | |
| `res.cinnamon` | city-state luxury | never placed | |
| `res.cloves` | city-state luxury | never placed | |
| `res.horses` | strategic | flat grassland or plains, no feature | |
| `res.iron` | strategic | hills on any terrain except snow, no feature | |
| `res.niter` | strategic | flat grassland, plains, desert or tundra, no feature; floodplains | |
| `res.coal` | strategic | hills on grassland or plains, no feature; woods; rainforest | |
| `res.oil` | strategic | flat desert, tundra or snow, no feature; floodplains; marsh; rainforest; coast (MAP-780 fill only, never a MAP-740 guarantee) | |

### 3.8 Resource totals (formulas of MAP-700; expected values from the layout simulation)

| Size, type | E (land minus mountains) | C (coast) | Land luxuries (5.8%) | Strategic (5.5%) | Land bonus (17.7%) | Sea luxuries (C / 50) | Sea bonus (C / 10) |
|---|---|---|---|---|---|---|---|
| Small Continents | 420 | 133 | 24 | 23 | 74 | 3 | 13 |
| Small Pangaea | 442 | 134 | 26 | 24 | 78 | 3 | 13 |
| Medium Continents | 636 | 160 | 37 | 35 | 113 | 3 | 16 |
| Medium Pangaea | 668 | 152 | 39 | 37 | 118 | 3 | 15 |
| Large Continents | 838 | 186 | 49 | 46 | 148 | 4 | 19 |
| Large Pangaea | 881 | 206 | 51 | 48 | 156 | 4 | 21 |

Per start and type: regional type x2 (x3 Legendary) at distance 2-3, one world-type luxury at 2-3, regional type x2 more at 4-8; Horses and Iron x1 at 2-3; Niter, Coal and Oil x1 at 3-6. Per city-state: one world-type luxury at 1-2. Example, Medium Continents with 4 majors and 6 city-states: 12 + 6 + 8 = 26 land luxuries near starts and city-states, 11 by fill; 20 strategic guarantees, 15 by fill (3 per type).

### 3.9 Natural wonder sites (effects: world.md)

| ID | Tiles | Legal site (in addition to MAP-680) | Tile changes on placement |
|---|---|---|---|
| `nw.mount_kilimanjaro` | 1 | flat grassland or plains; no neighbour is a mountain or natural wonder; at least 4 neighbours passable land | relief mountain |
| `nw.torres_del_paine` | 2 | both flat or hills, grassland or plains; at least 5 passable land tiles adjacent to the pair | relief flat |
| `nw.great_barrier_reef` | 2 | both `ter.coast`, each adjacent to a land tile, no ice | none |
| `nw.matterhorn` | 1 | hills, or flat with a hills neighbour; terrain not snow | relief mountain |
| `nw.crater_lake` | 1 | flat land, terrain not desert or snow; all 6 neighbours land; no neighbour is a lake | terrain `ter.lake`, relief flat |
| `nw.cerro_de_potosi` | 1 | hills, or flat plains | relief mountain |
| `nw.uluru` | 1 | flat desert; at least 3 neighbours are passable land that is not desert or is floodplains | relief flat |

### 3.10 Start bias schema (data owned by civilizations.md)

`CivDef.startBias: { kind: 'coast' | 'river' | 'hills' | 'terrain' | 'feature'; target: TerrainId | FeatureId | null; tier: 1 | 2 | 3 }[]` (empty for no bias; `target` only for `terrain` and `feature`).

| Kind | `matches` for a site s | Bias tiles |
|---|---|---|
| `coast` | 6 if s is coastal, else 0 | coast tiles in ring 1 |
| `river` | 6 if s has a river edge, else 0 | river tiles in rings 1-3 |
| `hills` | number of hills tiles in rings 1-3 | those tiles |
| `terrain` | number of tiles with terrain `target` in rings 1-3 | those tiles |
| `feature` | number of tiles with feature `target` in rings 1-3 | those tiles |

`BIAS_TIER_WEIGHT`: tier 1 = 4, tier 2 = 2, tier 3 = 1. Desert, tundra and snow biases are not allowed (MAP-530 gives no exemption); civilizations.md must use only these kinds.

### 3.11 Sight and heights

| Units | Base sight |
|---|---|
| `unit.scout`, `unit.settler`, `unit.caravel`, `unit.ironclad`, `unit.destroyer` | 3 |
| every other unit in the registry, uniques included | 2 |
| any unit while embarked | `EMBARKED_SIGHT` (2) |

| Tile | Blocking height `h` | Viewer height `hv` |
|---|---|---|
| flat land, water, ice, Great Barrier Reef, Crater Lake | 0 | 0 |
| flat land with woods or rainforest | 1 | 0 |
| hills | 1 | 1 |
| hills with woods or rainforest | 2 | 1 |
| mountain, impassable natural wonder | 2 | (cannot be entered) |

### 3.12 Fog states (what a major sees)

| Element | Unexplored | Fogged (from `Civ.seen`) | Visible |
|---|---|---|---|
| Terrain, relief, rivers, natural wonder | hidden (black) | current (never changes) | current |
| Feature, resource | hidden | as last seen (strategic resources only once the civ knows the reveal tech, TECH-510) | current |
| Improvement, pillaged, road, owner, city, district, wonder, camp, village | hidden | as last seen, with "last seen on turn N" | current |
| Units | hidden | never shown | shown |

### 3.13 Acceptance checks (MAP-880)

| Check | Condition | Applies to |
|---|---|---|
| F1 | Every start passes MAP-530 items 1 to 6 after normalisation and has no resource or natural wonder | all |
| F2 | Every pair of starts is at least `D` apart (`D − relaxation` only in the fallback) | all |
| F3 | Every start shares its landmass with at least one other start | all |
| F4 | MAP-570 land share holds | all |
| F5 | MAP-580 expansion room holds | all |
| F6 | Luxuries at distance 1-3 of each start: exactly 3 (Balanced, Standard) or 3 + `LEGENDARY_EXTRA_LUXURY` (Legendary) | all |
| F7 | Each start has Horses and Iron at distance 2-3 and land Niter, Coal and Oil on its mainland at distance 3-6 | all |
| F8 | At least `FOOD_TILES_MIN` tiles with base food at least 3 at distance 1-2 of each start | all |
| F9 | `1000 × Smin >= SCORE_BALANCE_PERMILLE × Smax`, and MAP-830 floors hold | Balanced, Legendary |
| F10 | `cityStateCount` sites placed, each at least `CS_MIN_DIST_MAJOR − 1` from starts and `CS_MIN_DIST_CS − 1` from each other | all |
| F11 | Majors + 1 natural wonders, each at least `NW_MIN_DIST_NW_FALLBACK` from the others | all |
| F12 | The full village count, with one village at distance 3 to `VILLAGE_NEAR_START_MAX` of each start | villages on |
| F13 | Land share and every terrain and relief share within table 3.5 tolerance | all |
| F14 | MAP-250 still holds and every landmass's passable tiles are connected | all |

### 3.14 Random keys (`rngFor(seed, 'map', key, attempt)`)

| Key | Attempt index | Draws |
|---|---|---|
| `noise:<field>` | `a` | four seed words per noise field |
| `land`, `relief`, `climate`, `lakes`, `rivers`, `features` | `a` | stage draws |
| `starts`, `assign`, `citystates`, `wonders`, `resources`, `villages` | `p = 100·a + b` | stage draws |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `START_MIN_DISTANCE` | 12 Small, 11 Medium and Large | tiles | fixed by ruling C | ruling section C |
| `LAND_SHARE` | 400 Continents, 420 Pangaea | permille of all tiles | ±20 | Civ VI water 58 to 62% (mapgen.md 3.3) |
| `POLAR_ROW_DIVISOR` | 13 | rows per polar row | 10 to 16 | Civ VI `floor(H/13)` (mapgen.md 1.2) |
| `EDGE_WATER_COLUMNS` | 2 | columns | 1 to 3 | mapgen.md 3.1 |
| `SPLIT_BAND_HALF_WIDTH` | 2 | columns | 2 to 3 | map check (`map_check.py`) |
| `PANGAEA_RX` / `SHAPE_RY` | 420 / 400 | permille | 380 to 460 | Unciv weights, mapgen.md 3.3 |
| `TINY_ISLAND_MAX` | 2 | tiles | 1 to 3 | mapgen.md 3.10 |
| `LAKE_MAX_TILES` | 9 | tiles | 6 to 10 | Civ VI `LAKE_MAX_AREA_SIZE` |
| `PANGAEA_MAINLAND_MIN` | 840 | permille of land | 800 to 900 | Civ VI |
| `CONTINENT_A_MAINLAND_MIN` | 850 | permille of side land | 800 to 900 | design, layout check |
| `CONTINENT_B_MAINLAND_MIN` | 700 | permille of side land | 600 to 850 | design, layout check |
| `ISLAND_MAX_TILES` | 24 | tiles | 15 to 29 | below TECH `EUREKA_CONTINENT_MIN_TILES` (30) |
| `ISLANDS_TOTAL_MAX` | 120 | permille of land | 80 to 160 | mapgen.md 3.3 |
| `LAND_ATTEMPTS_MAX` | 30 | attempts | 10 to 50 | Unciv 30 retries |
| `LAND_MAPS_MAX` | 5 | land maps | 3 to 8 | mapgen.md 3.10 |
| `PLACEMENT_ATTEMPTS_MAX` | 20 | per land map | 10 to 30 | mapgen.md 3.10 |
| `MOUNTAIN_SHARE` / `HILLS_SHARE` | 80 / 180 | permille of land | 60-100 / 150-210 | mapgen.md 3.4 |
| `LAT_JITTER` | 80 | permille | 40 to 120 | mapgen.md 3.10 (0.08) |
| `SNOW_SHARE` / `TUNDRA_SHARE` / `DESERT_SHARE` / `PLAINS_SHARE` | 40 / 120 / 100 / 330 | permille of land | table 3.5 | mapgen.md 3.4 |
| `DESERT_LAT_MIN` / `DESERT_LAT_MAX` | 150 / 450 | permille latitude | 100-200 / 400-550 | mapgen.md 3.4 |
| `LAND_PER_EXTRA_LAKE` | 150 | land tiles per lake | 100 to 250 | mapgen.md 3.5 |
| `EXTRA_LAKE_MAX_TILES` | 3 | tiles | 1 to 4 | mapgen.md 3.5 |
| `RIVER_HILL_ELEV` / `RIVER_MOUNTAIN_ELEV` | 400 / 800 | elevation units | 200-600 / 600-1,200 | design |
| `RIVER_SOURCE_WATER_DIST` | 3 | tiles | 2 to 4 | Civ VI (3 from sea) |
| `RIVER_SOURCE_RIVER_DIST` | 3 | tiles | 2 to 4 | design |
| `RIVER_MIN_EDGES` / `RIVER_MAX_EDGES` | 4 / 24 | edges | 3-5 / 16-40 | mapgen.md 3.5 |
| `RIVER_TILE_SHARE` | 250 | permille of land | 180 to 320 | economy check (rivers on 25-35% of flat tiles) |
| `ICE_NOISE_MIN` | 500 | permille | 300 to 700 | design |
| `RAINFOREST_LAT_MAX` | 350 | permille latitude | 300 to 400 | REG `feat.rainforest` |
| `RAINFOREST_SHARE` / `MARSH_SHARE` / `WOODS_SHARE` / `OASIS_SHARE` | 100 / 30 / 180 / 10 | permille of land | ±30 / ±10 / ±40 / ±5 | Civ VI (mapgen.md 3.4) |
| `FEATURE_BAND_ROWS` / `FEATURE_BAND_CAP` | 5 / 450 | rows / permille | 3-7 / 400-550 | BBS equator fix |
| `START_ROW_EXCLUSION` | 150 | permille of H | 100 to 200 | Civ VI |
| `START_R1_IMPASSABLE_MAX` / `START_R1_WATER_MAX` / `START_R1_WATER_IMPASSABLE_MAX` / `START_R1_DESERT_MAX` | 1 / 2 / 3 / 2 | tiles | ±1 | Civ VI Balanced (mapgen.md 3.8) |
| `START_R12_COLD_MAX` | 4 | tiles | 2 to 6 | mapgen.md 3.8 |
| `START_REACH_MIN` / `START_REACH_STEPS` | 60 / 6 | tiles / steps | 40-80 / 5-7 | mapgen.md 3.8 (no peninsula tips) |
| `SITE_FRESH_WATER_BONUS` / `SITE_COASTAL_BONUS` / `SITE_HILLS_BONUS` | 30 / 15 / 10 | site points | 0 to 60 | Civ V site score, ai.md 1.2 (river > hill > coast) |
| `BIAS_TIER_WEIGHT` | 4 / 2 / 1 | weight for tier 1 / 2 / 3 | 1 to 8 | design; Civ VI tiers |
| `START_CANDIDATE_SPACING` | 3 | tiles | 2 to 4 | mapgen.md 3.8 |
| `START_CANDIDATES` | 40 | per mainland | 30 to 60 | mapgen.md 3.8 |
| `START_JITTER` | 20 | site points | 0 to 40 | design (retries must differ) |
| `START_DMIN_CAP` | 3 | tiles above D | 1 to 6 | design (no push to map edges) |
| `START_COMBOS_EVALUATED` | 200 | sets | 50 to 400 | layout check |
| `START_MIN_DISTANCE_FLOOR` | 9 | tiles | 9 to 10 | mapgen.md 3.8; outside loyalty range 6 (B2) |
| `LAND_SHARE_STEPS` / `LAND_SHARE_RATIO_MAX` | 10 / 130 | steps / percent | 8-12 / 120-140 | mapgen.md 3.8 |
| `CITY_SITE_SPACING` / `CITY_SITE_MIN_PASSABLE` | 4 / 8 | tiles | fixed by ruling A9 / 6-10 | ruling A9, map check |
| `EXPANSION_SITES_MIN` / `EXPANSION_RATIO_MAX` | 5 / 140 | sites / percent | 4-6 / 130-160 | ruling section C, mapgen.md 3.8 |
| `CS_MIN_LANDMASS` | 10 | tiles | 6 to 20 | design |
| `CS_R1_IMPASSABLE_MAX` / `CS_R1_WATER_MAX` | 2 / 3 | tiles | ±1 | design (lighter than majors) |
| `CS_MIN_DIST_MAJOR` / `CS_MIN_DIST_CS` | 7 / 6 | tiles | fixed by ruling C | ruling section C |
| `CS_SPREAD_CAP` | 9 | tiles | 7 to 12 | design (not pushed into corners) |
| `NW_MIN_DIST_START` | 6 | tiles | 5 to 8 | trade report 5, raised by 1 (MAP-990) |
| `NW_MIN_DIST_CS` | 3 | tiles | 2 to 4 | trade report 3.4 |
| `NW_MIN_DIST_NW` / `NW_MIN_DIST_NW_FALLBACK` | 8 / 6 | tiles | fixed by ruling C | Civ VI, ruling section C |
| `NW_MIN_ADJ_PASSABLE` | 3 | tiles | 2 to 4 | trade report 3.4 |
| `NW_FAIR_GAP` | 4 | tiles | 2 to 6 | trade report 3.4 |
| `NW_SPREAD_CAP` | 10 | tiles | 8 to 12 | Civ VI placement score |
| `LUXURY_SHARE` / `STRATEGIC_SHARE` / `BONUS_SHARE` | 58 / 55 / 177 | permille of E | ±15 / ±15 / ±40 | Civ VI 29% density split (mapgen.md 1.3) |
| `COAST_PER_SEA_LUXURY` / `COAST_PER_SEA_BONUS` | 50 / 10 | coast tiles | 30-80 / 8-15 | mapgen.md 3.6, Civ V Fish |
| `START_REGIONAL_COPIES` | 2 | copies | 2 to 3 | Civ V (mapgen.md 1.3) |
| `WORLD_LUXURY_TYPES` | 4 | types | 3 to 6 | design (G7 count check) |
| `REGIONAL_EXTRA_COPIES` | 2 | copies | 1 to 3 | mapgen.md 3.6 |
| `STRATEGIC_GUARANTEE_RADIUS` | 6 | tiles | fixed by ruling C | ruling section C |
| `LEGENDARY_EXTRA_LUXURY` / `LEGENDARY_FOOD_BONUSES` | 1 / 2 | copies | 1-2 / 1-3 | Civ VI Legendary |
| `CHOKE_RADIUS` | 5 | tiles | 3 to 6 | BBS |
| `FOOD_TILES_MIN` | 2 | tiles | 2 to 3 | mapgen.md 3.11 |
| `GOOD_TILE_FLOOR` | 2 / 3 / 4 | tiles in rings 1 / 2 / 3 | ±1 | BBS floors |
| `SCORE_BALANCE_PERMILLE` | 900 | permille | 850 to 950 | mapgen.md 3.11 |
| `NORMALIZE_MAX_ACTIONS` | 20 | per start | 10 to 30 | BBS |
| `VILLAGE_SHARE` | 20 | permille of land | fixed by ruling B7 | ruling B7 |
| `VILLAGE_SPACING` / `VILLAGE_NEAR_START_MAX` | 3 / 6 | tiles | 2-4 / 5-7 | Civ VI `GoodyRange` 3; world-systems.md 3.5 |
| `CAMP_MIN_LANDMASS` | 10 | tiles | 6 to 20 | design |
| `CAMP_MIN_DIST_CITY` / `CAMP_MIN_DIST_CAMP` | 5 / 6 | tiles | fixed by ruling B6 | ruling B6 |
| `CAMP_BLOCK_RADIUS` | 4 | tiles | 3 to 5 | Unciv (world-systems.md 1.3) |
| `CAMP_SIGHT` | 2 | tiles | 1 to 2 | design |
| `MAPGEN_P99_MS` | 1,500 | ms, Large, Node on CI | 1,000 to 3,000 | mapgen.md 3.10 |
| `EMBARKED_SIGHT` | 2 | tiles | 1 to 2 | Civ VI (mapgen.md 3.12) |
| `MOUNTAIN_HEIGHT` / `FEATURE_HEIGHT` | 2 / 1 | height levels | 2-3 / 1 | mapgen.md 3.12 (Unciv heights); REG `ter.mountain` sight height 2 |

## 5. Edge cases

- **No start set passes on any land map.** Fallback (MAP-890): relaxed `D` down to 9, then the least-failing placement; the game starts and `__game.mapLog.fallback` is true. The batch test keeps this under 1%.
- **City-state count above what fits.** Spacing relaxes by 1; if sites are still missing, acceptance fails and retries; the fallback may start the game with fewer city-states, and city-states.md drops the surplus selections in order.
- **A natural wonder with no legal site** (for example Uluru on a map without desert next to grassland) is skipped and the next one in the shuffled pool is tried.
- **A regional luxury cannot fit 2 copies near a start.** MAP-720 picks the type with most room; any missing copy fails F6, which forces a retry.
- **Villages off.** No villages and F12 is skipped. Every stage before villages draws the same numbers, so the map equals the villages-on map unless that map's first passing placement failed only F12.
- **A start on a lake shore only.** It has fresh water but is not coastal: it passes MAP-530 item 3, gets no coastal bonus and no `coast` bias matches; it cannot build a Harbor on the sea (districts-buildings-wonders.md decides lakes).
- **Unit on a hill inside a city.** Viewer height 1 (the city tile's relief); the city's own territory vision is added regardless.
- **Woods chopped in view.** The refresh at the end of the chopping command applies the lower blocking height at once.
- **Fogged tile changes** (improvement built, city razed, resource harvested): the fogged view keeps the snapshot until the tile is seen again. `SeenTile` must therefore also store `resource` (contract addition, section 6).
- **Strategic resource revealed while fogged.** Shown from that moment on fogged tiles whose snapshot has it; TECH-510 decides visibility, MAP only stores the snapshot.
- **Vision grant ends** (suzerainty lost, alliance ended): the next refresh drops those tiles; they become fogged with snapshots.
- **Eliminated civilization.** Its visible set is empty; its `explored` and `seen` stay unchanged and unused.
- **Embarked Scout.** Sight 2 while embarked, 3 again after landing.
- **Start units at creation.** No natural wonder, city-state or rival can be within a starting unit's sight (MAP-990), so `createGame` needs no discovery or meeting events; the first `TilesRevealed` comes with the first command that widens the civilization's vision.

## 6. Interactions

- **architecture.md (ARCH):** hex conventions (ARCH-260); `MapState`, `Tile`, `Civ.explored`, `Civ.seen` and `SeenTile` (Table 3.6); `createGame` calls `generateMap` (ARCH-490); keyed `map` stream and `setup` stream (Table 3.12); integer noise (ARCH-610); events `TilesRevealed`, `VisibilityChanged`, `TileChanged` (Table 3.10); `seenBy` uses visible sets (ARCH-390); fog fairness test (ARCH-650); AI view (ARCH-540); undo refuses moves that emit `TilesRevealed` (ARCH-710); render fog layer (Table 3.13). **Contract additions** for the contract work package: `SeenTile.resource: ResourceId | null`; `GameSetup.flags.continentsTwoPlusTwo` documented as a known flag; `CivDef.startBias` (table 3.10); `MapSizeDef` and `MapTypeDef` fields (tables 3.1, 3.2).
- **tiles-improvements.md (TILE):** base yields used by `v(t)` (MAP-540); movement and impassability; feature removal and harvesting (the only later terrain changes, MAP-030); must allow the improvements on the resource tiles of table 3.7; resource visibility (TECH-510).
- **technology.md (TECH):** TECH-440 continents are landmasses of at least 30 tiles, which MAP-250's `ISLAND_MAX_TILES` keeps below for every island; `found_coastal_city` uses MAP-020's coastal tile; `discover_natural_wonder` listens to `TilesRevealed`.
- **civilizations.md (CIV):** supplies `startBias` per civilization within table 3.10's kinds; MAP-600 applies it.
- **world.md (WORLD):** natural wonder effects and impassability flags, discovery on `TilesRevealed`, village rewards (the map reward calls `revealTiles`), camp creation among `isLegalCampSite` tiles, `world.campBlocks` turns, barbarian spawns.
- **city-states.md (CS):** which city-states play and their founding on `cityStateSites`; suzerain vision grant (MAP-940).
- **cities.md (CITY):** fresh water and coast for housing (`hasFreshWater`, `isCoastal`); minimum distance between cities (ruling A9) matches `CITY_SITE_SPACING`; founding removes features as it specifies.
- **diplomacy.md (DIP):** meeting civilizations on sight (reads visible sets); any vision grant from alliances (MAP-940).
- **units-combat.md (UNIT):** unit `sight` values from table 3.11; `sight.flat` effects; embarkation; ranged attacks need only visibility (ruling B9); stacking.
- **eras-ages.md (ERA):** "first city on another continent" reads `Tile.landmass` and `landmassSize`.
- **victory-flow.md (VIC):** setup options (size, type, majors, city-state count, villages, start quality, flags, seed; Large allows 3 to 4 majors per ruling B8); starting units stand on the start tile or next to it (MAP-990 relies on this); any map reveal it grants uses `revealTiles`.
- **ai.md (AI):** reads only through `ai/view.ts` (visible and explored tiles, `seen`); settle scoring may use `siteValue`; barbarian AI uses the barbarian visible set.
- **ui-ux.md (UI)** and **art-audio.md (ART):** fog rendering, setup screen, map info panel, settler lens (section 7).
- **testing-balance.md (TEST):** the `mapgen-batch` nightly job (MAP-900) and start-slot win-share checks in AI-only autoplay.

## 7. Player-facing information

- **Setup screen** (victory-flow.md, ui-ux.md): size shows its allowed number of majors and disables others with the reason; the city-state count field is limited to 0 to the size's maximum; the seed is shown, editable and copyable, with "Regenerate" (new random seed). Start quality has a tooltip: "Balanced: starts are checked and evened out. Standard: starts are checked but not evened out. Legendary: Balanced plus extra food and a luxury."
- **Map info** (game menu): seed, size, type, layout in words ("Continents: you share your continent with 2 rivals; one other continent is unclaimed"), start quality, number of city-states and natural wonders. Positions are never revealed.
- **Fog:** unexplored tiles black; fogged tiles dimmed 50% with their snapshot drawn underneath (ARCH Table 3.13 layer `fog`); the tile tooltip on a fogged tile adds "Last seen on turn N".
- **Sight breakdown** (unit panel tooltip): "Base sight 2", each `sight.flat` source ("Spyglass +1"), "Embarked: sight 2" when embarked.
- **Site value breakdown** (`siteValue`, shown by the settler lens of ui-ux.md): parts "Ring 1 tiles x3", "Ring 2 tiles x2", "Ring 3 tiles x1", "Fresh water +30", "Coastal +15", "Hills +10", total. Unexplored tiles are labelled "unknown (0)".
- **Debug** (`?debug=1`): `__game.mapLog` (MAP-130) and an overlay of start candidates, shares and expansion sites.

## 8. AI hooks

The AI makes no map-generation decision; the generator treats AI and human slots alike (MAP-600, batch check of slot 0). Decisions in ai.md that use this document:

- **Exploration:** scouts value tiles by newly explored count from `visibleTiles` and the frontier of `explored`; detour to villages within 4 tiles.
- **Settling:** may score sites with `siteValue` (knowledge-limited) plus its own terms (loyalty, distance, forward-settle guard).
- **Fog fairness:** reads only through `ai/view.ts`; never reads unexplored tiles or units outside its visible set (ARCH-650).
- **Barbarians:** world.md's camp placement uses `isLegalCampSite`; barbarian units act on the barbarian visible set (MAP-940).
- **Naval tier 2:** uses `landmass` ids to know which rivals are reachable by land; with the flag off every rival on the same mainland is reachable.

## 9. Test scenarios

Base yields in these tests are the canonical Civ VI values tiles-improvements.md uses (grassland 2 food, plains 1 food 1 production, hills +1 production, woods +1 production, coast 1 food 1 gold; ruling A8).

1. **Land count and split (MAP-200, MAP-230).** Given Small Continents with 2 majors, when the land mask is cut, then `L0 = roundHalfUp(1,144 × 400, 1000) = 458`, `sc = roundHalfUp(44 × 580, 1000) = 26`, columns 24 to 28 are water on every row, side A gets `roundHalfUp(458 × 620, 1000) = 284` land tiles and side B 174, and rows 0, 1, 24, 25 and columns 0, 1, 42, 43 are water.
2. **Layout choice (MAP-120).** Given Medium Continents with 4 majors and `continentsTwoPlusTwo` false, then the layout is `4+0`, all four starts are on mainland A and mainland B holds at least 3 of the 6 city-state sites (`ceil(6 / 2)`); with the flag true, the layout is `2+2` and two starts lie on each mainland.
3. **Setup limits (MAP-110).** Given `mapsize.large` with 2 majors, `createGame` fails with `ERR_MAPGEN_SETUP` naming the number of majors; given `mapsize.medium` with `cityStateCount` 8, it fails naming the city-state count; given Medium with 7, it succeeds.
4. **Lake rule (MAP-240).** Given an enclosed water region of 9 tiles, it becomes `ter.lake`; given 10 tiles, it stays sea water and its tiles become `ter.coast` or `ter.ocean` by MAP-410.
5. **Line of sight on flat ground (MAP-930).** Given this map (`.` flat grassland, `W` flat woods, `U` a Warrior with sight 2 on flat ground at row 1, col 1; odd rows are drawn half a hex to the right, ARCH-260):
   ```
   row 0:  .  .  .  .  .
   row 1:    .  U  W  .  .
   row 2:  .  .  .  .  .
   ```
   when its visible set is computed, then all six ring-1 tiles, `W` (row 1, col 2) included, are visible. The ring-2 tile straight east (row 1, col 3) has one ring-1 neighbour, `W`, with `h = 1 > hv = 0` and `h(c) = 0`, so it is hidden. The ring-2 tile (row 0, col 3) is visible through its flat ring-1 neighbour (row 0, col 2). If (row 1, col 3) were a mountain (`h = 2 > 1`) it would be visible.
6. **Hills viewer (MAP-930).** Given the same map with `U` on hills (`hv = 1`), then (row 1, col 3) is visible (`h(W) = 1 <= hv`). If `W` were a wooded hill (`h = 2`), (row 1, col 3) would be hidden again for the hills viewer, even as a mountain (`2` is not above `2`).
7. **Ring R+1 (MAP-930).** Given the flat Warrior of test 5 with no woods and a mountain at row 1, col 4 (distance 3 straight east), then the mountain is visible: its ring-2 neighbour (row 1, col 3) is visible and `2 > 0`, `2 > hv`. The flat tile at row 0, col 4 (also distance 3) is not visible.
8. **Fog memory (MAP-950, MAP-960).** Given a major whose Warrior sees a foreign Farm on turn 10 and moves away on turn 11, when the owner pillages the Farm on turn 12, then the major's fogged view still shows an unpillaged Farm with "Last seen on turn 11", `Civ.seen[tile].pillaged` is false and the real tile is pillaged; when the Warrior returns on turn 14, the entry is deleted and the pillaged Farm is shown.
9. **Start filter (MAP-530).** Given a coastal grassland tile whose ring 1 holds 2 mountains, it is not a candidate (`START_R1_IMPASSABLE_MAX` 1); given 1 mountain and 2 coast tiles it is (3 water plus impassable is allowed); given 3 coast tiles it is not.
10. **Site value (MAP-540).** Given a flat start with a river edge, not coastal, whose ring 1 is 6 grassland (`v = 6` each), ring 2 is 12 plains (`v = 6`) and ring 3 is 18 grassland hills (`v = 9`), then `S = 3 × 36 + 2 × 72 + 162 + 30 = 444`; the same site on hills scores 454.
11. **Score balance (MAP-840, F9).** Given Balanced starts with site values 410 and 452, then `1000 × 410 = 410,000 >= 900 × 452 = 406,800` and no balancing action runs; with 400 and 452 (`400,000 < 406,800`) the first action goes to the 400 start.
12. **Counts (MAP-670, MAP-700, MAP-860).** Given 3 majors, then 4 natural wonders are placed. Given `E = 636` and `C = 160`, then 37 land luxuries, 35 strategic, 113 land bonus, 3 sea luxuries and 16 sea bonus resources are the totals. Given 691 land tiles and villages on, 14 villages are placed, one of them at distance 3 to 6 from each start.
13. **Strategic guarantee (MAP-740, F7).** Given any accepted map, for every start there is a `res.horses` and a `res.iron` at distance 2 or 3 and a land `res.niter`, `res.coal` and `res.oil` on the start's mainland at distance 3 to 6.
14. **Camp site (MAP-870).** Given an unowned, unseen, empty grassland tile on a 50-tile landmass at distance 4 from a city-state, it is not legal; at distance 5, with no camp within 5 tiles and no active block within 4, it is legal; the same tile visible to any major is not legal.
15. **River bits (MAP-460).** Given a kept river with edge `(t, 0)`, then bit 0 of `t.rivers` and bit 3 of `nb(t, 0).rivers` are set, both tiles count as fresh water, and the `RiverPath` lists the edge as `[min(t, nb), dir]`.
16. **Determinism (MAP-140).** Given seed `"map-t16"`, Medium, Pangaea, 3 majors, default options, when `createGame` runs twice (and once in a Web Worker in the e2e job), then the three state hashes are equal.
17. **Acceptance batch (MAP-900).** Given the nightly `mapgen-batch` job, then it covers 16 configurations of 100 seeds each (Small: Continents 2+0 and 3+0, Pangaea 2 and 3; Medium: Continents 2+0, 3+0, 4+0 and 2+2, Pangaea 2, 3 and 4; Large: Continents 3+0, 4+0 and 2+2, Pangaea 3 and 4) and passes MAP-900's thresholds.

## 10. Out of scope

- World wrap (ruling B8), and every other map script: Fractal, Archipelago, Island Plates, Terra, Inland Sea, Earth and custom or scenario maps; a map editor.
- Map options: sea level, world age, temperature, rainfall, resource abundance, "Cramped / Free range" spacing.
- Terrain and features not in the registry: cliffs, reefs, volcanoes, geothermal fissures, grassland and plains floodplains (only desert floodplains), Gathering Storm climate and disasters (decisions.md).
- Invisible units and detection (no submarines or privateers, REG section 10), line of sight for ranged attacks (ruling B9), vision from districts or buildings, Civ VI's barbarian scout loop.
- Unit-sight effects of terrain other than height (no "+1 sight on hills").
- Barbarian camps at generation (ruling B6) and pre-revealed villages.
- Desert-, tundra- or snow-start biases; a turn-1 "new map, same settings" restart is a setup feature of victory-flow.md, not a map rule.

## 11. Derivation

- **Sizes, land shares, polar rows and edge water:** mapgen.md 3.1 to 3.3 (Civ VI Duel and Tiny dimensions, about 570 tiles per major); land shares 40% and 42% and the shaping functions from Civ VI and Unciv as checked in `plan/research/_work/checks/map_check.py`.
- **Layouts:** ruling B8 replaces mapgen.md's 2+1 three-civ layout with 3+0. Because 3 and 4 majors then share mainland A, A gets a larger share of the land (620 to 720 permille) and the split column moves east. The scratch check `plan/research/_work/spec/map/layout_check.py` (output `layout_out.md`, 20 maps per configuration) found, for every configuration of table 3.1: land accepted at the first or second noise attempt, start distance D met in 100% of maps once placement retries precede relaxation (`retry_check.py`), land-share ratios at most 1.30, at least 5 expansion sites per major (median of the smallest: 6 on Small 3+0, 8 on Medium 4+0, 10 on Large 4+0), the maximum city-state counts of table 3.1 placed in 100% of maps without relaxing spacing, and all natural wonders at spacing 8.
- **Start distance D:** ruling section C states 12 on Small and 11 on Medium and Large; the map check's own column labels D by type (12 Pangaea, 11 Continents). This document follows the ruling; the layout check confirms both values are met on every size.
- **Terrain, relief and features:** mapgen.md 3.4 (Civ VI shares with tundra and snow reduced because cold starts are the top restart trigger; hills 18% and mountains 8% are its design values); features Civ VI; BBS equator cap. Grassland is the remainder (41% of land) because exact counts are assigned to the other four terrains first.
- **Rivers:** edge rivers as Civ V and VI (mapgen.md 3.5), walking corners downhill toward the sea. The target of 25% river tiles matches the economy check's assumption that rivers touch 25 to 35% of flat tiles, on which its housing and Commercial Hub calibration rests.
- **Resources:** Civ VI densities (29% of valid plots: luxury 20%, strategic 19%, bonus 61%; mapgen.md 1.3), Civ V start luxuries (2 regional copies) and minor-civ luxury, BBS strategic guarantees within 3 rings for Horses and Iron and ruling C's "Niter, Coal and Oil within 6 tiles". The sea luxury rate is 1 per 50 coast tiles rather than mapgen.md's 1 per 40 because the measured coast counts (133 to 206) would otherwise give 3 to 5 instead of the 2 to 4 that report intended. Legal tiles follow Civ VI's valid terrains, narrowed so every listed tile can take the resource's improvement.
- **Start rules:** Civ VI hard rules made one step stricter (Balanced), the Unciv/Civ V site score simplified to a weighted yield sum with the bonuses ai.md ranks (river above hill above coast), BBS floors and mean balancing replaced by one score-balancing loop with the 0.90 threshold of mapgen.md 3.11, and Unciv's bias order. Jittered retries exist because the start stage is otherwise deterministic, so a retry on the same land would repeat itself.
- **Natural wonders, city-states, villages:** ruling B7 counts; trade report 3.4 placement rules and per-wonder terrain; ruling C distances (7 and 6 for city-states, 8 between wonders); natural wonders 6 from starts instead of 5 so that no starting unit can see one at creation (MAP-990); `nw6_check.py` placed every wonder at spacing 8 with this distance on the tightest configurations. Villages: world-systems.md 3.5 (one at 3 to 6 tiles from each start) and Civ VI `GoodyRange` 3.
- **Camp sites:** ruling B6 distances (5 from cities, 6 between camps), Civ V and Unciv unseen-tile rule and 4-tile block radius (world-systems.md 1.3, 3.4).
- **Sight:** Civ VI base sight 2, Scout and Settler 3 (ruling C, late-units-naval.md 3.5), Caravel 3 (ruling C), Ironclad and Destroyer 3 (late-units-naval.md 1.2); embarked 2; Unciv's ring-by-ring line of sight with mapgen.md 3.12's heights (flat 0, hills 1, mountain 2, woods and rainforest +1 on the tile only, so a wooded hill blocks like a mountain), matching the registry's sight heights; the ring R+1 rule is Civ VI's "a tile one beyond range is visible if taller"; territory plus one ring as in Unciv. Scripted checks of tests 5 to 7: `plan/research/_work/spec/map/los_check.py`.

## 12. Tuning notes

- **Watch in `mapgen-batch`:** placement attempts (target mean below 3), land-share ratios near 1.30 and expansion ratios near 1.40 (both bind in the layout check), slot-0 site value against the others, natural wonder fairness misses, generation time on Large, `shortfalls` per resource.
- **Watch in AI-only autoplay (testing-balance.md):** win share per start slot (no slot above 1.5 times its share over 200 games), the turn each major reaches 5 and 7 cities (the economy check assumes 6 to 7), cities founded on mainland B by turn 100 in `k+0` layouts, barbarian camp counts against ruling B6's cap.
- **First knobs:** start failures → `START_COMBOS_EVALUATED`, then `START_CANDIDATES`; crowded 3+0 and 4+0 mainlands → `shareA`, then `split`; poor starts → `SCORE_BALANCE_PERMILLE` and `NORMALIZE_MAX_ACTIONS`; too much rough land → `HILLS_SHARE`, `FEATURE_BAND_CAP`; housing and Commercial Hub balance → `RIVER_TILE_SHARE`; strategic scarcity → `STRATEGIC_SHARE` before touching slots (units-combat.md).
- Fixed by rulings and not tuned here: sizes, D, `CITY_SITE_SPACING`, city-state and wonder counts and distances, village count, camp distances, Niter/Coal/Oil radius.
