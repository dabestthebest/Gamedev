# WP-016: Found cities and capitals

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-014](WP-014-build-tile-yields-and-movement-costs.md) |
| Unblocks | [WP-034](WP-034-run-citizen-assignment-growth-and-city-yields.md), [WP-035](WP-035-resolve-city-defence-capture-triggers-and-healing.md), [WP-050](WP-050-grow-and-purchase-city-borders.md) |
| Human checkpoint | PT-1 |
| Owned rules | `CITY-010..CITY-130`, `CITY-910..CITY-920` |

## Scope and deliverables

Found and name a capital; check first and later City Centers, Palace ownership and invalid founding tiles.

- **Owns in the game repo:** `src/rules/cities/**/!(slice|commands|events).ts`, `tests/unit/rules/cities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-016-found-cities-and-capitals.test.ts`, `docs/progress/log/WP-016.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/cities.md](../design/cities.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Founding

Canonical input: [cities.md](../design/cities.md#21-founding).

- **CITY-010** Only major civilizations found cities, with `FoundCity {unit}` on an own `unit.settler` that has movement left and is not embarked (refusal `ERR_CITY_FOUND_UNIT`, parameter `reason`: `noMoves` or `embarked`). City-states' cities are created at game start on map generation's sites through CITY-035 (map.md, city-states.md CS-080); Free Cities and barbarians never found cities.
- **CITY-020** `FoundCity` is valid only when the Settler's tile (a) is land with flat or hills relief, no natural wonder and no `feat.oasis`; (b) is unowned, or owned by the acting civilization without a City Center, district, district site, wonder or wonder site; (c) holds no `imp.barbarian_camp` or `imp.tribal_village`; (d) is at hex distance at least `CITY_MIN_DISTANCE` from every City Center of any owner. Refusals: `ERR_CITY_FOUND_TERRAIN`, `ERR_CITY_FOUND_FOREIGN`, `ERR_CITY_FOUND_OBJECT`, `ERR_CITY_FOUND_TOO_CLOSE` (parameters: nearest city, distance).
- **CITY-030** Founding applies in order: (1) the Settler is removed (`UnitRemoved`, cause `consumed`); (2) the city is created with table 3.1's values; (3) districts' exported `createCityCenter(state, ctx, city, tile)` (districts-buildings-wonders.md DIST-980 (1)) creates the complete `dist.city_center` on the tile; (4) tiles' exported `clearTileForSite(state, ctx, tile, true)` (tiles-improvements.md TILE-780) removes `feat.woods`, `feat.rainforest` and `feat.marsh` without yield and any improvement, keeping the resource, and cities emits `TileChanged {tile, fields}` with the returned fields when the list is not empty; then tiles' `addRoad(state, ctx, tile, 'city')` (TILE-810, TILE-820) lays the City Center road, emitting `RoadBuilt {tile, by: 'city'}` and `TileChanged {tile, fields: ['road']}` unless the tile already has a road; cities writes no `Tile.feature`, `Tile.improvement`, `Tile.pillaged` or `Tile.road` itself (ARCH-450, ruling E21); (5) the tile becomes the new city's (if another own city owned it, that city loses it and any lock on it), and every tile at distance 1 with `owner` null becomes the new city's; tiles at distance 1 owned by any other city stay with it; (6) a civilization's first city applies CITY-110; (7) naming (CITY-910); (8) the citizen manager runs (CITY-240); (9) `CityFounded {city, civ, tile}` is emitted, then one `TileClaimed` (cause `founding`) per tile of step 5 in TileIndex order.
- **CITY-035** **City-state cities.** cities exports `createCityStateCity(state, ctx, civ, tile, extraTiles): CityId` (architecture.md Table 3.1b, ruling E21); its only caller is city-states.md CS-080 item 1, during `createGame`. It applies CITY-030 steps 2 to 8 and returns the new city's ID: no Settler is removed (step 1), CITY-020 is not checked (the site is map.md's `cityStateSites` entry, CS-070), and step 9's `CityFounded` and `TileClaimed` are not emitted. Step 2 uses table 3.1's values with `owner` and `founder` = `civ` (population 1, `hp` = `CITY_MAX_HP`, `wallHp` 0; CS-080 item 3 then sets the walls); steps 3 and 4 are those of every founding; step 5 also gives the city every tile of `extraTiles` (CS-080's unowned luxury tiles at distance 2), so that step 8's citizen manager sees them; step 6 applies CITY-110's city-state clause; step 7 gives the city-state's name key (CITY-910). The events step 4 emits (`TileChanged`, `RoadBuilt`) get their reactions and the settle pass like every event of `createGame` steps 6 and 7, but none is delivered to the client, notifications or the log (architecture.md ARCH-490, ruling E15).
- **CITY-050** `unit.settler` (table 3.2) costs `SETTLER_BASE_COST + SETTLER_COST_STEP x settlersTrained` production (65, 90, 115, ...); `Civ.settlersTrained` counts every Settler completed or bought and never decreases. A Settler can be queued or bought only in a city with population at least `SETTLER_MIN_POP` that is not in Unrest (CITY-480). On completion or purchase the city loses `SETTLER_POP_COST` population (CITY-385, cause `settler`) and `settlersTrained` rises by 1.
- **CITY-060** The selector `foundingPreview(civ, tile)` returns validity and the CITY-020 reason, the City Center yields, the tiles step 5 would claim, water housing and coastal status. The settler lens and ai.md combine it with loyalty.md's LOY-810 `foundingLoyalty(civ, tile)`; `cities` cannot import `loyalty` (ARCH-100), so `foundingPreview` contains no loyalty value.

### 2.2 City Center, Palace and capitals

Canonical input: [cities.md](../design/cities.md#22-city-center-palace-and-capitals).

- **CITY-070** The City Center is always worked and uses no citizen. Its yields are the tile's yields from tiles-improvements.md (terrain, relief, remaining feature such as `feat.floodplains`, base yield of a resource visible to the owner, never improvement yields) plus effects on the tile; then food is raised to at least `CITY_CENTER_MIN_FOOD`, production to at least `CITY_CENTER_MIN_PRODUCTION`, and `CITY_CENTER_GOLD` gold is added.
- **CITY-080** A resource on a City Center that is visible to the owner counts as improved for luxuries (CITY-450) and strategic supply (units-combat.md).
- **CITY-090** A city has **fresh water** when its City Center has a river on any edge or is adjacent to a `ter.lake` or `feat.oasis` tile; it is **coastal** when its City Center is adjacent to `ter.coast` or `ter.ocean` (not a lake). Water housing is `HOUSING_FRESH_WATER`, else `HOUSING_COASTAL`, else `HOUSING_NO_WATER`; a complete, active `dist.aqueduct` (DIST-030, DIST-430) replaces it with DIST's formula.
- **CITY-100** `bld.palace` (table 3.3, ruling A10) gives its city +2 production, +5 gold, +2 science, +1 culture, +1 faith, +1 housing, +1 amenity. It cannot be built, bought, pillaged, captured or destroyed; it moves only under CITY-120 and CITY-130. A major civilization with at least one city has exactly one Palace, in its capital.
- **CITY-110** A major civilization's first city becomes its capital (`Civ.capital`) and original capital (`Civ.originalCapital`, never changed) and gets the Palace. A city-state's capital is its city, without a Palace, and its `originalCapital` stays null (city-states.md CS-070). Free Cities and barbarians have no capital.
- **CITY-120** When a major civilization's capital is transferred away by any transfer (CITY-810) and it still owns a city, the Palace leaves the lost city with the transfer and goes to its remaining city with the highest population, then earliest `foundedTurn`, then lowest ID; `CapitalMoved {civ, from, to}` is emitted. With no city left, `capital` becomes null and victory-flow.md eliminates the civilization.
- **CITY-130** Whenever a major civilization regains its original capital by any transfer, the Palace moves there from its current capital and `CapitalMoved` is emitted (ruling B2). A transferred city never keeps its previous owner's Palace, and gains the new owner's Palace only under this rule.

### 2.14 City names

Canonical input: [cities.md](../design/cities.md#214-city-names).

- **CITY-910** A major civilization's new city takes the next name of its list (civilizations.md) from index `Civ.cityNameIndex`, skipping names a living city uses; `cityNameIndex` then points past it. The first entry names the capital. After the list, it takes the first name, in ruleset civilization and list order, of all six lists that no living city uses; then the i18n key `CITY_NAME_GENERIC` ("Colony", duplicates allowed). A city-state's city has the city-state's name key.
- **CITY-920** `RenameCity {city, name}` sets `customName` (trimmed, 1 to `CITY_NAME_MAX` UTF-16 code units, architecture.md) and `nameKey` null; `CityRenamed {city}`. Duplicates are allowed. Names survive transfers.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-016-AC1 — Package outcome.** Found and name a capital; check first and later City Centers, Palace ownership and invalid founding tiles.
2. **WP-016-AC2 — `CITY-010`, `CITY-020`, `CITY-030`, `CITY-035`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-016-AC3 — `CITY-050`, `CITY-060`, `CITY-070`, `CITY-080`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-016-AC4 — `CITY-090`, `CITY-100`, `CITY-110`, `CITY-120`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-016-AC5 — `CITY-130`, `CITY-910`, `CITY-920`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-016-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-016` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-016.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
