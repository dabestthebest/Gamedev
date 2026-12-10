# WP-101: Place city-states and natural wonders

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-012](WP-012-place-starts-and-distribute-resources.md), [WP-071](WP-071-transcribe-world-system-ruleset-data.md) |
| Unblocks | [WP-104](WP-104-create-and-meet-neutral-city-states.md), [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md) |
| Human checkpoint | PT-3 |
| Owned rules | `MAP-630..MAP-690`, `WORLD-600..WORLD-680` |

## Scope and deliverables

Show deterministic separated sites and select legal wonder shapes; verify the natural-wonder discovery yield and event.

- **Owns in the game repo:** `src/rules/mapgen/**/!(slice|commands|events).ts`, `src/rules/world/**/!(slice|commands|events).ts`, `src/rules/tiles/selectors.ts`, `src/rules/combat/land.ts`, `src/rules/combat/math.ts`, `src/rules/combat/strike.ts`, `src/rules/trade/yields.ts` (wonder effect consumers), `tests/unit/rules/mapgen/**/!(slice|commands|events).test.ts`, `tests/unit/rules/world/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-101-place-city-states-and-natural-wonders.test.ts`, `docs/progress/log/WP-101.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/map.md](../design/map.md), [docs/design/world.md](../design/world.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 City-state sites

Canonical input: [map.md](../design/map.md#29-city-state-sites).

- **MAP-630** City-state sites are placed after starts, `n = setup.cityStateCount` of them. (In this section `n` is the city-state count; `k+0` names a layout by its number of majors, MAP-120.)
- **MAP-640** A tile is a legal city-state site when: it is passable land with relief flat or hills, not snow; it is on a landmass of at least `CS_MIN_LANDMASS` tiles; it satisfies MAP-530 item 2; ring 1 holds at most `CS_R1_IMPASSABLE_MAX` impassable and at most `CS_R1_WATER_MAX` water tiles; and it is at distance at least `CS_MIN_DIST_MAJOR` from every start and at least `CS_MIN_DIST_CS` from every placed city-state site.
- **MAP-650** Order and choice. In a `k+0` Continents layout, the first `ceil(n / 2)` sites go on mainland B and the next `floor(n / 2)` on mainland A, each on its mainland while that mainland has a legal tile, otherwise on any legal tile. In every other layout each site may go on any legal tile. For each site, every allowed legal tile scores `100 × min(dmin, CS_SPREAD_CAP) + rng.int(0, CS_SCORE_JITTER)` (`citystates` stream, tiles in `TileIndex` order), where `dmin` is the distance to the nearest start or placed site; the highest score wins, ties lower `TileIndex`. Spacing is never relaxed: if no legal tile exists, the remaining sites are not placed and the placement fails F10, which forces a retry (MAP-890); only the MAP-890 fallback can start a game with fewer sites. A site's own tile loses its feature. This keeps half the city-states (rounded down) reachable by land from turn 1 in `k+0` layouts, while mainland B gets its own share for the Renaissance landings (mapgen.md 3.3).

### 2.10 Natural wonders

Canonical input: [map.md](../design/map.md#210-natural-wonders).

- **MAP-670** The number of natural wonders is the number of majors plus 1 (ruling B7). The seven wonders of the registry are shuffled with the `wonders` stream (in registry order first) and tried in that order; a wonder with no legal site is skipped; placement stops when the number is reached. If the whole pool has been tried and the number is not reached, a second pass tries the skipped wonders again in the same order, with MAP-680's `NW_MIN_DIST_NW` replaced by `NW_MIN_DIST_NW_FALLBACK` and every other MAP-680 and MAP-690 condition unchanged, and stops when the number is reached. `nwSpacingRelaxed` is the number of wonders placed in the second pass (0 when it does not run or places none). The fallback spacing is below ruling C's 8 between wonders; F11 accepts it on a single map, and MAP-900 item 7 caps how many batch maps may use it. If the number is still not reached, acceptance fails (MAP-880 F11).
- **MAP-680** Every tile of a natural wonder site must: satisfy that wonder's row in table 3.9; be at distance at least `NW_MIN_DIST_START` from every start and at least `NW_MIN_DIST_CS` from every city-state site; be at distance at least `NW_MIN_DIST_NW` from every tile of every placed natural wonder; carry no river edge if it is land; the site as a whole must have at least `NW_MIN_ADJ_PASSABLE` passable land tiles adjacent to it; and after placement the passable tiles of every landmass must still be connected (an impassable wonder or Crater Lake may not cut a pass). A site is **fair** when, with `d1 <= d2` the two smallest distances from its first tile to starts, `d2 − d1 <= NW_FAIR_GAP` (always fair with one start). Two-tile sites are ordered pairs `(t, u)` of adjacent tiles with `t < u`; the first tile is `t`.
- **MAP-690** Choice: among the legal sites (only the fair ones if any are fair), score `100 × min(dNW, NW_SPREAD_CAP) + rng.int(0, NW_SCORE_JITTER)`, with `dNW` the distance to the nearest placed natural wonder tile (`NW_SPREAD_CAP` if none); highest wins, ties lower first tile. The wonder's tiles get `naturalWonder`, lose feature and resource, and change as table 3.9 says; Crater Lake's tile gets `landmass` 0 and a new `waterBody` id one above the highest.

### 2.7 Natural wonders

Canonical input: [world.md](../design/world.md#27-natural-wonders).

- **WORLD-600** A wonder occupies `world.naturalWonders[id].tiles` (`Tile.naturalWonder`). A tile is **adjacent** to it when at distance 1 from one of its tiles and not one of them; for WORLD-630 and WORLD-640, a tile touching both tiles of a two-tile wonder counts once. District adjacency counts each wonder tile separately (DIST rows C1, H1; a Holy Site touching both Torres del Paine tiles gets +2 twice).
- **WORLD-610** Table 3.3 gives passability, workability and relief (applied by map.md 3.9). Impassable wonders are impassable (TILE-040, UNIT-180), unworkable (TILE-050) and block sight at height 2 (map.md 3.11). Relief `mountain` makes a wonder a Mountain for every rule reading relief; natural-wonder adjacency is DIST rows C1 and H1. Passable wonders move and stack as their water terrain. Wonder tiles hold no city, district, improvement, road, camp or village (TILE-060, CITY-020, MAP-860, MAP-870).
- **WORLD-620** **Own tile**: a passable wonder adds its `tileYields` as `yield.flat` parts (source kind `naturalWonder`) to each of its tiles (TILE-200).
- **WORLD-630** **Adjacent**: `adjacentYields` are `yield.flat` parts on every adjacent tile, land or water, any owner, labelled with the wonder's name; a tile adjacent to two wonders gets both. City Center tiles receive them like any other tile (TILE-200's effect parts, from which cities.md builds the City Center yield, TILE-270).
- **WORLD-640** **Torres del Paine** gives each adjacent tile one `yield.terrainCopy` part (table 3.5): per yield type, TILE-200 part (1) terrain plus part (2) hills. Features, resources, improvements and effects are not copied.
- **WORLD-650** **Alpine Training**: a land military unit of a non-barbarian civilization is added to `alpineUnits` once, in world's reaction to `UnitMoved` (any cause except `expelled`) for each tile of its `path` adjacent to `nw.matterhorn`, or to `UnitsSwapped` that moves it onto such a tile. Passing through counts; a unit created on an adjacent tile does not. For life (upgrades keep the `UnitId`) it has the Matterhorn's table 3.3 effects: `moves.ignoreTerrain {what: 'hills'}` (TILE-350) and `combat.strength {amount: 3}` with `combat.ownTile {in: hills}` (UNIT-530), source `nw.matterhorn`. A removed unit leaves the list.
- **WORLD-660** **Cerro de Potosi**: every city owning a tile adjacent to it gets the wonder's table 3.3 effect, `tradeRoute.yield` (scope `thisCity`, `routeKind: 'international'`, gold +3) on each international route it sends (trade.md TRADE-560, table 3.5). Domestic routes get nothing.
- **WORLD-670** **Discovery**: on `TilesRevealed {civ, tiles, unit}`, for each placed wonder in registry order with a tile in `tiles` and `civ` not in `discoveredBy`: `first = (firstTurn = null or firstTurn = turn)`; append `civ`; set `firstTurn = turn` if null; emit `NaturalWonderDiscovered {civ, wonder, first, unit}` (`unit` if recon class, else null). Only majors discover (MAP-950); same-turn discoverers are all first (ERA-230).
- **WORLD-680** **Rewards**: era score (eras-ages.md rows 5, 6); if first, `NW_FIRST_GOLD` era-scaled as WORLD-550 (`grant`); recon XP (UNIT-820); the Astrology eureka (`discover_natural_wonder`).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-101-AC1 — Package outcome.** Show deterministic separated sites and select legal wonder shapes; verify the natural-wonder discovery yield and event.
2. **WP-101-AC2 — `MAP-630`, `MAP-640`, `MAP-650`, `MAP-670`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Layout choice (MAP-120). Given Medium Continents with 4 majors and `continentsTwoPlusTwo` false, then the layout is `4+0`, all four starts are on mainland A, and with 6 city-states (`n = 6`) and legal tiles on both mainlands, sites 0 to 2 lie on mainland B (`ceil(6 / 2) = 3`) and sites 3 to 5 on mainland A (`floor(6 / 2) = 3`) (MAP-650); with the flag true, the layout is `2+2`, two starts lie on each mainland and the sites have no mainland quota.
3. **WP-101-AC3 — `MAP-680`, `MAP-690`, `WORLD-600`, `WORLD-610`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Relaxed wonder spacing (MAP-670, F11, MAP-900 item 7). Given 3 majors (4 wonders needed) and a placement where the first pass over the shuffled pool of 7 placed 3 wonders and skipped the other 4, which are, in shuffled order, `nw.crater_lake`, `nw.uluru`, `nw.great_barrier_reef` and `nw.matterhorn`, where Uluru and Matterhorn each have a legal site at distance 7 from the nearest placed wonder tile that meets every other MAP-680 condition and Crater Lake and Great Barrier Reef have no tile or pair meeting MAP-680's other conditions at any spacing, then the second pass skips Crater Lake, places Uluru and stops, `nwSpacingRelaxed = 1`, Matterhorn is not placed, and F11 passes (`7 >= NW_MIN_DIST_NW_FALLBACK` = 6). Given instead that Uluru and Matterhorn have no legal site at distance 6 or more either, then 3 wonders are placed, `nwSpacingRelaxed = 0`, F11 fails and placement `b + 1` runs (MAP-890). Given a batch configuration with `nwSpacingRelaxed > 0` on 1 of its 100 maps, item 7 passes (`1 <= 100 − 99`); with 2 of 100, the job fails for that configuration.
4. **WP-101-AC4 — `WORLD-620`, `WORLD-630`, `WORLD-640`, `WORLD-650`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Yields (WORLD-630, WORLD-640). Flat grassland next to Kilimanjaro: 4 food. Plains hills woods next to both Torres tiles: terrain 1 F 1 P, hills +1 P, woods +1 P, "Torres del Paine" +1 F +2 P once: 2 food, 5 production. A Great Barrier Reef tile: 3 F, 1 P, 2 S, 1 G.
5. **WP-101-AC5 — `WORLD-660`, `WORLD-670`, `WORLD-680`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Cerro de Potosi (WORLD-660). A city owning a tile adjacent to Cerro de Potosi sends 2 international routes and 1 domestic route: +3 gold on each international route ("Cerro de Potosi +3"), +0 on the domestic one. A city 2 tiles from the wonder with no adjacent tile: +0.
6. **WP-101-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-101` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-101.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
