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
| Impassable tile | TILE-040, quoted: relief `mountain`, or a natural wonder whose WORLD definition is impassable, or feature `feat.ice` |
| Passable land tile | land tile that is not impassable |
| Coastal tile | TILE-110, quoted: land tile adjacent to at least one `ter.coast` or `ter.ocean` tile (a lake does not count; TECH `found_coastal_city` uses this). TILE-110 is the definition; this row only repeats it |
| Fresh water | TILE-100, quoted: land tile with at least one river edge, or adjacent to a `ter.lake` tile (Crater Lake included), or adjacent to a tile with `feat.oasis` (`hasFreshWater`; cities.md housing reads it). TILE-100 is the definition; this row only repeats it |
| River tile | land tile with at least one river edge (`Tile.rivers != 0`) |
| Landmass | maximal set of land tiles connected through neighbours; `Tile.landmass` is its id (MAP-270) |
| Mainland | the landmass a layout assigns majors to (MAP-120); one on Pangaea, two on Continents (A and B) |
| Island | any landmass that is not a mainland |
| Share of a start | the passable land tiles whose path distance to that start is smaller than to every other start (ties go to the start earlier in CivId order, or in the combination's tile order before assignment) |

- **MAP-030** `mapgen` writes every `Tile` field of `map.tiles`, `map.rivers` and `map.starts` (ARCH Table 3.6). After `createGame`, `terrain`, `relief`, `rivers`, `naturalWonder`, `landmass` and `waterBody` never change; `feature` and `resource` change only through tiles-improvements.md (feature removal and harvesting, TILE-700 and TILE-760), cities.md (founding, which calls TILE-780's `clearTileForSite`) and districts-buildings-wonders.md (district and wonder placement, which calls `clearTileForSite`); every other field belongs to the systems ARCH names.
- **MAP-040** Exports. Each module below sits at its ARCH Table 3.1b order and imports values only from earlier systems (ARCH-100); it reads other systems' slices only through their types.
  - `rules/map` (order 10) exports one set of tile selectors for every system and the AI. It is the union of this document's selectors and TILE-140's, under TILE-140's names where both name the same thing: `isLand(state, tile)`, `isWater(state, tile)`, `isShallowWater(state, tile)` (TILE-120), `isImpassable(state, tile)` (TILE-040), `isPassable(state, tile)` (not impassable), `isPassableLand(state, tile)`, `isWorkable(state, tile)` (TILE-050), `isCoastal(state, tile)` (TILE-110), `hasFreshWater(state, tile)` (TILE-100), `hasRiver(state, tile)`, `riverBetween(state, a, b)` (TILE-030), `riverEdges(state, tile)` (the 6-bit `Tile.rivers` mask), `pathDistances(state, sources, maxSteps)`, `landmassSize(state, id)` and `baseTileValue(rules, t)` (MAP-540). `baseTileValue` reads only the yield columns of `terrains.json`, `features.json` and `resources.json` (TILE tables 3.1, 3.2 and 3.4) and imports nothing from `rules/tiles`. `mapgen` and `siteValue` both use it.
  - `rules/visibility` (order 30) exports `isVisible(ctx, civ, tile)`, `isExplored(state, civ, tile)`, `seenTile(state, civ, tile)`, `visibleTiles(ctx, civ)`, `refreshCiv(state, ctx, civ, unit)`, `revealTiles(state, ctx, civ, tiles)`, `refreshSeenTile(state, ctx, civ, tile)` and `initialVisibility(state, ctx)` (MAP-930 to MAP-990). It also exports `isLegalCampSite(state, ctx, tile)` (MAP-870), because that rule needs every civilization's visible set.
  - `rules/tiles` (order 50) exports `siteValue(state, ctx, civ, tile)` (MAP-540), because that rule needs strategic-resource visibility (TILE-410), which depends on `rules/tech` (order 40). MAP-540 specifies it; the tiles work package implements it.

### 2.2 Sizes, types, layouts and the generator contract

- **MAP-100** The three map sizes and two map types are the rows of tables 3.1 and 3.2. A game's size fixes width, height, the allowed number of major civilizations, the default and maximum city-state counts and the start distance `D` (`START_MIN_DISTANCE` per size).
- **MAP-110** `createGame` refuses a setup (error `ERR_MAPGEN_SETUP`, naming the field) when the number of majors is outside the size's `civsMin` to `civsMax`, when `cityStateCount` is outside 0 to `cityStatesMax`, or when `mapType` is not `maptype.continents` or `maptype.pangaea`. A "Random" map type or civilization offered by the setup screen (victory-flow.md) is resolved with the `setup` stream before generation; `mapgen` always receives concrete types. The default `cityStateCount` is ruling B7's: 3, 5, 6 for 2, 3, 4 majors.
- **MAP-120** Layouts. On Pangaea every major starts on the single mainland. On Continents the layout depends on the number of majors (ruling B8): 2 majors `2+0`, 3 majors `3+0`, 4 majors `4+0`, except that 4 majors use `2+2` when `setup.flags.continentsTwoPlusTwo` is true. `k+0` puts all majors on mainland A and leaves mainland B unclaimed; `2+2` puts two start tiles on each mainland, and MAP-600 decides which majors take them. Layout parameters are table 3.3. The flag defaults to false. The planner makes it default to true only after gate G19 (ai.md AI-990) has passed two consecutive weekly runs (testing-balance.md TEST-720; rulings B8 and B11).
- **MAP-130** Generator contract: `generateMap(setup, majors: { civ: CivId; civType: CivTypeId }[], rules) => MapGenResult` with `MapGenResult = { map: MapState; cityStateSites: TileIndex[]; naturalWonders: Record<NaturalWonderId, TileIndex[]>; villages: TileIndex[]; log: MapGenLog }`. `map.starts[civ]` is the start tile of each major; `createGame` founds no city there (the first Settler stands on it). The j-th selected city-state (0-based; city-states.md owns the selection, CS-070) is founded on `cityStateSites[j]`. WORLD's `init` copies `naturalWonders` and `villages` into the world slice. `MapGenLog = { landAttempts, landMaps, placementAttempts, fallback: boolean, failedChecks: string[], relaxedStartDistance: number | null, nwSpacingRelaxed: number, shortfalls: Record<ContentId, number> }`, where `landAttempts` counts every land attempt made (MAP-260), `landMaps` counts the land maps that placements ran on (MAP-890), and `placementAttempts` counts every placement generated across all land maps, fallback placements included (MAP-890). It holds no time: rules code reads no clock (ruling D2, ARCH-580), and `tools/mapcheck.ts` measures `generateMap` with `performance.now()` outside rules code (MAP-900). It is not stored in `GameState`; the debug API exposes it as `__game.mapLog` and the batch test reads it.
- **MAP-140** Determinism: generation reads only its inputs and draws randomness only from `rngFor(seed, 'map', key, attempt)` (ARCH Table 3.12) with the keys of table 3.14; it uses no floating point and no clock. Noise is the integer `fbm` of MAP-145, sampled at `x = 8·col + 4·(row & 1)`, `y = 7·row` (one column is 8 units, one row 7 units, which approximates the hex aspect ratio within 1%), with the octaves and wavelength of table 3.4; a wavelength in tiles is passed as `wl = 8 × tiles` units. The four seed words of a field are the first four `nextU32` draws of `rngFor(seed, 'map', 'noise:' + field, a)`. A field is computed only for the tiles of its table 3.4 "Normalised over" column and is normalised over exactly those tiles to permille: `pm = trunc(1000 × (v − vmin) / (vmax − vmin))`, with `vmin` and `vmax` taken over those tiles, or 0 everywhere when `vmax = vmin`; other tiles have no value for that field and no rule reads one. Same setup, same map: `hashState` of the created game is identical across runs and engines.
- **MAP-145** Noise function. `src/core/noise.ts` (the integer value noise of ARCH-610) implements exactly this. All operations marked 32-bit use JavaScript's 32-bit integer semantics (`^`, `>>>`, `Math.imul`), and a result marked unsigned is taken `>>> 0`; every other operation is exact integer arithmetic below 2^53.
  - `fmix32(h)`: `h ^= h >>> 16; h = imul(h, 0x85EBCA6B); h ^= h >>> 13; h = imul(h, 0xC2B2AE35); h ^= h >>> 16`; return `h >>> 0`.
  - `hash32(seed, i, gx, gy)` for `seed: u32[4]`, octave `i` and lattice point `(gx, gy)`: `h = fmix32(seed[0] ^ imul(gx, 0x9E3779B1))`; `h = fmix32(h ^ seed[1] ^ imul(gy, 0x85EBCA77))`; `h = fmix32(h ^ seed[2] ^ imul(i + 1, 0xC2B2AE3D))`; return `fmix32(h ^ seed[3])`.
  - Lattice value `lat(i, gx, gy) = hash32(seed, i, gx, gy) >>> 16` (0 to 65535). Smoothstep on a 1024 scale: `s(f) = trunc(f × f × (3072 − 2f) / 1048576)` for `0 <= f <= 1024`.
  - `fbm(seed, x, y, octaves, wl)`: `total = 0`; for each octave `i = 0 .. octaves − 1`: `cell = max(1, wl >> i)`; `gx = idiv(x, cell)`, `fx = trunc(1024 × (x − gx × cell) / cell)`; `gy = idiv(y, cell)`, `fy = trunc(1024 × (y − gy × cell) / cell)`; `sx = s(fx)`, `sy = s(fy)`; `top = lat(i, gx, gy) × (1024 − sx) + lat(i, gx + 1, gy) × sx`; `bottom = lat(i, gx, gy + 1) × (1024 − sx) + lat(i, gx + 1, gy + 1) × sx`; `value = trunc((top × (1024 − sy) + bottom × sy) / 1048576)` (0 to 65535); `total += value × (1 << (octaves − 1 − i))`. Return `total`. The amplitude halves and the cell halves from one octave to the next (persistence 1/2, lacunarity 2). Section 9 test 18 gives reference values.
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
- **MAP-260** A land attempt that fails MAP-250 is discarded and stage 1 reruns with `a + 1`, up to `LAND_ATTEMPTS_MAX` attempts in total (MAP-890). If no land attempt passes MAP-250, the attempt with the highest **mainland share** is used as the only land map (ties: the earliest attempt). The mainland share is the largest landmass's permille of `L` on Pangaea, and on Continents the smaller of mainland A's permille of side A's land and mainland B's permille of side B's land. Placement then runs on that land map as usual (MAP-890), F14 is recorded as failed, and `fallback` is true.
- **MAP-270** At the end of stage 4, landmasses are numbered 1, 2, ... by size descending, ties by their lowest `TileIndex`; `Tile.landmass` is 0 for water. Water regions are numbered the same way into `Tile.waterBody` (0 for land). Mainland ids are recorded for the later stages. Natural wonder placement changes no id except Crater Lake (MAP-690).

### 2.4 Relief

- **MAP-300** `ridge = 1000 − |2 × nRelief − 1000|` (the `relief` noise field). Land tiles are ranked by `ridge` descending, ties by lower `TileIndex`: the first `roundHalfUp(L × MOUNTAIN_SHARE, 1000)` get relief `mountain`, the next `roundHalfUp(L × HILLS_SHARE, 1000)` get `hills`, the rest `flat`. Mountain chains follow the ridges.
- **MAP-310** Passes: for each landmass in ascending id, while its passable land tiles form more than one connected component:
  1. Among the components other than the largest (most tiles, ties by lowest `TileIndex`), choose the one holding the lowest `TileIndex`.
  2. Queue all tiles of the chosen component in ascending `TileIndex`, each without a parent. Search breadth-first, first in first out: take the first tile of the queue and examine its neighbours in direction order 0 to 5. A neighbour that is a passable tile of any other component ends the search; that neighbour is the **reached tile**, and its parent is the tile being examined. A neighbour that is a mountain of the same landmass and not yet queued is appended to the queue, with the examined tile as its parent (a tile's parent is the tile that first queued it).
  3. Follow the parent chain from the reached tile back to the chosen component; every mountain on it becomes `hills`.
  
  The search always ends, because a landmass is connected and every path out of the chosen component reaches another component through mountains only; each round therefore merges at least two components, and the loop ends when the landmass has one passable component. Afterwards every landmass's passable tiles are connected. Section 9 test 19 is a worked example.

### 2.5 Climate and base terrain

- **MAP-340** Latitude in permille: `lat(row) = trunc(1000 × |2·row − (H − 1)| / (H − 1))` (0 at the equator, 1000 at the top and bottom rows). Perturbed latitude: `latP = lat + trunc(2 × LAT_JITTER × nTemp / 1000) − LAT_JITTER`.
- **MAP-350** Base terrain of every land tile (mountains and hills included), with exact counts taken from `L` (table 3.5):
  1. Rank land tiles by `latP` descending (ties lower `TileIndex`): the first `n(SNOW_SHARE)` become snow, the next `n(TUNDRA_SHARE)` tundra, where `n(s) = roundHalfUp(L × s, 1000)`.
  2. Of the rest, tiles with `DESERT_LAT_MIN <= latP <= DESERT_LAT_MAX` are ranked by `1000 − nMoist` descending (driest first); the first `n(DESERT_SHARE)` (or all of them if fewer) become desert.
  3. Of the rest, rank by `nPlains` descending; the first `n(PLAINS_SHARE)` become plains.
  4. All remaining land tiles become grassland.

### 2.6 Lakes, coast and rivers

- **MAP-400** Extra lakes: `idiv(L, LAND_PER_EXTRA_LAKE)` lakes. For each, draw a seed tile uniformly from the flat land tiles at distance at least 2 from every water tile and at least 3 from every lake tile (list sorted by `TileIndex`), draw a size `rng.int(1, EXTRA_LAKE_MAX_TILES)`, and add tiles one at a time: the next tile is the lowest-index flat land neighbour of the lake that is at distance at least 2 from every water tile that is not part of this lake (other lakes included). An extra lake therefore never touches other water and stays a water body of at most `EXTRA_LAKE_MAX_TILES` tiles, within `LAKE_MAX_TILES` and TILE-120. Lake tiles get `ter.lake`, relief flat, no feature. A lake whose tiles would split the passable tiles of its landmass is undone and not retried. No seed tile: stop.
- **MAP-410** Every non-lake water tile adjacent to a land tile is `ter.coast`; every other non-lake water tile is `ter.ocean`. On Continents the central three columns of the split band are therefore always ocean, so no coast path joins A and B (coast-only ships and embarked units cross only after `tech.navigation`).
- **MAP-420** River geometry. Rivers lie on edges between two land tiles. Corner `K(t, d)` of tile `t` is the corner between its edges toward `Dir d` and `Dir (d + 1) mod 6`; it is shared by `t`, `n_d = nb(t, d)` and `n_{d+1} = nb(t, d + 1)` (it is also `K(n_d, d + 2)` and `K(n_{d+1}, d + 4)`). The three edges at `K(t, d)` are `(t, d)`, `(t, d + 1)` and `(n_d, d + 2)`; edge `(t, d)` joins corners `K(t, d − 1)` and `K(t, d)`. A corner is identified by the set of its tiles; a corner that touches a missing (off-map) tile or a water tile is a **water corner**.
- **MAP-430** River elevation: `elev(t) = landPm(t) + RIVER_HILL_ELEV × [hills] + RIVER_MOUNTAIN_ELEV × [mountain]`, where `landPm` is `e` (MAP-220) normalised to permille (MAP-140 formula) over the land tiles after MAP-240, the same tile set as table 3.4. The elevation of a corner whose three tiles are land is the sum of `elev` over them (at least 0), and its `dW` is the smallest distance from any of its tiles to a water tile. A water corner (MAP-420) has elevation −1, lower than every land corner, and `dW = 0`; `elev` is never read for a water or missing tile. A valid candidate edge whose far corner is a water corner is therefore always chosen first (MAP-440). Sources are land tiles with relief hills or mountain at distance at least `RIVER_SOURCE_WATER_DIST` from every water tile and at least `RIVER_SOURCE_RIVER_DIST` from every river tile, shuffled with the `rivers` stream (list sorted by `TileIndex` first); a tile stops being a source once it fails these conditions.
- **MAP-440** River walk from source `s`: the start corner is the corner of `s` with the highest corner elevation (ties lowest `d`). At each corner the candidate edges are the edges at that corner, except the edge just used; an edge is valid when both its tiles are land, it carries no river yet and this river has not used it. Among valid candidates choose the one whose far corner has the lowest elevation; ties the lower `dW`; ties the lower canonical edge key (lower `TileIndex` of its two tiles, then the direction from that tile). Take the edge and move to its far corner. The walk ends with a **mouth** when the new corner is a water corner, with a **join** when the new corner touches an edge of an earlier river, with a **dead end** when no candidate is valid, or when the river has `RIVER_MAX_EDGES` edges.
- **MAP-450** A river is kept when it ended with a mouth or a join and has at least `RIVER_MIN_EDGES` edges; otherwise it is discarded and its edges are not written. Sources are tried in order until the river tiles reach `roundHalfUp(L × RIVER_TILE_SHARE, 1000)` or the sources run out.
- **MAP-460** A kept river sets bit `d` of `Tile.rivers` on `t` and bit `(d + 3) mod 6` on `nb(t, d)` for each edge `(t, d)`, and appends `RiverPath { id, edges }` to `map.rivers` (ids 1, 2, ... in creation order; edges source to mouth, each as `[lower TileIndex, direction from it]`).
- **MAP-470** Every flat desert tile with at least one river edge and no feature gets `feat.floodplains`.

### 2.7 Features

- **MAP-480** Ice: every `ter.ocean` tile in row 0 or row `H − 1` gets `feat.ice`; every other `ter.ocean` tile with `row < P` or `row >= H − P` gets ice when its `ice` noise is at least `ICE_NOISE_MIN`. Coast tiles never get ice.
- **MAP-490** Land features, in this order, each with an exact count `n(RAINFOREST_SHARE)`, `n(MARSH_SHARE)`, `n(WOODS_SHARE)`, `n(OASIS_SHARE)` (table 3.6) or all eligible tiles if fewer: rainforest (eligible: flat or hills, grassland or plains, `lat < RAINFOREST_LAT_MAX`, no feature; ranked by `nRain` descending), marsh (flat grassland, no feature; ranked by `nMoist` descending), woods (flat or hills, grassland, plains or tundra, no feature; ranked by `nWoods` descending), oasis (flat desert, no feature, no river edge, not adjacent to water or to another oasis). Rainforest, marsh and woods walk their ranking from the top and take each eligible tile until the count is reached or the ranking ends; ties in a ranking go to the lower `TileIndex`. Oasis repeats `n(OASIS_SHARE)` times: list the eligible tiles (re-evaluated after each placement, so a new oasis makes its neighbours ineligible) in `TileIndex` order and take the one at index `rng.int(0, count − 1)` (`features` stream); it stops early when no tile is eligible. Mountains, snow, lakes and other water never get a land feature.
- **MAP-500** Band cap: while rainforest and then woods are chosen, rows are grouped into bands (`band = idiv(row, FEATURE_BAND_ROWS)`, with `landTilesInBand` counted after stage 4); a tile whose band already holds `trunc(FEATURE_BAND_CAP × landTilesInBand / 1000)` woods plus rainforest tiles is skipped, and the walk continues down the ranking until `n` tiles are chosen or the ranking ends. Any shortfall below `n` is not made up elsewhere and is added to `shortfalls` under the feature's ID.

### 2.8 Start positions

- **MAP-530** Start candidates. A tile is a candidate when all of these hold:
  1. It is on a mainland that the layout gives majors to, is passable land, its relief is flat or hills and its terrain is not snow.
  2. `trunc(START_ROW_EXCLUSION × H / 1000) <= row < H − trunc(START_ROW_EXCLUSION × H / 1000)`.
  3. It has fresh water or is coastal.
  4. Ring 1 holds at most `START_R1_IMPASSABLE_MAX` impassable tiles, at most `START_R1_WATER_MAX` water tiles (a missing tile counts as water), at most `START_R1_WATER_IMPASSABLE_MAX` of both together, at most `START_R1_DESERT_MAX` desert tiles without floodplains and no snow.
  5. Rings 1 and 2 hold at most `START_R12_COLD_MAX` tundra or snow tiles.
  6. At least `START_REACH_MIN` passable land tiles (itself included) are within path distance `START_REACH_STEPS`.
  No civilization is exempt from these limits; start biases only choose among accepted sites (MAP-600).
- **MAP-540** Tile value and site value. `v`, `S` and every good-tile or food-tile sum of this document are in whole units: base yields are stored in tenths (D3) and divided by 10, which is exact because every base yield part is a whole number.
  - `v(t) = TILE_VALUE_WEIGHTS[food] × food + TILE_VALUE_WEIGHTS[production] × production + TILE_VALUE_WEIGHTS[gold] × gold` (weights 3, 3, 1), from the tile's **base yields**: the terrain, relief, feature and resource parts of TILE-200 (TILE tables 3.1, 3.2 and 3.4), every resource counted whether or not it is visible; no improvement, no effect, no adjacency, no river gold. An impassable tile, a snow tile or an ice tile has `v = JUNK_TILE_VALUE` (−2). `baseTileValue(rules, t)` (`rules/map`, MAP-040) computes `v` for any `t = { terrain, relief, feature, resource, naturalWonder }`, a `Tile` or a composed view of one.
  - The site value of tile `s` is `S(s) = SITE_RING_WEIGHTS[1] × Σ v(ring 1) + SITE_RING_WEIGHTS[2] × Σ v(ring 2) + SITE_RING_WEIGHTS[3] × Σ v(ring 3) + SITE_FRESH_WATER_BONUS × [fresh water] + SITE_COASTAL_BONUS × [coastal] + SITE_HILLS_BONUS × [relief hills]` (ring weights 3, 2, 1). During generation every tile counts with its current state.
  - The selector `siteValue(state, ctx, civ, tile)` (`rules/tiles`, MAP-040; `civ` is a major) computes the same formula from what `civ` knows. A visible tile uses the current tile. A fogged tile uses its current terrain, relief and natural wonder (they never change, MAP-030) with `Civ.seen[tile].feature` and `Civ.seen[tile].resource`. An unexplored tile counts 0. A strategic resource that `civ` cannot see (TILE-410) counts as absent. The fresh-water, coastal and hills bonuses use the current tile and count only when `tile` itself is explored. It returns a `Breakdown` (section 7). Using the snapshot for fogged tiles keeps fog fair (ARCH-650).
- **MAP-550** Candidate list per start mainland: candidates sorted by `S + jitter` descending (ties lower `TileIndex`), taken greedily while skipping any tile at distance less than `START_CANDIDATE_SPACING` from one already taken, up to `START_CANDIDATES` tiles. `jitter` is 0 in placement attempt `b = 0`, and `rng.int(0, START_JITTER)` per candidate (`starts` stream, drawn in `TileIndex` order) for `b >= 1`.
- **MAP-560** Combination search: every set of start tiles with the layout's count per mainland, one tile per major, drawn from the candidate lists (for `2+2`, every pair from A combined with every pair from B), whose smallest pairwise distance `dmin` is at least `D`. Each set gets `O = START_OBJ_DMIN_WEIGHT × min(dmin, D + START_DMIN_CAP) + Smin − START_OBJ_SPREAD_WEIGHT × (Smax − Smin)` (weights 10 and 2), with `S` including jitter. Sets are sorted by `O` descending, ties by their tile lists (sorted ascending) compared lexicographically, and checked in that order against MAP-570 and MAP-580, at most `START_COMBOS_EVALUATED` sets. The first set that passes is chosen. If none passes, the placement attempt fails (MAP-890). `D` is relaxed only in the fallback of MAP-890.
- **MAP-570** Land share: assign every passable land tile at path distance at most `LAND_SHARE_STEPS` from some start of the set to its nearest start (share ties as in MAP-020) and count, per start, the tiles with `v >= SHARE_TILE_MIN_VALUE` (3). The set passes when `100 × max <= LAND_SHARE_RATIO_MAX × min`.
- **MAP-580** Expansion room: for each start, walk the tiles of its share (no distance limit) in order of path distance, ties lower `TileIndex`, and mark a tile as a city site when it is passable land, not snow, at distance at least `CITY_SITE_SPACING` from the start and from every site already marked for that start, and has at least `CITY_SITE_MIN_PASSABLE` passable land tiles within distance 2 (itself included). The set passes when every start has at least `EXPANSION_SITES_MIN` sites and `100 × max <= EXPANSION_RATIO_MAX × min`.
- **MAP-590** The chosen set's site values without jitter are recorded for MAP-840 and the log.
- **MAP-600** Assignment of majors to the chosen tiles (all mainlands together): majors with a start bias (civilizations.md, schema table 3.10) go first, ordered by their strongest tier (1 before 2 before 3), then CivId; each takes the free tile with the highest bias score, ties lower `TileIndex`. Majors without a bias then go in CivId order; each takes the free tile at index `rng.int(0, free − 1)` of the free tiles sorted by `TileIndex` (`assign` stream). Bias score = Σ over the civilization's bias entries of `BIAS_TIER_WEIGHT[tier] × matches`, with `matches` from table 3.10. The human is assigned like any other major.
- **MAP-610** `map.starts[civ]` is the assigned tile. The tiles that produced a positive `matches` for the assigned civilization's biases are **bias tiles** of that start. Normalisation (MAP-820 to MAP-850) never changes a bias tile's terrain, relief or feature: MAP-800 excludes bias tiles from conversion tiles. Adding a resource to a bias tile ("add a food bonus") is allowed, because it changes no bias match. MAP-810's choke fix applies to every mountain, bias tile or not; a mountain that becomes hills keeps its river edges, so no `river` match changes.

### 2.9 City-state sites

- **MAP-630** City-state sites are placed after starts, `n = setup.cityStateCount` of them. (In this section `n` is the city-state count; `k+0` names a layout by its number of majors, MAP-120.)
- **MAP-640** A tile is a legal city-state site when: it is passable land with relief flat or hills, not snow; it is on a landmass of at least `CS_MIN_LANDMASS` tiles; it satisfies MAP-530 item 2; ring 1 holds at most `CS_R1_IMPASSABLE_MAX` impassable and at most `CS_R1_WATER_MAX` water tiles; and it is at distance at least `CS_MIN_DIST_MAJOR` from every start and at least `CS_MIN_DIST_CS` from every placed city-state site.
- **MAP-650** Order and choice. In a `k+0` Continents layout, the first `ceil(n / 2)` sites go on mainland B and the next `floor(n / 2)` on mainland A, each on its mainland while that mainland has a legal tile, otherwise on any legal tile. In every other layout each site may go on any legal tile. For each site, every allowed legal tile scores `100 × min(dmin, CS_SPREAD_CAP) + rng.int(0, CS_SCORE_JITTER)` (`citystates` stream, tiles in `TileIndex` order), where `dmin` is the distance to the nearest start or placed site; the highest score wins, ties lower `TileIndex`. Spacing is never relaxed: if no legal tile exists, the remaining sites are not placed and the placement fails F10, which forces a retry (MAP-890); only the MAP-890 fallback can start a game with fewer sites. A site's own tile loses its feature. This keeps half the city-states (rounded down) reachable by land from turn 1 in `k+0` layouts, while mainland B gets its own share for the Renaissance landings (mapgen.md 3.3).

### 2.10 Natural wonders

- **MAP-670** The number of natural wonders is the number of majors plus 1 (ruling B7). The seven wonders of the registry are shuffled with the `wonders` stream (in registry order first) and tried in that order; a wonder with no legal site is skipped; placement stops when the number is reached. If the whole pool has been tried and the number is not reached, a second pass tries the skipped wonders again in the same order, with MAP-680's `NW_MIN_DIST_NW` replaced by `NW_MIN_DIST_NW_FALLBACK` and every other MAP-680 and MAP-690 condition unchanged, and stops when the number is reached. `nwSpacingRelaxed` is the number of wonders placed in the second pass (0 when it does not run or places none). The fallback spacing is below ruling C's 8 between wonders; F11 accepts it on a single map, and MAP-900 item 7 caps how many batch maps may use it. If the number is still not reached, acceptance fails (MAP-880 F11).
  - At full spacing, try the entire pool with fair sites before permitting unfair sites. With exactly two majors, try up to four seeded wonder layouts for the same placement, keeping the one with the most wonders, then the fewest relaxed placements, then the fewest unfair sites; an exact tie keeps the first layout. Stop on a full layout with no relaxed or unfair sites.
- **MAP-680** Every tile of a natural wonder site must: satisfy that wonder's row in table 3.9; be at distance at least `NW_MIN_DIST_START` from every start and at least `NW_MIN_DIST_CS` from every city-state site; be at distance at least `NW_MIN_DIST_NW` from every tile of every placed natural wonder; carry no river edge if it is land; the site as a whole must have at least `NW_MIN_ADJ_PASSABLE` passable land tiles adjacent to it; and after placement the passable tiles of every landmass must still be connected (an impassable wonder or Crater Lake may not cut a pass). A site is **fair** when, with `d1 <= d2` the two smallest distances from its first tile to starts, `d2 − d1 <= NW_FAIR_GAP` (always fair with one start). Two-tile sites are ordered pairs `(t, u)` of adjacent tiles with `t < u`; the first tile is `t`.
- **MAP-690** Choice: among the legal sites (only the fair ones if any are fair), score `100 × min(dNW, NW_SPREAD_CAP) + rng.int(0, NW_SCORE_JITTER)`, with `dNW` the distance to the nearest placed natural wonder tile (`NW_SPREAD_CAP` if none); highest wins, ties lower first tile. The wonder's tiles get `naturalWonder`, lose feature and resource, and change as table 3.9 says; Crater Lake's tile gets `landmass` 0 and a new `waterBody` id one above the highest.

### 2.11 Resources

- **MAP-700** Totals per map, from `E` = land tiles that are not mountains and not natural wonders, and `C` = `ter.coast` tiles, counted after stage 9: land luxuries `roundHalfUp(E × LUXURY_SHARE, 1000)`, strategic `roundHalfUp(E × STRATEGIC_SHARE, 1000)`, land bonus `roundHalfUp(E × BONUS_SHARE, 1000)`, sea luxuries `roundHalfUp(C, COAST_PER_SEA_LUXURY)`, sea bonus `roundHalfUp(C, COAST_PER_SEA_BONUS)`. Expected values are in table 3.8. `res.cinnamon` and `res.cloves` are never placed (city-states.md).
- **MAP-710** A tile is legal for a resource when it matches the resource's "Placed on" entry in TILE table 3.4 (TILE-420: the tile's feature is in the resource's feature list, or the tile has no feature and its terrain and relief are in the resource's terrain list), has no resource, is not a start, city-state site or natural wonder tile, satisfies the rule's own restriction (for example "land", "coast" or "of its share"), and is not excluded: no resource is placed at distance 1 of a start except by MAP-820, MAP-840 and MAP-850; the luxury fills and the strategic fill (both sentences of MAP-760, MAP-770, MAP-780) exclude distances 1 to `START_RES_DIST_MAX` of every start, so MAP-760's regional copies at distance 4 to 8 of their own start also stay out of distances 1 to 3 of every other start. "A random legal tile" is the tile at index `rng.int(0, n − 1)` of the legal tiles sorted by `TileIndex` (`resources` stream; all draws of stage 10 come from this one stream in rule order). A resource with no legal tile left is skipped and counted in `shortfalls`.
- **MAP-720** Luxury types. **Land luxury types** are the luxuries of table 3.7 with class "luxury (land)". For each start in CivId order, its **regional type** is drawn uniformly (index `rng.int(0, count − 1)` over the candidates in registry order) from the land luxury types that are not already a regional type and have at least `START_REGIONAL_COPIES` legal tiles at distance `START_RES_DIST_MIN` to `START_RES_DIST_MAX` of the start; if none has enough, it is the type with the most such tiles (ties registry order). Then `WORLD_LUXURY_TYPES` **world types** are drawn one after another, each uniformly (index `rng.int(0, count − 1)` over the remaining candidates in registry order) from the land luxury types that are nobody's regional type and not yet drawn, with no legal-tile condition. World type number j is the j-th drawn (0-based).
- **MAP-730** Start luxuries: each start gets `START_REGIONAL_COPIES` copies of its regional type and 1 copy of world type number `(start's CivId mod WORLD_LUXURY_TYPES)` (if it has no legal tile, the next world type that has one), each on a random legal tile at distance `START_RES_DIST_MIN` to `START_RES_DIST_MAX`. Legendary quality adds `LEGENDARY_EXTRA_LUXURY` more regional copies there.
- **MAP-740** Start strategics: each start gets one `res.horses` and one `res.iron` on random legal tiles at distance `START_RES_DIST_MIN` to `START_RES_DIST_MAX`, and one `res.niter`, `res.coal` and `res.oil` on random legal land tiles of its own mainland at distance `STRATEGIC_GUARANTEE_DIST_MIN` to `STRATEGIC_GUARANTEE_RADIUS`, chosen from its share when its share has a legal tile, otherwise from the whole range. If a guaranteed resource has no legal tile in its range, the poorest conversion tile in the range (MAP-800) is first changed to a tile that TILE table 3.4 allows: "convert to hills" (grassland or plains hills) for Iron and Coal; terrain plains with no feature (flat plains) for Horses and Niter; terrain grassland with `feat.marsh` for Oil.
- **MAP-750** City-state luxuries: each city-state site, in order, gets 1 copy of world type number `(site index mod WORLD_LUXURY_TYPES)` on a random legal tile at distance 1 to `CS_RES_DIST_MAX` (if none, the next world type with a legal tile there).
- **MAP-760** Luxury fill: each start gets `REGIONAL_EXTRA_COPIES` copies of its regional type on random legal tiles of its share at distance `REGIONAL_EXTRA_DIST_MIN` to `REGIONAL_EXTRA_DIST_MAX`. Then the remaining land luxuries (total minus placed, if positive) are placed one at a time, cycling through the world types in drawn order, each on a random legal tile at distance at least `SAME_TYPE_SPACING` from every copy of the same type.
- **MAP-770** Sea luxuries: the sea luxury total is placed alternately as `res.pearls` and `res.whales` (Pearls first) on random legal water tiles (TILE table 3.4: Pearls on coast or lake, Whales on coast) at distance at least `SEA_LUXURY_SPACING` from every other sea luxury.
- **MAP-780** Strategic fill: the remaining strategic total `r` (total minus every strategic copy placed so far, if positive) is split over `res.iron`, `res.horses`, `res.niter`, `res.coal`, `res.oil` in that order, type `i` (0 to 4) getting `idiv(r, 5) + [i < r mod 5]`; each copy goes on a random legal tile at distance at least `SAME_TYPE_SPACING` from every copy of the same type. TILE table 3.4 allows `res.oil` on coast; only this fill can put it there, because MAP-740's guarantees are land tiles.
- **MAP-790** Bonus fill: the land bonus total is split over the land bonus types by the weights of table 3.7 (`floor(total × weight / 100)`, the remainder one each in table order), and the sea bonus total into `res.fish` `roundHalfUp(total × FISH_SHARE_PCT, 100)` and `res.crabs` the rest. Each copy goes on a random tile among the legal tiles with the fewest adjacent resources (MAP-710 applies; bonus fills exclude distance 1 of starts only). If a type runs out of legal tiles, its remaining copies move to the next type of its class in table order (after Copper comes Wheat; Fish and Crabs swap). If every type of the class has no legal tile left, the fill stops and the remaining copies are added to `shortfalls` under the type that ran out last.

### 2.12 Normalisation

- **MAP-800** Start quality (`setup.startQuality`): `balanced` (default) runs MAP-810 to MAP-840; `standard` runs MAP-810 and MAP-820 only; `legendary` runs MAP-810 to MAP-850; every quality then runs MAP-855. Starts are processed in CivId order within each rule. Terms:
  - A **conversion tile** at distance d of a start is a passable land tile at that distance with relief flat, no resource, no river edge, no natural wonder, not snow, not the start and not a bias tile of that start; "the poorest" is the one with the lowest `v`, ties lower `TileIndex`. **Convert to hills** means relief hills, feature removed, and terrain plains if it was desert or tundra.
  - The **food bonus list** is `res.wheat`, `res.rice`, `res.cattle`, `res.sheep`, `res.bananas`, `res.fish`, in that order. A **food tile** is a tile with base food at least `FOOD_TILE_MIN_FOOD` (3) or holding a resource of the food bonus list.
  - **Add a food bonus** at distance d of a start or city-state site: the candidates are the pairs (tile, type) of a tile at distance d that has no resource and is not a start, city-state site or natural wonder tile, and a type of the food bonus list that TILE table 3.4 allows on it (TILE-420). Among the pairs whose resulting base food (tile plus resource) is at least `FOOD_TILE_MIN_FOOD` (for example Rice or Cattle on flat grassland, Rice on marsh, Sheep on grassland hills, Bananas on rainforest, Wheat on floodplains), take the pair whose tile has the lowest `v`, ties lower `TileIndex`, then the earlier type in the list. Only if there is no such pair, take the tile with the lowest `v` among all pairs (same ties) with the first type of the list that is allowed on it. If there is no pair at all, the action is not possible. This ignores MAP-710's start exclusions.
- **MAP-810** Every quality: a mountain (not a natural wonder) at distance at most `CHOKE_RADIUS` of a start and adjacent to a water tile becomes hills; the start tile loses its feature unless it is floodplains.
- **MAP-820** Every quality, per start: if no ring-1 tile has base production at least `R1_PRODUCTION_MIN` (2), the poorest ring-1 conversion tile becomes relief hills, terrain plains, feature removed (1 food, 2 production); if ring 1 has no conversion tile, nothing changes. Then, while fewer than `FOOD_TILES_MIN` tiles at distance 1 to 2 are food tiles, add a food bonus at distance 2, or at distance 1 when no food bonus can be added at distance 2; stop when neither is possible.
- **MAP-830** Balanced and Legendary: a **good tile** is a passable land or non-ice water tile with base food plus production at least `GOOD_TILE_MIN_FP` (3). While ring d has fewer good tiles than `GOOD_TILE_FLOOR[d]` (2, 3, 4 for d = 1, 2, 3), convert the poorest conversion tile of ring d to hills; stop for that ring when it has no conversion tile.
- **MAP-840** Balanced and Legendary: recompute `S` (no jitter) for every start. While `1000 × Smin < SCORE_BALANCE_PERMILLE × Smax`: take the lowest-scoring start that still has actions (ties CivId); if its total base food at distance 1 to 2 is at most its total base production there, add a food bonus at distance 2 (then 3), otherwise convert the poorest conversion tile at distance 2 (then 3) to hills; that counts one action. A start stops having actions after `NORMALIZE_MAX_ACTIONS` actions or when neither action is possible. The loop ends when no start has actions.
- **MAP-850** Legendary: each start then gets `LEGENDARY_FOOD_BONUSES` more food bonuses, each added at distance 2, or at distance 3 when none can be added at distance 2.
- **MAP-855** Every quality, city-state sites in index order: while fewer than `CS_FOOD_TILES_MIN` tiles at distance 1 to `CS_RES_DIST_MAX` of the site are food tiles (MAP-800), add a food bonus at distance 1, or at distance 2 when none can be added at distance 1; stop when neither is possible. A site therefore gets at most `CS_FOOD_TILES_MIN` food bonuses (the light city-state normalisation of mapgen.md 3.7). City-state sites are at least `CS_MIN_DIST_MAJOR` from every start, so these bonuses never fall within distance 3 of a start.
  - MAP-840 also tries ring 1 if rings 2 and 3 have no legal action, then tries the other action before ending the start's normalization.
  - After normalization, convert surplus hills to flat land toward `HILLS_SHARE`, farthest from any major start first (ties lower `TileIndex`). Exclude the first three rings of every start, city-state sites, bias tiles, and tiles with resources, features, rivers or natural wonders. Only convert tiles whose MAP-570 usable-land classification is unchanged.

### 2.13 Tribal villages and barbarian camp sites

- **MAP-860** When `setup.villages` is true, the map gets `roundHalfUp(landTiles × VILLAGE_SHARE, 1000)` villages (ruling B7; `landTiles` counted after stage 11). A legal village tile is passable land with no resource, no natural wonder and no village at distance less than `VILLAGE_SPACING`, at distance at least `VILLAGE_SPACING` from every start and every city-state site. First, each start in CivId order gets one village on a random legal tile of its mainland at distance `VILLAGE_SPACING` to `VILLAGE_NEAR_START_MAX`; then the rest go on random legal tiles anywhere (`villages` stream). What a village gives is world.md's.
- **MAP-870** `isLegalCampSite(state, ctx, tile)` (exported by `rules/visibility`, MAP-040) is true when all hold (world.md owns when and where among legal tiles a camp is created; no camp exists at generation, ruling B6): the tile is passable land on a landmass of at least `CAMP_MIN_LANDMASS` tiles; it has no owner, resource (hidden strategics included), improvement, district, city, unit, village or camp; it is at distance at least `CAMP_MIN_DIST_CITY` from every city of any civilization; at least `CAMP_MIN_DIST_CAMP` from every camp; more than `CAMP_BLOCK_RADIUS` from every tile in `world.campBlocks` whose block turn is at least the current turn; and it is not in the visible set of any living civilization other than the barbarians.

### 2.14 Acceptance, retries and the batch test

- **MAP-880** Every placement is checked against table 3.13 (checks F1 to F14) after stage 12. A placement passes when every check that applies to its options passes.
- **MAP-890** Retries: a failed placement reruns stages 7 to 13 with `b + 1` on the same land map, up to `PLACEMENT_ATTEMPTS_MAX` placements per land map. A placement that stops in stage 7 because a start mainland's candidate list (MAP-550) holds fewer tiles than the starts it needs, or because no set has `dmin >= D` (MAP-560), **abandons** its land map: the remaining placements on it are skipped (jitter rarely changes which tiles can lie `D` apart, so retrying there is wasted work). After a land map is exhausted or abandoned, a new land map is made from the next land attempt; at most `LAND_MAPS_MAX` land maps and `LAND_ATTEMPTS_MAX` land attempts are used. A placement that stops in stage 7 for any reason has no map to check and counts as failing all 14 checks of table 3.13.
  - For Balanced and Legendary starts, two consecutive trials that find separated sets but no fair combination also abandon the land map.
  - **Fallback** (`fallback` is true), when nothing passes: on the land map whose best placement failed the fewest checks (ties: the earliest land map), placement is rerun with `D − 1`, then `D − 2`, down to `START_MIN_DISTANCE_FLOOR`, one placement per value (attempt indices `b = PLACEMENT_ATTEMPTS_MAX`, `PLACEMENT_ATTEMPTS_MAX + 1`, ...); the first that passes every other check is kept and `relaxedStartDistance` is the `D` it used. If none does, the placement with the fewest failed checks among all placements made that got past stage 7 is used (ties: earliest attempt) and `failedChecks` lists them.
  - **Last resort**, when every placement, fallback included, stopped in stage 7: one more placement runs on the fallback land map with the next attempt index. A start mainland whose candidate list is short is filled up with its remaining tiles that satisfy MAP-530 item 1, by `S` descending (ties lower `TileIndex`), skipping tiles closer than `START_CANDIDATE_SPACING` to one already listed. MAP-560 then takes, among all sets, the one with the largest `dmin` (ties: highest `O`, then the tile lists as in MAP-560) without checking MAP-570 and MAP-580, and stages 8 to 13 run on it; `failedChecks` lists the checks it fails.
  
  When no land attempt passed MAP-250, MAP-260's best attempt is the only land map: abandoning or exhausting it leads straight to the fallback on it. The game always starts (ARCH section 5). `placementAttempts` counts every placement generated, on every land map, in the fallback and in the last resort.
- **MAP-900** Batch test (CI nightly job `mapgen-batch`, `tools/mapcheck.ts`, testing-balance.md TEST-750). Inputs: the 16 configurations of section 9 test 17 (every size, type and allowed number of majors, plus both 4-major Continents layouts), each with 100 seeds `"mapcheck-<n>"` for n = 0 to 99, the default city-state count, villages on, Balanced starts and every player's `civType` `'random'`, resolved by victory-flow.md VIC-030 like any setup (so start biases vary as in play), generated in Node. A map's placement attempts are its `MapGenLog.placementAttempts`: every placement generated on every land map, fallback and last resort included (MAP-130, MAP-890). Percentiles follow testing-balance.md TEST-460 (p99 is element `ceil(0.99n) − 1` of the ascending list). The job fails for a configuration unless all of these hold:
  1. At least `MAPCHECK_PASS_PCT` percent of its maps pass without fallback (so at full `D`).
  2. Mean placement attempts are below `MAPCHECK_MEAN_ATTEMPTS`, and their p99 is at most `MAPCHECK_P99_ATTEMPTS`.
  3. On Large, the p99 of generation time (measured outside rules code, MAP-130) is at most `MAPGEN_P99_MS`.
  4. Slot fairness: with `S` (MAP-540, no jitter) computed for each start on the final map, the mean over CivId slot 0's starts (`m0`) and the mean over all other slots' starts (`mRest`) satisfy `100 × |m0 − mRest| <= MAPCHECK_SLOT0_PCT × mRest`.
  5. Every terrain and relief share, averaged over the maps (F13 measurement), is within half its table 3.5 tolerance of the target.
  6. Unfair natural wonder sites (MAP-680) number at most `MAPCHECK_UNFAIR_NW_PER_100` over its 100 maps.
  7. Relaxed natural wonder spacing: the maps whose `MapGenLog.nwSpacingRelaxed` is above 0 (MAP-670), fallback maps included, are at most `100 − MAPCHECK_PASS_PCT` percent of its maps (at most 1 of 100 at the initial value). Natural wonders are therefore at least `NW_MIN_DIST_NW` (ruling C's 8) apart on at least `MAPCHECK_PASS_PCT` percent of each configuration's maps.
  
  It also reports, without gating, the share of maps where each biased civilization got a positive bias score, land maps used per map, and the mean `shortfalls` per resource.

### 2.15 Sight and visibility

- **MAP-910** Sight radius: each unit type's base sight is the Sight column of units-combat.md tables 3.1 and 3.2 (`units.json` `sight`, UNIT-040); table 3.11 repeats it and must equal it. A unit's sight is its base sight plus the sum of its `sight.flat` effects (promotions, abilities, great people), at least 1. An embarked unit's sight is `EMBARKED_SIGHT` (a units-combat.md constant, read from there) and ignores `sight.flat`.
- **MAP-920** Heights: a viewer's height `hv` is 1 when its tile has relief hills and 0 otherwise. A tile's blocking height `h(t)` is 0 for flat land and every water tile (ice and passable natural wonders included), 1 for hills, `MOUNTAIN_HEIGHT` for mountains and impassable natural wonders, plus `FEATURE_HEIGHT` for `feat.woods` or `feat.rainforest`.
- **MAP-930** Line of sight for a viewer on tile `v` with sight `R`: ring 1 is visible. For `d` from 2 to `R`, a ring-d tile `c` is visible when it has a neighbour `b` in ring `d − 1` that is visible from `v` and satisfies (`h(b) <= hv` or `h(c) > h(b)`). A ring-`(R + 1)` tile `c` is visible when it has a neighbour `b` in ring `R` that is visible from `v` and satisfies (`h(c) > h(b)` and `h(c) > hv`). The viewer's own tile is visible. Line of sight affects vision only; ranged attacks need only a visible target (ruling B9, units-combat.md).
- **MAP-940** A civilization's visible set is the union of: the line of sight of each of its units; every tile it owns and every tile adjacent to one (no line of sight); for barbarians, line of sight with radius `CAMP_SIGHT` from every camp tile; and its **vision grants**. A vision grant is the effect kind `vision.grant` with params `{ extent: 'territory' | 'full', giver: CivId }`, scope `civ`, returned by an effect provider (ARCH-460) for the target `{ kind: 'civ', civ: receiver }`. The visibility system collects every active `vision.grant` for the civilization through `rules/effects` (`collectEffects`), so it imports nothing from the providing systems (ARCH-100). Providers: city-states.md CS-520 (c) (a city-state gives `territory` to its suzerain) and diplomacy.md DIP-560 level 2 (each ally gives `territory` to the other). `territory` adds the giver's owned tiles and their neighbours; `full` adds the giver's units' line of sight and its territory vision, never the giver's own grants. A grant from a civilization that is not alive adds nothing.
- **MAP-950** Explored and memory (ARCH-320): a tile in a major's visible set becomes explored permanently (`Civ.explored` bit). When a tile leaves a major's visible set, `Civ.seen[tile]` gets a `SeenTile` snapshot of the tile's current state with `turn = meta.turn`; when it enters, the entry is deleted. The snapshot of a tile holding a City Center also stores the city's name (`cityNameKey`, `cityCustomName`), `cityPopulation` and the three booleans art-audio.md ART-290 draws the city's props from: `cityCapital` (the city is its owner's capital, `Civ.capital`), `cityWalls` (art-audio.md ART-240's wall condition holds) and `cityIndustrial` (ART-240's owner era, a major's own era or the world era for a city-state or Free City, is Industrial or Modern). The snapshot of a tile holding a district, a City Center included, stores `districtComplete` (the district's `complete` flag), and that of a tile holding a world wonder or a wonder site stores `wonderComplete` (true for a built wonder, false for a placed site). Each of the five booleans is false on a tile where it does not apply, and the three city name and population fields are null on a tile without a City Center. A fogged city, district or wonder is therefore drawn as last seen without reading the live city, district or wonder (ART-290, ARCH-650). Every `SeenTile` snapshot this document writes (MAP-950, MAP-980, MAP-985) has these contents. City-states, Free Cities and barbarians keep `explored = ''` and `seen = {}` but have visible sets.
- **MAP-955** `Civ.seen[tile].city` keeps the last-seen `CityId` after that city is removed (`CityRemoved`: raze), until the tile is seen again. ARCH-310's "every ID reference resolves" core invariant does not apply to `Civ.seen`: a `SeenTile` is a memory, not a reference. Code that reads `SeenTile.city` must not assume the city exists; the fogged view draws the city from the snapshot fields alone (table 3.12).
- **MAP-960** Fog states per major and tile: **unexplored** (not explored), **fogged** (explored, not visible) and **visible**. What each shows is table 3.12; units are shown only on visible tiles.
- **MAP-970** Recompute: `refreshCiv(state, ctx, civ, unit: UnitId | null)` recomputes one civilization's visible set, applies MAP-950, and emits, for a major: `TilesRevealed {civ, tiles, unit}` for the tiles it newly explored (ascending order), when there are any, and `VisibilityChanged {civ}` when the visible set changed. Both events have scope `{ tiles: [], civs: [civ], global: false }`, so only that civilization sees them. Callers:
  1. The movement system calls it after every step of a `MoveUnit`: for the mover's civilization with `unit` = the moving unit, then for every other civilization holding a `full` vision grant from the mover's civilization, in CivId order, with `unit` null.
  2. The visibility system's reaction to `UnitCreated {unit, owner}` calls it for `owner` with that `unit`.
  3. At the end of every command and every round step, the visibility system's reaction refreshes every living civilization in CivId order with `unit` null. Tiles already explored and set changes already emitted by calls 1 and 2 of the same command are not emitted again, so this reaction emits only the remaining changes.
  
  A move that reveals tiles therefore emits `TilesRevealed` with the moving unit (world.md WORLD-670 discovery, city-states.md CS-200 meetings, technology.md eurekas, and ARCH-710's undo block all see it). Implementations may refresh only affected civilizations if a property test shows identical states and events against refreshing all.
- **MAP-980** `revealTiles(state, ctx, civ, tiles)` explores the given tiles for a major without vision (village map reward, world.md; debug `revealMap`; any later document): every tile not already explored becomes explored and, unless visible, gets a `SeenTile` snapshot; `TilesRevealed {civ, tiles, unit: null}` is emitted for the newly explored tiles (none when every tile was already explored).
- **MAP-985** `refreshSeenTile(state, ctx, civ, tile)` updates a major's memory of one fogged tile without vision (culture-policies.md POL-560's `honorCampAlert`, run by the abilities system, ARCH-470; any later document). When `civ` is a major that has explored `tile` and does not see it, `Civ.seen[tile]` is replaced by a new MAP-950 snapshot of the tile's current state with `turn = meta.turn`, and `VisibilityChanged {civ}` is emitted with scope `{ tiles: [], civs: [civ], global: false }`, so that the `fog` layer (ARCH Table 3.13, redrawn on `VisibilityChanged`) shows the new snapshot at once. Otherwise (a tile the civilization sees or has not explored, or a civilization that is not a major) it changes nothing and emits nothing. It never explores a tile, never changes a visible set and never emits `TilesRevealed`. The caller is the rule that grants the knowledge, so fog fairness (ARCH-650) holds; a legal camp site (MAP-870) has no owner, city, district, improvement or resource, so for POL-560 the new snapshot adds the camp and otherwise differs only by feature or road changes made since the old one.
- **MAP-990** Invariants (registered by `visibility`, ARCH-310): for every major, every explored tile that is not visible has a `seen` entry, no visible or unexplored tile has one, and `explored` has exactly `W × H` bits. The initial visibility pass, `initialVisibility(state, ctx)`, runs as the last step of `createGame` (ARCH-490), after every system's `init` (so after city-states.md CS-070 has founded the city-state cities): it computes every civilization's visible set, marks those tiles explored for the majors and emits no events. `createGame` runs the reactions and the settle pass of its setup events after its step 7 (ARCH-490, ruling E15), so MAP-970 calls 2 (for each created unit) and 3 (for every living civilization) compute every visible set before `initialVisibility`, which then finds nothing new. Their `TilesRevealed` and `VisibilityChanged` events are not delivered (ARCH-490), and the first delivered `TilesRevealed` comes with the first command that widens a civilization's vision. MAP-680 and MAP-640 distances keep natural wonders and other civilizations out of every starting sight radius (a starting unit stands on or next to the start; sight 3 plus the ring-4 rule reaches distance 5).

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
| 3 | `3+0` | 3 / 0 | 690 | 740 | 30 / 37 / 41 | 700 |
| 4 (flag off) | `4+0` | 4 / 0 | 750 | 830 | - / 41 / 45 | 700 |
| 4 (flag on) | `2+2` | 2 / 2 | 500 | 500 | - / 27 / 30 | 850 |

### 3.4 Noise fields

| Field | Used by | Octaves | Wavelength (tiles) | Normalised over (MAP-140) |
|---|---|---|---|---|
| `land` | MAP-220 | 6 | `trunc(45 × W / 100)` | all tiles |
| `relief` | MAP-300 | 4 | 8 | land tiles after MAP-240 (stage 1) |
| `temp` | MAP-340 | 3 | 6 | land tiles after MAP-240 |
| `moist` | MAP-350 desert, MAP-490 marsh | 4 | 10 | land tiles after MAP-240 |
| `plains` | MAP-350 | 4 | 6 | land tiles after MAP-240 |
| `rain` | MAP-490 rainforest | 1 | 3 | land tiles after MAP-240 |
| `woods` | MAP-490 woods | 1 | 3 | land tiles after MAP-240 |
| `ice` | MAP-480 | 2 | 3 | `ter.ocean` tiles with `row < P` or `row >= H − P` (after MAP-410) |

Each field is computed once per land attempt `a`. The land tiles after MAP-240 are also the set over which MAP-430 normalises `landPm`; tiles that later become extra lakes (MAP-400) keep their values unused.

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

A tile is legal for a resource when it matches TILE table 3.4 "Placed on" (TILE-420), plus the conditions of MAP-710. This table does not list tiles: TILE table 3.4 is the only source, so the two documents cannot drift. It gives only the class each placement rule uses and the bonus weights of MAP-790. A narrower placement list, if ever wanted, is made by changing TILE table 3.4 in the same work package.

| ID | Class (placement rules) | Bonus weight (MAP-790) | Placed by |
|---|---|---|---|
| `res.wheat` | bonus (land) | 15 | MAP-790; food bonus list (MAP-800) |
| `res.rice` | bonus (land) | 10 | MAP-790; food bonus list |
| `res.cattle` | bonus (land) | 15 | MAP-790; food bonus list |
| `res.sheep` | bonus (land) | 15 | MAP-790; food bonus list |
| `res.deer` | bonus (land) | 15 | MAP-790 |
| `res.bananas` | bonus (land) | 10 | MAP-790; food bonus list |
| `res.stone` | bonus (land) | 10 | MAP-790 |
| `res.copper` | bonus (land) | 10 | MAP-790 |
| `res.fish` | bonus (sea) | `FISH_SHARE_PCT` of the sea bonus total | MAP-790; food bonus list |
| `res.crabs` | bonus (sea) | the rest of the sea bonus total | MAP-790 |
| `res.wine` | luxury (land) | | MAP-720 to MAP-760 |
| `res.silk` | luxury (land) | | MAP-720 to MAP-760 |
| `res.spices` | luxury (land) | | MAP-720 to MAP-760 |
| `res.incense` | luxury (land) | | MAP-720 to MAP-760 |
| `res.cotton` | luxury (land) | | MAP-720 to MAP-760 |
| `res.dyes` | luxury (land) | | MAP-720 to MAP-760 |
| `res.furs` | luxury (land) | | MAP-720 to MAP-760 |
| `res.ivory` | luxury (land) | | MAP-720 to MAP-760 |
| `res.salt` | luxury (land) | | MAP-720 to MAP-760 |
| `res.silver` | luxury (land) | | MAP-720 to MAP-760 |
| `res.diamonds` | luxury (land) | | MAP-720 to MAP-760 |
| `res.marble` | luxury (land) | | MAP-720 to MAP-760 |
| `res.pearls` | luxury (sea) | | MAP-770 |
| `res.whales` | luxury (sea) | | MAP-770 |
| `res.cinnamon` | luxury (city-state) | | never placed (MAP-700, TILE-400) |
| `res.cloves` | luxury (city-state) | | never placed |
| `res.horses` | strategic | | MAP-740, MAP-780 |
| `res.iron` | strategic | | MAP-740, MAP-780 |
| `res.niter` | strategic | | MAP-740, MAP-780 |
| `res.coal` | strategic | | MAP-740, MAP-780 |
| `res.oil` | strategic | | MAP-740 (land tiles only), MAP-780 (TILE allows coast too) |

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

This first table repeats the Sight column of units-combat.md tables 3.1 and 3.2 (UNIT-040), which is the source; the two must be equal, and a content check compares them. `EMBARKED_SIGHT` is a units-combat.md constant.

| Units | Base sight |
|---|---|
| `unit.scout`, `unit.settler`, `unit.caravel`, `unit.ironclad`, `unit.destroyer` | 3 |
| every other unit in the registry, uniques included | 2 |
| any unit while embarked | `EMBARKED_SIGHT` (2, read from units-combat.md) |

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
| Improvement, pillaged, road, owner, district, wonder, camp, village | hidden | as last seen, with "last seen on turn N"; a district or wonder as placed or completed by `districtComplete` and `wonderComplete` (MAP-950) | current |
| City (name, population, capital, walls, era props, owner colour) | hidden | as last seen, from the snapshot fields only (`cityNameKey`, `cityCustomName`, `cityPopulation`, `cityCapital`, `cityWalls`, `cityIndustrial`, `owner`), even after the city was razed (MAP-955) | current |
| Units | hidden | never shown | shown |

### 3.13 Acceptance checks (MAP-880)

| Check | Condition | Applies to |
|---|---|---|
| F1 | Every start passes MAP-530 items 1 to 6 after normalisation and has no resource or natural wonder | all |
| F2 | Every pair of starts is at least `D` apart (`D − relaxation` only in the fallback) | all |
| F3 | Every start shares its landmass with at least one other start | all |
| F4 | MAP-570 land share holds | all |
| F5 | MAP-580 expansion room holds | all |
| F6 | Luxuries (land and sea) at distance 1-3 of each start: exactly `START_REGIONAL_COPIES + 1` = 3 (Balanced, Standard) or 3 + `LEGENDARY_EXTRA_LUXURY` = 4 (Legendary) | all |
| F7 | Each start has Horses and Iron at distance `START_RES_DIST_MIN` to `START_RES_DIST_MAX` (2-3) and land Niter, Coal and Oil on its mainland at distance `STRATEGIC_GUARANTEE_DIST_MIN` to `STRATEGIC_GUARANTEE_RADIUS` (3-6) | all |
| F8 | At least `FOOD_TILES_MIN` food tiles (MAP-800: base food at least `FOOD_TILE_MIN_FOOD`, or holding `res.wheat`, `res.rice`, `res.cattle`, `res.sheep`, `res.bananas` or `res.fish`) at distance 1-2 of each start | all |
| F9 | `1000 × Smin >= SCORE_BALANCE_PERMILLE × Smax`, and MAP-830 floors hold | Balanced, Legendary |
| F10 | `cityStateCount` sites placed, each at least `CS_MIN_DIST_MAJOR` from every start and `CS_MIN_DIST_CS` from every other site | all |
| F11 | Majors + 1 natural wonders, each at least `NW_MIN_DIST_NW_FALLBACK` from the others (at least `NW_MIN_DIST_NW` unless placed in MAP-670's second pass; MAP-900 item 7 caps the maps that use that pass) | all |
| F12 | The full village count, with one village at distance `VILLAGE_SPACING` to `VILLAGE_NEAR_START_MAX` of each start | villages on |
| F13 | Land share and every terrain and relief share within table 3.5 tolerance, measured as below | all |
| F14 | MAP-250 still holds and every landmass's passable tiles are connected | all |

**F13 measurement.** F13 is measured on the final map after stage 12. `landFinal` = tiles with `landmass > 0`, natural wonder tiles included (Great Barrier Reef and Crater Lake are water, so they are not). Each terrain share is `trunc(1000 × count / landFinal)` over the five land terrains; each relief share is `trunc(1000 × count / landFinal)`, where a natural wonder tile counts with its relief after placement (Kilimanjaro, Matterhorn and Cerro de Potosí count as mountains). The land share is `trunc(1000 × landFinal / (W × H))`. Normalisation (MAP-810 to MAP-850), passes, extra lakes and natural wonders therefore all count.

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
| `LAND_MAPS_MAX` | 8 | land maps | 5 to 12 | mapgen.md 3.10 (5), raised by the layout check (section 11) |
| `PLACEMENT_ATTEMPTS_MAX` | 10 | per land map | 8 to 20 | mapgen.md 3.10 (20), lowered by the layout check (section 11) |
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
| `TILE_VALUE_WEIGHTS` | 3 / 3 / 1 | weight of food / production / gold in `v` | 2-4 / 2-4 / 1-2 | Civ V site score (food and production weighted over gold), mapgen.md 3.8 |
| `JUNK_TILE_VALUE` | −2 | `v` of an impassable, snow or ice tile | −4 to 0 | Civ V junk tiles, mapgen.md 3.8 |
| `SITE_RING_WEIGHTS` | 3 / 2 / 1 | weight of ring 1 / 2 / 3 in `S` | 2-4 / 1-3 / 1 | Civ V ring weighting, mapgen.md 3.8 |
| `SITE_FRESH_WATER_BONUS` / `SITE_COASTAL_BONUS` / `SITE_HILLS_BONUS` | 30 / 15 / 10 | site points | 0 to 60 | Civ V site score, ai.md 1.2 (river > hill > coast) |
| `SHARE_TILE_MIN_VALUE` | 3 | minimum `v` of a tile counted by MAP-570 | 2 to 6 | mapgen.md 3.8 ("fertility ≥ 1") |
| `START_OBJ_DMIN_WEIGHT` / `START_OBJ_SPREAD_WEIGHT` | 10 / 2 | objective weight per tile of `dmin` / per site point of `Smax − Smin` | 5-20 / 1-4 | mapgen.md 3.8 step 4 |
| `BIAS_TIER_WEIGHT` | 4 / 2 / 1 | weight for tier 1 / 2 / 3 | 1 to 8 | design; Civ VI tiers |
| `START_CANDIDATE_SPACING` | 3 | tiles | 2 to 4 | mapgen.md 3.8 |
| `START_CANDIDATES` | 40 | per mainland | 30 to 60 | mapgen.md 3.8 |
| `START_JITTER` | 40 Standard / 60 Balanced and Legendary | site points | 20 to 60 | wider candidate search when normalization can improve start yield |
| `START_DMIN_CAP` | 3 | tiles above D | 1 to 6 | design (no push to map edges) |
| `START_COMBOS_EVALUATED` | 400 | sets | 200 to 800 | layout check (section 11) |
| `START_MIN_DISTANCE_FLOOR` | 9 | tiles | 9 to 10 | mapgen.md 3.8; outside loyalty range 6 (B2) |
| `LAND_SHARE_STEPS` / `LAND_SHARE_RATIO_MAX` | 10 / 130 | steps / percent | 8-12 / 120-140 | mapgen.md 3.8 |
| `CITY_SITE_SPACING` / `CITY_SITE_MIN_PASSABLE` | 4 / 8 | tiles | fixed by ruling A9 / 6-10 | ruling A9, map check |
| `EXPANSION_SITES_MIN` / `EXPANSION_RATIO_MAX` | 5 / 140 | sites / percent | 4-6 / 130-160 | ruling section C, mapgen.md 3.8 |
| `CS_MIN_LANDMASS` | 10 | tiles | 6 to 20 | design |
| `CS_R1_IMPASSABLE_MAX` / `CS_R1_WATER_MAX` | 2 / 3 | tiles | ±1 | design (lighter than majors) |
| `CS_MIN_DIST_MAJOR` / `CS_MIN_DIST_CS` | 7 / 6 | tiles | fixed by ruling C | ruling section C |
| `CS_SPREAD_CAP` | 9 | tiles | 7 to 12 | design (not pushed into corners) |
| `CS_SCORE_JITTER` / `NW_SCORE_JITTER` | 99 / 99 | score points, upper bound of `rng.int(0, x)` | 0 to 99 | Civ VI placement score `rand(100)` (mapgen.md 3.7) |
| `CS_RES_DIST_MAX` | 2 | tiles from a city-state site (MAP-750, MAP-855) | 1 to 2 | Civ V minor-civ luxury, Unciv minor normalisation (mapgen.md 3.7) |
| `CS_FOOD_TILES_MIN` | 2 | food tiles within `CS_RES_DIST_MAX` of a city-state site | 0 to 2 | mapgen.md 3.7 ("up to 2 food bonuses") |
| `NW_MIN_DIST_START` | 6 | tiles | 5 to 8 | trade report 5, raised by 1 (MAP-990) |
| `NW_MIN_DIST_CS` | 3 | tiles | 2 to 4 | trade report 3.4 |
| `NW_MIN_DIST_NW` | 8 | tiles between natural wonder tiles | fixed by ruling C | Civ VI, ruling section C |
| `NW_MIN_DIST_NW_FALLBACK` | 6 | tiles between natural wonder tiles, MAP-670 second pass only | 6 to 7 | design: fallback below ruling C's 8 (the map check's own second pass, never needed there), counted in `nwSpacingRelaxed`; MAP-900 item 7 caps its use |
| `NW_MIN_ADJ_PASSABLE` | 3 | tiles | 2 to 4 | trade report 3.4 |
| `NW_FAIR_GAP` | 4 | tiles | 2 to 6 | trade report 3.4 |
| `NW_SPREAD_CAP` | 10 | tiles | 8 to 12 | Civ VI placement score |
| `LUXURY_SHARE` / `STRATEGIC_SHARE` / `BONUS_SHARE` | 58 / 55 / 177 | permille of E | ±15 / ±15 / ±40 | Civ VI 29% density split (mapgen.md 1.3) |
| `COAST_PER_SEA_LUXURY` / `COAST_PER_SEA_BONUS` | 50 / 10 | coast tiles | 30-80 / 8-15 | mapgen.md 3.6, Civ V Fish |
| `FISH_SHARE_PCT` | 60 | percent of the sea bonus total that is Fish | 50 to 70 | Civ V Fish frequency (mapgen.md 3.6) |
| `START_REGIONAL_COPIES` | 2 | copies | 2 to 3 | Civ V (mapgen.md 1.3) |
| `START_RES_DIST_MIN` / `START_RES_DIST_MAX` | 2 / 3 | tiles from a start: start luxuries, Horses and Iron, regional-type check, fill exclusion | 2 / 3 to 4 | mapgen.md 3.6 (rings 1 to 3, none in ring 1); BBS |
| `WORLD_LUXURY_TYPES` | 4 | types | 3 to 6 | design (G7 count check) |
| `REGIONAL_EXTRA_COPIES` | 2 | copies | 1 to 3 | mapgen.md 3.6 |
| `REGIONAL_EXTRA_DIST_MIN` / `REGIONAL_EXTRA_DIST_MAX` | 4 / 8 | tiles from the start | 4 / 6 to 10 | mapgen.md 3.6 ("elsewhere in its region") |
| `SAME_TYPE_SPACING` | 2 | minimum distance between copies of one luxury or strategic type in the fills | 1 to 3 | mapgen.md 3.6 |
| `SEA_LUXURY_SPACING` | 3 | minimum distance between sea luxuries | 2 to 4 | design (spreads 3 to 4 sea luxuries) |
| `STRATEGIC_GUARANTEE_DIST_MIN` / `STRATEGIC_GUARANTEE_RADIUS` | 3 / 6 | tiles | 2 to 4 / fixed by ruling C | design / ruling section C |
| `LEGENDARY_EXTRA_LUXURY` / `LEGENDARY_FOOD_BONUSES` | 1 / 2 | copies | 1-2 / 1-3 | Civ VI Legendary |
| `CHOKE_RADIUS` | 5 | tiles | 3 to 6 | BBS |
| `R1_PRODUCTION_MIN` | 2 | base production of at least one ring-1 tile (MAP-820) | 1 to 2 | Civ V production normalisation (mapgen.md 1.4) |
| `FOOD_TILE_MIN_FOOD` | 3 | base food of a food tile (MAP-800) | 2 to 3 | mapgen.md 3.11 item 2 |
| `FOOD_TILES_MIN` | 2 | food tiles at distance 1 to 2 | 2 to 3 | mapgen.md 3.11 |
| `GOOD_TILE_MIN_FP` | 3 | base food plus production of a good tile (MAP-830) | 3 to 4 | mapgen.md 3.9 step 3 (BBS used 4 with Civ V yields) |
| `GOOD_TILE_FLOOR` | 2 / 3 / 4 | tiles in rings 1 / 2 / 3 | ±1 | BBS floors |
| `SCORE_BALANCE_PERMILLE` | 900 | permille | 850 to 950 | mapgen.md 3.11 |
| `NORMALIZE_MAX_ACTIONS` | 20 | per start | 10 to 30 | BBS |
| `VILLAGE_SHARE` | 20 | permille of land | fixed by ruling B7 | ruling B7 |
| `VILLAGE_SPACING` / `VILLAGE_NEAR_START_MAX` | 3 / 6 | tiles | 2-4 / 5-7 | Civ VI `GoodyRange` 3; world-systems.md 3.5 |
| `CAMP_MIN_LANDMASS` | 10 | tiles | 6 to 20 | design |
| `CAMP_MIN_DIST_CITY` / `CAMP_MIN_DIST_CAMP` | 5 / 6 | tiles | fixed by ruling B6 | ruling B6 |
| `CAMP_BLOCK_RADIUS` | 4 | tiles | 3 to 5 | Unciv (world-systems.md 1.3) |
| `CAMP_SIGHT` | 2 | tiles | 1 to 2 | design |
| `MAPGEN_P99_MS` | 1,500 | ms, Large, Node on CI, measured by `tools/mapcheck.ts` | 1,000 to 3,000 | mapgen.md 3.10 |
| `MAPCHECK_PASS_PCT` | 99 | percent of maps per configuration passing without fallback (MAP-900 item 1); `100 −` this value also caps the maps with relaxed natural wonder spacing (item 7) | 97 to 100 | mapgen.md 3.11 |
| `MAPCHECK_MEAN_ATTEMPTS` / `MAPCHECK_P99_ATTEMPTS` | 4 / 20 | placement attempts per map: the mean must be below the first, the 99th percentile at most the second | 3-5 / 15-30 | mapgen.md 3.11 (mean < 3, p99 < 10), widened in section 11 |
| `MAPCHECK_SLOT0_PCT` | 3 | percent: slot 0's mean start site value against the other slots | 2 to 5 | mapgen.md 3.11 |
| `MAPCHECK_UNFAIR_NW_PER_100` | 50 | unfair natural wonder sites per 100 maps | 25 to 100 | design (MAP-690 prefers fair sites) |
| `MOUNTAIN_HEIGHT` / `FEATURE_HEIGHT` | 2 / 1 | height levels | 2-3 / 1 | mapgen.md 3.12 (Unciv heights); REG `ter.mountain` sight height 2 |

`EMBARKED_SIGHT` (2) is a units-combat.md constant (UNIT-040); this document reads it and does not define it.

## 5. Edge cases

- **A land map on which no set of starts reaches `D`.** The first placement that finds none abandons that land map at once (MAP-890) and the next land attempt is made; the abandoned placements still count in `placementAttempts`.
- **No start set passes on any land map.** Fallback (MAP-890): relaxed `D` down to 9, then the least-failing placement; the game starts and `__game.mapLog.fallback` is true. If not one placement got past stage 7, the last resort takes the set with the largest `dmin` without the land-share and expansion checks. The batch test keeps fallback maps at or below `100 − MAPCHECK_PASS_PCT` percent.
- **No land attempt passes MAP-250.** MAP-260: the attempt with the highest mainland share becomes the only land map, placement runs on it, F14 is recorded as failed and `fallback` is true.
- **City-state count above what fits.** Spacing is never relaxed (MAP-650): a missing site fails F10 and forces a retry; only the MAP-890 fallback may start the game with fewer city-states, and city-states.md CS-070 drops the surplus selections from the end.
- **Mainland A or B of a `k+0` layout has no legal city-state tile left.** That site goes on any legal tile (MAP-650); F10 still requires the full count.
- **A natural wonder with no legal site** (for example Uluru on a map without desert next to grassland) is skipped and the next one in the shuffled pool is tried.
- **Fewer than majors + 1 wonders fit 8 apart.** MAP-670's second pass retries the skipped wonders at `NW_MIN_DIST_NW_FALLBACK` (6); the map passes F11 and logs `nwSpacingRelaxed` above 0. This is a deviation from ruling C's 8, so MAP-900 item 7 fails a configuration where more than `100 − MAPCHECK_PASS_PCT` percent of maps need it. If even the second pass cannot reach the number, F11 fails and the placement is retried (MAP-890).
- **A regional luxury cannot fit 2 copies near a start.** MAP-720 picks the type with most room; any missing copy fails F6, which forces a retry.
- **Villages off.** No villages and F12 is skipped. Every stage before villages draws the same numbers, so the map equals the villages-on map unless that map's first passing placement failed only F12.
- **A start on a lake shore only.** It has fresh water but is not coastal: it passes MAP-530 item 3, gets no coastal bonus and no `coast` bias matches; it cannot build a Harbor on the sea (districts-buildings-wonders.md decides lakes).
- **Unit on a hill inside a city.** Viewer height 1 (the city tile's relief); the city's own territory vision is added regardless.
- **Woods chopped in view.** The refresh at the end of the chopping command applies the lower blocking height at once.
- **Fogged tile changes** (improvement built, city razed, resource harvested): the fogged view keeps the snapshot until the tile is seen again. `SeenTile` must therefore also store `resource`, the city's name and population (contract additions, section 6) and art-audio.md ART-290's five booleans (MAP-950).
- **Camp created on a tile an Honor civilization has explored.** world.md creates it only where no major sees (MAP-870), so no refresh would show it; POL-560 calls `refreshSeenTile` (MAP-985), which rewrites that civilization's snapshot (now with `camp` true) and emits `VisibilityChanged` for it alone. Civilizations without the effect keep the old snapshot until they see the tile again.
- **City razed while fogged.** `Civ.seen[tile].city` still holds the removed `CityId` (MAP-955); invariants pass because ARCH-310 does not resolve references inside `Civ.seen`; the fogged view keeps drawing the city from `cityNameKey`, `cityCustomName`, `cityPopulation`, `cityCapital`, `cityWalls`, `cityIndustrial` and `owner` until the tile is seen again, when the entry is deleted and the empty tile shows.
- **A move reveals tiles and a grant receiver also sees them.** The mover's civilization gets `TilesRevealed` with the moving unit; a civilization with a `full` grant from it gets its own `TilesRevealed` with `unit` null (MAP-970), so only the mover's recon unit earns discovery rewards (world.md WORLD-670).
- **Strategic resource revealed while fogged.** Shown from that moment on fogged tiles whose snapshot has it; TECH-510 decides visibility, MAP only stores the snapshot.
- **Vision grant ends** (suzerainty lost, alliance ended): the next refresh drops those tiles; they become fogged with snapshots.
- **Eliminated civilization.** Its visible set is empty; its `explored` and `seen` stay unchanged and unused.
- **Embarked Scout.** Sight 2 while embarked, 3 again after landing.
- **Start units at creation.** No natural wonder, city-state or rival can be within a starting unit's sight (MAP-990), so the reactions `createGame` runs to its setup events (WORLD-670 discovery, CS-200 meetings) and the settle pass's first contact (DIP-030) find nothing. `createGame` runs those reactions and the settle pass after its step 7 (ARCH-490, ruling E15), so MAP-970 calls 2 and 3 compute every visible set before `initialVisibility`, which then finds nothing new and emits nothing. Their `TilesRevealed` and `VisibilityChanged` events are not delivered, and the first delivered `TilesRevealed` comes with the first command that widens a civilization's vision.
- **Food bonus that cannot reach 3 food.** On a coastal or desert-hills start where no (tile, type) pair reaches base food 3, "add a food bonus" places the lowest-value fallback (for example Fish on coast, 2 food); it still counts as a food tile because it holds a food-bonus resource (MAP-800), so MAP-820 and F8 stop there instead of filling the ring.
- **Ring 1 with no conversion tile** (every ring-1 tile is water, hills, mountain, snow, a river tile, a resource tile or a bias tile): MAP-820's production floor changes nothing; no acceptance check gates ring-1 production, so the map is not rejected for it.

## 6. Interactions

- **architecture.md (ARCH):** hex conventions (ARCH-260); `MapState`, `Tile`, `Civ.explored`, `Civ.seen` and `SeenTile` (Table 3.6); `createGame` calls `generateMap` (ARCH-490); keyed `map` stream and `setup` stream (Table 3.12); integer noise (ARCH-610); events `TilesRevealed`, `VisibilityChanged`, `TileChanged` (Table 3.10); `seenBy` uses visible sets (ARCH-390); fog fairness test (ARCH-650); AI view (ARCH-540); undo refuses moves that emit `TilesRevealed` (ARCH-710); render fog layer (Table 3.13). **Contract additions** for the contract work package:
  - `SeenTile.resource: ResourceId | null`; `SeenTile.cityNameKey: I18nKey | null`, `SeenTile.cityCustomName: string | null` and `SeenTile.cityPopulation: number | null` (the city's `nameKey`, `customName` and `population` when the snapshot was taken; all null on a tile without a City Center) (MAP-950). The five booleans `cityCapital`, `cityWalls`, `cityIndustrial`, `districtComplete` and `wonderComplete` that Table 3.6 already holds (art-audio.md ART-290's additions) are recorded by MAP-950; Table 3.6's `SeenTile` comment cites MAP-950, MAP-980 and MAP-985 as its writers.
  - Table 3.1b, visibility row (order 30): `refreshSeenTile(state, ctx, civ, tile)` is MAP-985 and emits `VisibilityChanged {civ}` (scope `civs: [civ]`) when it rewrote the entry, nothing otherwise.
  - ARCH-310: the core invariant "every ID reference resolves" exempts `Civ.seen` (MAP-955).
  - Table 3.10: `TilesRevealed` payload `civ, tiles: TileIndex[], unit: UnitId | null` (MAP-970, MAP-980; world.md asks for the same field).
  - Effect kind `vision.grant` with params `{ extent: 'territory' | 'full', giver: CivId }`, scope `civ` (MAP-940), added to ARCH's effect-kind families next to `sight.flat`.
  - ARCH-490: `createGame` ends with `visibility`'s `initialVisibility(state, ctx)`, after every system's `init` and after the reactions and settle pass of the setup events (ruling E15), so it finds nothing new (MAP-990); `refreshCiv` takes `unit: UnitId | null` (MAP-970).
  - `GameSetup.flags.continentsTwoPlusTwo` documented as a known flag; `CivDef.startBias` (table 3.10); `MapSizeDef` and `MapTypeDef` fields (tables 3.1, 3.2).
- **tiles-improvements.md (TILE):** base yields used by `v(t)` and `baseTileValue` (MAP-540; TILE tables 3.1, 3.2, 3.4); TILE-420 and table 3.4 "Placed on", the only source of where resources may be generated (MAP-710; table 3.7 keeps only classes and weights); fresh water, coast, shallow water, impassable and workable tiles (TILE-040, TILE-050, TILE-100 to TILE-140), whose selectors live in `rules/map` under one set of names (MAP-040); `siteValue` lives in `rules/tiles` and uses TILE-410 resource visibility (MAP-040, MAP-540); movement; feature removal, harvesting and `clearTileForSite` (TILE-700, TILE-760, TILE-780; the only later changes of feature and resource, MAP-030).
- **technology.md (TECH):** TECH-440 continents are landmasses of at least 30 tiles, which MAP-250's `ISLAND_MAX_TILES` keeps below for every island; `found_coastal_city` uses MAP-020's coastal tile; `discover_natural_wonder` listens to `TilesRevealed`.
- **civilizations.md (CIV):** supplies `startBias` per civilization within table 3.10's kinds; MAP-600 applies it.
- **world.md (WORLD):** natural wonder effects and impassability flags, discovery on `TilesRevealed {civ, tiles, unit}` (WORLD-670; MAP-970 fills `unit`), village rewards (the map reward calls `revealTiles`, which emits `unit` null), camp creation among `isLegalCampSite` tiles (now a `rules/visibility` export), `world.campBlocks` turns, barbarian spawns.
- **city-states.md (CS):** which city-states play and their founding on `cityStateSites[j]` (CS-070, during its `init`, before MAP-990's initial pass); CS-520 (c) provides the suzerain's `vision.grant {extent: 'territory'}` (MAP-940); CS-200 meets on `TilesRevealed`; MAP-855 adds up to 2 food bonuses near each site.
- **cities.md (CITY):** fresh water and coast for housing (`hasFreshWater`, `isCoastal`); minimum distance between cities (ruling A9) matches `CITY_SITE_SPACING`; founding removes features through `clearTileForSite` (MAP-030); raze removes the city while fogged snapshots keep it (MAP-955).
- **districts-buildings-wonders.md (DIST):** district and wonder placement removes features and bonus resources through `clearTileForSite` (MAP-030).
- **diplomacy.md (DIP):** meeting civilizations on sight (reads visible sets); DIP-560 level 2 provides a `vision.grant {extent: 'territory'}` from each ally to the other (MAP-940).
- **units-combat.md (UNIT):** unit `sight` values (UNIT-040, tables 3.1 and 3.2, which table 3.11 repeats and must equal); `EMBARKED_SIGHT` is UNIT's constant; `sight.flat` effects; embarkation; ranged attacks need only visibility (ruling B9); stacking; the movement system calls `refreshCiv` with the moving unit (MAP-970).
- **eras-ages.md (ERA):** "first city on another continent" reads `Tile.landmass` and `landmassSize`.
- **victory-flow.md (VIC):** setup options (size, type, majors, city-state count, villages, start quality, flags, seed; Large allows 3 to 4 majors per ruling B8); starting units stand on the start tile or next to it (MAP-990 relies on this); any map reveal it grants uses `revealTiles`.
- **ai.md (AI):** reads only through `ai/view.ts` (visible and explored tiles, `seen`); settle scoring may use `siteValue`; barbarian AI uses the barbarian visible set; gate G19 (AI-990) is the condition for the `2+2` flag (MAP-120).
- **culture-policies.md (POL):** POL-560's `honorCampAlert` updates the view of a fogged camp tile through `refreshSeenTile` (MAP-985), because only visibility writes `Civ.seen` (ARCH-450).
- **ui-ux.md (UI)** and **art-audio.md (ART):** fog rendering (a fogged city drawn from its snapshot, MAP-955; ART-290's `cityCapital`, `cityWalls`, `cityIndustrial`, `districtComplete` and `wonderComplete`, recorded by MAP-950; the ART-240 wall and era conditions those booleans copy), setup screen, map info panel, settler lens (section 7).
- **testing-balance.md (TEST):** the `mapgen-batch` nightly job (MAP-900, TEST-750), the weekly landing test whose two consecutive passes let the planner turn on `2+2` (TEST-720, MAP-120), and start-slot win-share checks in AI-only autoplay.

## 7. Player-facing information

- **Setup screen** (victory-flow.md, ui-ux.md): size shows its allowed number of majors and disables others with the reason; the city-state count field is limited to 0 to the size's maximum; the seed is shown, editable and copyable, with "Regenerate" (new random seed). Start quality has a tooltip: "Balanced: starts are checked and evened out. Standard: starts are checked but not evened out. Legendary: Balanced plus extra food and a luxury."
- **Map info** (game menu): seed, size, type, layout in words ("Continents: you share your continent with 2 rivals; one other continent is unclaimed"), start quality, number of city-states and natural wonders. Positions are never revealed.
- **Fog:** unexplored tiles black; fogged tiles dimmed 50% with their snapshot drawn underneath (ARCH Table 3.13 layer `fog`); the tile tooltip on a fogged tile adds "Last seen on turn N".
- **Sight breakdown** (unit panel tooltip): "Base sight 2", each `sight.flat` source ("Spyglass +1"), "Embarked: sight 2" when embarked.
- **Site value breakdown** (`siteValue`, shown by the settler lens of ui-ux.md): parts "Ring 1 tiles x3", "Ring 2 tiles x2", "Ring 3 tiles x1" (labels take the `SITE_RING_WEIGHTS` values), "Fresh water +30", "Coastal +15", "Hills +10", total, all in whole site points (MAP-540). Unexplored tiles are labelled "unknown (0)"; fogged tiles are valued from their last-seen feature and resource.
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
2. **Layout choice (MAP-120).** Given Medium Continents with 4 majors and `continentsTwoPlusTwo` false, then the layout is `4+0`, all four starts are on mainland A, and with 6 city-states (`n = 6`) and legal tiles on both mainlands, sites 0 to 2 lie on mainland B (`ceil(6 / 2) = 3`) and sites 3 to 5 on mainland A (`floor(6 / 2) = 3`) (MAP-650); with the flag true, the layout is `2+2`, two starts lie on each mainland and the sites have no mainland quota.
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
9. **Start filter (MAP-530).** Given a flat coastal grassland tile on a mainland the layout gives majors to, for which every other MAP-530 condition holds (its row is inside the band of item 2, at least 60 passable land tiles lie within path distance 6, ring 1 has no desert and no snow, rings 1 and 2 hold no tundra or snow): if its ring 1 holds 2 mountains, it is not a candidate (`START_R1_IMPASSABLE_MAX` 1); with 1 mountain and 2 coast tiles it is (3 water plus impassable is allowed); with 3 coast tiles it is not.
10. **Site value (MAP-540).** Given a flat start with a river edge, not coastal, whose ring 1 is 6 grassland (`v = 6` each), ring 2 is 12 plains (`v = 6`) and ring 3 is 18 grassland hills (`v = 9`), then `S = 3 × 36 + 2 × 72 + 162 + 30 = 444`; the same site on hills scores 454.
11. **Score balance (MAP-840, F9).** Given Balanced starts with site values 410 and 452, then `1000 × 410 = 410,000 >= 900 × 452 = 406,800` and no balancing action runs; with 400 and 452 (`400,000 < 406,800`) the first action goes to the 400 start.
12. **Counts (MAP-670, MAP-700, MAP-860).** Given 3 majors, then 4 natural wonders are placed. Given `E = 636` and `C = 160`, then 37 land luxuries, 35 strategic, 113 land bonus, 3 sea luxuries and 16 sea bonus resources are the totals. Given 691 land tiles and villages on, 14 villages are placed, one of them at distance 3 to 6 from each start.
13. **Strategic guarantee (MAP-740, F7).** Given any accepted map, for every start there is a `res.horses` and a `res.iron` at distance 2 or 3 and a land `res.niter`, `res.coal` and `res.oil` on the start's mainland at distance 3 to 6.
14. **Camp site (MAP-870).** Given an unowned, unseen, empty grassland tile on a 50-tile landmass at distance 4 from a city-state, it is not legal; at distance 5, with no camp within 5 tiles and no active block within 4, it is legal; the same tile visible to any major is not legal.
15. **River bits (MAP-460).** Given a kept river with edge `(t, 0)`, then bit 0 of `t.rivers` and bit 3 of `nb(t, 0).rivers` are set, both tiles count as fresh water, and the `RiverPath` lists the edge as `[t, 0]` (direction 0 is East, so `nb(t, 0) = t + 1` and `t` is the lower `TileIndex`).
16. **Determinism (MAP-140).** Given seed `"map-t16"`, Medium, Pangaea, 3 majors, default options, when `createGame` runs twice (and once in a Web Worker in the e2e job), then the three state hashes are equal.
17. **Acceptance batch (MAP-900).** Given the nightly `mapgen-batch` job, then it covers 16 configurations of 100 seeds each (Small: Continents 2+0 and 3+0, Pangaea 2 and 3; Medium: Continents 2+0, 3+0, 4+0 and 2+2, Pangaea 2, 3 and 4; Large: Continents 3+0, 4+0 and 2+2, Pangaea 3 and 4) and passes MAP-900's thresholds.
18. **Noise reference values (MAP-145).** With `seed = [1, 2, 3, 4]`: `hash32(seed, 0, 5, 7) = 404201612` and `lat(0, 5, 7) = 6167`; `s(0) = 0`, `s(256) = 160`, `s(512) = 512`, `s(1024) = 1024`; `fbm(seed, 20, 13, 1, 64) = 55803`; `fbm(seed, 100, 77, 4, 64) = 340540`; `fbm(seed, 333, 210, 6, 152) = 905832`. (Computed by two independent scratch implementations, `plan/research/_work/spec/map/rev2/noise.py` and `noise_plain.py`.)
19. **Passes (MAP-310).** Given a test map 10 tiles wide and 1 row high (so only directions 0, East, and 3, West, exist), all land, tiles 0 to 9 being `. M . M . . . . . .` (`.` flat grassland, `M` mountain): the passable components are {0}, {2} and {4..9} (largest). Round 1 chooses {0}; examining tile 0 queues mountain 1 (parent 0); examining tile 1 finds tile 2, a passable tile of another component, so the search ends and mountain 1 becomes hills. Round 2: components {0, 1, 2} and {4..9}; it chooses {0, 1, 2}, queues 0, 1, 2, then mountain 3 (parent 2); examining tile 3 finds tile 4, so mountain 3 becomes hills. Result: tiles 1 and 3 are hills and the landmass has one passable component. (A search that stopped only at the largest component would never end on this map.)
20. **Bonus split (MAP-790).** Given a land bonus total of 113, the split is Wheat 17, Rice 12, Cattle 17, Sheep 17, Deer 17, Bananas 11, Stone 11, Copper 11 (floors 16, 11, 16, 16, 16, 11, 11, 11 = 108, remainder 5 to the first five types); given a sea bonus total of 16, Fish `roundHalfUp(16 × 60, 100) = 10` and Crabs 6.
21. **Strategic fill (MAP-780).** Given Small Continents with 3 majors (strategic total 23, table 3.8) and all 15 guarantees placed (5 per start, MAP-740), then `r = 8` and the fill places Iron 2, Horses 2, Niter 2, Coal 1, Oil 1.
22. **Bias assignment (MAP-600).** Given `civ.greece` (`hills` tier 2, `coast` tier 3) and two free chosen tiles, X coastal with 8 hills tiles in rings 1 to 3 and Y not coastal with 10, then X scores `2 × 8 + 1 × 6 = 22` and Y `2 × 10 = 20`, so Greece takes X; X's 8 hills tiles and its ring-1 coast tiles become bias tiles.
23. **Balancing action (MAP-840).** Given a Balanced map where start A is the lowest-scoring start with actions left, and A's tiles at distance 1 to 2 total 20 base food and 8 base production, then A's action converts the poorest conversion tile at distance 2 to hills; with 8 food and 10 production instead, it adds a food bonus at distance 2.
24. **Vision grant (MAP-940).** Given city-state S whose city owns exactly its centre c and the 6 tiles of ring 1, with c at least 3 tiles from every map edge, and suzerain Z with no unit within 5 tiles of c, then CS-520 (c)'s provider returns `vision.grant {extent: 'territory', giver: S}` for target `{kind: 'civ', civ: Z}` and Z's visible set contains the 19 tiles within distance 2 of c (the 7 owned tiles and their neighbours). When Z loses suzerainty, the next refresh removes them, and each gets a `SeenTile` snapshot.
25. **Reveal (MAP-980).** Given a major with three unexplored tiles `t1 < t2 < t3` that it cannot see, when `revealTiles(state, ctx, civ, [t3, t1, t2])` runs, then all three become explored, `Civ.seen` gains 3 snapshots with `turn = meta.turn`, and exactly one `TilesRevealed {civ, tiles: [t1, t2, t3], unit: null}` is emitted; a second identical call emits nothing.
26. **Start luxuries by quality (F6).** Given any accepted Legendary map, each start has exactly 4 luxuries at distance 1 to 3 (3 of its regional type and 1 world type); on a Balanced or Standard map, exactly 3.
27. **Ring-1 production and food floors (MAP-820).** Given a start whose ring 1 is 6 flat grassland tiles with no river edge, resource or bias (base production 0), then the lowest-`TileIndex` ring-1 tile becomes plains hills (1 food, 2 production) and ring 1 has a tile with production 2 (converting to grassland hills, 1 production, would not have met the floor). Given a start whose tiles at distance 1 to 2 hold no food tile and, at distance 2, the only tiles that allow a food-bonus type are a coast tile C (`v = 4`), a flat plains tile P (`v = 6`) and a flat grassland tile G (`v = 6`), every other tile at distance 1 to 2 being a mountain: the first addition is Rice on G (the only pairs reaching 3 food are Rice and Cattle on G; Rice is earlier in the list); the second is Fish on C (no pair reaches 3 food any more, and C has the lowest `v`); then 2 food tiles exist and the rule stops, leaving P empty.
28. **City razed while fogged (MAP-950, MAP-955).** Given major A's snapshot of tile c, taken on turn 30, holding B's city with `cityNameKey` `CITY_GREECE_02` (CIV-810) and population 5, when B's city on c is razed on turn 33 while c is fogged for A, then `checkInvariants` returns no error, `A.seen[c].city` is still the removed `CityId`, and A's fogged view shows that city, size 5, "Last seen on turn 30"; when one of A's units sees c on turn 36, the entry is deleted and the tile shows without a city.
29. **Move reveal carries the unit (MAP-970).** Given A's Scout (unit 12) whose one-step `MoveUnit` newly explores 4 tiles, then the command emits exactly one `TilesRevealed {civ: A, tiles: <those 4, ascending>, unit: 12}` and one `VisibilityChanged {civ: A}`; the end-of-command reaction emits neither again for those changes, and `canUndo` is false (ARCH-710).
30. **River step choice (MAP-430, MAP-440).** Given a river at a land corner whose two valid candidate edges lead to a land corner of elevation 1,500 and to a water corner, it takes the edge to the water corner and ends with a mouth. Given instead far corners of elevation 1,500 and 1,200, it takes the 1,200 edge; given two far corners of elevation 1,200 with `dW` 2 and 1, it takes the `dW = 1` edge; with equal `dW` too, the edge with the lower canonical key.
31. **Resource legality (MAP-710, TILE-420).** Given 100 generated maps (TILE section 9 test 1), every resource tile matches its TILE table 3.4 "Placed on" entry, and every MAP-740 conversion produces a tile that entry allows (Iron and Coal on grassland or plains hills, Horses and Niter on flat plains without a feature, Oil on grassland marsh).
32. **City-state food (MAP-855).** Given a city-state site with no food tile at distance 1 to 2 and allowed (tile, type) pairs at distance 1, after stage 11 exactly 2 tiles at distance 1 to 2 are food tiles; a site that already has 2 food tiles gets no bonus.
33. **Abandoning a land map (MAP-890).** Given a Small Continents 3+0 setup whose first accepted land map (land attempt `a`) has start candidates but no three of them at least 12 apart, and whose next accepted land map passes at its first placement, then exactly one placement (`b = 0`) runs on the first land map, the second land map's placement `b = 0` is the one used, and `MapGenLog` shows `landMaps = 2`, `placementAttempts = 2` and `fallback = false`. Given instead a first land map whose `b = 0` placement has sets at distance 12 that all fail MAP-570, then placement `b = 1` runs on the same land map.
34. **Relaxed wonder spacing (MAP-670, F11, MAP-900 item 7).** Given 3 majors (4 wonders needed) and a placement where the first pass over the shuffled pool of 7 placed 3 wonders and skipped the other 4, which are, in shuffled order, `nw.crater_lake`, `nw.uluru`, `nw.great_barrier_reef` and `nw.matterhorn`, where Uluru and Matterhorn each have a legal site at distance 7 from the nearest placed wonder tile that meets every other MAP-680 condition and Crater Lake and Great Barrier Reef have no tile or pair meeting MAP-680's other conditions at any spacing, then the second pass skips Crater Lake, places Uluru and stops, `nwSpacingRelaxed = 1`, Matterhorn is not placed, and F11 passes (`7 >= NW_MIN_DIST_NW_FALLBACK` = 6). Given instead that Uluru and Matterhorn have no legal site at distance 6 or more either, then 3 wonders are placed, `nwSpacingRelaxed = 0`, F11 fails and placement `b + 1` runs (MAP-890). Given a batch configuration with `nwSpacingRelaxed > 0` on 1 of its 100 maps, item 7 passes (`1 <= 100 − 99`); with 2 of 100, the job fails for that configuration.
35. **Snapshot booleans (MAP-950).** Given major B in `era.ancient` whose capital on tile c has population 7 and `bld.ancient_walls`, whose city also has a completed `dist.campus` on tile d and a placed, unfinished wonder site on tile w, and major A's Warrior that sees c, d and w and moves away on turn 40 so that all three leave A's visible set, then `A.seen[c]` has `cityPopulation` 7, `cityCapital` true, `cityWalls` true, `cityIndustrial` false, `districtComplete` true and `wonderComplete` false; `A.seen[d]` has `districtComplete` true, null city name and population, and `cityCapital`, `cityWalls`, `cityIndustrial` and `wonderComplete` false; `A.seen[w]` has `wonderComplete` false and `districtComplete` false. When B completes the wonder on turn 42 while w is fogged for A, `A.seen[w]` is unchanged and A's view still draws a placed site (ART-290); when A sees w again on turn 45, the entry is deleted and the completed wonder is drawn.
36. **Refreshing a fogged tile (MAP-985).** Given majors A and B and tile t, where A explored t and its snapshot is from turn 20 with `camp` false, A does not see t now, and B has never explored t, when a camp is created on t on turn 31 and `refreshSeenTile` runs for A and for B, then `A.seen[t]` has `camp` true and `turn` 31, `A`'s visible set and `explored` are unchanged, and exactly one `VisibilityChanged {civ: A}` is emitted for it, with `seenBy: [A]`, and no `TilesRevealed`; B's `explored` and `seen` are unchanged and nothing is emitted for B. A call for a tile A currently sees changes nothing and emits nothing, and MAP-990's invariants hold after every call.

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
- **Layouts:** ruling B8 replaces mapgen.md's 2+1 three-civ layout with 3+0. Because 3 and 4 majors then share mainland A, A gets a larger share of the land (620 to 760 permille) and the split column moves east.
- **Layout check (start placement and retries).** The first scratch check (`plan/research/_work/spec/map/layout_check.py`, 20 maps per configuration) ranked candidates by passable count plus noise and skipped MAP-530 items 3 to 5, so it overstated success; its saved `layout_out.md` shows `D` met on only 94% (Medium Pangaea 4) and 79% (Large Pangaea 4) of maps, and the claim that retries lifted this to 100% (`retry_check.py`) had no saved output. The second check (`plan/research/_work/spec/map/rev2/layout_check2.py`; runner `rev3/run_variants.sh` with `rev3/layout_check3.py`, which adds a seed offset; outputs in `rev3/out/`) implements stages 1 to 8 as this document states them: the integer noise of MAP-145, land, relief and passes, climate, lakes, rivers, features, MAP-530 items 1 to 6, `S`-based candidate lists with jitter, the combination search, land share, expansion room, the MAP-890 retries with abandoning, and city-state sites without relaxed spacing. It draws from numpy generators instead of sfc32, so its numbers are statistics of the rules, not golden values, and it does not simulate resources, normalisation, natural wonders or villages (checks F6 to F12 can add retries that it does not count; the nightly batch measures them).
  - With the values this document had before (table 3.3 `3+0` at 620/660 and `4+0` at 660/720, `START_COMBOS_EVALUATED` 200, `START_JITTER` 20, 20 placements per land map, 5 land maps, no abandoning), Small Continents 3+0 passed without fallback on only 96 of 100 maps (mean 17.6 placement attempts, p99 100), Medium Continents 4+0 needed a mean of 5.2 attempts (p99 34) and Large Pangaea 4 a mean of 2.45 (p99 21). About a third of Small 3+0 land maps cannot hold three starts 12 apart, and jittered retries on such a land map repeat the failure.
  - Remedies, each measured on 100 seeds: abandoning a land map when no set reaches `D` (MAP-890; Small 3+0 to 99%, mean 5.3); `START_COMBOS_EVALUATED` 400 (4-major Pangaea means 1.71 to 1.36 on Medium and 2.45 to 1.75 on Large; no effect where fewer than 200 sets reach `D`); `START_JITTER` 40 (Medium 4+0 mean 5.0 to 4.2); a wider, richer side A for `3+0` (680/740) and `4+0` (680/760), which took Small 3+0 to 100% (mean 3.0 to 3.4) and Medium 4+0 to a mean of 1.7 to 2.4; `LAND_MAPS_MAX` 8, because the one Small 3+0 map that still failed had used all 5 land maps; and `PLACEMENT_ATTEMPTS_MAX` 10, because a land map that has given no start set in 10 jittered retries is cheaper to replace than to keep retrying (with 10, every configuration still passed every map, and the Small 3+0 mean fell from 3.0 to 3.4 to 2.75 to 2.89 and its p99 from 23 to 25 to 14). `EXPANSION_RATIO_MAX` stays 140: no configuration needed it.
  - Results with the final values, two independent samples of 100 seeds per configuration (A: seed offset 0, B: 500; `rev3/out/hA_*` and `hB_*`; "A / B" columns give both samples):

  | Configuration | Passed without fallback | Mean attempts | p99 attempts | Land-share ratio, max | Expansion sites: median of the smallest; lowest | City-states placed (default / maximum count) |
  |---|---|---|---|---|---|---|
  | Small Continents 2+0 | 200 of 200 | 1.04 / 1.01 | 1 / 1 | 1.30 | 9 / 9; 7 | 100% / 100% |
  | Small Continents 3+0 | 200 of 200 | 2.75 / 2.89 | 14 / 14 | 1.30 | 7 / 7; 6 | 100% / 100% |
  | Small Pangaea 2 | 200 of 200 | 1.00 / 1.00 | 1 / 1 | 1.30 | 15 / 15; 12 | 100% / 100% |
  | Small Pangaea 3 | 200 of 200 | 1.28 / 1.87 | 11 / 11 | 1.30 | 10 / 10; 8 | 100% / 100% |
  | Medium Continents 2+0 | 200 of 200 | 1.00 / 1.00 | 1 / 1 | 1.30 | 13 / 13; 10 | 100% / 100% |
  | Medium Continents 3+0 | 200 of 200 | 1.00 / 1.02 | 1 / 1 | 1.30 | 10 / 10; 8 | 100% / 100% |
  | Medium Continents 4+0 | 200 of 200 | 2.00 / 1.60 | 11 / 11 | 1.30 | 8 / 8; 6 | 100% / 100% |
  | Medium Continents 2+2 | 200 of 200 | 1.00 / 1.02 | 1 / 2 | 1.30 | 10 / 10; 9 | 100% / 100% |
  | Medium Pangaea 2 | 200 of 200 | 1.00 / 1.00 | 1 / 1 | 1.30 | 23 / 22; 19 | 100% / 100% |
  | Medium Pangaea 3 | 200 of 200 | 1.10 / 1.04 | 1 / 1 | 1.30 | 15 / 15; 12 | 100% / 100% |
  | Medium Pangaea 4 | 200 of 200 | 1.27 / 1.43 | 5 / 8 | 1.30 | 11 / 11; 9 | 100% / 100% |
  | Large Continents 3+0 | 200 of 200 | 1.00 / 1.00 | 1 / 1 | 1.30 | 14 / 14; 12 | 100% / 100% |
  | Large Continents 4+0 | 200 of 200 | 1.01 / 1.05 | 1 / 2 | 1.30 | 10 / 10; 8 | 100% / 100% |
  | Large Continents 2+2 | 200 of 200 | 1.00 / 1.00 | 1 / 1 | 1.30 | 14 / 14; 12 | 100% / 100% |
  | Large Pangaea 3 | 200 of 200 | 1.02 / 1.02 | 1 / 1 | 1.30 | 19 / 19; 16 | 100% / 100% |
  | Large Pangaea 4 | 200 of 200 | 1.39 / 1.58 | 11 / 11 | 1.30 | 14 / 14; 12 | 100% / 100% |

  - Every configuration passed all 200 maps without fallback, which clears `MAPCHECK_PASS_PCT` (99) with room for the different random streams of the real generator. The research's batch targets (mapgen.md 3.11: mean below 3, p99 below 10) are not used as gates: the mean holds everywhere, but Small 3+0 sits at 2.75 to 2.89, too close for a nightly gate, and p99 is 11 to 14 wherever 1% or more of maps replace one land map (10 attempts plus at least 1 on the next). The gates are `MAPCHECK_MEAN_ATTEMPTS` 4 and `MAPCHECK_P99_ATTEMPTS` 20 (one replaced land map plus up to 10 attempts on the next); generation time, which the research's attempt targets stand in for, is gated directly by `MAPGEN_P99_MS`. Side B keeps 24% (`4+0`) or 26% (`3+0`) of the land target, from 119 tiles (Small 3+0) to 237 (Large 3+0), and still took every default and maximum city-state count. The wider side A also raised expansion room: the median of the smallest per-major site count is 7 on Small 3+0 (6 before) and 8 on Medium 4+0 (7 before).
- **Start distance D:** ruling section C states 12 on Small and 11 on Medium and Large; the map check's own column labels D by type (12 Pangaea, 11 Continents). This document follows the ruling; the layout check confirms both values are met on every size.
- **Terrain, relief and features:** mapgen.md 3.4 (Civ VI shares with tundra and snow reduced because cold starts are the top restart trigger; hills 18% and mountains 8% are its design values); features Civ VI; BBS equator cap. Grassland is the remainder (41% of land) because exact counts are assigned to the other four terrains first.
- **Rivers:** edge rivers as Civ V and VI (mapgen.md 3.5), walking corners downhill toward the sea. The target of 25% river tiles matches the economy check's assumption that rivers touch 25 to 35% of flat tiles, on which its housing and Commercial Hub calibration rests.
- **Resources:** Civ VI densities (29% of valid plots: luxury 20%, strategic 19%, bonus 61%; mapgen.md 1.3), Civ V start luxuries (2 regional copies) and minor-civ luxury, BBS strategic guarantees within 3 rings for Horses and Iron and ruling C's "Niter, Coal and Oil within 6 tiles". The sea luxury rate is 1 per 50 coast tiles rather than mapgen.md's 1 per 40: with the measured coast counts (133 to 206), 1 per 40 gives 3 to 5 sea luxuries and 1 per 50 gives 3 to 4 (table 3.8), the nearer of the two to that report's 2 to 4 by size. Legal tiles are TILE table 3.4's "Placed on" entries (TILE-420), the single source for both documents.
- **Bonus density against the economy check:** land bonuses at 17.7% of `E` put about 5 bonus resources in a coastal city's 36 tiles (27 land tiles that are not mountains `× 0.177 ≈ 4.8`) and about 6 in an inland city's (34 such tiles `× 0.177 ≈ 6.0`), 3 to 4 of them food types (the food types carry 65 of the 100 bonus weight points, table 3.7). The economy check's pacing simulation (`plan/research/_work/checks/scripts/pacesim.py`, `make_tiles`) assumed 2 land bonus tiles per city (Wheat and Cattle) plus Fish on coastal cities; of the map inputs only the river share was matched to it. The Civ VI density is kept because the normalisation floors (MAP-820 to MAP-840) and the franchise feel rest on it; if the nightly simulation shows growth or early production running ahead of ruling A17's targets, `BONUS_SHARE` is the first knob (section 12).
- **Start rules:** Civ VI's base hard limits for ring 1 (at most 1 impassable, 2 water, 3 of both, 2 desert), with snow made one step stricter (none instead of at most 1), as mapgen.md 3.8 recommends (Civ VI's own Balanced option would make every limit one step stricter; here the yield floors and score balancing of MAP-820 to MAP-840 do that work instead). The site score is the Unciv/Civ V score simplified to a weighted yield sum with the bonuses ai.md ranks (river above hill above coast); BBS floors and mean balancing are replaced by one score-balancing loop with the 0.90 threshold of mapgen.md 3.11; the bias order is Unciv's. Jittered retries exist because the start stage is otherwise deterministic, so a retry on the same land would repeat itself.
- **Natural wonders, city-states, villages:** ruling B7 counts; trade report 3.4 placement rules and per-wonder terrain; ruling C distances (7 and 6 for city-states, 8 between wonders); natural wonders 6 from starts instead of 5 so that no starting unit can see one at creation (MAP-990); `nw6_check.py` placed every wonder at spacing 8 with this distance on the tightest configurations. The fallback spacing 6 (`NW_MIN_DIST_NW_FALLBACK`) is a design value, not part of ruling C: the map check (`plan/research/_work/checks/map_check.py`) itself retried at spacing 6 when 8 failed, and its output (`map_out.md`, column "Natural wonders placed (at 8 / needed 6 / missing)") shows 100% / 0% / 0% in all 16 configurations, so the fallback was never used and the ruling reports 8. The second pass is kept so that a rare cramped placement does not cost a retry, and MAP-900 item 7 holds ruling C's 8 on at least `MAPCHECK_PASS_PCT` percent of every configuration's batch maps. Natural wonder fairness (the nearest-two-major gap of at most 4) is a per-map acceptance item in mapgen.md 3.11 item 5, but here it is a hard preference (MAP-690 chooses only among fair sites whenever one exists) plus the batch limit `MAPCHECK_UNFAIR_NW_PER_100`: a per-map check "fair where a fair site exists" would always pass by construction, and rejecting maps where no fair site exists would force retries for a wonder that is already at least 6 tiles from every start. City-state normalisation follows mapgen.md 3.7 ("up to 2 food bonuses and 1 luxury"): MAP-855 adds food bonuses until 2 food tiles lie within 2 tiles of the site, and MAP-750 places the luxury. Villages: world-systems.md 3.5 (one at 3 to 6 tiles from each start) and Civ VI `GoodyRange` 3.
- **Camp sites:** ruling B6 distances (5 from cities, 6 between camps), Civ V and Unciv unseen-tile rule and 4-tile block radius (world-systems.md 1.3, 3.4).
- **Sight:** Civ VI base sight 2, Scout and Settler 3 (ruling C, late-units-naval.md 3.5), Caravel 3 (ruling C), Ironclad and Destroyer 3 (late-units-naval.md 1.2); embarked 2; Unciv's ring-by-ring line of sight with mapgen.md 3.12's heights (flat 0, hills 1, mountain 2, woods and rainforest +1 on the tile only, so a wooded hill blocks like a mountain), matching the registry's sight heights; the ring R+1 rule is Civ VI's "a tile one beyond range is visible if taller"; territory plus one ring as in Unciv. Scripted checks of tests 5 to 7: `plan/research/_work/spec/map/los_check.py`.

## 12. Tuning notes

- **Watch in `mapgen-batch`:** placement attempts (the research's target is a mean below 3; Small Continents 3+0 is the tightest configuration at 2.75 to 2.89 in the layout check) and land maps used per map, land-share ratios near 1.30 and expansion ratios near 1.40 (both bind in the layout check), slot-0 site value against the others, natural wonder fairness misses, maps with `nwSpacingRelaxed` above 0 (MAP-900 item 7), generation time on Large, `shortfalls` per resource.
- **Watch in AI-only autoplay (testing-balance.md):** win share per start slot (no slot above 1.5 times its share over 200 games), the turn each major reaches 5 and 7 cities (the economy check assumes 6 to 7), cities founded on mainland B by turn 140 in `k+0` layouts and the turn of the first city on mainland B (target T110 to T140: B is reachable only after `tech.navigation`, MAP-410, which ruling A17's era lengths put around T95 to T110), barbarian camp counts against ruling B6's cap.
- **First knobs:** start failures or high placement attempts on a Continents `k+0` layout → that layout's `split` and `shareA` (table 3.3; the layout check found side A's width to be the binding limit), then `START_JITTER`; on 4-major Pangaea → `START_COMBOS_EVALUATED` (it helps only where more sets reach `D` than are evaluated); too small a mainland B in `k+0` layouts (B's city count or the first-landing turn below target) → lower `shareA`; poor starts → `SCORE_BALANCE_PERMILLE` and `NORMALIZE_MAX_ACTIONS`; too much rough land → `HILLS_SHARE`, `FEATURE_BAND_CAP`; housing and Commercial Hub balance → `RIVER_TILE_SHARE`; growth or early production running ahead of ruling A17's targets → `BONUS_SHARE` (section 11, bonus density); strategic scarcity → `STRATEGIC_SHARE` before touching slots (units-combat.md); too many maps with relaxed natural wonder spacing (MAP-900 item 7) → `NW_MIN_DIST_CS`, then `NW_MIN_ADJ_PASSABLE` (not `NW_MIN_DIST_NW`, fixed by ruling C, and not `NW_MIN_DIST_START`, which MAP-990 needs at 6 or more).
- Fixed by rulings and not tuned here: sizes, D, `CITY_SITE_SPACING`, city-state counts and distances, the natural wonder count and `NW_MIN_DIST_NW`, village count, camp distances, Niter/Coal/Oil radius. `NW_MIN_DIST_NW_FALLBACK` is a design value (section 11).
