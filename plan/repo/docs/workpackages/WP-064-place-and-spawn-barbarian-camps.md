# WP-064: Place and spawn barbarian camps

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-017](WP-017-run-production-queues-and-purchases.md), [WP-059](WP-059-promote-upgrade-and-resupply-units.md) |
| Unblocks | [WP-076](WP-076-run-barbarian-units-and-village-choices.md), [WP-102](WP-102-track-civilizations-world-eras-and-moments.md) |
| Human checkpoint | PT-2 |
| Owned rules | `MAP-860..MAP-870`, `WORLD-010..WORLD-290` |

## Scope and deliverables

Reproduce camp sites, visibility-aware spawn orders and wave caps using fixed seeds.

- **Owns in the game repo:** `data/rules/factions.json`, `data/i18n/en/barbarians.json`, `tests/fixtures/ruleset/factions.json`, `src/rules/world/**/!(slice|commands|events).ts`, `src/rules/mapgen/**/!(slice|commands|events).ts`, `src/rules/visibility/**/!(slice|commands|events).ts`, `tests/unit/rules/world/**/!(slice|commands|events).test.ts`, `tests/unit/rules/mapgen/**/!(slice|commands|events).test.ts`, `tests/unit/rules/visibility/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-064-place-and-spawn-barbarian-camps.test.ts`, `docs/progress/log/WP-064.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/map.md](../design/map.md), [docs/design/world.md](../design/world.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Tribal villages and barbarian camp sites

Canonical input: [map.md](../design/map.md#213-tribal-villages-and-barbarian-camp-sites).

- **MAP-860** When `setup.villages` is true, the map gets `roundHalfUp(landTiles × VILLAGE_SHARE, 1000)` villages (ruling B7; `landTiles` counted after stage 11). A legal village tile is passable land with no resource, no natural wonder and no village at distance less than `VILLAGE_SPACING`, at distance at least `VILLAGE_SPACING` from every start and every city-state site. First, each start in CivId order gets one village on a random legal tile of its mainland at distance `VILLAGE_SPACING` to `VILLAGE_NEAR_START_MAX`; then the rest go on random legal tiles anywhere (`villages` stream). What a village gives is world.md's.
- **MAP-870** `isLegalCampSite(state, ctx, tile)` (exported by `rules/visibility`, MAP-040) is true when all hold (world.md owns when and where among legal tiles a camp is created; no camp exists at generation, ruling B6): the tile is passable land on a landmass of at least `CAMP_MIN_LANDMASS` tiles; it has no owner, resource (hidden strategics included), improvement, district, city, unit, village or camp; it is at distance at least `CAMP_MIN_DIST_CITY` from every city of any civilization; at least `CAMP_MIN_DIST_CAMP` from every camp; more than `CAMP_BLOCK_RADIUS` from every tile in `world.campBlocks` whose block turn is at least the current turn; and it is not in the visible set of any living civilization other than the barbarians.

### 2.1 General

Canonical input: [world.md](../design/world.md#21-general).

- **WORLD-010** The `world` system (ARCH Table 3.1b, order 200) owns `state.world` (`WorldSlice`, ARCH 3.6, including `alpineUnits: UnitId[]`, sorted ascending, and `homes: Record<UnitId, BarbarianHome>` with `BarbarianHome = { kind: 'camp'; tile: TileIndex } | { kind: 'city'; city: CityId }`) and drives the barbarian civilization (`kind = 'barbarian'`, `faction.barbarian`, last `CivId`, ARCH-230): always alive, no cities, tiles, gold, techs or diplomacy, at war with everyone (UNIT-460). Camps (`imp.barbarian_camp`) and villages (`imp.tribal_village`) are map objects held in `world.camps` and `world.villages`, never in `Tile.improvement`.
- **WORLD-020** `setup.barbarians`: `off` creates no camps or camp units (rebels still spawn, WORLD-280); `normal` applies this document; `raging` adds WORLD-270. `setup.villages = false` means no villages (MAP-860).
- **WORLD-030** A tech is **barbarian-known** when `2 x k >= n` (`n` living majors, `k` of them know it). This is the tech system's selector `isHalfKnown(state, tech)` (exported from `rules/tech/selectors.ts`, order 40; technology.md lists it), the same test as city-states.md CS-020 (`k >= ceil(n / 2)`), so that world, loyalty.md LOY-520 and city-states.md share one implementation (ARCH-100 forbids them importing each other). A table 3.1 type is **barbarian-available** when its tech is barbarian-known or it is `start`. Resources, obsolescence and uniques are ignored; `unit.legion` and `unit.eagle_warrior` are never chosen. Naval barbarians may enter Ocean only when `tech.navigation` is barbarian-known.
- **WORLD-040** `init`: `camps = {}`, `campBlocks = {}`, `nextCampTurn = BARB_FIRST_CAMP_TURN`, `spawnCount = 0`, `villages` and `naturalWonders` from `MapGenResult` (MAP-130) with `discoveredBy = []`, `firstTurn = null`; `villageOffers` and `lastVillageReward` have one key per major `CivId`, each null (city-states, Free Cities and barbarians have no key); `alpineUnits = []`; `homes = {}`.
- **WORLD-050** Round step 16 runs: (1) block expiry (WORLD-140); (2) camp creation attempt (WORLD-110); (3) camp spawns, camps by ascending `TileIndex` (WORLD-200); (4) rebels, cities by ascending `CityId` (WORLD-280). Draws come from the stored `barbarians` stream in this order; only WORLD-120's site draw and WORLD-260's interval draws use it.

### 2.2 Camps

Canonical input: [world.md](../design/world.md#22-camps).

- **WORLD-100** **Cap** = `clamp(roundHalfUp(landTiles, CAMP_CAP_LAND_PER_CAMP), CAMP_CAP_MIN, CAMP_CAP_MAX)` (ruling B6); `landTiles` = tiles with `landmass > 0`. Selector `campCap(state)`; values in table 3.6.
- **WORLD-110** When `setup.barbarians` is not `off` and `turn >= nextCampTurn`: one attempt, then `nextCampTurn = turn + CAMP_ATTEMPT_INTERVAL` whatever the outcome. The attempt creates a camp if camps < cap and a candidate exists (WORLD-120); otherwise it changes nothing else and makes no draw.
- **WORLD-120** **Site**: candidates are the tiles with `isLegalCampSite` true (MAP-870) at distance at most `CAMP_NEAR_CITY_MAX` from a major's City Center; if none, every legal tile. Sorted by `TileIndex`, the camp takes candidate `rng.int(0, count - 1)`.
- **WORLD-130** **Creation**: `camps[tile] = { tile, created: turn, nextSpawnTurn: turn + BARB_FIRST_SPAWN_DELAY, spawns: 0, guard }`, the guard a new WORLD-240 melee unit on the tile (`UnitCreated` cause `spawned`, order `fortify`; no `homes` entry); then `TileChanged {fields: ['camp']}` and `CampCreated {tile}`. (culture-policies.md POL-560's `honorCampAlert` is a `special` handler of the abilities system reacting to `CampCreated`, ARCH-470; world does nothing more.)
- **WORLD-140** **Expiry**: `campBlocks` entries whose value is below the current turn are deleted.

### 2.3 Spawns

Canonical input: [world.md](../design/world.md#23-spawns).

- **WORLD-200** A camp is **due** when `nextSpawnTurn <= turn`. If its `guard` is null, WORLD-210 applies instead. Otherwise, unless WORLD-220 forbids a raider, WORLD-230 decides the kind and WORLD-250 the tile, without changing state. If no spawn tile exists for that kind, nothing changes and the camp stays due, retrying at the next step 16. Otherwise one raider of that kind is created (WORLD-240, WORLD-250), `homes[unit] = { kind: 'camp', tile: camp tile }`, `spawns += 1`, `spawnCount += 1` if it is a land raider (naval raiders leave it unchanged), and `nextSpawnTurn = turn + interval` (WORLD-260). A camp held back by WORLD-220 also stays due.
- **WORLD-210** **Guard replacement**: when the guard is removed (`UnitRemoved`), `guard = null`. At the next due spawn with `guard` still null, a WORLD-240 melee unit is created on the camp tile as its guard (`UnitCreated` cause `spawned`, order `fortify`; no `homes` entry); `nextSpawnTurn = turn + interval` (WORLD-260); `spawns` and `spawnCount` are unchanged. WORLD-220 does not apply to a guard. (A barbarian unit can also fill the empty camp before then: WORLD-300.)
- **WORLD-220** **Local cap**: no raider spawns while `BARB_LOCAL_CAP` or more non-guard barbarian units (raiders of any camp, rebels, land or naval) are within `BARB_LOCAL_RADIUS` of the camp.
- **WORLD-230** **Kind**, decided without changing state, first match: (1) **naval** if `turn >= BARB_NAVAL_START_TURN`, the camp neighbours a `ter.coast` tile, `spawns` is odd, a naval type is barbarian-available and a naval spawn tile exists (WORLD-250); (2) **land**: **ranged** if `spawnCount + 1` is a multiple of `BARB_RANGED_EVERY` and a ranged type is barbarian-available, else **melee**. Barbarians are never cavalry, siege, recon or naval ranged (ruling B6).
- **WORLD-240** **Type**: the tech system's selector `bestUnitKnownByHalf(state, role)` (exported beside `isHalfKnown`, WORLD-030) over the barbarian-available types of table 3.1's row for the role: melee = highest CS, ties `uclass.melee` before `uclass.anti_cavalry`, then registry order; ranged = highest RS, ties registry order; naval = highest CS, ties registry order. Table 3.1 lists each row in this order. New units: 100 HP, no XP, no promotions.
- **WORLD-250** **Spawn tile**: the camp's lowest-`TileIndex` neighbour the unit may enter (UNIT-180) with no unit, not a City Center or Encampment, not closed by WORLD-320: land for land raiders, `ter.coast` for naval. `UnitCreated` cause `spawned`; it moves from the barbarians' next turn (UNIT-090).
- **WORLD-260** **Interval** = `BARB_SPAWN_INTERVAL + rng.int(0, BARB_SPAWN_JITTER)` (10 to 12), one draw each time a raider or a replacement guard is created, and no draw when nothing is created. The first raider is due `BARB_FIRST_SPAWN_DELAY` turns after creation, without a draw.
- **WORLD-270** **Raging**: attempt interval `RAGING_ATTEMPT_INTERVAL`; cap `floor(cap x RAGING_CAP_PCT / 100)` after the clamp; interval `floor((BARB_SPAWN_INTERVAL + r) x RAGING_SPAWN_PCT / 100)` with the same draw `r`; local cap `RAGING_LOCAL_CAP`.
- **WORLD-280** **Unrest rebels** (CITY-480), each major's city: not in Unrest (cities.md table 3.6) → `rebelTurn = null`. Unrest, `rebelTurn` null → `rebelTurn = turn`. Unrest, `turn - rebelTurn >= REBEL_INTERVAL` → one WORLD-240 melee unit on the first free passable land tile (no unit, City Center or Encampment) at distance 1, then 2, by ascending `TileIndex` within each distance (`UnitCreated` cause `rebel`; `spawnCount` unchanged; `homes[unit] = { kind: 'city', city }`) and `rebelTurn = turn`, even if no tile was free. Rebels are not bound by WORLD-320.
- **WORLD-290** **Homes**: `world.homes` gives ai.md (AI-890 to AI-910) each raider's home camp and each rebel's home city. Entries are written by WORLD-200 and WORLD-280 and change only as follows: (1) a unit that becomes a guard (WORLD-300) loses its entry; (2) on the unit's `UnitRemoved`, its entry is deleted; (3) when a camp is destroyed (WORLD-410), each unit homed there is re-homed to the remaining camp nearest the unit (hex distance; ties lower `TileIndex`; a naval raider only to a camp that neighbours a `ter.coast` tile), and its entry is deleted when no such camp remains; (4) on `CityRemoved` of a home city, the entries homed there are deleted. A barbarian unit without an entry is **homeless**; what that means for its decisions is ai.md's (AI-910). Guards never have an entry.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-064-AC1 — Package outcome.** Reproduce camp sites, visibility-aware spawn orders and wave caps using fixed seeds.
2. **WP-064-AC2 — `MAP-860`, `MAP-870`, `WORLD-010`, `WORLD-020`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Counts (MAP-670, MAP-700, MAP-860). Given 3 majors, then 4 natural wonders are placed. Given `E = 636` and `C = 160`, then 37 land luxuries, 35 strategic, 113 land bonus, 3 sea luxuries and 16 sea bonus resources are the totals. Given 691 land tiles and villages on, 14 villages are placed, one of them at distance 3 to 6 from each start.
3. **WP-064-AC3 — `WORLD-030`, `WORLD-040`, `WORLD-050`, `WORLD-100`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Unit choice (WORLD-030, WORLD-240). 3 majors, 2 know Bronze Working, 1 Iron Working: `unit.spearman`. 4 majors, 2 know Castles and 2 Apprenticeship: `unit.man_at_arms` (CS tie, melee class first). `spawnCount` 2 with Archery known by 2 of 4: `unit.archer`, `spawnCount` 3; by 1 of 4: the melee choice, `spawnCount` 3.
4. **WP-064-AC4 — `WORLD-110`, `WORLD-120`, `WORLD-130`, `WORLD-140`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: First camp (WORLD-110, WORLD-130). 3 majors, none knowing Bronze Working, 40 candidates: nothing on turn 9; on turn 10, `rng.int(0, 39)` = 17 puts a camp on candidate 17 with a fortified `unit.warrior` guard (no `homes` entry), `nextSpawnTurn = 14`, `nextCampTurn = 18`.
5. **WP-064-AC5 — `WORLD-200`, `WORLD-210`, `WORLD-220`, `WORLD-230`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: First raider (WORLD-200, WORLD-260). That camp, nothing within 4 tiles: on turn 14 a melee raider spawns on its lowest-index free land neighbour, `homes[raider] = {kind: 'camp', tile: camp}`, `spawns = 1`, `spawnCount = 1`; `rng.int(0, 2)` = 1 gives `nextSpawnTurn = 25`.
6. **WP-064-AC6 — `WORLD-240`, `WORLD-250`, `WORLD-260`, `WORLD-270`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Raging (WORLD-270). 691 land: cap 10; attempts on turns 10, 14, 18; with `r = 2` the interval is `floor(12 x 50 / 100) = 6`; no raider spawns with 3 non-guard barbarians within 4 tiles, one spawns with 2.
7. **WP-064-AC7 — `WORLD-280`, `WORLD-290`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Rebels (WORLD-280). A's city in Unrest from turn 50: turn 50 sets `rebelTurn = 50`; turn 55 spawns a barbarian `unit.warrior` on the lowest-index free land tile at distance 1 (`cause: 'rebel'`, `homes = {kind: 'city', city}`), `rebelTurn = 55`; Unhappy on turn 56: `rebelTurn = null`.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-064` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-064.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
