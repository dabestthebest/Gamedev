# WP-054: Place districts and lock construction costs

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-017](WP-017-run-production-queues-and-purchases.md), [WP-050](WP-050-grow-and-purchase-city-borders.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-078](WP-078-clear-tile-features-before-placing-sites.md) |
| Unblocks | [WP-056](WP-056-spend-builder-charges-and-place-improvements.md), [WP-072](WP-072-compute-adjacency-and-active-district-effects.md), [WP-102a](WP-102a-snapshot-district-completion-adjacency.md) |
| Human checkpoint | PT-2 |
| Owned rules | `DIST-010..DIST-310` |

## Scope and deliverables

Validate tile constraints, capacity, locked cost and district activation with rejection tests.

- **Owns in the game repo:** `src/rules/districts/**/!(slice|commands|events).ts`, `tests/unit/rules/districts/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-054-place-districts-and-lock-construction-costs.test.ts`, `docs/progress/log/WP-054.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 District types and unlocks

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#21-district-types-and-unlocks).

- **DIST-010** The game has exactly the district types of table 3.1: 8 specialty districts (`dist.campus`, `dist.holy_site`, `dist.encampment`, `dist.theater_square`, `dist.commercial_hub`, `dist.harbor`, `dist.entertainment_complex`, `dist.industrial_zone`), the `dist.aqueduct`, the `dist.city_center` (created by founding, cities.md) and 3 unique districts (`dist.seowon`, `dist.acropolis`, `dist.royal_navy_dockyard`, specified by civilizations.md). "Specialty district" means one of the 8 types or a unique district; the Aqueduct and City Center are not specialty districts.
- **DIST-020** A district type is available to a major civilization once it knows the unlocking tech of table 3.1 (TECH-500). A unique district replaces its generic type under REG-110 and counts as that type for every rule in this document (type limit, discount counts, adjacency sources, building eligibility, projects, eureka counts TECH-430). City-states and Free Cities build only what city-states.md and loyalty.md allow; whenever this document needs the era of such a civilization it uses the world era (eras-ages.md).
- **DIST-030** A district is either a **site** (`complete: false`: placed, under construction) or **complete**. A complete district is **active** when it is not pillaged and no military unit of a civilization at war with its owner (barbarians and Free Cities included) stands on its tile. Only active districts and active buildings (DIST-470) produce effects. The City Center is always active.

### 2.2 Cost

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#22-cost).

- **DIST-100** The base cost of a district type T placed by a civilization in era `e` (eraIndex of the civilization's own era, eras-ages.md, at the moment of placement; canonical ruling A2) is, in tenths: `c1 = round5T10(mulDivFloor(B_T x 10, 100 + DIST_ERA_STEP_PCT x e, 100))`, where `B_T` is `DIST_BASE_COST` for specialty districts and `AQUEDUCT_BASE_COST` for the Aqueduct. Values in table 3.7: specialty 75 / 120 / 165 / 210 / 255 / 300, Aqueduct 40 / 65 / 90 / 110 / 135 / 160.
- **DIST-110** A specialty type T is **discounted** for a civilization when `B >= A` and `C(T) x A < B`, where A = the number of specialty district types available to the civilization (DIST-020; a unique and its replaced type count once), B = the number of complete specialty districts it owns (pillaged included), and C(T) = the number of districts of type T it owns, sites included. If A = 0 nothing is discounted. The test is evaluated live whenever a cost is read; the Aqueduct is never discounted.
- **DIST-120** A discounted cost is `c2 = round5T10(pctOf(c1, 100 - DIST_DISCOUNT_PCT))`; otherwise `c2 = c1`. A unique district costs `c3 = round5T10(pctOf(c2, UNIQUE_DISTRICT_COST_PCT))`; otherwise `c3 = c2`. If any `cost.pct` effects for item class `district` and currency `production` apply to the city (culture-policies.md, civilizations.md) whose optional `district` parameter (a list of district IDs, culture-policies.md table 3.6) is absent or contains T (a unique district matches the type it replaces), their percentages are summed into `m` and `c4 = max(50, round5T10(pctOf(c3, 100 + m)))`; otherwise `c4 = c3`. `c4` is the cost.
- **DIST-130** The cost is computed and **locked** when the site is created (DIST-280) and stored in `District.cost`. Later changes of era, discount state, effects or owner never change it. Production modifiers (`production.pct`, flat production toward districts) never change the cost; cities.md applies them to the production the site receives.
- **DIST-140** Districts cannot be bought with gold or faith and cannot be completed by any grant (canonical ruling A5). Their production comes only from the city's production step and from chops and harvests (DIST-900).

### 2.3 Limits

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#23-limits).

- **DIST-160** A city holds at most one district of each specialty type and at most one Aqueduct, counting sites. A unique district occupies its replaced type's place.
- **DIST-170** A city's **district capacity** is `DIST_CAP_FIRST + floor((population - 1) / DIST_CAP_POP_STEP) + k`, where k is the sum of `district.capacity` effects on the city (great-people.md). A new specialty site may be created only while the city's specialty districts (complete and sites) number fewer than its capacity. Capacity 1 at population 1 to 3, 2 at 4 to 6, 3 at 7 to 9, 4 at 10 to 12, 5 at 13 to 15. The Aqueduct and City Center never count and never need capacity.
- **DIST-180** Losing population never removes a district or site. A city above its capacity keeps everything and cannot add a specialty site until capacity exceeds its count again.

### 2.4 Placement

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#24-placement).

- **DIST-200** A district site may be created on tile X for city Y only if all of these hold (the shared **tile test**, also used by wonders, DIST-760):
- **DIST-210** Terrain by type: every district except the Harbor (and the Royal Navy Dockyard) needs a land tile whose relief is not `ter.mountain`. The Harbor needs a `ter.coast` or `ter.lake` tile adjacent to at least one land tile; `ter.ocean` is forbidden. Seowon and Acropolis need `ter.hills` relief (civilizations.md).
- **DIST-220** The Encampment may not be adjacent to its own City Center.
- **DIST-230** The Aqueduct must be adjacent to its own City Center and must have a fresh-water source: X has a river on at least one edge, or a neighbour of X is a `ter.lake` tile, a tile with `feat.oasis`, or a tile with `ter.mountain` relief (natural-wonder mountains included).
- **DIST-240** A district type must be available (DIST-020), the type limit (DIST-160) and capacity (DIST-170) must allow it, and the city must belong to the acting civilization. Each failed condition has its own reason key (`ERR_DIST_<NAME>`, table 3.11) so the placement lens can show why a tile is invalid.
- **DIST-245** **Check order.** A `SetQueue` item, `districtPlacements` and `wonderPlacements` (DIST-930) test the conditions in this order and report the first that fails; a command is refused with that one key.
- **DIST-250** A hidden strategic resource (REG edge case) does not block placement. Once revealed, it stays on the tile but gives no yield, no supply and no adjacency while a district other than the City Center, or a wonder (site or built), stands there (a resource under a City Center follows CITY-080 and TILE-430 case 1).

### 2.5 The district tile and construction

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#25-the-district-tile-and-construction).

- **DIST-270** When a site is created, at once, in this order: (1) the districts system calls tiles-improvements.md's `clearTileForSite(state, ctx, tile, false)` (TILE-780), which removes the tile's removable feature (not `feat.floodplains`), bonus resource and improvement with no yield; (2) it calls `addRoad(state, ctx, tile, 'city')` (TILE-810, TILE-820), which lays a road on a land tile and does nothing on a water tile, so a Harbor, Royal Navy Dockyard, Colossus or Venetian Arsenal tile never gets a road; (3) the tile stops being workable (TILE-050; a citizen on it is reassigned by cities.md); (4) `TileChanged {tile, fields}` is emitted with the fields `clearTileForSite` returned plus `'district'` (or `'wonder'` for a wonder site); `addRoad` emits its own `RoadBuilt` and `TileChanged`. From then on the tile yields nothing itself; its relief stays. Completion lays no further road. The UI must confirm removals and offer to harvest a bonus resource first (section 7).
- **DIST-280** Sites are created only through `SetQueue` (architecture.md 3.9): for each `{kind: 'district', id, tile}` item, in queue order: an item naming the city's own site of that type on that tile resumes it; an item naming the city's complete district is invalid (`ERR_DIST_ALREADY_COMPLETE`); otherwise the item must pass DIST-200 to DIST-240, tested in DIST-245's order and evaluated after the sites created by earlier items of the same command, and a site is created (cities.md's `SetQueue` handler calls `placeDistrictSite`, DIST-980 (2)) with `progress: 0`, `cost` from DIST-100 to DIST-120, `builtAs` set to the placed type (it never changes, civilizations.md CIV-140), `pillaged: false`, `buildings: []`; `DistrictPlaced {city, district, tile, cost}` is emitted. If any item fails, the whole command is refused.
- **DIST-290** A site is permanent: removing its item from the queue keeps the site, its locked cost and its progress, and it keeps counting for DIST-160, DIST-170 and C(T). Only the city's destruction (raze) removes a site. The UI confirms every placement as permanent.
- **DIST-300** In the production step (round step 6), production assigned to a district item goes to `District.progress` of its site. When `progress >= cost` and the item is not blocked (DIST-310), the district becomes complete and `DistrictCompleted {city, district, tile}` is emitted (cities.md calls `completeDistrict`, DIST-980 (4)); the item leaves the queue and the excess becomes city overflow (cities.md, CITY-630). A completed district gives its effects from the next `yields` step (ARCH-570).
- **DIST-310** A queue item is **blocked** while any of these holds: (1) it is a district, wonder or repair item whose tile (the site, or the district being repaired) holds a military unit of a civilization at war with the city's owner (barbarians and Free Cities included); (2) it is a building, a district project or a victory project (Utopia, space components) whose required district (a building's own district, or the district its Requires column names, such as the Sewer's Aqueduct) is not active (still a site, or complete but pillaged or occupied as in DIST-030), or whose required building (the building's Requires column; the Factory for space components) is not built or not active (a queued item can be left in this state when the item it was queued behind leaves the queue, CITY-580); (3) it is the repair of a building whose district is still pillaged (its district repair has not completed). This rule defines only when an item is blocked; cities.md applies it (CITY-670 at the start of the production step). A blocked item is handled by CITY-620 steps 3 to 5: it receives production until its progress equals its cost, the excess going to overflow under CITY-640; it never completes while blocked. Blocked items stay in the queue. The same test is read by DIST-600 and by purchases (a blocked item cannot be bought, CITY-690).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-054-AC1 — Package outcome.** Validate tile constraints, capacity, locked cost and district activation with rejection tests.
2. **WP-054-AC2 — `DIST-010`, `DIST-020`, `DIST-030`, `DIST-100`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-054-AC3 — `DIST-110`, `DIST-120`, `DIST-130`, `DIST-140`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-054-AC4 — `DIST-160`, `DIST-170`, `DIST-180`, `DIST-200`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-054-AC5 — `DIST-210`, `DIST-220`, `DIST-230`, `DIST-240`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-054-AC6 — `DIST-245`, `DIST-250`, `DIST-270`, `DIST-280`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Already built through `builtAs`. Given Arabia, knowing `tech.education`, owns a captured city whose Campus holds a Library and a University (`builtAs` `bld.university`), when it applies `SetQueue` with a `bld.madrasa` item there, then it is refused with `ERR_DIST_ALREADY_BUILT` (DIST-245, DIST-480); the University satisfies a Research Lab item.
7. **WP-054-AC7 — `DIST-290`, `DIST-300`, `DIST-310`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-054` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-054.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
