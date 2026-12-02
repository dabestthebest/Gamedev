# Districts, buildings, world wonders and district projects (DIST)

The rules for specialty districts and the Aqueduct, their cost, limits, placement, adjacency, pillage and repair; every building by district and tier; the 18 world wonders and the one-per-world race; the repeatable district projects; the chopping cap; and the district-planning data that the AI and the suggested-pins feature read. Content IDs come from `content-registry.md`; unlock techs from `technology.md` (table 3.2). Victory projects are in victory-flow.md, housing and amenity thresholds in cities.md, Holy Site religion rules in religion.md.

## 1. Purpose and player experience

Districts turn a city into a small map puzzle: where the Campus goes decides its science, what it blocks decides the next wonder. Players rank them as Civ VI's best addition ("an excellent addition", "district placement puzzles", CFC 680808), and decision 5 keeps them in full. The design answers the complaints players attach to the Civ VI version:

| Complaint (source) | Answer in this document |
|---|---|
| Cost creep per tech punishes late cities; "I hate this design choice" (CFC 606701, 677073) | Cost steps once per era and stops at 4x (DIST-100), is shown before placement and locked on placement |
| Adjacency is opaque; minor bonuses silently floored away | Adjacency is summed in tenths and never floored (DIST-350); every source is a labelled `Breakdown` line; the placement lens shows the effect on neighbours |
| Planning overhead, "meaningless misery halfway through"; players install map-tack mods (CFC 680808, districts.md 2) | Persistent district pins with live adjacency and a "Suggest layout" button driven by the same planning data as the AI (DIST-930 to DIST-960) |
| The AI builds "+0 or +1 districts" (CFC 648444) | One shared adjacency engine and planning table for AI and player; the AI plans at founding (ai.md) |
| Repairing a district takes "like 20% of the game" and cannot be rushed (CFC 647670) | Repair costs 25% of the locked cost, can be bought with gold, and has a "Repair all" macro (DIST-670) |
| Losing a wonder race one turn from completion and getting nothing (world-systems.md 2) | 50% refund into the next item, a 3-turn rival warning, and a wonder screen (DIST-800, DIST-810) |
| "Just chop everything" (CFC 633528) | Chop yields are capped by an era step and never multiplied (DIST-900) |
| Re-picking city projects is busywork (player-feedback.md 2.1) | District projects repeat by themselves while nothing else is queued (DIST-610) |
| Weak districts (Encampment, Theater, Entertainment Complex) (CFC 604928) | BBG yield buffs for Encampment buildings and the Amphitheater; Theater +2 per adjacent Entertainment Complex |
| Late-game slog | Late wonders take 15 to 22 turns at unlock (canonical ruling A17); a district never costs more than 4x its Ancient cost (DIST-100), so late districts take 6 to 11 turns in established cities |

The feel: early districts are a real commitment (6 to 8 turns in the capital), wonder races are visible and fair, and by the Industrial era a planned city is a cluster of districts whose adjacency numbers the player can read off the map.

## 2. Rules

### 2.1 District types and unlocks

- **DIST-010** The game has exactly the district types of table 3.1: 8 specialty districts (`dist.campus`, `dist.holy_site`, `dist.encampment`, `dist.theater_square`, `dist.commercial_hub`, `dist.harbor`, `dist.entertainment_complex`, `dist.industrial_zone`), the `dist.aqueduct`, the `dist.city_center` (created by founding, cities.md) and 3 unique districts (`dist.seowon`, `dist.acropolis`, `dist.royal_navy_dockyard`, specified by civilizations.md). "Specialty district" means one of the 8 types or a unique district; the Aqueduct and City Center are not specialty districts.
- **DIST-020** A district type is available to a major civilization once it knows the unlocking tech of table 3.1 (TECH-500). A unique district replaces its generic type under REG-110 and counts as that type for every rule in this document (type limit, discount counts, adjacency sources, building eligibility, projects, eureka counts TECH-430). City-states and Free Cities build only what city-states.md and loyalty.md allow; whenever this document needs the era of such a civilization it uses the world era (eras-ages.md).
- **DIST-030** A district is either a **site** (`complete: false`: placed, under construction) or **complete**. A complete district is **active** when it is not pillaged and no military unit of a civilization at war with its owner (barbarians and Free Cities included) stands on its tile. Only active districts and active buildings (DIST-470) produce effects. The City Center is always active.

### 2.2 Cost

- **DIST-100** The base cost of a district type T placed by a civilization in era `e` (eraIndex of the civilization's own era, eras-ages.md, at the moment of placement; canonical ruling A2) is, in tenths: `c1 = round5T10(mulDivFloor(B_T x 10, 100 + DIST_ERA_STEP_PCT x e, 100))`, where `B_T` is `DIST_BASE_COST` for specialty districts and `AQUEDUCT_BASE_COST` for the Aqueduct. Values in table 3.7: specialty 75 / 120 / 165 / 210 / 255 / 300, Aqueduct 40 / 65 / 90 / 110 / 135 / 160.
- **DIST-110** A specialty type T is **discounted** for a civilization when `B >= A` and `C(T) x A < B`, where A = the number of specialty district types available to the civilization (DIST-020; a unique and its replaced type count once), B = the number of complete specialty districts it owns (pillaged included), and C(T) = the number of districts of type T it owns, sites included. If A = 0 nothing is discounted. The test is evaluated live whenever a cost is read; the Aqueduct is never discounted.
- **DIST-120** A discounted cost is `c2 = round5T10(pctOf(c1, 100 - DIST_DISCOUNT_PCT))`; otherwise `c2 = c1`. A unique district costs `c3 = round5T10(pctOf(c2, UNIQUE_DISTRICT_COST_PCT))`; otherwise `c3 = c2`. If any `cost.pct` effects for item class `district` and currency `production` apply to the city (culture-policies.md, civilizations.md) whose optional `district` parameter (a list of district IDs, culture-policies.md table 3.6) is absent or contains T (a unique district matches the type it replaces), their percentages are summed into `m` and `c4 = max(50, round5T10(pctOf(c3, 100 + m)))`; otherwise `c4 = c3`. `c4` is the cost.
- **DIST-130** The cost is computed and **locked** when the site is created (DIST-280) and stored in `District.cost`. Later changes of era, discount state, effects or owner never change it. Production modifiers (`production.pct`, flat production toward districts) never change the cost; cities.md applies them to the production the site receives.
- **DIST-140** Districts cannot be bought with gold or faith and cannot be completed by any grant (canonical ruling A5). Their production comes only from the city's production step and from chops and harvests (DIST-900).

### 2.3 Limits

- **DIST-160** A city holds at most one district of each specialty type and at most one Aqueduct, counting sites. A unique district occupies its replaced type's place.
- **DIST-170** A city's **district capacity** is `DIST_CAP_FIRST + floor((population - 1) / DIST_CAP_POP_STEP) + k`, where k is the sum of `district.capacity` effects on the city (great-people.md). A new specialty site may be created only while the city's specialty districts (complete and sites) number fewer than its capacity. Capacity 1 at population 1 to 3, 2 at 4 to 6, 3 at 7 to 9, 4 at 10 to 12, 5 at 13 to 15. The Aqueduct and City Center never count and never need capacity.
- **DIST-180** Losing population never removes a district or site. A city above its capacity keeps everything and cannot add a specialty site until capacity exceeds its count again.

### 2.4 Placement

- **DIST-200** A district site may be created on tile X for city Y only if all of these hold (the shared **tile test**, also used by wonders, DIST-760):
  1. X is within hex distance 1 to `DIST_PLACE_RADIUS` of Y's City Center and X is owned by Y (`Tile.city = Y`).
  2. X holds no district, site, built wonder, wonder site, City Center, natural wonder tile or unentered tribal village (a tile in `state.world.villages`, world.md WORLD-560).
  3. X is not adjacent to the City Center of any other city (any owner).
  4. X has no luxury or strategic resource visible to Y's owner. A bonus resource is allowed and is removed (DIST-270).
  5. X's feature is none, `feat.floodplains`, or a removable feature whose removal ability the owner knows: `feat.woods` (`abl.remove_woods`), `feat.rainforest` (`abl.remove_rainforest`), `feat.marsh` (`abl.remove_marsh`). `feat.oasis` and `feat.ice` forbid placement.
  6. No military unit of a civilization at war with Y's owner stands on X.
- **DIST-210** Terrain by type: every district except the Harbor (and the Royal Navy Dockyard) needs a land tile whose relief is not `ter.mountain`. The Harbor needs a `ter.coast` or `ter.lake` tile adjacent to at least one land tile; `ter.ocean` is forbidden. Seowon and Acropolis need `ter.hills` relief (civilizations.md).
- **DIST-220** The Encampment may not be adjacent to its own City Center.
- **DIST-230** The Aqueduct must be adjacent to its own City Center and must have a fresh-water source: X has a river on at least one edge, or a neighbour of X is a `ter.lake` tile, a tile with `feat.oasis`, or a tile with `ter.mountain` relief (natural-wonder mountains included).
- **DIST-240** A district type must be available (DIST-020), the type limit (DIST-160) and capacity (DIST-170) must allow it, and the city must belong to the acting civilization. Each failed condition has its own reason key (`ERR_DIST_<NAME>`, table 3.11) so the placement lens can show why a tile is invalid.
- **DIST-245** **Check order.** A `SetQueue` item, `districtPlacements` and `wonderPlacements` (DIST-930) test the conditions in this order and report the first that fails; a command is refused with that one key.
  - District item: (0) the city belongs to the acting civilization (`ERR_ENGINE_NOT_OWNER`, architecture.md); (1) an item naming the city's own site of that type on that tile resumes it and needs no further check (DIST-280); (2) an item naming the city's complete district of that type: `ERR_DIST_ALREADY_COMPLETE`; (3) `ERR_DIST_NOT_UNLOCKED` (DIST-020); (4) `ERR_DIST_TYPE_LIMIT` (DIST-160); (5) `ERR_DIST_CAPACITY` (DIST-170; specialty types only); (6) DIST-200 items 1 to 6 in order: `ERR_DIST_RANGE`, then `ERR_DIST_NOT_OWNED` (item 1), `ERR_DIST_OCCUPIED_TILE`, `ERR_DIST_NEAR_OTHER_CITY`, `ERR_DIST_RESOURCE`, `ERR_DIST_FEATURE`, `ERR_DIST_ENEMY_UNIT`; (7) `ERR_DIST_TERRAIN` (DIST-210); (8) `ERR_DIST_ENCAMPMENT_ADJACENT` (DIST-220); (9) `ERR_DIST_AQUEDUCT_SITE` (DIST-230).
  - Wonder item: (0) as above; (1) an item naming the civilization's own site of that wonder on that tile resumes it; (2) `ERR_DIST_NOT_UNLOCKED` (tech unknown, or a city-state or Free City, DIST-750); (3) `ERR_DIST_WONDER_BUILT`; (4) the tile test, DIST-200 items 1 to 6 in the order above; (5) `ERR_DIST_WONDER_PLACEMENT` with the failed term as parameter: first DIST-760's terrain rule (land and not Mountain; Mountain for Machu Picchu; coast tile for the Colossus and Venetian Arsenal), then the terms of table 3.5's placement column, read left to right.
  - Building item: (0) as above; (1) `ERR_DIST_NOT_UNLOCKED` (DIST-480 unlock or REG-110); (2) `ERR_DIST_ALREADY_BUILT` (the city has the building, its unique replacement, or the building it replaces; CIV-140); (3) `ERR_DIST_BUILDING_REQUIRES` with the missing district or building as parameter (DIST-480); (4) the owning document's own conditions (for example religion.md's worship belief).
- **DIST-250** A hidden strategic resource (REG edge case) does not block placement. Once revealed, it stays on the tile but gives no yield, no supply and no adjacency while a district other than the City Center, or a wonder (site or built), stands there (a resource under a City Center follows CITY-080 and TILE-430 case 1).

### 2.5 The district tile and construction

- **DIST-270** When a site is created, at once, in this order: (1) the districts system calls tiles-improvements.md's `clearTileForSite(state, ctx, tile, false)` (TILE-780), which removes the tile's removable feature (not `feat.floodplains`), bonus resource and improvement with no yield; (2) it calls `addRoad(state, ctx, tile, 'city')` (TILE-810, TILE-820), which lays a road on a land tile and does nothing on a water tile, so a Harbor, Royal Navy Dockyard, Colossus or Venetian Arsenal tile never gets a road; (3) the tile stops being workable (TILE-050; a citizen on it is reassigned by cities.md); (4) `TileChanged {tile, fields}` is emitted with the fields `clearTileForSite` returned plus `'district'` (or `'wonder'` for a wonder site); `addRoad` emits its own `RoadBuilt` and `TileChanged`. From then on the tile yields nothing itself; its relief stays. Completion lays no further road. The UI must confirm removals and offer to harvest a bonus resource first (section 7).
- **DIST-280** Sites are created only through `SetQueue` (architecture.md 3.9): for each `{kind: 'district', id, tile}` item, in queue order: an item naming the city's own site of that type on that tile resumes it; an item naming the city's complete district is invalid (`ERR_DIST_ALREADY_COMPLETE`); otherwise the item must pass DIST-200 to DIST-240, tested in DIST-245's order and evaluated after the sites created by earlier items of the same command, and a site is created (cities.md's `SetQueue` handler calls `placeDistrictSite`, DIST-980 (2)) with `progress: 0`, `cost` from DIST-100 to DIST-120, `builtAs` set to the placed type (it never changes, civilizations.md CIV-140), `pillaged: false`, `buildings: []`; `DistrictPlaced {city, district, tile, cost}` is emitted. If any item fails, the whole command is refused.
- **DIST-290** A site is permanent: removing its item from the queue keeps the site, its locked cost and its progress, and it keeps counting for DIST-160, DIST-170 and C(T). Only the city's destruction (raze) removes a site. The UI confirms every placement as permanent.
- **DIST-300** In the production step (round step 6), production assigned to a district item goes to `District.progress` of its site. When `progress >= cost` and the item is not blocked (DIST-310), the district becomes complete and `DistrictCompleted {city, district, tile}` is emitted (cities.md calls `completeDistrict`, DIST-980 (4)); the item leaves the queue and the excess becomes city overflow (cities.md, CITY-630). A completed district gives its effects from the next `yields` step (ARCH-570).
- **DIST-310** A queue item is **blocked** while any of these holds: (1) it is a district, wonder or repair item whose tile (the site, or the district being repaired) holds a military unit of a civilization at war with the city's owner (barbarians and Free Cities included); (2) it is a building, a district project or a victory project (Utopia, space components) whose required district (a building's own district, or the district its Requires column names, such as the Sewer's Aqueduct) is not active (still a site, or complete but pillaged or occupied as in DIST-030), or whose required building (the building's Requires column; the Factory for space components) is not built or not active (a queued item can be left in this state when the item it was queued behind leaves the queue, CITY-580); (3) it is the repair of a building whose district is still pillaged (its district repair has not completed). This rule defines only when an item is blocked; cities.md applies it (CITY-670 at the start of the production step). A blocked item is handled by CITY-620 steps 3 to 5: it receives production until its progress equals its cost, the excess going to overflow under CITY-640; it never completes while blocked. Blocked items stay in the queue. The same test is read by DIST-600 and by purchases (a blocked item cannot be bought, CITY-690).

### 2.6 Adjacency

- **DIST-330** Each specialty district has an **adjacency value** computed from its six neighbours with the rows of table 3.2 for its type. Each neighbour tile matches at most one row: the first matching row in the table's order. The district's own tile adds the "own tile" rows (Commercial Hub river) once. A row's value is added once per matching neighbour.
- **DIST-340** Source ownership: rows naming a district, a City Center or a world wonder count only districts, sites and wonders owned by the same civilization as the district being scored (any of its cities); rows naming terrain, relief, features, natural wonders, resources and improvements count regardless of the tile's owner. Sites count as districts. Pillaged districts and pillaged improvements count. A resource counts only if visible to the scoring civilization.
- **DIST-350** The adjacency value, in tenths, is the sum of the matched row values plus every `adjacency.flat` effect for that district type (for example culture-policies.md's Free Thought), clamped at a minimum of 0. It is never rounded. An active district adds its adjacency value to its city's yield of the district's adjacency yield type (table 3.1).
- **DIST-360** The adjacency value is a pure function of the map, the district and sites set and the owner's effects. It is recomputed whenever read and may be cached in `DerivedCache` (ARCH-290). The same function, given extra assumed districts, scores pins and plans (DIST-940).
- **DIST-370** The Shipyard (table 3.4), the Madrasa (civilizations.md), the Free Inquiry golden bonus and high-adjacency historic moments (eras-ages.md) read a real district's adjacency value, never a hypothetical one.

### 2.7 District effects

- **DIST-400** Every active specialty district gives its city `GPP_PER_DISTRICT` great-person points per turn of its class (table 3.1); every active building in it gives `GPP_PER_BUILDING` more of the same class, except Entertainment Complex buildings. great-people.md accumulates them.
- **DIST-410** Specialist slots: each active building in a Campus, Holy Site, Theater Square, Encampment, Commercial Hub, Harbor or Industrial Zone (or their uniques) gives its district 1 specialist slot; the district itself gives none. Each specialist yields its district's specialist yield (table 3.1) plus any `specialist.yield` effects (tier-3 buildings, table 3.4). Assignment, food consumption and the citizen manager (cities.md CITY-240) are cities.md's; slots of an inactive district are 0.
- **DIST-420** District maintenance (table 3.1) and building maintenance (table 3.4) are charged in gold every round in step 4 `gold` (cities.md) for every complete district and every building, pillaged or not. Sites cost nothing.
- **DIST-430** The Aqueduct, while active, sets its city's water housing to `max(water + AQUEDUCT_HOUSING_BONUS, AQUEDUCT_HOUSING_MIN)`, where `water` is the City Center's water housing from cities.md (5 fresh water, 3 coastal, 2 none). The Entertainment Complex, while active, gives its city `+1` amenity. Other housing and amenity sources are in table 3.4 and the wonder table; the thresholds that turn them into growth and yield effects are cities.md's.
- **DIST-440** Flags read by other documents: the Encampment tile (for land military units) and the Harbor tile (for ships) are spawn tiles as units-combat.md UNIT-080 defines them, the only definition (CITY-650); a complete Harbor lets its city build naval units (UNIT-060, CITY-590); a complete Commercial Hub or Harbor (pillaged or occupied included; sites excluded) makes its city a trade-capacity city, once per city (TRADE-200); a Theater Square or Acropolis allows Utopia (culture-policies.md); an Industrial Zone with a Factory allows space components (victory-flow.md). Encampment combat is units-combat.md's; destination trade yields and city-state envoy bonuses per district type are trade.md's and city-states.md's.

### 2.8 Buildings

- **DIST-470** A building belongs to the district named in table 3.4 and is stored in that district's `buildings` list (City Center buildings in the City Center's record) in build order. A building is **active** when it is not pillaged and its district is active.
- **DIST-480** A building can be queued in a city when: its unlock (tech, belief or unique, REG-100) is available to the owner; the city has its district complete, or the same queue contains that district's item earlier; its prerequisite building (column "Requires") is built in the same district, or is earlier in the same queue; the city does not already have it, its unique replacement, or the building it replaces (civilizations.md CIV-140: a Madrasa cannot be added beside a captured University); and REG-110 permits it. A building whose Requires names a district (`bld.sewer`: `dist.aqueduct`) can be queued when that district is complete in the city or its item is earlier in the same queue, so `[Aqueduct@X, Sewer]` is valid. Each building exists at most once per city.
- **DIST-490** Building production is stored in `city.progress['building:<id>']` (cities.md) and is kept when the item leaves the queue. On completion (production or purchase; cities.md calls `completeBuilding`, DIST-980 (5)), `{id, builtAs: id, pillaged: false, turn}` is appended to the district's `buildings`, and `BuildingCompleted {city, building, tile}` is emitted. `builtAs` is the building that was added; it never changes (civilizations.md CIV-140).
- **DIST-495** **Building grants.** The `grant` kind `building` uses the parameters of great-people.md table 3.6: `buildings` (an ordered list; each entry is a building ID with an optional required tech), `cities` (`{kind: 'target'}`, or `{kind: 'targetAndNearest', count}`: the target city, then the `count` other cities of the same civilization whose City Centers are nearest to it, ties by lower city ID) and `goldFallback`. The granting document emits it as `EffectGranted` and chooses the target city and how many grants to emit (culture-policies.md POL-570 counts its own limit; civilizations.md CIV-700; great-people.md GP-740); the districts system applies it. For each chosen city in that order, and for each listed building B in list order: B is replaced by the civilization's unique replacement of B if it has one (REG-110); B is skipped when the entry's required tech is not known by the civilization, when the city already has B, its unique replacement, or the building B replaces (CIV-140), when B's district is missing, a site or pillaged (an occupied district may receive it; the building is inactive until the district is freed, DIST-470), or when B's Requires building is not in the city (buildings granted earlier from the same list count; every current grant list is in prerequisite order, so this never skips one of them); otherwise `{id: B, builtAs: B, pillaged: false, turn}` (`builtAs` never changes, CIV-140) is appended to the `buildings` of the city's district of B's type (the City Center's record for City Center buildings), with no production and no purchase and ignoring B's unlock tech, and `BuildingCompleted {city, building, tile}` is emitted (tile = its district's tile). If `goldFallback` is true and every listed building was skipped in a city, the districts system emits `EffectGranted` with the grant `gold {amount}` (great-people.md table 3.6, applied by cities) for the civilization, `amount` being GP-740's fallback: the last listed building's base cost x `GP_FALLBACK_GOLD_PER_PRODUCTION`. **Refund of stored production** (canonical ruling F8; this rule owns it, cities.md CITY-670 and great-people.md GP-740 cite it): production a city has stored toward a building that a grant then adds is not lost. For each `BuildingCompleted` this rule emits, the city's whole stored progress on the appended building (`city.progress['building:<id>']`, `<id>` being the building actually appended, so the unique replacement's record when B was replaced; queued or not, CITY-680) is added to that city's `overflow` in full, not reduced by the cities.md overflow cap (CITY-640), as DIST-800 adds a wonder refund, and the record is deleted. The districts system writes no `City` field (ARCH-450, DIST-970), so cities.md applies the refund in its reaction to that `BuildingCompleted` (ARCH-440). Completion and purchase delete their own record before their `BuildingCompleted` is handled (CITY-630, CITY-680, CITY-690), so only a granted building can leave a record to refund. A skipped building is not added and refunds nothing; its stored progress stays. A queue item for the granted building is removed at the start of the city's next production step (CITY-670; the building already exists); its progress was already refunded, so the removal deletes nothing.
- **DIST-497** **`appendBuilding(state, ctx, city, building)`** (export of `rules/districts`, DIST-970, DIST-980 (7)) appends DIST-490's record `{id: building, builtAs: building, pillaged: false, turn: meta.turn}` to the `buildings` of the city's district of the building's type (DIST-470; the City Center's record for City Center buildings), with no production, cost or purchase. It emits no `BuildingCompleted` and no other event, so no completion reaction runs. The caller guarantees that the district exists and that the city lacks the building. Its only caller is city-states.md CS-080 item 2 (each city-state's starting `bld.ancient_walls`, created during `createGame`, ARCH-490).
- **DIST-500** Buildings can be bought with gold at the purchase price of cities.md (canonical ruling A5: 4 gold per remaining production point) when they could be queued (DIST-480) and their district is complete and active. Faith purchase is allowed only where religion.md or city-states.md grants it.
- **DIST-510** A building's effects (table 3.4) are its content `effects` (ARCH-460): yields, housing, amenities, great-person points, specialist yields, experience and cost modifiers, and great-work slots. Great-work slots hold Great Works under culture-policies.md; a Great Work in an inactive building gives nothing.
- **DIST-520** Experience bonuses (Barracks, Armory, Lighthouse) apply to units trained or bought in the city while the building is active; the unit keeps the bonus for life, wherever it goes (units-combat.md stores and applies it).
- **DIST-530** Worship buildings (`bld.meeting_house`, `bld.wat`, `bld.dar_e_mehr`, `bld.stupa`) are Holy Site buildings that need a Temple; a Holy Site holds at most one of them. Their availability, yields and maintenance are religion.md's; slots and great-person points follow DIST-400 and DIST-410.

### 2.9 Area of effect

- **DIST-550** An area-of-effect (AoE) building (`bld.factory`, `bld.power_plant`, `bld.zoo`, `bld.stadium`) applies its AoE effect to every City Center of the same civilization within hex distance `AOE_RANGE` of the building's district tile, its own city included, while the building is active.
- **DIST-560** No stacking: a city receives the AoE effect of a given building type at most once, however many active copies reach it. Different AoE building types stack (a city reached by a Factory and a Power Plant gets +3 and +4). The `Breakdown` part names the nearest qualifying copy (ties: lowest city ID).

### 2.10 District projects

- **DIST-580** The 5 district projects of table 3.6 can be queued in a city that has the named district complete and active. They cannot be bought (canonical ruling A5). Several cities may run the same project at once.
- **DIST-590** A district project's cost is `round5T10(mulDivFloor(DISTRICT_PROJECT_BASE x 10, 100 + DIST_ERA_STEP_PCT x e, 100))` with `e` the owner's current eraIndex, read every time it is used (50 / 80 / 110 / 140 / 170 / 200 production). Progress is stored in `city.progress['project:<id>']`.
- **DIST-600** While a district project is `queue[0]` and not blocked (DIST-310, evaluated at that moment) in round step 2 (`yields`), the city gains, as a flat yield part labelled with the project, `pctOf(P, DISTRICT_PROJECT_YIELD_PCT)` of the project's yield type (table 3.6). P is CITY-610's production toward the item with `q` = the `production.pct` for item class `project`, computed from the same step-2 production `Breakdown` (production is therefore built before the project's yield). The part is a flat addition (ARCH-470 step 2) placed after every effect flat addition (CITY-540), so the yield's percentage step applies to it. This is the project's only per-turn yield; the production step adds nothing more. The production itself still goes into the project in the production step (step 6).
- **DIST-610** When a district project completes, the city's owner gains `pctOf(cost, DISTRICT_PROJECT_GPP_PCT)` great-person points of the project's class (table 3.6 lists them): the districts system's reaction to the `ProjectCompleted` that cities.md emits for a district project (CITY-630) emits `EffectGranted` with the grant `gpPoints {class, amount}`, applied by great-people.md (GP-140). Then, if the project is the only item in the queue, it restarts at progress 0 and stays `queue[0]`, whatever `City.repeat` says, and no `QueueEmpty` is emitted (an exception to CITY-630's "the item leaves the queue"); otherwise it leaves the queue (and CITY-660 may append it again). Excess production becomes overflow; cities.md emits `ProjectCompleted {city, project, civ}`.

### 2.11 Pillage and repair

- **DIST-630** `Pillage {unit, tile}` (owner: districts, architecture.md 3.9) on a district tile is valid when the unit may pillage under units-combat.md (military unit, movement left, at war with the tile's owner, naval coastal raid for an adjacent coastal tile) and the district is complete, is not a City Center or Encampment, and has an unpillaged target. Wonders and sites cannot be pillaged. On a tile with an improvement the command is passed to tiles-improvements.md. The unit-side refusals and their order are units-combat.md UNIT-970's (`ERR_UNITS_CANNOT_PILLAGE`, `ERR_CS_UNIT_FORBIDDEN`, then this document's `ERR_DIST_NOT_AT_WAR` and `ERR_DIST_NOTHING_TO_PILLAGE`), also for improvement tiles passed to tiles-improvements.md.
- **DIST-640** Target order: the unpillaged building latest in the district's `buildings` list; when no unpillaged building remains, the district itself. One command pillages one target and sets its `pillaged` flag. Movement cost is units-combat.md's; the heal amount is DIST-650's.
- **DIST-650** Loot (table 3.8) goes to the pillaging civilization only if it is a major civilization; this major-only rule applies to all pillage loot, improvements included (TILE-920): city-states, Free Cities and barbarians gain none. With `L = PILLAGE_LOOT_BASE + PILLAGE_LOOT_PER_ERA x e` (e = the pillager's eraIndex), the district itself gives L of its loot yield, a building gives `pctOf(L, PILLAGE_BUILDING_PCT)`; gold loot is multiplied by `PILLAGE_GOLD_MULT`. A target whose loot yield is none (the Entertainment Complex and its buildings) gives no loot. The `Pillage` handler credits the loot to the pillaging civilization in the order gold, faith, culture, science, skipping every zero amount, all before it emits `Pillaged`: gold and faith with the engine helpers `addGold(state, ctx, pillager, amount, 'pillage')` and `addFaith(state, ctx, pillager, amount, 'pillage')` (ARCH-450, the only writers of `Civ.gold` and `Civ.faith`; they emit no event, `Pillaged` reports the change); culture and science, whose fields the districts system (order 90) may not write (the culture pool belongs to culture, order 130, and the research bank to tech), as `EffectGranted` events with source `{kind: 'system', id: 'pillage', civ: pillager, city: null}`: culture as `culture {amount}` (POL-060, applied by culture to the culture pool and its lifetime total), science as `science {amount}` (applied by tech: `amount` is added unchanged to the research bank, `overflow`, TECH-310, with no `ResearchGranted`, since `Pillaged` reports the loot; `amount` is the optional parameter of great-people.md's `science` grant (table 3.6, GP-730)). Every amount is in tenths. Improvement loot (TILE-920, always gold) is credited the same way, through `addGold`; a pillage with no loot calls no helper and emits no grant. The pillaging unit's heal `H` is 0 for a coastal raid (UNIT-800); otherwise `PILLAGE_HEAL_ENTERTAINMENT` when the target is an Entertainment Complex or one of its buildings, else units-combat.md's `PILLAGE_HEAL` (UNIT-800). The `Pillage` handler applies it by calling units-combat.md's `healUnit(state, ctx, unit, H)` (UNIT-800), which stops at full health; `Pillaged {tile, target, id, by, unit, loot, healed}` is emitted, `healed` being the value `healUnit` returns.
- **DIST-660** An Encampment is never pillaged. When units-combat.md emits `DistrictCaptured` for an Encampment, the districts system sets the Encampment and all its buildings to pillaged; its owner does not change.
- **DIST-670** A pillaged district or building is restored by a repair item `{kind: 'repair', tile, building}` (`building: null` for the district) in its city's queue. A building repair is valid only if its district is not pillaged or the district's repair is earlier in the same queue. Repair costs: district `round5T10(pctOf(District.cost, REPAIR_COST_PCT))`, building `round5T10(pctOf(buildingCost, REPAIR_COST_PCT))` (table 3.4 cost). On completion (production or purchase; cities.md calls `completeRepair`, DIST-980 (6)) the flag clears and `DistrictRepaired {tile, building}` is emitted. Completing an Encampment's district repair restores its HP: units-combat.md's reaction to `DistrictRepaired` with `building: null` sets `District.hp` to `ENCAMPMENT_MAX_HP` (UNIT-680, UNIT-690); the districts system never writes `District.hp`. Repair items can be bought with gold at the cities.md purchase price (CITY-700) when not blocked; never with faith.
- **DIST-680** A pillaged or inactive district or building gives none of its effects (yields, adjacency yield, great-person points, specialist slots, housing, amenities, AoE, project eligibility) but still counts for adjacency sources, DIST-160, DIST-170, the discount counts, trade capacity (DIST-440), city combat strength (units-combat.md) and eureka counts (TECH-430). Its maintenance continues (DIST-420). The DIST-440 flags: spawn tiles follow units-combat.md UNIT-080 alone (CITY-650) and this document adds no condition: an Encampment is a spawn tile only while its HP is above 0, so never while captured and unrepaired (UNIT-680, UNIT-690), and no unit may be placed on a tile an enemy unit holds (UNIT-080's stacking checks); naval production needs a complete Harbor in any state (UNIT-060, CITY-590); Utopia and space components may be queued while their district (and the Factory) is complete in any state, but are blocked (DIST-310, CITY-670) while that district or the Factory is pillaged or occupied.

### 2.12 Capture and raze

- **DIST-710** When a city changes owner (`CityTransferred`), its districts, sites (with locked cost and progress), buildings and pillage flags pass to the new owner. Unique districts and buildings convert by their `builtAs` record (civilizations.md CIV-140), applied by the districts system's reaction to `CityTransferred`: an item whose `builtAs` is a unique of civilization U takes the type `builtAs` (for a building, the ID) when the new owner is U, else the type `builtAs` replaces; every other item keeps its type. `builtAs` itself never changes.
- **DIST-720** When a city changes owner, every wonder site of that city is deleted with its progress (no refund); built wonders pass to the new owner (DIST-850).
- **DIST-730** When a city is razed (`CityRemoved`), its districts, sites and wonder sites are removed; their tiles keep their road, if any, and their terrain, have no feature, resource or improvement, and become workable plain tiles (cities.md makes them neutral). A city holding a world wonder cannot be razed (cities.md).

### 2.13 World wonders: placement, sites and the race

- **DIST-750** The game has exactly the 18 wonders of table 3.5. Each can be built once in the world. A wonder is available to a major civilization that knows its tech while no civilization has built it. City-states and Free Cities never build wonders.
- **DIST-760** A wonder site for wonder W may be created on tile X for city Y when X passes the tile test DIST-200 and W's placement column of table 3.5 (terms in table 3.5a). The placement column replaces DIST-210: X must be a land tile whose relief is not `ter.mountain`, except that `won.machu_picchu` requires a Mountain tile and `won.colossus` and `won.venetian_arsenal` require a `ter.coast` tile. A requirement naming a district means a complete district of that type (or its unique), owned by the same civilization (any of its cities), with the named building built (pillaged or not). Requirements are checked only when the site is created.
- **DIST-770** Sites are created through `SetQueue` like district sites (DIST-280; cities.md calls `placeWonderSite`, DIST-990 (1)), emitting `WonderPlaced {city, wonder, tile}`; DIST-270 applies to the tile. A civilization has at most one site per wonder. A `SetQueue` that places W on a tile other than the civilization's existing W site is valid if the new tile passes DIST-760; applying it deletes the old site and its progress (the UI states the loss), and cities.md removes the W items that point at the old tile from every queue of the civilization (DIST-990 (1) returns that tile).
- **DIST-775** Removing a wonder item from a queue keeps its site and its progress; only DIST-720 (capture), DIST-770 (moving the site), DIST-800 (losing the race) and DIST-730 (raze) delete a wonder site. When DIST-720, DIST-770 or DIST-800 deletes a site, its tile becomes an ordinary tile of its owning city: workable again (TILE-050), with no feature, resource or improvement (they were removed at placement, DIST-270), keeping any road; `TileChanged {tile, fields: ['wonder']}` is emitted and cities.md may assign a citizen to it.
- **DIST-780** Production assigned to a wonder item goes to `WonderSite.progress`. Production granted directly to a wonder (great-people.md GP-760) adds to the same progress; the `wonderProduction` grant is applied by cities.md's reaction to `EffectGranted`, through `setWonderProgress` (DIST-990 (2)). When `progress >= cost` and the site is not blocked (DIST-310), the wonder completes at once, in the production step or during the granting command (an exception to CITY-680's "completion waits for the production step"); a blocked site keeps the granted progress and completes in the first production step in which it is `queue[0]` and unblocked (CITY-620). In both cases cities.md checks the condition and calls `completeWonder` (DIST-990 (3)). On completion: a `BuiltWonder` record is written, the site is removed, the tile becomes a wonder tile, and `WonderCompleted {city, wonder, tile, civ}` is emitted with global scope; the item leaves the queue and the excess becomes overflow (cities.md, CITY-630). Wonders cannot be bought.
- **DIST-790** In the production step, completions follow architecture.md Table 3.11 order (civilization ID, then city ID); the first city to complete a wonder gets it, so the human wins same-round ties.
- **DIST-800** When a wonder completes (`completeWonder`, DIST-990 (3)), every other site of it (any civilization) is deleted at once, in civilization-ID then city-ID order, each tile following DIST-775, and for each `WonderLost {city, wonder, to, refund}` is emitted with `refund = pctOf(progress, WONDER_LOSS_REFUND_PCT)` of the deleted site; a site with 0 progress refunds 0. The wonders system writes no `City` field (ARCH-450): `completeWonder` returns these losses, and its caller, cities.md, applies each one as soon as the call returns, before it processes any other city or event: it adds `refund` to the losing city's `city.overflow`, which is not reduced by the cities.md overflow cap (CITY-640), and removes W items from that city's queue. A losing city later in the production step's order therefore uses its refund in the same step.
- **DIST-810** After all completions of the production step, for every major civilization C with a site for wonder W and every civilization R that C has met with a site for W that is `queue[0]` of its city: let P = CITY-610's production toward the item for R's city, with `q` = the `production.pct` for item class `wonder`, computed from `RoundScratch.yields[city].production` (round step 2); if P is above 0 and `ceil((cost - progress) / P) <= WONDER_WARNING_TURNS` (cost and progress in tenths, progress after this round's production), emit `WonderRaceWarning {civ: C, wonder: W, rival: R, turnsLeft}`. It is emitted every round while the condition holds.
- **DIST-820** The difficulty `production.pct` of VIC-160 applies to production toward a wonder only when it is negative (Chieftain -20); positive difficulty percentages never apply to wonders, and no difficulty effect ever changes a wonder's cost (DIST-830).
- **DIST-830** A wonder's cost is the fixed value of table 3.5 (canonical ruling A3). `production.pct` effects toward wonders (for example Tradition's Aristocracy, Brussels) apply to the production a wonder receives (cities.md); no `cost.pct` effect applies to wonders.

### 2.14 Wonder effects

- **DIST-850** A built wonder's ongoing effects (table 3.5, "Ongoing") apply for the current owner of its city: "this city" means the wonder's city, "all cities" every city of that owner, "cities within 6" every City Center of that owner within `AOE_RANGE` of the wonder tile. When the city changes owner, ongoing effects move to the new owner at once.
- **DIST-860** One-time effects (table 3.5, "On completion") happen once, at completion, for the completing civilization, as `EffectGranted` events (emitted by `completeWonder` right after `WonderCompleted`, DIST-990 (3)) resolved by the owning system. They never repeat on capture.
- **DIST-870** A wonder tile yields nothing and cannot be worked; a land wonder tile already has the road laid when its site was created (DIST-270), and a coast wonder tile (Colossus, Venetian Arsenal) has none. It counts as a world wonder for Theater Square and Acropolis adjacency (owner only, DIST-340). Completing a wonder claims free tiles under cities.md and earns era score under eras-ages.md.
- **DIST-880** Stonehenge's one-time effect: if great-people.md can still give this civilization a Great Prophet, the civilization gains Great Prophet points equal to its current Great Prophet cost minus its current Great Prophet points (at least 0), so the next prophet is claimable at once (religion.md handles founding); otherwise it gains `STONEHENGE_FALLBACK_FAITH` faith.

### 2.15 Chopping cap

- **DIST-900** The yield of one chop or harvest (tiles-improvements.md decides which actions, which yield type and which city receives it) is the chop base `round5T10(pctOf(c1(specialty, e), CHOP_PCT_OF_DISTRICT_COST))` tenths, with e the eraIndex (civ era, ERA-040) of the builder's owner: 20 / 35 / 45 / 60 / 70 / 85 production (table 3.7). Because the district cost stops rising in the Modern era, so does the chop; this is the chopping cap. This rule is the only definition of the amount and `CHOP_PCT_OF_DISTRICT_COST` the only constant that tunes it. Its single implementation is `chopBase(ctx, eraIndex)` in `rules/tiles` (TILE-710, exported by TILE-280), not in `rules/districts`, because `rules/tiles` (system order 50) may not import values from `rules/districts` (order 90, ARCH-100); `rules/districts` and the UI read it from there, and no other module computes a chop amount.
- **DIST-910** No percentage modifier ever applies to chop or harvest production (wonder, district, unit or golden-age bonuses included). Chop production entering an item counts as production toward that item; when it completes the item, the excess follows the cities.md overflow rule.

### 2.16 District-planning data and pins

- **DIST-930** The districts system exports these selectors (`rules/districts/selectors.ts`), used by the UI and the AI alike (ARCH-250): `districtCost(city, type)` (a `Breakdown` plus `discounted`), `districtCapacity(city)` (`{used, max, nextAtPop}`, where `nextAtPop = DIST_CAP_POP_STEP x (max(used, max) - k - DIST_CAP_FIRST + 1) + 1`, the smallest population whose capacity exceeds both `used` and the current `max`), `districtPlacements(city, type, opts)` and `wonderPlacements(city, wonder, opts)` (every tile within radius 3 with `valid` or the first failing reason key in DIST-245's order; `opts` is an optional `{assumeOwned: boolean}`, default `{assumeOwned: false}`. With `assumeOwned: true`, the ownership term of DIST-200 item 1 also accepts a tile the city could buy, judged by CITY-190's tile terms: `Tile.owner` is null, at least one neighbour has `Tile.city` = the city, and the tile holds no barbarian camp (the tile is already within `DIST_PLACE_RADIUS`, inside `CLAIM_RADIUS`); the range term of item 1 and every later condition are tested as usual, in DIST-245's order. CITY-190's treasury and pending-capture terms are not tested, because `rules/districts` (order 90) does not import `rules/cities` (order 110, ARCH-100); ui-ux.md UI-490 shows "Buy N gold" only where `PurchaseTile` is also valid. The option exists only in these two selectors: `SetQueue` always requires `Tile.city` = the city (DIST-280)), `adjacency(civ, type, tile, assumed)` (a `Breakdown`; `assumed` is a list of `{tile, kind}` treated as sites, or as built wonders for wonder kinds), `adjacencyDelta(civ, type, tile, assumed)` (for each own district, site or assumed entry adjacent to tile, its adjacency before and after placing type on tile), `tileLoss(civ, tile, assumed)`, `siteScore(civ, type, tile, assumed, weightPct)` and `buildValue(civ, city, type, tile, assumed, weightPct)` (table 3.9 formulas, in tenths; `weightPct` is the caller's table 3.9 weight column entry, ai.md applying its jitter and religion weight before passing it). The chop amount is not a districts selector: it is tiles-improvements.md's `chopBase` and `chopAmount` (TILE-280), the implementation of DIST-900.
- **DIST-940** Pins: `DistrictsSlice.pins: Record<CivId, Record<TileIndex, DistrictTypeId | WonderId>>`, set by the command `SetPin {tile, kind: DistrictTypeId | WonderId | null}` (owner: districts; out of turn: yes; valid for any tile the civilization has explored; at most `PIN_MAX` pins per civilization). Pins never affect rules. A pin is removed when a site, district or wonder of any kind is created on its tile, or when the tile becomes a City Center.
- **DIST-950** Each district type carries the planning data of table 3.9 in `districts.json`. ai.md's planner (`planCity`, canonical rulings section C) combines it with the DIST-930 selectors; the algorithm and its use for builds and tile purchases are ai.md's. The AI keeps its plans in its memory slice (ARCH-550), never in `pins`.
- **DIST-960** "Suggest layout" runs ai.md's `planCity` for a human city with table 3.9's "no focus" weights on a copy of the state, through the host (worker or sync, ARCH-520), and returns `{tile, kind}` suggestions. The UI shows them as ghost pins; accepting issues one `SetPin` per suggestion. Suggestions are never applied without the player's action.

### 2.17 Exports (ARCH-100, ARCH-450 (a))

- **DIST-970** **Write ownership.** The `districts` system (order 90) writes only `state.districts` and the `wonders` system (order 100) only `state.wonders` (ARCH-450). Every change another system makes to these slices goes through the exports of DIST-980, DIST-990 and DIST-497, which architecture.md Table 3.1b lists; reads use the selectors (DIST-930) or the slices directly (ARCH-100). No export writes a `City`, `Tile` or `Civ` field itself: the queue, `City.progress`, `overflow`, citizens and worked tiles are cities.md's, and each export's caller applies those consequences (CITY-580, CITY-620, CITY-630, CITY-690); the refund of production stored toward a granted building is applied by cities.md's reaction to `BuildingCompleted` (DIST-495). Tile clearing and roads go through tiles-improvements.md's exports (DIST-270). The districts and wonders systems' own commands (`Pillage`, `SetPin`) and reactions (building grants DIST-495, project points DIST-610, `DistrictCaptured` DIST-660, `CityTransferred` DIST-710 and DIST-720, `CityRemoved` DIST-730) need no export.
- **DIST-980** **Exports of `rules/districts`.** Each writes only `state.districts`, emits only the events named and returns nothing unless stated:
  1. `createCityCenter(state, ctx, city, tile)` writes the complete City Center record `{tile, city, type: dist.city_center, builtAs: dist.city_center, complete: true, progress: 0, cost: 0, pillaged: false, hp: 0, strikeTurn: null, buildings: []}` and removes every pin on the tile (DIST-940). It emits nothing (cities.md emits `CityFounded`). Caller: cities.md founding (CITY-030 step 3, including `createCityStateCity` for city-states.md CS-080).
  2. `placeDistrictSite(state, ctx, city, type, tile)`, for an item the caller has validated in DIST-245's order that names no existing site of the city (DIST-280): applies DIST-270 (calling `clearTileForSite` and `addRoad`, emitting `TileChanged`), writes the site `{tile, city, type, builtAs: type, complete: false, progress: 0, cost, pillaged: false, hp: 0, strikeTurn: null, buildings: []}` with `cost` computed now by DIST-100 to DIST-120 and locked (DIST-130), removes every pin on the tile, emits `DistrictPlaced {city, district, tile, cost}` and returns `cost`. `hp` and `strikeTurn` are combat's fields from then on (UNIT-680, DIST-670). Caller: cities.md's `SetQueue` (CITY-580), item by item in queue order.
  3. `setSiteProgress(state, ctx, tile, progress)` sets `progress` (at least 0) of the site on the tile; the caller computes the value (CITY-620 steps 4 and 5; CITY-680 lumps such as DIST-900's chops and harvests). It emits nothing and never completes the site. Callers: cities.md; the `turn` system's `setItemProgress` debug op (architecture.md).
  4. `completeDistrict(state, ctx, tile)` sets `complete: true` on the site (DIST-300) and emits `DistrictCompleted {city, district, tile}`. Callers: cities.md's completion (CITY-630) and the `completeItem` debug op; the caller removes the item and handles overflow.
  5. `completeBuilding(state, ctx, city, building)` appends DIST-490's record `{id: building, builtAs: building, pillaged: false, turn: meta.turn}` to the city's district of the building's type (DIST-470) and emits `BuildingCompleted {city, building, tile}`, `tile` being that district's tile. Callers: cities.md's completion (CITY-630, `completeItem`) and purchase (CITY-690). Building grants do not use it; the districts system applies them itself (DIST-495).
  6. `completeRepair(state, ctx, tile, building)` clears the `pillaged` flag of the district on the tile (`building` null) or of that building in it, and emits `DistrictRepaired {tile, building}` (DIST-670). Callers: cities.md's completion and purchase.
  7. `appendBuilding(state, ctx, city, building)`: DIST-497 (no event; city-states.md CS-080 only).
- **DIST-990** **Exports of `rules/wonders`.** Each writes only `state.wonders` (and, through DIST-270, calls tiles' exports), emits only the events named and returns what is stated:
  1. `placeWonderSite(state, ctx, city, wonder, tile)`, for an item the caller has validated in DIST-245's order that names no existing site of the civilization on that tile: when the civilization has a site of `wonder` on another tile, deletes it with its progress first (DIST-770; its tile follows DIST-775, `TileChanged`); applies DIST-270; writes `WonderSite {city, wonder, progress: 0, placed: meta.turn}`; removes every pin on the tile (DIST-940); emits `WonderPlaced {city, wonder, tile}`. It returns the deleted old site's tile, or null; the caller removes the wonder's items that point at that tile from every queue of the civilization. A wonder's cost is table 3.5's fixed value (DIST-830), so nothing is locked. Caller: cities.md's `SetQueue` (CITY-580).
  2. `setWonderProgress(state, ctx, tile, progress)`: as DIST-980 (3), for a wonder site. Callers: cities.md (CITY-620, CITY-680, and its application of the `wonderProduction` grant, GP-760); the `setItemProgress` debug op.
  3. `completeWonder(state, ctx, tile)`, for a site whose progress is at least its cost and which is not blocked (DIST-780; the caller checks): writes `BuiltWonder {civ, city, tile, turn: meta.turn}`, removes the site, emits `WonderCompleted {city, wonder, tile, civ}` (global scope), then the wonder's one-time grants as `EffectGranted` (DIST-860), then deletes every rival site under DIST-800 with its `TileChanged` and `WonderLost`. It returns `{excess, losses}`: `excess` = the completed site's `progress - cost`, and `losses` the list of `{city, wonder, refund}` in deletion order. Callers: cities.md's completion (CITY-630, `completeItem`) and its application of the `wonderProduction` grant (GP-760). The caller removes the completed item from its city's queue, adds `excess` to that city's overflow (CITY-640) and applies every returned loss at once (DIST-800).

## 3. Data tables

### 3.1 Districts

Costs in production at placement (DIST-100 to DIST-120). "GP" is the great-person class of DIST-400. Specialist yields per specialist (DIST-410). Loot yield for DIST-650.

| ID | Unlocked by | Base | Maint. (gold) | Placement (besides DIST-200) | Adjacency yield | GP class | Specialist yield | Other effects | Loot yield |
|---|---|---|---|---|---|---|---|---|---|
| `dist.campus` | `tech.writing` | 75 | 1 | land, not Mountain | science | `gp.great_scientist` | +2 science | — | science |
| `dist.holy_site` | `tech.astrology` | 75 | 1 | land, not Mountain | faith | `gp.great_prophet` | +2 faith | religion.md (pressure, missionaries, founding) | faith |
| `dist.encampment` | `tech.bronze_working` | 75 | 1 | land, not Mountain; not adjacent to own City Center | none | `gp.great_general` | +1 production, +2 gold | land-unit spawn tile; Encampment combat (units-combat.md); captured, never pillaged (DIST-660) | none |
| `dist.theater_square` | `tech.drama_poetry` | 75 | 1 | land, not Mountain | culture | `gp.great_artist` | +2 culture | allows Utopia | culture |
| `dist.commercial_hub` | `tech.currency` | 75 | 0 | land, not Mountain | gold | `gp.great_merchant` | +4 gold | trade-capacity city | gold |
| `dist.harbor` | `tech.shipbuilding` | 75 | 0 | Coast or Lake adjacent to land | gold | `gp.great_admiral` | +1 food, +2 gold | naval production and spawn tile; trade-capacity city | gold |
| `dist.entertainment_complex` | `tech.horseback_riding` | 75 | 1 | land, not Mountain | none | none | no slots | +1 amenity (DIST-430) | none (heals the pillager 50 HP, DIST-650) |
| `dist.industrial_zone` | `tech.apprenticeship` | 75 | 1 | land, not Mountain | production | `gp.great_engineer` | +2 production | allows space components with a Factory | science |
| `dist.aqueduct` | `tech.mathematics` | 40 | 0 | land, not Mountain; adjacent to own City Center; fresh-water source (DIST-230) | none | none | no slots | water housing (DIST-430); not specialty, no capacity, no discount | gold |
| `dist.city_center` | founding (cities.md) | — | 0 | cities.md | none | none | no slots | holds City Center buildings; never pillaged | none |
| `dist.seowon` | `tech.writing` (`civ.korea`) | 75, halved | 1 | as Campus; Hills only | science | `gp.great_scientist` | +2 science | civilizations.md | science |
| `dist.acropolis` | `tech.drama_poetry` (`civ.greece`) | 75, halved | 1 | as Theater Square; Hills only | culture | `gp.great_artist` | +2 culture | civilizations.md | culture |
| `dist.royal_navy_dockyard` | `tech.shipbuilding` (`civ.england`) | 75, halved | 0 | as Harbor | gold | `gp.great_admiral` | +1 food, +2 gold | civilizations.md | gold |

### 3.2 Adjacency rows

Rows are checked in the order listed; each neighbour tile matches the first row it satisfies (DIST-330). Values are per matching neighbour, in yield units (tenths in brackets). "District" means any district or site of the same civilization, City Center and Aqueduct included; wonders are not districts.

| District | # | Source | Value |
|---|---|---|---|
| Campus | C1 | tile of `nw.great_barrier_reef` | +2 (20) |
| | C2 | `ter.mountain` relief | +1 (10) |
| | C3 | `feat.rainforest` | +0.5 (5) |
| | C4 | district | +0.5 (5) |
| Holy Site | H1 | tile of any natural wonder | +2 (20) |
| | H2 | `ter.mountain` relief | +1 (10) |
| | H3 | `feat.woods` | +0.5 (5) |
| | H4 | district | +0.5 (5) |
| Theater Square | T1 | built world wonder | +2 (20) |
| | T2 | `dist.entertainment_complex` | +2 (20) |
| | T3 | `ter.mountain` relief, only while the scoring civilization owns the city holding `won.machu_picchu` (DIST-850) | +1 (10) |
| | T4 | district | +0.5 (5) |
| Commercial Hub | M0 | own tile: a river on any edge of the Commercial Hub tile (once) | +2 (20) |
| | M1 | `dist.harbor` or `dist.royal_navy_dockyard` | +2 (20) |
| | M2 | `ter.mountain` relief, only while the scoring civilization owns the city holding `won.machu_picchu` | +1 (10) |
| | M3 | district | +0.5 (5) |
| Harbor, Royal Navy Dockyard | B1 | `dist.city_center` | +2 (20) |
| | B2 | water tile with a resource | +1 (10) |
| | B3 | district | +0.5 (5) |
| Industrial Zone | I1 | `dist.aqueduct` | +2 (20) |
| | I2 | strategic resource on a tile with no district or wonder | +1 (10) |
| | I3 | `imp.quarry` | +1 (10) |
| | I4 | `ter.mountain` relief, only while the scoring civilization owns the city holding `won.machu_picchu` | +1 (10) |
| | I5 | `imp.mine` | +0.5 (5) |
| | I6 | `imp.lumber_mill` | +0.5 (5) |
| | I7 | district | +0.5 (5) |
| Seowon (civilizations.md values) | S0 | own tile: an unconditional base bonus, matched once (match `ownFlat`; not the "flat" relief term: the Seowon stands on Hills) | +4 (40) |
| | S1 | district | -1 (-10) |
| Acropolis (civilizations.md values) | A1 | built world wonder | +2 (20) |
| | A2 | `dist.entertainment_complex` | +2 (20) |
| | A3 | `dist.city_center` | +2 (20) |
| | A4 | `ter.mountain` relief, only while the scoring civilization owns the city holding `won.machu_picchu` | +1 (10) |
| | A5 | district | +1 (10) |
| Encampment, Entertainment Complex, Aqueduct, City Center | — | none | 0 |

The Seowon uses rows S0 and S1 only, not C1 to C4. If civilizations.md changes a unique district's adjacency, its rows here change with it.

### 3.3 Specialist yield modifiers

| Source | Effect | Kind |
|---|---|---|
| `bld.research_lab` (active) | each specialist of its Campus +1 science | `specialist.yield` |
| `bld.broadcast_center` (active) | each specialist of its Theater Square +1 culture | `specialist.yield` |
| `bld.stock_exchange` (active) | each specialist of its Commercial Hub +2 gold | `specialist.yield` |

### 3.4 Buildings

All yields go to the building's city. Slots = specialist slots (DIST-410). GPP = great-person points per turn of the district's class (DIST-400). GW = great-work slots. Costs are production (canonical scale, `_check-economy-pacing.md`). Every building can be bought with gold (DIST-500). "Owner doc" marks buildings whose effects another document owns; they are listed for completeness.

**City Center** (no slots, no GPP)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.palace` | — | capital | start (capital) | not buildable | 0 | Owner doc cities.md (canonical ruling A10) |
| `bld.monument` | 1 | — | start | 50 | 0 | +2 culture; +1 loyalty per turn (loyalty.md) |
| `bld.granary` | 1 | — | `tech.pottery` | 50 | 0 | +1 food; +2 housing |
| `bld.sewer` | 2 | `dist.aqueduct` complete in the city | `tech.industrialization` | 160 | 2 | +2 housing |
| `bld.ancient_walls` | 1 | — | `tech.masonry` | 80 | 0 | Owner doc units-combat.md |
| `bld.medieval_walls` | 2 | `bld.ancient_walls` | `tech.castles` | 160 | 0 | Owner doc units-combat.md |
| `bld.renaissance_walls` | 3 | `bld.medieval_walls` | `tech.metallurgy` | 240 | 0 | Owner doc units-combat.md |

**Campus** (each building: 1 slot, +1 Great Scientist point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.library` | 1 | — | `tech.writing` | 70 | 1 | +2 science |
| `bld.university` | 2 | `bld.library` | `tech.education` | 200 | 2 | +4 science; +1 housing |
| `bld.madrasa` | 2 | `bld.library` | `tech.education` (`civ.arabia`) | 200 | 2 | Owner doc civilizations.md (+5 science, +1 housing, faith equal to Campus adjacency); replaces University |
| `bld.research_lab` | 3 | `bld.university` or `bld.madrasa` | `tech.chemistry` | 350 | 3 | +5 science; Campus specialists +1 science |

**Holy Site** (each building: 1 slot, +1 Great Prophet point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.shrine` | 1 | — | `tech.astrology` | 55 | 1 | +2 faith; enables Missionary purchase (religion.md) |
| `bld.temple` | 2 | `bld.shrine` | `tech.drama_poetry` | 95 | 2 | +4 faith; enables Enhance Religion and worship buildings (religion.md) |
| `bld.meeting_house`, `bld.wat`, `bld.dar_e_mehr`, `bld.stupa` | 3 | `bld.temple`; one per Holy Site | belief (religion.md) | 150 | religion.md | Owner doc religion.md (DIST-530) |

**Theater Square** (each building: 1 slot, +1 Great Artist point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | GW | Effects |
|---|---|---|---|---|---|---|---|
| `bld.amphitheater` | 1 | — | `tech.drama_poetry` | 120 | 1 | 2 | +3 culture |
| `bld.art_museum` | 2 | `bld.amphitheater` | `tech.printing_press` | 230 | 2 | 3 | +2 culture |
| `bld.broadcast_center` | 3 | `bld.art_museum` | `tech.electricity` | 350 | 3 | 1 | +4 culture; Theater Square specialists +1 culture |

**Encampment** (each building: 1 slot, +1 Great General point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.barracks` | 1 | — | `tech.bronze_working` | 70 | 1 | +2 production; +1 housing; land military units trained or bought here +25% combat experience (DIST-520) |
| `bld.armory` | 2 | `bld.barracks` | `tech.machinery` | 155 | 2 | +3 production; land military units trained or bought here +25% combat experience (adds to the Barracks) |
| `bld.military_academy` | 3 | `bld.armory` | `tech.military_science` | 265 | 2 | +4 production; +1 housing; land units (class `unitLand`, cities.md table 3.16) cost 15% less production in this city (`cost.pct` -15, class `unitLand`, currency `production`) |

**Commercial Hub** (each building: 1 slot, +1 Great Merchant point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.market` | 1 | — | `tech.currency` | 95 | 0 | +3 gold |
| `bld.bank` | 2 | `bld.market` | `tech.banking` | 230 | 0 | +5 gold |
| `bld.stock_exchange` | 3 | `bld.bank` | `tech.steam_power` | 265 | 0 | +7 gold; Commercial Hub specialists +2 gold |

**Harbor** (each building: 1 slot, +1 Great Admiral point; also in a Royal Navy Dockyard)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.lighthouse` | 1 | — | `tech.shipbuilding` | 95 | 0 | +1 food; +1 gold; +1 housing, +1 more housing with condition `coastal` (the city is coastal, CITY-090: its City Center is adjacent to a `ter.coast` or `ter.ocean` tile); naval units trained or bought here +25% combat experience (DIST-520) |
| `bld.shipyard` | 2 | `bld.lighthouse` | `tech.mass_production` | 230 | 2 | +production equal to the Harbor's adjacency value (DIST-350); +1 production on every unimproved `ter.coast` tile owned by this city that holds no district or wonder |
| `bld.seaport` | 3 | `bld.shipyard` | `tech.electricity` | 350 | 0 | +2 food; +2 gold; +1 housing; +1 gold on every `ter.coast` tile owned by this city that holds no district or wonder |

**Industrial Zone** (each building: 1 slot, +1 Great Engineer point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.workshop` | 1 | — | `tech.apprenticeship` | 155 | 1 | +3 production |
| `bld.factory` | 2 | `bld.workshop` | `tech.industrialization` | 265 | 2 | AoE (DIST-550): +3 production in each own City Center within 6, no stacking |
| `bld.power_plant` | 3 | `bld.factory` | `tech.electricity` | 465 | 3 | AoE: +4 production in each own City Center within 6, no stacking |

**Entertainment Complex** (no slots, no GPP)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.arena` | 1 | — | `tech.horseback_riding` | 120 | 1 | +2 amenities; +1 culture |
| `bld.zoo` | 2 | `bld.arena` | `tech.scientific_theory` | 290 | 2 | AoE: +1 amenity in each own City Center within 6, no stacking |
| `bld.stadium` | 3 | `bld.zoo` | `tech.steel` | 385 | 3 | AoE: +2 amenities in each own City Center within 6, no stacking |

Building repair costs (DIST-670, 25% of cost, rounded to 5): Shrine 15; Library, Barracks 20; Market, Lighthouse, Temple 25; Amphitheater, Arena 30; worship buildings, Workshop, Armory 40; University, Madrasa 50; Bank, Art Museum, Shipyard 60; Factory, Stock Exchange, Military Academy 65; Zoo 75; Research Lab, Broadcast Center, Seaport 90; Stadium 95; Power Plant 115. City Center buildings are never pillaged (DIST-630) and walls regenerate (units-combat.md), so they have no repair item.

### 3.5 World wonders

Costs per canonical ruling A3. Every wonder's era is its tech's era (REG-130). "Within 6" = own City Centers within `AOE_RANGE` of the wonder tile, the wonder's city included.

| ID | Era | Unlocked by | Cost | Placement (table 3.5a terms) | Ongoing effects | On completion |
|---|---|---|---|---|---|---|
| `won.stonehenge` | Ancient | `tech.astrology` | 150 | flat; adjacent to `res.stone` | +2 faith in this city | Great Prophet points or faith (DIST-880) |
| `won.hanging_gardens` | Ancient | `tech.pottery` | 150 | river tile | +15% growth in all cities; +2 housing in this city; +1 housing in each other own city within 6 | — |
| `won.pyramids` | Ancient | `tech.masonry` | 170 | flat `ter.desert` (floodplains allowed) | +2 culture in this city; every Builder created for the owner (trained, bought or granted) gets +1 charge at creation | every Builder the owner has gains +1 charge |
| `won.oracle` | Classical | `tech.drama_poetry` | 205 | hills | +1 culture, +1 faith in this city; each active specialty district of this city that has a great-person class gives +2 more points of its class per turn; the owner's faith patronage of great people costs 25% less (great-people.md) | — |
| `won.great_library` | Classical | `tech.mathematics` | 260 | flat; adjacent to a Campus with `bld.library` | +2 science and +1 Great Scientist point in this city | eurekas for every Ancient and Classical tech (TECH-450) |
| `won.colossus` | Classical | `tech.shipbuilding` | 260 | coast tile adjacent to land; adjacent to a Harbor | +3 gold and +1 Great Admiral point in this city; +1 trade route capacity (trade.md) | one free `unit.trader` in this city (home city this city) |
| `won.colosseum` | Classical | `tech.horseback_riding` | 260 | flat; adjacent to an Entertainment Complex with `bld.arena` | +2 culture in this city; +2 amenities in each own city within 6 | — |
| `won.terracotta_army` | Classical | `tech.iron_working` | 260 | flat `ter.grassland` or `ter.plains`; adjacent to an Encampment with `bld.barracks` | +2 Great General points in this city | every land military unit the owner has gains one promotion level: its experience rises to the threshold of its next level (units-combat.md); units at the top level gain nothing |
| `won.machu_picchu` | Classical | `tech.currency` | 260 | `ter.mountain` relief, not a natural wonder | +4 gold in this city; Mountains give +1 adjacency to the Commercial Hubs, Theater Squares (Acropolis) and Industrial Zones of the civilization that owns this city, through rows M2, T3, A4 and I4 of table 3.2 only (no separate effect) | — |
| `won.angkor_wat` | Medieval | `tech.theology` | 415 | adjacent to an Aqueduct | +2 faith in this city; +1 housing in all cities | +1 population in every city the owner has (cities.md) |
| `won.alhambra` | Medieval | `tech.castles` | 415 | hills; adjacent to an Encampment | +2 amenities and +1 Great General point in this city; a land military unit standing on the Alhambra tile gets UNIT-490's Fort bonuses, exactly as on an unpillaged `imp.fort` (effect `tile.fort`; a wonder is never pillaged) | one free social policy (culture-policies.md) |
| `won.forbidden_city` | Renaissance | `tech.printing_press` | 520 | flat; adjacent to this city's City Center | +5 culture in this city | one free social policy |
| `won.venetian_arsenal` | Renaissance | `tech.mass_production` | 520 | coast tile; adjacent to an Industrial Zone | +2 Great Engineer points in this city; each naval unit the owner trains by production in any city is created twice (second copy on UNIT-080's placement tile, units-combat.md; none if no tile or no free strategic slot) | — |
| `won.oxford_university` | Industrial | `tech.scientific_theory` | 680 | flat `ter.grassland` or `ter.plains`; adjacent to a Campus with `bld.university` (or `bld.madrasa`) | +20% science in this city | — |
| `won.ruhr_valley` | Industrial | `tech.industrialization` | 680 | river tile; adjacent to an Industrial Zone with `bld.factory` | +20% production in this city; +1 production on every `imp.mine` and `imp.quarry` tile owned by this city | — |
| `won.big_ben` | Industrial | `tech.steam_power` | 785 | river tile; adjacent to a Commercial Hub with `bld.bank` | +6 gold in this city | treasury +50%: gold += `pctOf(gold, BIG_BEN_TREASURY_PCT)` |
| `won.broadway` | Modern | `tech.electricity` | 870 | flat; adjacent to a Theater Square (or Acropolis) | +20% culture and +3 Great Artist points in this city | — |
| `won.estadio_do_maracana` | Modern | `tech.steel` | 930 | flat; adjacent to an Entertainment Complex with `bld.stadium` | +6 culture in this city; +2 amenities in all cities | — |

**3.5a Placement terms**

| Term | Meaning |
|---|---|
| flat | land tile, relief neither `ter.hills` nor `ter.mountain` |
| hills | relief `ter.hills` |
| river tile | a river on at least one edge of the tile (`Tile.rivers != 0`) |
| coast tile | terrain `ter.coast` (a lake or ocean tile does not qualify) |
| adjacent to land | at least one neighbour is a land tile |
| adjacent to `res.stone` | a neighbour holds `res.stone` (any owner) |
| adjacent to a D (with B) | a neighbour holds a complete district of type D or its unique, owned by the same civilization, with building B built (DIST-760) |
| adjacent to this city's City Center | a neighbour is the City Center of the city that places the wonder |

### 3.6 District projects

| ID | District (active) | Yield while `queue[0]` (DIST-600) | Points on completion (DIST-610) | Unlocked by |
|---|---|---|---|---|
| `proj.campus_research_grants` | Campus or Seowon | 25% of production as science | `gp.great_scientist` | `dist.campus` |
| `proj.holy_site_prayers` | Holy Site | 25% of production as faith | `gp.great_prophet` (converted to faith by great-people.md when no prophet can come) | `dist.holy_site` |
| `proj.theater_festival` | Theater Square or Acropolis | 25% of production as culture | `gp.great_artist` | `dist.theater_square` |
| `proj.commercial_investment` | Commercial Hub | 25% of production as gold | `gp.great_merchant` | `dist.commercial_hub` |
| `proj.harbor_shipping` | Harbor or Royal Navy Dockyard | 25% of production as gold | `gp.great_admiral` | `dist.harbor` |

### 3.7 Era-scaled values

| eraIndex | 0 Ancient | 1 Classical | 2 Medieval | 3 Renaissance | 4 Industrial | 5 Modern |
|---|---|---|---|---|---|---|
| Specialty district `c1` | 75 | 120 | 165 | 210 | 255 | 300 |
| Discounted (40% off) | 45 | 70 | 100 | 125 | 155 | 180 |
| Unique district | 40 | 60 | 85 | 105 | 130 | 150 |
| Unique and discounted | 25 | 35 | 50 | 65 | 80 | 90 |
| Aqueduct | 40 | 65 | 90 | 110 | 135 | 160 |
| District repair at `c1` (25%) | 20 | 30 | 40 | 55 | 65 | 75 |
| Aqueduct repair (25%) | 10 | 15 | 25 | 30 | 35 | 40 |
| District project cost | 50 | 80 | 110 | 140 | 170 | 200 |
| Project great-person points | 5 | 8 | 11 | 14 | 17 | 20 |
| Chop / harvest amount (DIST-900) | 20 | 35 | 45 | 60 | 70 | 85 |

### 3.8 Pillage loot (DIST-650)

`L = 20 + 10 x e`, e = the pillager's eraIndex.

| eraIndex | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| District, science, culture or faith loot (L) | 20 | 30 | 40 | 50 | 60 | 70 |
| District, gold loot (2L) | 40 | 60 | 80 | 100 | 120 | 140 |
| Building, science, culture or faith loot (L / 2) | 10 | 15 | 20 | 25 | 30 | 35 |
| Building, gold loot (L) | 20 | 30 | 40 | 50 | 60 | 70 |

A building's loot yield is its district's loot yield (table 3.1). The Entertainment Complex and its buildings give no loot; pillaging one heals the unit `PILLAGE_HEAL_ENTERTAINMENT` (50 HP) instead of `PILLAGE_HEAL` (25, units-combat.md) (DIST-650). The Encampment and City Center are never pillaged.

### 3.9 District planning data (DIST-950)

Fields in `districts.json` per specialty type and the Aqueduct. Weights are percent (100 = 1.0). ai.md applies its personality jitter and religion weight on top. Every planning quantity (adjacency, synergy, loss, scores, values) is an integer in tenths, like every other yield (canonical ruling D3); a document that combines these scores with its own constants states those constants in tenths.

| Type | Weight: science focus | culture | domination | no focus | Min. planned adjacency to build (unless discounted), tenths | Planning synergy pairs (besides `PLAN_SYNERGY_DISTRICT` per adjacent district) |
|---|---|---|---|---|---|---|
| Campus | 150 | 100 | 100 | 100 | `PLAN_MIN_ADJACENCY` (10) | — |
| Holy Site | 100 | 100 | 100 | 100 | `PLAN_MIN_ADJACENCY` (10) | — (its Woods neighbours are protected by `PLAN_LOSS_HOLY_WOODS` in `tileLoss`) |
| Encampment | 100 | 100 | 120 | 100 | none | — |
| Theater Square | 100 | 150 | 100 | 100 | `PLAN_MIN_ADJACENCY` (10) | `PLAN_SYNERGY_PAIR` per adjacent wonder (built, site or planned) or Entertainment Complex |
| Commercial Hub | 100 | 100 | 100 | 100 | `PLAN_MIN_ADJACENCY` (10) | `PLAN_SYNERGY_PAIR` per adjacent Harbor or Royal Navy Dockyard |
| Harbor | 100 | 100 | 100 | 100 | none | — |
| Entertainment Complex | 100 | 100 | 100 | 100 | none | — |
| Industrial Zone | 100 | 100 | 130 | 100 | `PLAN_MIN_ADJACENCY` (10) | `PLAN_SYNERGY_PAIR` per adjacent Aqueduct |
| Aqueduct | — (reserved first, see below) | — | — | — | none | — |

The science, culture and domination columns are ai.md's victory focuses (AI-110, AI-120). The "no focus" column is used whenever the planner runs for a civilization without an ai.md focus: the human's "Suggest layout" (DIST-960), city-states and Free Cities.

Planning formulas (constants in section 4; every term in tenths; `floor` at each division):

- **Planned set.** "Adjacent district" in a synergy term means a neighbour holding a district or site of the civilization (City Center and Aqueduct included, as in table 3.2) or a district in `assumed`; "adjacent wonder", "Harbor" and so on likewise count built ones, sites and `assumed` entries.
- `tileLoss(civ, tile, assumed) = floor(PLAN_LOSS_SCALE_PCT x (PLAN_W_FOOD x F + PLAN_W_PROD x P + PLAN_W_GOLD x G) / 100)`, plus `PLAN_LOSS_RESOURCE` if placing on the tile would remove a bonus resource or an improvement, plus `PLAN_LOSS_HOLY_WOODS` if the tile has `feat.woods` and is adjacent to a Holy Site that is built, a site or in `assumed`. F, P and G are the tile's current food, production and gold in tenths for that civilization (tiles-improvements.md `tileYield`).
- `synergy(T, tile, assumed) = PLAN_SYNERGY_DISTRICT x (adjacent districts) + PLAN_SYNERGY_PAIR x (adjacent tiles holding T's pair kind of the table above)`.
- `siteScore(civ, T, tile, assumed, weightPct) = floor(weightPct x adjacency(civ, T, tile, assumed) / 100) + synergy(T, tile, assumed) - tileLoss(civ, tile, assumed)`, where `adjacency` is DIST-350's value in tenths. For a tile that is unowned and claimable by the city (ai.md): if the score is above 0 it becomes `floor(score x PLAN_CLAIMABLE_PCT / 100)`; a score of 0 or below is unchanged.
- **Minimum adjacency.** A type with a minimum is built only when `adjacency(civ, T, plannedTile, assumed) >= PLAN_MIN_ADJACENCY`, or when it is discounted (DIST-110).
- `buildValue(civ, city, T, tile, assumed, weightPct) = floor(weightPct x (adjacency(civ, T, tile, assumed) + PLAN_BUILD_BONUS) / 100) + need`. `need` is `PLAN_NEED_EC_PER_AMENITY x` the city's amenity deficit (`max(0, -surplus)`, cities.md) for the Entertainment Complex; `PLAN_NEED_ENCAMPMENT` for the Encampment when a tile of the city's territory is adjacent to a tile owned by another major civilization or a Free City, or its owner is at war with a major civilization; `PLAN_NEED_HARBOR` for the Harbor when the city is coastal (CITY-090) and the civilization owns no Harbor or Royal Navy Dockyard (sites included); otherwise 0.
- **Settling input** (tenths) `= PLAN_SETTLE_FACTOR x (A_C + A_M + A_I)`, where each term is the highest `adjacency` in tenths of a Campus, Commercial Hub and Industrial Zone on any tile within 3 of the candidate that would pass DIST-200 items 2 to 6, with the City Center assumed on the candidate.
- **Reserve order:** the Aqueduct tile first, then one tile per wonder the civilization intends to build in that city, then specialty types (ai.md AI-360).

### 3.10 Effect kinds used by this document

| Kind | Parameters | Used by |
|---|---|---|
| `yield.flat` | yield, amount (tenths) | districts (adjacency part), buildings, wonders |
| `yield.pct` | yield, pct | Oxford, Ruhr Valley, Broadway |
| `yield.perTile` | yield, amount, terrain or improvement filter, `unimproved` flag | Shipyard, Seaport, Ruhr Valley |
| `yield.fromAdjacency` | yield, district type, optional `pct` (default 100): the target city gains `pctOf(a, pct)` tenths of the yield (floored to tenths), where `a` is the adjacency value in tenths (DIST-350) of its own active district of that type (a unique counts as the type it replaces; `a` = 0 when the city has none or it is inactive; DIST-370) | Shipyard; civilizations.md's Madrasa; the Free Inquiry dedication (eras-ages.md ERA-560 and its table 3.8: science from Commercial Hub and Harbor gold adjacency, `pct: FREE_INQUIRY_ADJ_PCT`) |
| `housing.flat`, `amenity.flat` | amount; scope `thisCity`, `citiesInRange` (range 6, `noStack`), `allCities` | buildings, wonders |
| `growth.pct` | pct | Hanging Gardens |
| `gpp.flat` | class, amount | wonders |
| `gpp.perDistrict` | `amount` (points per turn per active district, of that district's class); optional `districts` (list of district types; absent = every specialty district with a great-person class; a unique counts as the type it replaces) | Oracle (no `districts`); religion.md's Divine Spark (with `districts`) |
| `specialist.yield` | district type, yield, amount | tier-3 buildings |
| `cost.pct` | item class, currency, pct, optional `item` (list of item IDs), optional `district` (list of district IDs) (culture-policies.md table 3.6) | Military Academy, Oracle (faith patronage); read by DIST-120 |
| `xp.pct` | domain (land, naval), pct | Barracks, Armory, Lighthouse |
| `charges.flat` | unit type, amount | Pyramids |
| `loyalty.flat` | amount | Monument |
| `tradeRoute.capacity` | amount | Colossus |
| `district.capacity` | amount | read from great-people.md |
| `grant` | `freePolicy`, `population`, `treasuryPct`, `promotionLevel`, `prophetPoints`, `eurekas`, `builderCharges`; `unit` (great-people.md table 3.6: type or line, `promotionLevels`; applied by units through `createUnit`, GP-750); `gpPoints` (`class`, `amount`; great-people.md table 3.6, GP-140); `building` (`buildings`, `cities`, `goldFallback`; great-people.md table 3.6; applied by districts, DIST-495); `wonderProduction` (`matchPct`, `matchEras`, `otherPct`; great-people.md table 3.6; applied by cities through DIST-990's exports, GP-760, DIST-780); `gold`, `faith`, `culture` (`amount`; great-people.md table 3.6, POL-060); `science` with the optional `amount` (tenths, added unchanged to the research bank; great-people.md table 3.6, GP-730) | one-time wonder effects (DIST-860; `unit` for the Colossus Trader); `gpPoints` for district projects (DIST-610); `building` from culture-policies.md, civilizations.md and great-people.md; `wonderProduction` from great-people.md; `gold` for DIST-495's fallback; `culture` and `science {amount}` emitted by the `Pillage` handler for culture and science loot (DIST-650; gold and faith loot use `addGold` and `addFaith`, not grants) |
| `tile.fort` | none (the wonder's own tile) | Alhambra; read by units-combat.md UNIT-490 as an unpillaged Fort |
| `special` | handler `doubleNavalUnits` | Venetian Arsenal |

Machu Picchu has no effect kind of its own: its adjacency bonus exists only as rows M2, T3, A4 and I4 of table 3.2 (`requiresWonder`), so a Mountain is counted once.

| Condition | True when | Used by |
|---|---|---|
| `coastal` | the city is coastal (CITY-090; the same condition kind as culture-policies.md table 3.6) | Lighthouse's second +1 housing |

### 3.11 Reason keys

`ERR_DIST_NOT_UNLOCKED`, `ERR_DIST_ALREADY_COMPLETE` (the item names the city's complete district), `ERR_DIST_ALREADY_BUILT` (the city has the building, its unique replacement, or the building it replaces; CIV-140), `ERR_DIST_TYPE_LIMIT`, `ERR_DIST_CAPACITY` (params: used, max, nextAtPop), `ERR_DIST_RANGE`, `ERR_DIST_NOT_OWNED`, `ERR_DIST_OCCUPIED_TILE` (district, site, wonder, City Center, natural wonder or unentered tribal village), `ERR_DIST_NEAR_OTHER_CITY`, `ERR_DIST_RESOURCE`, `ERR_DIST_FEATURE` (params: ability needed), `ERR_DIST_TERRAIN`, `ERR_DIST_ENCAMPMENT_ADJACENT`, `ERR_DIST_AQUEDUCT_SITE`, `ERR_DIST_ENEMY_UNIT`, `ERR_DIST_BUILDING_REQUIRES` (params: the missing district or building), `ERR_DIST_DISTRICT_INACTIVE`, `ERR_DIST_WONDER_BUILT`, `ERR_DIST_WONDER_PLACEMENT` (params: failed term), `ERR_DIST_NOT_PURCHASABLE`, `ERR_DIST_NOTHING_TO_PILLAGE`, `ERR_DIST_NOT_AT_WAR`, `ERR_DIST_REPAIR_ORDER`, `ERR_DIST_PIN_LIMIT`. The order in which placement and queue conditions are tested is DIST-245; the ownership check uses architecture.md's `ERR_ENGINE_NOT_OWNER`.

### 3.12 Ruleset fields

Amounts in tenths, as every converted ruleset value (architecture.md 3.7). The JSON schemas of the content work package follow this table.

| Definition (file) | Fields |
|---|---|
| `DistrictDef` (`districts.json`) | `id`; `tech`; `replaces` (unique only) and `civ`; `specialty` (boolean); `baseCost` (750 or 400; a unique district costs DIST-120's `UNIQUE_DISTRICT_COST_PCT`, and there is no per-definition cost percentage, civilizations.md CIV-130); `maintenance`; `placement` (`domain` land or water, `waterTerrains`, `hillsOnly`, `notAdjacentOwnCenter`, `adjacentOwnCenter`, `freshWater`); `adjacencyYield` (yield or null); `adjacency` (ordered rows of table 3.2: `match`, `value`, `ownTile`, `requiresWonder`: the row counts only while the scoring civilization owns the city holding that built wonder, DIST-850); `gpClass` (or null); `specialistYield` (`YieldAmounts`, zero for no slots); `lootYield` (or null); `flags` (`spawnsLand`, `spawnsNaval`, `navalProduction`, `tradeCapacity`, `pillageable`); `effects`; `plan` (table 3.9: `weights` by focus `science`, `culture`, `domination`, `none`; `minAdjacency` in tenths or null; `synergyPairs` list of district types and `wonder`) |
| `BuildingDef` (`buildings.json`) | `id`; `district`; `tier`; `requires` (building or null); `requiresDistrict` (Sewer: `dist.aqueduct`); `tech` or `belief` (or null); `replaces` and `civ` (unique only); `cost`; `maintenance`; `specialistSlots` (0 or 1; read by CITY-300); `gpp` (0 or 10); `greatWorkSlots`; `aoe` (`range`, `effects`, or null); `effects`; `buildable` (false for the Palace); `goldPurchase` (true for every buildable building, false for the Palace; read by CITY-700); `pillageable` (false in the City Center) |
| `WonderDef` (`wonders.json`) | `id`; `tech`; `cost`; `placement` (list of table 3.5a terms with parameters); `effects` (ongoing, DIST-850); `onComplete` (`grant` list, DIST-860) |
| `ProjectDef` (`projects.json`, district projects) | `projects.json` is a union discriminated by `kind`: `'district'` (this document) or `'victory'` (victory-flow.md 3.7, culture-policies.md 3.8). District rows: `id`; `kind: 'district'`; `requiresDistrict` (the generic type; its unique counts, DIST-020); `yield`; `yieldPct`; `gpClass`; `baseCost` (500); `repeats: true`; `purchasable: false` |

Adjacency `match` values: `naturalWonder` (with an ID or `any`), `relief:mountain`, `feature:<id>`, `district` (any of the owner's), `district:<type>`, `wonder`, `waterResource`, `strategicResource`, `improvement:<id>`, `ownRiver`, `ownFlat`. `ownRiver` and `ownFlat` are own-tile rows matched once (`ownTile: true`); `ownFlat` is an unconditional base bonus, not a test of flat relief (civilizations.md, Seowon).

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `DIST_BASE_COST` | 75 | production | 70 to 80 | canonical ruling A2, amended from 60 by the cross-document economy check (section 11) |
| `AQUEDUCT_BASE_COST` | 40 | production | 30 to 50 | canonical ruling A2 |
| `DIST_ERA_STEP_PCT` | 60 | % of base per eraIndex | 40 to 80 | canonical ruling A2 |
| `DIST_DISCOUNT_PCT` | 40 | % | 25 to 50 | canonical ruling A2 (Civ VI) |
| `UNIQUE_DISTRICT_COST_PCT` | 50 | % | 50 to 75 | Civ VI; content-registry.md 3.7 |
| `DIST_PLACE_RADIUS` | 3 | tiles | fixed | canonical ruling A9 |
| `DIST_CAP_FIRST` | 1 | districts | fixed | Civ VI |
| `DIST_CAP_POP_STEP` | 3 | population | 2 to 4 | Civ VI |
| `AQUEDUCT_HOUSING_BONUS` | 2 | housing | 1 to 3 | Civ VI |
| `AQUEDUCT_HOUSING_MIN` | 6 | housing | 5 to 7 | Civ VI |
| `GPP_PER_DISTRICT` | 1 | points per turn | 1 to 2 | Civ VI; civ6-extras.md 4 |
| `GPP_PER_BUILDING` | 1 | points per turn | 1 to 2 | Civ VI; civ6-extras.md 4 |
| `AOE_RANGE` | 6 | tiles | 4 to 6 | Civ VI |
| `DISTRICT_PROJECT_BASE` | 50 | production | 40 to 80 | design (Ancient project about 5 capital turns) |
| `DISTRICT_PROJECT_YIELD_PCT` | 25 | % of production | 15 to 30 | districts.md 3.4 (Civ VI 15 to 30%) |
| `DISTRICT_PROJECT_GPP_PCT` | 10 | % of project cost | 5 to 20 | design |
| `REPAIR_COST_PCT` | 25 | % of cost | 15 to 50 | districts.md 3.5 (Civilopedia 25%) |
| `PILLAGE_LOOT_BASE` | 20 | yield | 10 to 30 | combat.md 3.4 |
| `PILLAGE_LOOT_PER_ERA` | 10 | yield per eraIndex | 5 to 15 | combat.md 3.4 |
| `PILLAGE_BUILDING_PCT` | 50 | % of L | 25 to 100 | design |
| `PILLAGE_GOLD_MULT` | 2 | multiplier | 1 to 3 | districts.md 3.5 |
| `PILLAGE_HEAL_ENTERTAINMENT` | 50 | HP | 25 to 50 | districts.md 1.3, 3.5 (Civ VI); units-combat.md UNIT-800 |
| `WONDER_LOSS_REFUND_PCT` | 50 | % of progress | 25 to 75 | Civ VI; world-systems.md 3.7 |
| `WONDER_WARNING_TURNS` | 3 | turns | 2 to 5 | world-systems.md 3.7 |
| `STONEHENGE_FALLBACK_FAITH` | 60 | faith | 30 to 90 | design: the third prophet threshold (canonical ruling B3) |
| `BIG_BEN_TREASURY_PCT` | 50 | % of treasury | 25 to 100 | Civ VI GS |
| `CHOP_PCT_OF_DISTRICT_COST` | 28 | % of `c1` | 20 to 36 | districts.md 3.8 (Civ VI 20 / 54); 28% of the 75 base keeps the chop amounts 20 to 85 that 35% of the former 60 base gave; the only constant for the chop amount (DIST-900, read by TILE-710) |
| `PIN_MAX` | 100 | pins per civilization | 50 to 200 | design |
| `PLAN_CLAIMABLE_PCT` | 80 | % of a positive site score | 50 to 100 | districts.md 3.10 |
| `PLAN_LOSS_SCALE_PCT` | 50 | % | 25 to 100 | districts.md 3.10 |
| `PLAN_W_FOOD` | 3 | weight (multiplies tenths) | 2 to 4 | districts.md 3.10 |
| `PLAN_W_PROD` | 2 | weight (multiplies tenths) | 1 to 3 | districts.md 3.10 |
| `PLAN_W_GOLD` | 1 | weight (multiplies tenths) | 0 to 2 | districts.md 3.10 |
| `PLAN_LOSS_RESOURCE` | 60 | tenths of score | 30 to 100 | districts.md 3.10 (6) |
| `PLAN_LOSS_HOLY_WOODS` | 40 | tenths of score | 20 to 60 | districts.md 3.10 (4) |
| `PLAN_SYNERGY_DISTRICT` | 10 | tenths of score per adjacent district | 0 to 20 | districts.md 3.10 (+1) |
| `PLAN_SYNERGY_PAIR` | 20 | tenths of score per adjacent pair tile | 0 to 40 | districts.md 3.10 (+2) |
| `PLAN_MIN_ADJACENCY` | 10 | tenths of adjacency | 0 to 20 | districts.md 3.10 (1) |
| `PLAN_BUILD_BONUS` | 20 | tenths of adjacency | 0 to 40 | districts.md 3.10 (2) |
| `PLAN_NEED_EC_PER_AMENITY` | 30 | tenths of score per amenity of deficit | 20 to 50 | districts.md 3.10 (3) |
| `PLAN_NEED_ENCAMPMENT` | 40 | tenths of score | 20 to 60 | districts.md 3.10 (4) |
| `PLAN_NEED_HARBOR` | 40 | tenths of score | 20 to 60 | districts.md 3.10 (4) |
| `PLAN_SETTLE_FACTOR` | 2 | multiplier (result in tenths) | 1 to 3 | districts.md 3.10 |

Values owned by other documents and read here: water housing 5/3/2 and overflow rules (cities.md), purchase price 4 gold per production (cities.md, canonical ruling A5), pillage movement cost and the default pillage heal `PILLAGE_HEAL` (units-combat.md), `ENCAMPMENT_MAX_HP` (units-combat.md), great-person costs and `GP_FALLBACK_GOLD_PER_PRODUCTION` (great-people.md; DIST-495), unique district adjacency (civilizations.md), free tiles on wonder completion (cities.md), wonder era score (eras-ages.md).

## 5. Edge cases

- **Discount at the moment of placement only.** A civilization in the Classical era places a Theater Square while it is discounted (cost 70 locked), then completes more Campuses so the type is no longer under-built. The site keeps 70 (DIST-130).
- **Two new sites in one `SetQueue`.** The second item sees the first site in C(T), capacity and the discount test (DIST-280). Placing two types that were both discounted before the command can leave the second undiscounted.
- **City shrinks after placing.** A size-4 city with 2 districts starves to size 3: both stay; it cannot place a third until size 7 (DIST-180).
- **Placing on a hidden strategic resource.** Allowed; when Coal is later revealed under an Industrial Zone, it gives no yield, no supply slot and does not count as an I2 source for neighbours (DIST-250, row I2).
- **Natural-wonder mountain.** A Holy Site next to `nw.mount_kilimanjaro` takes row H1 (+2), not H1 + H2; a Campus next to it takes C2 (+1).
- **Two-tile natural wonder.** A Holy Site adjacent to both tiles of `nw.torres_del_paine` gets +2 twice.
- **Enemy unit standing on a district.** The district is inactive: no yields, no slots (cities.md moves its specialists); its building, project and repair items are blocked (DIST-310); it becomes active again the moment the unit leaves.
- **Building queued behind its district.** `[Campus@X, Library]` is valid. With the Campus site blocked (an enemy unit on X): production fills the Campus site up to its cost, the rest goes to overflow under CITY-640's cap; the Library receives nothing, and the Campus completes in the first production step after the unit leaves (DIST-310, CITY-620).
- **Sewer queued behind its Aqueduct.** `[Aqueduct@X, Sewer]` is valid (DIST-480); the Sewer cannot be queued alone before the Aqueduct is complete.
- **Wonder requirement lost after placement.** The Campus next to a Great Library site is pillaged or captured: the site continues and can complete (DIST-760).
- **Wonder completed by a Great Engineer mid-turn.** Rival sites are deleted and refunded at once, during that command (DIST-780, DIST-800): cities.md applies the `wonderProduction` grant (GP-760), calls `completeWonder`, and adds each returned refund to the rival city's `overflow` and removes its wonder items before the command returns (DIST-990 (3)).
- **Rival completes the wonder in the same production step, earlier in order.** The later city's site is already deleted when its turn in the step comes; its production that round goes to its new `queue[0]` (or to overflow if the queue is empty).
- **Refund into an empty queue.** The refund waits in `city.overflow` and is not reduced by the overflow cap; `QueueEmpty` is emitted as usual.
- **Stonehenge when prophets are gone or the civilization has a religion.** 60 faith (DIST-880); the +2 faith is unaffected.
- **Terracotta Army with embarked units.** Embarked land military units count; civilians, great people and naval units do not.
- **Venetian Arsenal and purchase.** A bought Frigate is not doubled; a trained one is, if a second spawn tile and a strategic slot (for Coal ships) exist.
- **Big Ben with debt.** The treasury cannot be negative (cities.md), so 0 gold gives +0.
- **Hanging Gardens city within 6 of itself.** Its own city gets +2 housing only, not +2 and +1.
- **Tile swap.** A tile holding a district, site or wonder cannot be moved to another city by `SwapTile` (cities.md applies this).
- **Captured district of a type not yet available.** An Industrial Zone captured before its new owner knows `tech.apprenticeship` is active and gives its effects; it counts in B and C(T) but its type does not count in A (DIST-110); its buildings need their own unlocks to be built or bought; its repairs (district and existing buildings) are allowed; a district project needs only the district (DIST-580).
- **Machu Picchu captured.** Rows M2, T3, A4 and I4 count for the civilization that owns the city holding `won.machu_picchu`; on capture they stop for the old owner and start for the new one at the next adjacency read (DIST-850).
- **Wonder site deleted.** After capture (DIST-720), a move (DIST-770) or a lost race (DIST-800) the tile is an ordinary workable tile of its city with no feature, resource or improvement (DIST-775); the removed Woods or bonus resource do not come back.
- **Granted building into a site or a pillaged district.** Skipped (DIST-495); the gold fallback is paid only when the grant's `goldFallback` is true and every listed building was skipped in that city. Production stored toward the skipped building stays stored; nothing is refunded.
- **Granted building with stored production.** Newton grants a University to a city with 1,200 tenths stored on it: the 1,200 go to the city's `overflow` in full, uncapped, when the grant is applied (DIST-495, ruling F8), whether or not the University is queued; a queued University item leaves the queue at the next production step with nothing left to delete (CITY-670).
- **Coast districts and wonders.** A Harbor, Royal Navy Dockyard, Colossus or Venetian Arsenal tile never gets a road: DIST-270 calls `addRoad`, which returns false on a water tile and emits nothing (TILE-820).
- **Tribal village in the city's territory.** An owned tile holding an unentered village refuses districts and wonder sites with `ERR_DIST_OCCUPIED_TILE` (DIST-200 item 2, WORLD-560) until a unit enters it and the village leaves `state.world.villages`; after that the tile is an ordinary candidate.
- **Captor holding a generic item its own unique replaces.** Arabia captures a city with a University: the University stays (`builtAs` `bld.university`, CIV-140), a Madrasa item there is refused with `ERR_DIST_ALREADY_BUILT` (DIST-480), and a `building` grant of `bld.university` to that city is skipped (DIST-495). Korea capturing a Campus cannot add a Seowon there (`ERR_DIST_TYPE_LIMIT`, DIST-160).
## 6. Interactions

- **content-registry.md (REG):** IDs and initial costs (REG-200), unique replacement (REG-110) and capture reversion (made exact by civilizations.md CIV-140's `builtAs`, DIST-710).
- **technology.md (TECH):** unlocks (table 3.2); eureka predicates counting districts, buildings and wonders (TECH-430); Great Library eurekas (TECH-450), triggered here. No wonder grants a free tech; TECH-600's only source is culture-policies.md's Rationalism finisher. The tech system applies the `science {amount}` grant of science pillage loot to the research bank (DIST-650, TECH-310).
- **cities.md (CITY):** cities.md is the caller of DIST-980 (1) to (6) and DIST-990: `createCityCenter` at founding (CITY-030 step 3), `placeDistrictSite` and `placeWonderSite` in `SetQueue` (CITY-580; for a moved wonder site cities.md removes the wonder's items pointing at the old tile), `setSiteProgress` and `setWonderProgress` in the production step and for lumps (CITY-620, CITY-680), `completeDistrict`, `completeBuilding`, `completeRepair` and `completeWonder` on completion and purchase (CITY-630, CITY-690); it applies the `wonderProduction` grant (GP-760, DIST-780) and every loss `completeWonder` returns (DIST-800); the production step, overflow and its cap (this document adds two uncapped refunds: the wonder refund, DIST-800, and production stored toward a granted building, which cities.md moves to `overflow` in its reaction to the `BuildingCompleted` of a grant, DIST-495, ruling F8; CITY-670 then removes the granted building's queue item with nothing left to delete); DIST-310 defines which items are blocked and CITY-670 and CITY-620 steps 3 to 5 handle them; DIST-600's project yield is a step-2 part of CITY-540's `Breakdown`, not a production-step hook; DIST-610's automatic repeat is an exception to CITY-630; purchase of buildings and repairs at CITY-700's price (DIST-500, DIST-670); CITY-190's tile terms for `assumeOwned` in the placement selectors (DIST-930); `specialistSlots` (CITY-300) and `goldPurchase` (CITY-700) from table 3.12; water housing base and housing and amenity thresholds; specialist assignment; tile workability, free tiles on wonder completion and the `SwapTile` refusal for district and wonder tiles; Angkor Wat's population grant; raze.
- **tiles-improvements.md (TILE):** site creation calls `clearTileForSite` (TILE-780) and `addRoad` (TILE-810, TILE-820; land tiles only, so no road on a Harbor or coast wonder tile) (DIST-270); tile workability (TILE-050); chop and harvest actions: DIST-900 owns the formula and its constant, implemented once as `chopBase` in `rules/tiles` (TILE-710, TILE-280) because `rules/tiles` may not import `rules/districts` (ARCH-100), and read through `chopAmount`; improvement pillage and repair, with DIST-650's major-only loot rule covering improvement loot (TILE-920).
- **units-combat.md (UNIT):** Encampment combat and `DistrictCaptured`; Encampment HP restored by its repair (DIST-670, UNIT-690); pillage eligibility, movement cost and the default heal (the Entertainment Complex heal is DIST-650's); the Alhambra tile counts as an unpillaged Fort for UNIT-490 (`tile.fort`); XP cap `XP_MAX` for the Terracotta Army; city strength per specialty district; per-unit experience bonuses (DIST-520); spawn tiles and naval production; promotion levels for the Terracotta Army; walls.
- **religion.md (REL):** Holy Site religion effects, Shrine and Temple permissions, worship buildings (DIST-530), faith purchases, Stonehenge's prophet (DIST-880).
- **great-people.md (GP):** points from districts, buildings, wonders and projects (district projects through a `gpPoints` grant emitted by the districts system's reaction to `ProjectCompleted`, DIST-610, GP-140); Oracle's patronage discount; production granted to wonders (DIST-780, GP-760: the `wonderProduction` grant is applied by cities.md through `setWonderProgress` and `completeWonder`, DIST-990); the `unit` grant of the Colossus Trader (GP-750); building grants applied by DIST-495 (GP-740), with production stored toward a granted building refunded to the city's overflow, uncapped (DIST-495, ruling F8), so the activation preview needs no warning about lost production; `district.capacity`; prophet points turned into faith; the `science` grant kind of table 3.6 credits science pillage loot (DIST-650) through its optional `amount` parameter (great-people.md table 3.6, GP-730); the `gold` grant carries DIST-495's fallback.
- **culture-policies.md (POL):** Great Work slots and yields; free policies; Legalism's Monument grant (POL-570, applied by DIST-495); culture pillage loot credited by a `culture` grant (POL-060, DIST-650); the `coastal` condition kind; policy effects on districts and wonders (`cost.pct`, `production.pct`, `adjacency.flat`); Utopia's Theater Square.
- **trade.md (TRADE), city-states.md (CS):** trade-capacity cities and destination yields per district; the Colossus Trader and capacity; envoy bonuses per matching district, district quests, Industrial city-state production toward districts and wonders, Jerusalem's faith purchases; each city-state's starting Ancient Walls through `appendBuilding` (DIST-497, CS-080 item 2).
- **eras-ages.md (ERA):** civilization and world era (DIST-100, DIST-020); wonder and adjacency moments; Monumentality; Free Inquiry reads Commercial Hub and Harbor adjacency through `yield.fromAdjacency` with its optional `pct` (table 3.10, ERA-560).
- **civilizations.md (CIV):** the unique districts and the Madrasa; unique cost through DIST-120's `UNIQUE_DISTRICT_COST_PCT` only (CIV-130); the `builtAs` record (CIV-140) set by DIST-280, DIST-490, DIST-495, DIST-497 and DIST-980 (1), read by DIST-710 and by DIST-480's "already built" test; Rome's free Monuments (CIV-700, applied by DIST-495). **loyalty.md (LOY):** Monument loyalty; Free City builds.
- **victory-flow.md (VIC):** the difficulty `production.pct` (VIC-160) and its wonder rule (DIST-820); space components need an Industrial Zone with a Factory and are blocked while either is inactive (VIC-510, DIST-310); `ProjectDef` kind `'victory'`.
- **map.md (MAP), world.md (WORLD):** river edges, natural-wonder tiles (Great Barrier Reef for row C1), barbarian pillage; unentered tribal villages (`state.world.villages`) take no district or wonder site (DIST-200 item 2, WORLD-560). **diplomacy.md (DIP):** war state for pillage and blocking; pillage grievances.
- **ai.md (AI), ui-ux.md (UI):** sections 8 and 7.
- **architecture.md (ARCH):** `DistrictsSlice.byTile` (this document adds `pins`, DIST-940), `WondersSlice` (`built`, `sites`); commands `SetQueue`, `PurchaseItem` (buildings and repairs), `Pillage` and the new `SetPin`; events `DistrictPlaced`, `DistrictCompleted`, `BuildingCompleted`, `DistrictRepaired`, `Pillaged`, `ProjectCompleted`, `WonderPlaced`, `WonderCompleted`, `WonderLost`, `WonderRaceWarning`, `TileChanged`, `EffectGranted` (`RoadBuilt` is emitted by tiles-improvements.md, TILE-820); `RoundScratch.yields` read by DIST-600 and DIST-810; round steps 2, 4 and 6; systems `districts` (order 90) and `wonders` (order 100); the engine helpers `addGold` and `addFaith` (ARCH-450) credit gold and faith pillage loot (DIST-650); `District.builtAs` and `DistrictBuilding.builtAs` (CIV-140); `pins`, `SetPin`, repairs in `PurchaseItem` and the host call `suggestLayout` (DIST-960). Table 3.1b lists the exports of `rules/districts` (DIST-980: `createCityCenter`, `placeDistrictSite`, `setSiteProgress`, `completeDistrict`, `completeBuilding`, `completeRepair`, and `appendBuilding`, DIST-497) and of `rules/wonders` (DIST-990: `placeWonderSite`, `setWonderProgress`, `completeWonder`), with the DIST-930 selectors; the debug ops `setItemProgress` and `completeItem` reach district and wonder items through them (DIST-970).

## 7. Player-facing information

- **District placement lens** (opens when a district or wonder is chosen in the production list; ui-ux.md): every tile within radius 3 is marked valid or invalid; invalid tiles show the reason key's text on hover. Valid tiles show the adjacency value (one decimal when fractional) and an icon of the yield type. An unowned tile in range that `PurchaseTile` accepts and that `districtPlacements` or `wonderPlacements` with `{assumeOwned: true}` reports valid offers "Buy N gold" and places after the purchase (DIST-930; ui-ux.md UI-490). Hover lists each matched row ("Mountain x2: +2", "District x3: +1.5", "Machu Picchu: Mountain x1: +1", "Free Thought: +1"), the removals the placement causes (feature, bonus resource with "Harvest first" button, improvement), and the change it causes to each adjacent own district or pin (`adjacencyDelta`, for example "Campus 2.5 -> 3"). Placement asks for confirmation: "Districts are permanent."
- **Cost `Breakdown`** (production list and lens): "Base (Medieval era): 165", "Under-built type: -65" (when discounted, the difference between steps), "Unique district: -x", "Policy name: ±x", total. The production list marks discounted types with a tag and shows "Cost locked at placement" on sites.
- **District capacity** in the city panel: "Districts 2 / 3" and "Next district slot at population 10" for a population-7 city with 2 specialty districts (`districtCapacity`, DIST-930); a city at its limit, such as test 3's, shows "Districts 2 / 2" and "Next district slot at population 7".
- **District tooltip** (map and city screen): type, adjacency `Breakdown`, buildings with active or pillaged state, specialists and slots, great-person points, maintenance, repair cost when pillaged, "Inactive: enemy unit" when occupied.
- **City yield `Breakdown`s** (cities.md composes them): one part per district adjacency ("Campus adjacency +3.5"), per building ("Library +2"), per AoE source ("Factory in Lyon +3"), per specialist group ("Campus specialists 2 x 3"), per wonder ("Great Library +2"), per active project ("Research Grants: 25% of production +6.2").
- **Pins:** a pin mode places, moves and removes district and wonder pins; pins show their projected adjacency with `assumed = pins`. "Suggest layout" on the city screen shows ghost pins with "Accept all" and "Dismiss" (DIST-960).
- **Wonder screen:** all 18 wonders with era, cost, placement rule, effect, and state: locked (tech), available, "in progress here" (progress and turns), "in progress by n met civilizations" (count only), built (by a met civilization's name, or "an unknown civilization", plus turn).
- **Notifications** (ui-ux.md priorities): wonder completed anywhere (info; alert if you had a site); `WonderLost` with refund (alert); `WonderRaceWarning` "Rival will complete Pyramids in 2 turns" (alert, once per round, grouped); district completed and building completed (info); district pillaged (alert for the owner); repair finished (info).
- **Repair:** pillaged districts and buildings are badged on the map; the city panel has "Repair all", which inserts every repair of the city at the front of the queue, district first, then buildings in build order.
- **Pillage preview:** the unit action button shows the target and the loot ("Pillage University: +20 science") or the heal ("Pillage Arena: heal 50 HP").
- **Civilopedia:** each district, building and wonder page shows the data of tables 3.1 to 3.6, generated from the ruleset.

## 8. AI hooks

The decisions below are made in ai.md; this document supplies the data and selectors.

- **District plan per city** (`planCity`, canonical rulings section C): at founding, on border growth, on tile purchase and when a type unlocks; uses table 3.9 and the DIST-930 selectors; stored in AI memory.
- **Which district to build and when:** build value from table 3.9 fed into the production utility; prefer discounted types; respect capacity; skip low-adjacency types unless discounted.
- **Tile buying** for planned district and wonder tiles (canonical ruling A9 prices; `_check-completeness.md` G6).
- **Buildings:** value by yield delta; AoE buildings in the Industrial Zone that reaches the most City Centers.
- **Wonders:** choose by victory focus and personality; only in the top-production city; at most one wonder site in production at a time; read `WonderRaceWarning` and switch away when a rival will finish first and the AI cannot (refund 50%).
- **District projects:** the production sink when nothing else scores above them.
- **Repairs** after war, ordered by the value lost; buy repairs when gold allows.
- **Pillage targets** in war: loot value and damage to the enemy; avoid pillaging tiles it plans to capture.
- **Placement validity:** the AI's commands pass the same validation as the human's.

## 9. Test scenarios

Neighbour layouts use this pointy-top pattern around the tile X being scored:

```
   NW  NE
 W   X   E
   SW  SE
```

1. **Cost by era with discount.** Given civilization A in the Classical era (e = 1) knows Writing, Astrology, Bronze Working and Drama and Poetry (A = 4 specialty types), owns 2 complete Campuses, 1 complete Holy Site and 1 complete Encampment (B = 4) and no Theater Square, when `districtCost` is read for a Theater Square, then it is discounted (`0 x 4 < 4`) and costs `round5T10(pctOf(1200, 60)) = round5T10(720) = 700` tenths (70); for a Holy Site (`1 x 4 < 4` is false) it costs 1,200 tenths (120).
2. **Unique district.** Given Korea in the Classical era with the counts of test 1 (its 2 Campus-type districts are Seowons in two other cities, so C(Campus) = 2), when the cost of a Seowon is read for a third city, then it is not discounted and costs `round5T10(pctOf(1200, 50)) = 600` tenths (60). In a variant where Korea's 4 complete specialty districts are 2 Holy Sites and 2 Encampments (C(Campus) = 0), the Seowon is discounted and costs `round5T10(pctOf(700, 50)) = 350` tenths (35).
3. **Capacity.** Given a population-6 city with a complete Campus and a Holy Site site with 0 progress, when it tries to place a Theater Square, then `SetQueue` is refused with `ERR_DIST_CAPACITY {used: 2, max: 2, nextAtPop: 7}`; placing an Aqueduct on a valid tile in the same city succeeds; at population 7 the Theater Square succeeds.
4. **Campus adjacency.** Given a Campus at X with NW Mountain, NE Mountain, W Rainforest, E the City Center, SW a Holy Site site, SE grassland, when its adjacency is read, then it is `10 + 10 + 5 + 5 + 5 = 35` tenths (3.5 science) with three `Breakdown` lines (Mountain x2 +2, Rainforest +0.5, District x2 +1).
5. **First match per tile.** Given a Holy Site at X with NW `nw.mount_kilimanjaro`, NE Mountain, W Woods, E, SW, SE plains, when its adjacency is read, then it is `20 + 10 + 5 = 35` tenths: Kilimanjaro counts once, as a natural wonder (H1).
6. **Industrial Zone adjacency.** Given an Industrial Zone at X with NW an Aqueduct, NE Iron with a Mine (Iron visible), W a Quarry on Stone, E a Mine on hills, SW a Lumber Mill, SE the City Center, when its adjacency is read, then it is `20 + 10 + 10 + 5 + 5 + 5 = 55` tenths (5.5 production).
7. **Placement rules.** Given city Y whose City Center is at C, when Y places an Encampment adjacent to C, then it is refused with `ERR_DIST_ENCAMPMENT_ADJACENT`; when Y places an Aqueduct adjacent to C on a tile with no river edge and no lake, oasis or mountain neighbour, then it is refused with `ERR_DIST_AQUEDUCT_SITE`; when Y places a Campus on Woods without `abl.remove_woods`, it is refused with `ERR_DIST_FEATURE`; when Y places a Campus on a grassland tile it owns that holds an unentered tribal village (the tile is in `state.world.villages`), it is refused with `ERR_DIST_OCCUPIED_TILE`, and `districtPlacements(Y, dist.campus)` reports that key for the tile.
8. **Site creation.** Given a valid Campus tile with Woods that the city works, a known `abl.remove_woods`, the Ancient era and no discount, when `SetQueue [{district, campus, tile}]` is applied, then the Woods are removed with no yield, `addRoad` lays a road on the tile (`RoadBuilt {tile, by: 'city'}`, TILE-820), `TileChanged {fields: ['feature', 'district']}` and `DistrictPlaced {cost: 750}` are emitted and the city's worked tiles no longer include the tile; when the item is then removed from the queue, the site remains with its progress; when the Campus later completes, no second `RoadBuilt` is emitted. A Harbor site created on a Coast tile emits no `RoadBuilt` (TILE-820).
9. **Factory area of effect.** Given civilization A's cities P, Q and R, P's Industrial Zone with a Factory at distance 4 from Q's City Center and 7 from R's, and Q's own Industrial Zone with a Factory at distance 8 from R's City Center, when yields are computed, then P and Q each have exactly one "+3 production" Factory part and R has none.
10. **Wonder race and refund.** Given the human (civ 0) has a Pyramids site with progress 1,600 tenths and 150 tenths (15 production) per turn toward it, and civ 1 has a Pyramids site with progress 1,200 tenths as `queue[0]` followed by a Library (cost 700 tenths, no progress, its Campus active) and 50 tenths of production toward the Library (CITY-610), both cities with overflow 0, when the production step runs, then civ 0 completes the Pyramids (1,750 >= 1,700, overflow 50), civ 1's site is deleted, `completeWonder` returns `{excess: 50, losses: [{city: civ 1's city, wonder: won.pyramids, refund: 600}]}` and cities.md applies it at once, so civ 1's city gets `overflow` 600 (uncapped) and its Pyramids item leaves its queue, `WonderLost {to: 0, refund: 600}` is emitted and civ 1's site tile becomes workable with `TileChanged {fields: ['wonder']}` (DIST-775); when civ 1's city then takes its turn in the same step, its Library receives `50 + 600` (CITY-620 step 4), giving 650 of 700 tenths, and its `overflow` is 0.
11. **Race warning.** Given human H has a Colossus site and has met civ 2, whose Colossus site, `queue[0]` of its city, has 2,200 of 2,600 tenths after this round's production, and whose production toward it (CITY-610) is 150 tenths per round, when the production step ends, then `WonderRaceWarning {civ: H, wonder: won.colossus, rival: 2, turnsLeft: 3}` is emitted (`ceil(400 / 150) = 3`); with 100 tenths per round it is not (4 turns).
12. **Pillage order and loot.** Given a Medieval-era (e = 2) Knight at war standing on a Campus with Library and University, when it pillages three times (with movement each time), then the University (+20 science to its civilization's bank), the Library (+20) and the district (+40) are pillaged in that order, and a fourth `Pillage` is refused with `ERR_DIST_NOTHING_TO_PILLAGE`. The first `Pillage` emits `EffectGranted {target: {kind: 'civ', civ: Knight's owner}, effect: grant science {amount: 200}, source: {kind: 'system', id: 'pillage'}}` and then `Pillaged {loot: {science: 200}}`, and the tech system's reaction raises that civilization's `overflow` by exactly 200 with no `ResearchGranted`. On a Commercial Hub with a Market the loot is 40 gold, then 80 gold: each `Pillage` raises the pillager's `Civ.gold` through `addGold` by 400, then 800 tenths, before its `Pillaged {loot: {gold: 400}}` (then `{gold: 800}`), and emits no `EffectGranted`.
13. **Repair.** Given a pillaged Campus whose locked cost is 1,200 tenths, with a pillaged Library and University, when the owner queues repairs, then the district repair costs `round5T10(pctOf(1200, 25)) = 300` tenths, the University 500 and the Library 200 (`round5T10(175)`); queuing the Library repair before the district repair is refused with `ERR_DIST_REPAIR_ORDER`; buying the district repair costs `4 x 30 = 120` gold.
14. **District project.** Given a Classical-era city with an active Campus, production 24 toward the project and only `proj.campus_research_grants` in its queue, when 4 rounds pass, then each round its science `Breakdown` has "Research Grants +6", the project completes in round 4 (96 >= 80), the civilization gains 8 Great Scientist points, the project restarts with progress 0 and the 16 excess goes to overflow.
15. **Stonehenge fallback.** Given civilization A has founded a religion, when A completes Stonehenge, then A gains 60 faith and no Great Prophet points, and the city has +2 faith.
16. **Terracotta Army.** Given units-combat.md's level thresholds 10 / 30 / 60 / 100 XP and A owns a Warrior with 5 XP, a Swordsman with 35 XP, a Knight with 100 XP (top level, `XP_MAX`) and an embarked Archer with 0 XP, when A completes the Terracotta Army, then the Warrior has 10 XP, the Swordsman 60, the Knight 100 and the Archer 10.
17. **Machu Picchu.** Given A's Commercial Hub at X with a river edge, NW and NE Mountains and no other sources, when A has not built Machu Picchu its adjacency is 20 tenths; after A completes Machu Picchu it is 40 (each Mountain once, through row M2); when B then captures the city holding Machu Picchu, A's Commercial Hub is 20 again and B's Commercial Hubs gain row M2.
18. **Capture of a unique district.** Given Korea's city with a Seowon (locked cost 350, test 2's discounted variant) and a Library, when Rome captures it, then the district type is `dist.campus` while its `builtAs` stays `dist.seowon`, its cost is 350, its Library remains, and its adjacency uses rows C1 to C4; when Korea recaptures the city, the type is `dist.seowon` again with rows S0 and S1 (DIST-710, CIV-140).
19. **Big Ben.** Given A has 3,400 tenths of gold, when A completes Big Ben, then A has 5,100 tenths.
20. **Chop cap.** Given a Renaissance-era civilization (e = 3), when its Builder chops Woods, then the chop amount is `round5T10(pctOf(2100, 28)) = round5T10(588) = 600` tenths; a city with Brussels' wonder bonus receives exactly 600 tenths toward its wonder.
21. **Blocked site.** Given a city with production 300 tenths, queue `[Campus@X, Library]`, the Campus site at 650 of 750 tenths, overflow 0 and an enemy Warrior standing on X, when the production step runs, then the site has 750 tenths and is not complete, `overflow` is 200 (CITY-640: `min(0 + 200, max(0, 750, 300))`) and the Library has 0; after a second step with the Warrior still there `overflow` is 500 (`min(200 + 300, max(200, 750, 300))`); when the Warrior leaves, the next step completes the Campus (750 + 300 + 500 = 1,550 tenths) and `overflow` becomes `min(0 + 800, max(0, 750, 300)) = 750`.
22. **Building grant.** Given city Y with a complete Campus holding a Library and no Monument, and city Z with a Campus site, when a `building` grant `{buildings: [bld.library], cities: {kind: 'target'}, goldFallback: false}` targets Y and another targets Z, then both are skipped (Y has it; Z's Campus is a site) and no `BuildingCompleted` or gold grant is emitted; with `goldFallback: true` each would emit a `gold` grant of `70 x GP_FALLBACK_GOLD_PER_PRODUCTION` = 280 gold (GP-740). When `{buildings: [bld.monument], cities: {kind: 'target'}, goldFallback: false}` targets Y, `{id: bld.monument, builtAs: bld.monument, pillaged: false, turn}` is appended to Y's City Center buildings and `BuildingCompleted {city: Y, building: bld.monument, tile: Y's City Center tile}` is emitted, with no production spent. When `{buildings: [bld.ancient_walls, {id: bld.medieval_walls, tech: tech.castles}], cities: {kind: 'targetAndNearest', count: 2}, goldFallback: false}` targets Y while the civilization, which has at least three cities and no walls anywhere, does not know Castles, then Y and the two own cities with the nearest City Centers each receive Ancient Walls (three `BuildingCompleted`) and no Medieval Walls (required tech unknown).
23. **Entertainment Complex pillage.** Given a Medieval-era Knight at war with 60 HP standing on an Entertainment Complex with an Arena, when it pillages, then the Arena is pillaged, its civilization gains no loot and `Pillaged {loot: {}, healed: 40}` is emitted (`PILLAGE_HEAL_ENTERTAINMENT` 50, capped at `UNIT_MAX_HP` 100); pillaging a Campus instead would heal 25.
24. **Capacity display.** Given a population-7 city with 2 specialty districts and no `district.capacity` effects, when `districtCapacity` is read, then it returns `{used: 2, max: 3, nextAtPop: 10}`.
25. **Placement on a purchasable tile.** Given city Y (population 1, no specialty district, `tech.writing` known) whose City Center is at C, Y owning every tile within distance 2 of C and none at distance 3, a Grassland tile U at distance 3 from C with no owner, feature, resource, unit or barbarian camp, an unowned Mountain tile M at distance 3 with the same empty state, and a tile V at distance 3 owned by another civilization, none of the three adjacent to another City Center, when `districtPlacements(Y, dist.campus)` is read, then U, M and V report `ERR_DIST_NOT_OWNED`; with `{assumeOwned: true}`, U reports `valid`, M reports `ERR_DIST_TERRAIN` (later conditions still apply) and V reports `ERR_DIST_NOT_OWNED`; `SetQueue [{district, dist.campus, U}]` is refused with `ERR_DIST_NOT_OWNED`, and after `PurchaseTile {city: Y, tile: U}` the same `SetQueue` succeeds.
26. **Exports write only their slice.** Given a city-state city S on turn 1 during `createGame` with an empty City Center, when city-states.md CS-080 calls `appendBuilding(state, ctx, S, bld.ancient_walls)`, then S's City Center `buildings` is `[{id: bld.ancient_walls, builtAs: bld.ancient_walls, pillaged: false, turn: 1}]`, no event is emitted and no `City` field changes (DIST-497). Given city Y with a Campus site on tile X at 700 of 750 tenths, when cities.md calls `setSiteProgress(state, ctx, X, 750)`, then the site has 750 and is still not complete and no event is emitted; when it then calls `completeDistrict(state, ctx, X)`, then the district is complete, `DistrictCompleted {city: Y, district: dist.campus, tile: X}` is emitted, and Y's queue and `overflow` are unchanged by the export (DIST-980 (3), (4)).
27. **Already built through `builtAs`.** Given Arabia, knowing `tech.education`, owns a captured city whose Campus holds a Library and a University (`builtAs` `bld.university`), when it applies `SetQueue` with a `bld.madrasa` item there, then it is refused with `ERR_DIST_ALREADY_BUILT` (DIST-245, DIST-480); the University satisfies a Research Lab item.
28. **Granted building with stored production (DIST-495, ruling F8).** Given city Y, whose civilization knows `tech.education` and `tech.chemistry`, with a complete, active Campus on tile X holding a Library, `overflow` 0, 1,200 tenths stored on the University (`city.progress['building:bld.university']`), the queue `[bld.university, bld.research_lab]` and 150 tenths of production toward a building (CITY-610, no `production.pct` effects), when a `building` grant `{buildings: [bld.university], cities: {kind: 'target'}, goldFallback: true}` targets Y, then `{id: bld.university, builtAs: bld.university, pillaged: false, turn}` is appended to the Campus's `buildings`, `BuildingCompleted {city: Y, building: bld.university, tile: X}` is emitted, no gold grant is emitted, and cities.md's reaction to that event sets Y's `overflow` to 1,200 (in full, not capped by CITY-640) and deletes the University's progress record. At the start of Y's next production step the University item leaves the queue with nothing to delete (CITY-670), and the Research Lab (cost 3,500 tenths, no progress) receives `150 + 1,200 = 1,350` tenths (CITY-620 step 4), leaving `overflow` 0. In a variant where the University is not in Y's queue (its 1,200 kept under CITY-680), the grant refunds the same 1,200 to `overflow` and Y's queue does not change. In a variant where Y's Campus is pillaged, the University is skipped: no `BuildingCompleted` is emitted, the 1,200 stay on the University, `overflow` stays 0, and the gold fallback emits a `gold` grant of `200 x GP_FALLBACK_GOLD_PER_PRODUCTION` = 800 gold (GP-740).

## 10. Out of scope

- **Districts the decisions or research cut:** Neighborhood, Government Plaza, Diplomatic Quarter, Water Park, Preserve, Dam, Canal, Aerodrome, Spaceport (canonical ruling A13; space components need an Industrial Zone with a Factory).
- **Buildings cut:** Stable, Water Mill, Archaeological Museum, Observatory, Public School, Bath, Food Market and every other franchise building not in table 3.4; any power or electricity network (the Power Plant is a flat AoE building).
- **Civ VI rules not adopted:** district cost by tech and civic progress (replaced by the era step); discount re-evaluated only on tech completion (ours is live); per-category flooring of minor adjacency (ours is never floored); buying districts through governors; appeal; tourism and Great Work theming; Great Work types (writing, art, music: merged); wonder Great Work slots; archaeology; district-specific policy cards; Dam and Canal adjacency to the Industrial Zone; strategic-resource stockpiles in Encampment buildings.
- **Wonders** other than the 18 (Great Wall and Statue of Zeus dropped; districts.md 3.9).
- **Victory projects** (`proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule`, `proj.utopia`): victory-flow.md and culture-policies.md (DIST-310 only says when they are blocked).
- **Holy Site religion rules, housing and amenity thresholds:** religion.md and cities.md.
- **District projects for the Encampment, Industrial Zone and Entertainment Complex** (their output would be production or amenities; content-registry.md 11).
- **A walls repair item** (walls regenerate, units-combat.md).

## 11. Derivation

- **District cost.** `75 x (1 + 0.6 x eraIndex)` with Civ VI's 40% discount, locked at placement (canonical ruling A2's formula with its base amended from 60 to 75). The economy check (`_check-economy-pacing.md`, canonical values) set 60 because 35 gave a 3.9-turn first district, reporting 6.7 turns in the capital and 11.1 in a typical city; those figures are its seed 7 only. The cross-document economy check re-ran its model (`research/_work/checks/scripts/pacesim.py`) over 10 seeds with the documents' values: at 60 the median first district takes 6.1 turns in the capital but 7.2 in a typical city (all cities at T50) or 7.7 (testing-balance.md P3b, non-capital cities founded by T30), under ruling A17's 9 to 12 and inside P3b's fail band; at 75 it takes 7.6 in the capital (6.9 for the culture profile) and 9.6 to 10.2 in a typical city, inside A17's 6 to 8 and 9 to 12. Victory turns move 2 to 6 turns later and stay inside A17 (science win T176.5, Utopia T170.5). The era step and its 4x ceiling answer the cost-creep complaints (districts.md 2); later districts take 6 to 11 turns in established cities (the economy check's 5 to 9 at the former base, x 1.25). Each step of DIST-120 rounds to 5, so every cost is a multiple of 5 and the `Breakdown` shows each step as a difference. The Aqueduct stays at 40 (Civ VI's 36/54 ratio at the former base of 60), so housing timing does not move with the specialty base; uniques at half are Civ VI's.
- **Discount.** Civ VI's exact test (districts.md 1.1, verified), evaluated live instead of only on tech completion, so the production list never shows a stale price (districts.md 3.3).
- **Capacity, placement and tile rules.** Civ VI unchanged (districts.md 1.1, 3.3): `1 + floor((pop - 1) / 3)`, radius 3 (ruling A9), forbidden tiles, Encampment and Aqueduct rules. Sites are permanent as in Civ VI, so locking a low cost early is limited by capacity; the lock itself is ruling A2.
- **Adjacency.** Civ VI Gathering Storm values (districts.md 1.2 and 3.2, verified on the wiki), with Dam and Canal removed. Two simplifications for readability: each neighbour matches one row (a natural-wonder mountain is not double-counted; an Aqueduct gives an Industrial Zone +2, not +2.5), and the sum is never floored (canonical ruling D3 shows adjacency with one decimal; hidden flooring confused players). Only the owner's districts count (districts.md 3.2). Unique adjacency is civilizations.md's (policies-civs.md 3.6, Civ VI exact); Acropolis's "+1 per district, +1 next to the City Center" becomes City Center +2 under the one-row rule.
- **Buildings.** Costs from the economy check's canonical list (0.8 x Civ VI, ruling A1); effects and maintenance from districts.md 3.4 (Civ VI, with BBG's buffs for Barracks, Armory, Military Academy and Amphitheater, the districts players rated weakest). Great-person points and slots per building are Civ VI's (civ6-extras.md 4; the economy check's simulation used district +1 and building +1). Great-work slots 2 / 3 / 1 are Civ VI's Amphitheater, Art Museum and Broadcast Center counts with the three artist classes merged (civ6-extras.md 4). The Sewer needs an Aqueduct as in Civ VI. Production stored toward a building that a grant then adds is refunded to the city's overflow, uncapped, like a lost wonder race's refund (canonical ruling F8, DIST-495), so a great person or policy never wastes the production a player had already put into that building. Tier-3 specialist bonuses follow the June 2019 Civ VI rule (districts.md 3.4). AoE range 6 with no stacking is Civ VI's.
- **Wonders.** The 18 of districts.md 3.9 at ruling A3 costs; the economy check's simulation gives 15.2 to 21.9 turns in the capital at unlock in every era (target 15 to 22). Effects are Civ VI's as summarised in districts.md 3.9, plus the Civ VI great-person points of the Great Library (+1), Colossus (+1), Terracotta Army (+2) and Venetian Arsenal (+2), and the Oracle's patronage discount (civ6-extras.md, great-people franchise table); Alhambra keeps districts.md's +1 Great General point and its Civ VI Fort defence on its own tile (districts.md 3.9), applied through units-combat.md's Fort rule so no second defence formula exists. Oxford gives no free tech (Civ VI: 2; districts.md 3.9 proposed 1): the cross-document economy check found that even one free tech, on top of the +20% science its model already gave Oxford, cuts the science-focused civilization's Modern era to 21.0 to 22.0 turns and brings its tree to T151 to T153 (fastest seeds T147 to T148), outside ruling A17's 22 to 30 turns per era and T150 to T175 tree. Without it the Modern era takes 25.5 to 26.5 turns and the tree T154.5 to T158.5, and the science win is unchanged (T171.5 to T174 at the former district base). Oxford keeps +20% science in its city (world-systems.md 3.7 lists only that effect); the Rationalism finisher (culture-policies.md) is the game's only free tech. Stonehenge grants exactly the points the next prophet needs, so it works through great-people.md's one recruiting path; the fallback (60, the top prophet threshold) replaces Civ VI's "cannot be built" rule, which would be a hidden mid-build failure. Race rules: 50% refund (Civ VI, world-systems.md 3.7), a warning at 3 turns (world-systems.md 3.7, Civ VII visibility), human first in same-round ties, no AI difficulty bonus toward wonders (world-systems.md 3.3, `_check-completeness.md` G5). Placement requirements are checked once, at placement, as in Civ VI. Wonder sites in captured cities are lost, as in Civ VI.
- **District projects.** districts.md 3.4's optional projects (25% of production to the yield, Civ VI 15 to 30%), which content-registry.md kept; the economy simulation used one as its production sink. The great-person reward (10% of the project cost: 5 to 20 points per completion) is ours. Because a project completes every `cost / P` turns, a city running projects full time earns `DISTRICT_PROJECT_GPP_PCT`% of its production toward the project in great-person points per turn: 2.4 at 24 production, 5.4 at the late capital's 54 (economy check), so 2 to 6 points per turn, about as much as a fully built district (district +1, three buildings +1 each) while the city builds nothing else. That keeps projects a sink rather than a strategy only because the city gives up all other production; the tuning notes watch it, and `DISTRICT_PROJECT_GPP_PCT` = 5 (2.5 / 4 / 5.5 / 7 / 8.5 / 10 points per completion) is the fallback if projects distort great-person counts. Automatic repeat answers "re-picking city projects" (player-feedback.md 2.1).
- **Pillage and repair.** Target order and the Encampment exception are Civ VI's (districts.md 1.3, combat.md 3.7). Loot uses combat.md 3.4's era formula (`20 + 10 x era`, district double for gold) in the yield type of districts.md 3.5 (the Entertainment Complex heals 50 HP instead of giving loot, Civ VI, districts.md 1.3 and 3.5), halved for buildings so that a fully built Medieval Campus yields 80 science (about 0.44 of a Medieval tech), not a whole tech. Repair at 25% of the locked cost and buyable with gold answers CFC 647670 (districts.md 3.5).
- **Chopping cap.** districts.md 3.8: Civ VI ties a chop to about 37% of a district's cost (20 / 54); ours is 28% of the era cost (the amounts 20 to 85 that 35% of the former 60 base gave, kept when the base rose to 75 so that chop pacing does not change), so it stops rising with the district cost at 85 in the Modern era instead of Civ VI's tenfold growth, and no modifier applies ("chop everything", CFC 633528; Firaxis's own Magnus and overflow fixes).
- **Planning data.** districts.md 3.10's whole-unit numbers, converted to tenths (x10) so that every planning score is an integer in the same unit as adjacency (ruling D3) and the human's "Suggest layout" reproduces the AI planner exactly; the forum-proposed "plan at founding" fix (CFC 648444), split so that this document owns the numbers and ai.md the algorithm. Pins and "Suggest layout" follow the Detailed Map Tacks and Mega Auto Pins mods that players install (districts.md 3.11).

## 12. Tuning notes

- **Watch:** first district turn and turns to build (capital and typical city) against ruling A17; the chop and harvest share of district and wonder progress per profile (the economy check modelled no chops, and the district base of 75 with the chop at 28% raised the chop from districts.md's 12 to 49 to 20 to 85); districts per city at T100, T150 and T200 (the simulation's balanced civ at base 75, median of 10 seeds: 7, 21 and 29 districts in 7 cities); share of placed districts with adjacency below 1 for the AI (target under 20%); wonder build turns at unlock (15 to 22) and how many wonders the human and each AI profile complete; wonders lost per game and the refund total; district-project share of production per profile; pillage loot per war; repair turns after a war.
- **Move first:** `DIST_BASE_COST` for district timing; wonder costs one by one in the data table (ruling A3 is the formula; the JSON is authoritative after the content package, ruling D4); `DISTRICT_PROJECT_GPP_PCT` if any profile's great-person count changes by more than one per era because of projects; `PILLAGE_BUILDING_PCT` if loot exceeds 20% of a warring civilization's science in any era; `CHOP_PCT_OF_DISTRICT_COST` (toward 20) if, with chops, first districts or wonders fall below ruling A17's turn targets; `DIST_BASE_COST` within 70 to 80 if the first district leaves A17's 6 to 8 turns in the capital or 9 to 12 in a typical city (each step of 5 moves the capital by about 0.5 turns and a typical city by 0.8 to 1), changing `CHOP_PCT_OF_DISTRICT_COST` with it so that the chop amounts stay 20 to 85.
- **Known shift from the economy check's model:** its simulation floored each district's +0.5 neighbour bonus and gave no great-person points for projects (its project never completed). Unfloored adjacency adds at most 0.5 per district; if the science-focused AI finishes the tree before T150, floor the adjacency value per district (one-line change in DIST-350) before touching tech costs.
- **Do not move:** the district, building and wonder lists and their tech homes during tuning (REG-300); the 40% discount and the population step are recognisable Civ VI rules that players rely on.
