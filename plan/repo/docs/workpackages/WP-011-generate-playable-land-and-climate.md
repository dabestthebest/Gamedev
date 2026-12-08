# WP-011: Generate playable land and climate

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-010](WP-010-define-tiles-and-map-generation-inputs.md) |
| Unblocks | [WP-012](WP-012-place-starts-and-distribute-resources.md) |
| Human checkpoint | PT-1 |
| Owned rules | `MAP-200..MAP-500` |

## Scope and deliverables

Replay land, elevation, climate, lakes, rivers and features across fixed seeds and compare connection and sink rules.

- **Owns in the game repo:** `src/rules/mapgen/**/!(slice|commands|events).ts`, `tests/unit/rules/mapgen/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-011-generate-playable-land-and-climate.test.ts`, `docs/progress/log/WP-011.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/map.md](../design/map.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Land mask

Canonical input: [map.md](../design/map.md#23-land-mask).

- **MAP-200** Border water: tiles with `row < P` or `row >= H − P` where `P = idiv(H, POLAR_ROW_DIVISOR)`, and tiles with `col < EDGE_WATER_COLUMNS` or `col >= W − EDGE_WATER_COLUMNS`, are forced water. On Continents, the band `|col − sc| <= SPLIT_BAND_HALF_WIDTH` is also forced water, where `sc = roundHalfUp(W × split, 1000)` and `split` is the layout's permille (table 3.3).
- **MAP-210** Shape coordinates in permille: `fx = trunc(1000 × (2·col + (row & 1) + 1) / (2W))`, `fy = trunc(1000 × (2·row + 1) / (2H))`. The ellipse distance to centre `(cx, cy)` with radii `(rx, ry)` is `dE = isqrt(dx² + dy²)` with `dx = trunc(1000 × (fx − cx) / rx)` and `dy = trunc(1000 × (fy − cy) / ry)`; `shape = max(0, 1000 − dE)`.
- **MAP-220** Pangaea elevation: `e = 3 × nLand + shape` with the single ellipse `cx = 500, cy = 500, rx = PANGAEA_RX, ry = SHAPE_RY`. Continents elevation: `e = nLand + shape`, where a tile with `col < sc` uses ellipse A (`cx = trunc(500 × sc / W)`, `rx = trunc(500 × (sc − 4) / W)`) and a tile with `col > sc` uses ellipse B (`cx = trunc(500 × (W + sc + 1) / W)`, `rx = trunc(500 × (W − sc − 5) / W)`), both with `cy = 500, ry = SHAPE_RY`. `nLand` is the `land` noise field (table 3.4).
- **MAP-230** Land cut: the land target is `L0 = roundHalfUp(W × H × LAND_SHARE, 1000)` (table 3.2). On Pangaea the `L0` non-forced tiles with the highest `e` become land. On Continents, side A (non-forced tiles with `col < sc`) gets `LA = roundHalfUp(L0 × shareA, 1000)` land tiles and side B (`col > sc`) gets `L0 − LA`, each the highest-`e` tiles of its side. Ties in `e` go to the lower `TileIndex`. Every other tile is water.
- **MAP-240** Cleanup: every landmass of at most `TINY_ISLAND_MAX` tiles becomes water. Then every connected water region (neighbour-connected water tiles) of at most `LAKE_MAX_TILES` tiles becomes `ter.lake`.
- **MAP-250** Landmass acceptance, with `L` the land count after cleanup:
- **MAP-260** A land attempt that fails MAP-250 is discarded and stage 1 reruns with `a + 1`, up to `LAND_ATTEMPTS_MAX` attempts in total (MAP-890). If no land attempt passes MAP-250, the attempt with the highest **mainland share** is used as the only land map (ties: the earliest attempt). The mainland share is the largest landmass's permille of `L` on Pangaea, and on Continents the smaller of mainland A's permille of side A's land and mainland B's permille of side B's land. Placement then runs on that land map as usual (MAP-890), F14 is recorded as failed, and `fallback` is true.
- **MAP-270** At the end of stage 4, landmasses are numbered 1, 2, ... by size descending, ties by their lowest `TileIndex`; `Tile.landmass` is 0 for water. Water regions are numbered the same way into `Tile.waterBody` (0 for land). Mainland ids are recorded for the later stages. Natural wonder placement changes no id except Crater Lake (MAP-690).

### 2.4 Relief

Canonical input: [map.md](../design/map.md#24-relief).

- **MAP-300** `ridge = 1000 − |2 × nRelief − 1000|` (the `relief` noise field). Land tiles are ranked by `ridge` descending, ties by lower `TileIndex`: the first `roundHalfUp(L × MOUNTAIN_SHARE, 1000)` get relief `mountain`, the next `roundHalfUp(L × HILLS_SHARE, 1000)` get `hills`, the rest `flat`. Mountain chains follow the ridges.
- **MAP-310** Passes: for each landmass in ascending id, while its passable land tiles form more than one connected component:

### 2.5 Climate and base terrain

Canonical input: [map.md](../design/map.md#25-climate-and-base-terrain).

- **MAP-340** Latitude in permille: `lat(row) = trunc(1000 × |2·row − (H − 1)| / (H − 1))` (0 at the equator, 1000 at the top and bottom rows). Perturbed latitude: `latP = lat + trunc(2 × LAT_JITTER × nTemp / 1000) − LAT_JITTER`.
- **MAP-350** Base terrain of every land tile (mountains and hills included), with exact counts taken from `L` (table 3.5):

### 2.6 Lakes, coast and rivers

Canonical input: [map.md](../design/map.md#26-lakes-coast-and-rivers).

- **MAP-400** Extra lakes: `idiv(L, LAND_PER_EXTRA_LAKE)` lakes. For each, draw a seed tile uniformly from the flat land tiles at distance at least 2 from every water tile and at least 3 from every lake tile (list sorted by `TileIndex`), draw a size `rng.int(1, EXTRA_LAKE_MAX_TILES)`, and add tiles one at a time: the next tile is the lowest-index flat land neighbour of the lake that is at distance at least 2 from every water tile that is not part of this lake (other lakes included). An extra lake therefore never touches other water and stays a water body of at most `EXTRA_LAKE_MAX_TILES` tiles, within `LAKE_MAX_TILES` and TILE-120. Lake tiles get `ter.lake`, relief flat, no feature. A lake whose tiles would split the passable tiles of its landmass is undone and not retried. No seed tile: stop.
- **MAP-410** Every non-lake water tile adjacent to a land tile is `ter.coast`; every other non-lake water tile is `ter.ocean`. On Continents the central three columns of the split band are therefore always ocean, so no coast path joins A and B (coast-only ships and embarked units cross only after `tech.navigation`).
- **MAP-420** River geometry. Rivers lie on edges between two land tiles. Corner `K(t, d)` of tile `t` is the corner between its edges toward `Dir d` and `Dir (d + 1) mod 6`; it is shared by `t`, `n_d = nb(t, d)` and `n_{d+1} = nb(t, d + 1)` (it is also `K(n_d, d + 2)` and `K(n_{d+1}, d + 4)`). The three edges at `K(t, d)` are `(t, d)`, `(t, d + 1)` and `(n_d, d + 2)`; edge `(t, d)` joins corners `K(t, d − 1)` and `K(t, d)`. A corner is identified by the set of its tiles; a corner that touches a missing (off-map) tile or a water tile is a **water corner**.
- **MAP-430** River elevation: `elev(t) = landPm(t) + RIVER_HILL_ELEV × [hills] + RIVER_MOUNTAIN_ELEV × [mountain]`, where `landPm` is `e` (MAP-220) normalised to permille (MAP-140 formula) over the land tiles after MAP-240, the same tile set as table 3.4. The elevation of a corner whose three tiles are land is the sum of `elev` over them (at least 0), and its `dW` is the smallest distance from any of its tiles to a water tile. A water corner (MAP-420) has elevation −1, lower than every land corner, and `dW = 0`; `elev` is never read for a water or missing tile. A valid candidate edge whose far corner is a water corner is therefore always chosen first (MAP-440). Sources are land tiles with relief hills or mountain at distance at least `RIVER_SOURCE_WATER_DIST` from every water tile and at least `RIVER_SOURCE_RIVER_DIST` from every river tile, shuffled with the `rivers` stream (list sorted by `TileIndex` first); a tile stops being a source once it fails these conditions.
- **MAP-440** River walk from source `s`: the start corner is the corner of `s` with the highest corner elevation (ties lowest `d`). At each corner the candidate edges are the edges at that corner, except the edge just used; an edge is valid when both its tiles are land, it carries no river yet and this river has not used it. Among valid candidates choose the one whose far corner has the lowest elevation; ties the lower `dW`; ties the lower canonical edge key (lower `TileIndex` of its two tiles, then the direction from that tile). Take the edge and move to its far corner. The walk ends with a **mouth** when the new corner is a water corner, with a **join** when the new corner touches an edge of an earlier river, with a **dead end** when no candidate is valid, or when the river has `RIVER_MAX_EDGES` edges.
- **MAP-450** A river is kept when it ended with a mouth or a join and has at least `RIVER_MIN_EDGES` edges; otherwise it is discarded and its edges are not written. Sources are tried in order until the river tiles reach `roundHalfUp(L × RIVER_TILE_SHARE, 1000)` or the sources run out.
- **MAP-460** A kept river sets bit `d` of `Tile.rivers` on `t` and bit `(d + 3) mod 6` on `nb(t, d)` for each edge `(t, d)`, and appends `RiverPath { id, edges }` to `map.rivers` (ids 1, 2, ... in creation order; edges source to mouth, each as `[lower TileIndex, direction from it]`).
- **MAP-470** Every flat desert tile with at least one river edge and no feature gets `feat.floodplains`.

### 2.7 Features

Canonical input: [map.md](../design/map.md#27-features).

- **MAP-480** Ice: every `ter.ocean` tile in row 0 or row `H − 1` gets `feat.ice`; every other `ter.ocean` tile with `row < P` or `row >= H − P` gets ice when its `ice` noise is at least `ICE_NOISE_MIN`. Coast tiles never get ice.
- **MAP-490** Land features, in this order, each with an exact count `n(RAINFOREST_SHARE)`, `n(MARSH_SHARE)`, `n(WOODS_SHARE)`, `n(OASIS_SHARE)` (table 3.6) or all eligible tiles if fewer: rainforest (eligible: flat or hills, grassland or plains, `lat < RAINFOREST_LAT_MAX`, no feature; ranked by `nRain` descending), marsh (flat grassland, no feature; ranked by `nMoist` descending), woods (flat or hills, grassland, plains or tundra, no feature; ranked by `nWoods` descending), oasis (flat desert, no feature, no river edge, not adjacent to water or to another oasis). Rainforest, marsh and woods walk their ranking from the top and take each eligible tile until the count is reached or the ranking ends; ties in a ranking go to the lower `TileIndex`. Oasis repeats `n(OASIS_SHARE)` times: list the eligible tiles (re-evaluated after each placement, so a new oasis makes its neighbours ineligible) in `TileIndex` order and take the one at index `rng.int(0, count − 1)` (`features` stream); it stops early when no tile is eligible. Mountains, snow, lakes and other water never get a land feature.
- **MAP-500** Band cap: while rainforest and then woods are chosen, rows are grouped into bands (`band = idiv(row, FEATURE_BAND_ROWS)`, with `landTilesInBand` counted after stage 4); a tile whose band already holds `trunc(FEATURE_BAND_CAP × landTilesInBand / 1000)` woods plus rainforest tiles is skipped, and the walk continues down the ranking until `n` tiles are chosen or the ranking ends. Any shortfall below `n` is not made up elsewhere and is added to `shortfalls` under the feature's ID.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-011-AC1 — Package outcome.** Replay land, elevation, climate, lakes, rivers and features across fixed seeds and compare connection and sink rules.
2. **WP-011-AC2 — `MAP-200`, `MAP-210`, `MAP-220`, `MAP-230`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Land count and split (MAP-200, MAP-230). Given Small Continents with 2 majors, when the land mask is cut, then `L0 = roundHalfUp(1,144 × 400, 1000) = 458`, `sc = roundHalfUp(44 × 580, 1000) = 26`, columns 24 to 28 are water on every row, side A gets `roundHalfUp(458 × 620, 1000) = 284` land tiles and side B 174, and rows 0, 1, 24, 25 and columns 0, 1, 42, 43 are water.
3. **WP-011-AC3 — `MAP-240`, `MAP-250`, `MAP-260`, `MAP-270`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lake rule (MAP-240). Given an enclosed water region of 9 tiles, it becomes `ter.lake`; given 10 tiles, it stays sea water and its tiles become `ter.coast` or `ter.ocean` by MAP-410.
4. **WP-011-AC4 — `MAP-300`, `MAP-310`, `MAP-340`, `MAP-350`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Passes (MAP-310). Given a test map 10 tiles wide and 1 row high (so only directions 0, East, and 3, West, exist), all land, tiles 0 to 9 being `. M . M . . . . . .` (`.` flat grassland, `M` mountain): the passable components are {0}, {2} and {4..9} (largest). Round 1 chooses {0}; examining tile 0 queues mountain 1 (parent 0); examining tile 1 finds tile 2, a passable tile of another component, so the search ends and mountain 1 becomes hills. Round 2: components {0, 1, 2} and {4..9}; it chooses {0, 1, 2}, queues 0, 1, 2, then mountain 3 (parent 2); examining tile 3 finds tile 4, so mountain 3 becomes hills. Result: tiles 1 and 3 are hills and the landmass has one passable component. (A search that stopped only at the largest component would never end on this map.)
5. **WP-011-AC5 — `MAP-400`, `MAP-410`, `MAP-420`, `MAP-430`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: River step choice (MAP-430, MAP-440). Given a river at a land corner whose two valid candidate edges lead to a land corner of elevation 1,500 and to a water corner, it takes the edge to the water corner and ends with a mouth. Given instead far corners of elevation 1,500 and 1,200, it takes the 1,200 edge; given two far corners of elevation 1,200 with `dW` 2 and 1, it takes the `dW = 1` edge; with equal `dW` too, the edge with the lower canonical key.
6. **WP-011-AC6 — `MAP-440`, `MAP-450`, `MAP-460`, `MAP-470`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: River bits (MAP-460). Given a kept river with edge `(t, 0)`, then bit 0 of `t.rivers` and bit 3 of `nb(t, 0).rivers` are set, both tiles count as fresh water, and the `RiverPath` lists the edge as `[t, 0]` (direction 0 is East, so `nb(t, 0) = t + 1` and `t` is the lower `TileIndex`).
7. **WP-011-AC7 — `MAP-480`, `MAP-490`, `MAP-500`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-011` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-011.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
