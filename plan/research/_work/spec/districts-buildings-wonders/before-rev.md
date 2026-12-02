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
| Late-game slog | Late wonders take 15 to 22 turns at unlock (canonical ruling A17); late districts 5 to 9 turns in established cities |

The feel: early districts are a real commitment (6 to 8 turns in the capital), wonder races are visible and fair, and by the Industrial era a planned city is a cluster of districts whose adjacency numbers the player can read off the map.

## 2. Rules

### 2.1 District types and unlocks

- **DIST-010** The game has exactly the district types of table 3.1: 8 specialty districts (`dist.campus`, `dist.holy_site`, `dist.encampment`, `dist.theater_square`, `dist.commercial_hub`, `dist.harbor`, `dist.entertainment_complex`, `dist.industrial_zone`), the `dist.aqueduct`, the `dist.city_center` (created by founding, cities.md) and 3 unique districts (`dist.seowon`, `dist.acropolis`, `dist.royal_navy_dockyard`, specified by civilizations.md). "Specialty district" means one of the 8 types or a unique district; the Aqueduct and City Center are not specialty districts.
- **DIST-020** A district type is available to a major civilization once it knows the unlocking tech of table 3.1 (TECH-500). A unique district replaces its generic type under REG-110 and counts as that type for every rule in this document (type limit, discount counts, adjacency sources, building eligibility, projects, eureka counts TECH-430). City-states and Free Cities build only what city-states.md and loyalty.md allow; whenever this document needs the era of such a civilization it uses the world era (eras-ages.md).
- **DIST-030** A district is either a **site** (`complete: false`: placed, under construction) or **complete**. A complete district is **active** when it is not pillaged and no military unit of a civilization at war with its owner (barbarians and Free Cities included) stands on its tile. Only active districts and active buildings (DIST-470) produce effects. The City Center is always active.

### 2.2 Cost

- **DIST-100** The base cost of a district type T placed by a civilization in era `e` (eraIndex of the civilization's own era, eras-ages.md, at the moment of placement; canonical ruling A2) is, in tenths: `c1 = round5T10(mulDivFloor(B_T x 10, 100 + DIST_ERA_STEP_PCT x e, 100))`, where `B_T` is `DIST_BASE_COST` for specialty districts and `AQUEDUCT_BASE_COST` for the Aqueduct. Values in table 3.7: specialty 60 / 95 / 130 / 170 / 205 / 240, Aqueduct 40 / 65 / 90 / 110 / 135 / 160.
- **DIST-110** A specialty type T is **discounted** for a civilization when `B >= A` and `C(T) x A < B`, where A = the number of specialty district types available to the civilization (DIST-020; a unique and its replaced type count once), B = the number of complete specialty districts it owns (pillaged included), and C(T) = the number of districts of type T it owns, sites included. If A = 0 nothing is discounted. The test is evaluated live whenever a cost is read; the Aqueduct is never discounted.
- **DIST-120** A discounted cost is `c2 = round5T10(pctOf(c1, 100 - DIST_DISCOUNT_PCT))`; otherwise `c2 = c1`. A unique district costs `c3 = round5T10(pctOf(c2, UNIQUE_DISTRICT_COST_PCT))`; otherwise `c3 = c2`. If any `cost.pct` effects for item class `district` apply to the city (culture-policies.md, civilizations.md), their percentages are summed into `m` and `c4 = max(50, round5T10(pctOf(c3, 100 + m)))`; otherwise `c4 = c3`. `c4` is the cost.
- **DIST-130** The cost is computed and **locked** when the site is created (DIST-280) and stored in `District.cost`. Later changes of era, discount state, effects or owner never change it. Production modifiers (`production.pct`, flat production toward districts) never change the cost; cities.md applies them to the production the site receives.
- **DIST-140** Districts cannot be bought with gold or faith and cannot be completed by any grant (canonical ruling A5). Their production comes only from the city's production step and from chops and harvests (DIST-900).

### 2.3 Limits

- **DIST-160** A city holds at most one district of each specialty type and at most one Aqueduct, counting sites. A unique district occupies its replaced type's place.
- **DIST-170** A city's **district capacity** is `DIST_CAP_FIRST + floor((population - 1) / DIST_CAP_POP_STEP) + k`, where k is the sum of `district.capacity` effects on the city (great-people.md). A new specialty site may be created only while the city's specialty districts (complete and sites) number fewer than its capacity. Capacity 1 at population 1 to 3, 2 at 4 to 6, 3 at 7 to 9, 4 at 10 to 12, 5 at 13 to 15. The Aqueduct and City Center never count and never need capacity.
- **DIST-180** Losing population never removes a district or site. A city above its capacity keeps everything and cannot add a specialty site until capacity exceeds its count again.

### 2.4 Placement

- **DIST-200** A district site may be created on tile X for city Y only if all of these hold (the shared **tile test**, also used by wonders, DIST-760):
  1. X is within hex distance 1 to `DIST_PLACE_RADIUS` of Y's City Center and X is owned by Y (`Tile.city = Y`).
  2. X holds no district, site, built wonder, wonder site, City Center or natural wonder tile.
  3. X is not adjacent to the City Center of any other city (any owner).
  4. X has no luxury or strategic resource visible to Y's owner. A bonus resource is allowed and is removed (DIST-270).
  5. X's feature is none, `feat.floodplains`, or a removable feature whose removal ability the owner knows: `feat.woods` (`abl.remove_woods`), `feat.rainforest` (`abl.remove_rainforest`), `feat.marsh` (`abl.remove_marsh`). `feat.oasis` and `feat.ice` forbid placement.
  6. No military unit of a civilization at war with Y's owner stands on X.
- **DIST-210** Terrain by type: every district except the Harbor (and the Royal Navy Dockyard) needs a land tile whose relief is not `ter.mountain`. The Harbor needs a `ter.coast` or `ter.lake` tile adjacent to at least one land tile; `ter.ocean` is forbidden. Seowon and Acropolis need `ter.hills` relief (civilizations.md).
- **DIST-220** The Encampment may not be adjacent to its own City Center.
- **DIST-230** The Aqueduct must be adjacent to its own City Center and must have a fresh-water source: X has a river on at least one edge, or a neighbour of X is a `ter.lake` tile, a tile with `feat.oasis`, or a tile with `ter.mountain` relief (natural-wonder mountains included).
- **DIST-240** A district type must be available (DIST-020), the type limit (DIST-160) and capacity (DIST-170) must allow it, and the city must belong to the acting civilization. Each failed condition has its own reason key (`ERR_DIST_<NAME>`, table 3.11) so the placement lens can show why a tile is invalid.
- **DIST-250** A hidden strategic resource (REG edge case) does not block placement. Once revealed, it stays on the tile but gives no yield, no supply and no adjacency while a district stands there.

### 2.5 The district tile and construction

- **DIST-270** When a site is created, at once: the tile's feature (except `feat.floodplains`), bonus resource and improvement are removed with no yield; the tile gets a road (`RoadBuilt`, by `city`); the tile stops being workable (a citizen on it is reassigned by cities.md); and `TileChanged` is emitted with the changed fields. From then on the tile yields nothing itself; its relief stays. The UI must confirm removals and offer to harvest a bonus resource first (section 7).
- **DIST-280** Sites are created only through `SetQueue` (architecture.md 3.9): for each `{kind: 'district', id, tile}` item, in queue order: an item naming the city's own site of that type on that tile resumes it; an item naming a complete district is invalid; otherwise the item must pass DIST-200 to DIST-240 evaluated after the sites created by earlier items of the same command, and a site is created with `progress: 0`, `cost` from DIST-100 to DIST-120, `pillaged: false`, `buildings: []`; `DistrictPlaced {city, district, tile, cost}` is emitted. If any item fails, the whole command is refused.
- **DIST-290** A site is permanent: removing its item from the queue keeps the site, its locked cost and its progress, and it keeps counting for DIST-160, DIST-170 and C(T). Only the city's destruction (raze) removes a site. The UI confirms every placement as permanent.
- **DIST-300** In the production step (round step 6), production assigned to a district item goes to `District.progress` of its site. When `progress >= cost` the district becomes complete, the item leaves the queue, the excess becomes city overflow (cities.md), and `DistrictCompleted {city, district, tile}` is emitted. A completed district gives its effects from the next `yields` step (ARCH-570).
- **DIST-310** An item is **blocked** when it targets a district or wonder tile on which a military unit of a civilization at war with the city's owner stands, or when it is a building or district project whose district is not active, or a repair of a building whose district is pillaged. A blocked `queue[0]` receives no production in the production step; that round's production of the city is added to `city.overflow`. Blocked items may stay in the queue.

### 2.6 Adjacency

- **DIST-330** Each specialty district has an **adjacency value** computed from its six neighbours with the rows of table 3.2 for its type. Each neighbour tile matches at most one row: the first matching row in the table's order. The district's own tile adds the "own tile" rows (Commercial Hub river) once. A row's value is added once per matching neighbour.
- **DIST-340** Source ownership: rows naming a district, a City Center or a world wonder count only districts, sites and wonders owned by the same civilization as the district being scored (any of its cities); rows naming terrain, relief, features, natural wonders, resources and improvements count regardless of the tile's owner. Sites count as districts. Pillaged districts and pillaged improvements count. A resource counts only if visible to the scoring civilization.
- **DIST-350** The adjacency value, in tenths, is the sum of the matched row values plus every `adjacency.flat` effect for that district type (for example culture-policies.md's Free Thought), clamped at a minimum of 0. It is never rounded. An active district adds its adjacency value to its city's yield of the district's adjacency yield type (table 3.1).
- **DIST-360** The adjacency value is a pure function of the map, the district and sites set and the owner's effects. It is recomputed whenever read and may be cached in `DerivedCache` (ARCH-290). The same function, given extra assumed districts, scores pins and plans (DIST-940).
- **DIST-370** The Shipyard (table 3.4), the Madrasa (civilizations.md), the Free Inquiry golden bonus and high-adjacency historic moments (eras-ages.md) read a real district's adjacency value, never a hypothetical one.

### 2.7 District effects

- **DIST-400** Every active specialty district gives its city `GPP_PER_DISTRICT` great-person points per turn of its class (table 3.1); every active building in it gives `GPP_PER_BUILDING` more of the same class, except Entertainment Complex buildings. great-people.md accumulates them.
- **DIST-410** Specialist slots: each active building in a Campus, Holy Site, Theater Square, Encampment, Commercial Hub, Harbor or Industrial Zone (or their uniques) gives its district 1 specialist slot; the district itself gives none. Each specialist yields its district's specialist yield (table 3.1) plus any `specialist.yield` effects (tier-3 buildings, table 3.4). Assignment, food consumption and the governor are cities.md's; slots of an inactive district are 0.
- **DIST-420** District maintenance (table 3.1) and building maintenance (table 3.4) are charged in gold every round in step 4 `gold` (cities.md) for every complete district and every building, pillaged or not. Sites cost nothing.
- **DIST-430** The Aqueduct, while active, sets its city's water housing to `max(water + AQUEDUCT_HOUSING_BONUS, AQUEDUCT_HOUSING_MIN)`, where `water` is the City Center's water housing from cities.md (5 fresh water, 3 coastal, 2 none). The Entertainment Complex, while active, gives its city `+1` amenity. Other housing and amenity sources are in table 3.4 and the wonder table; the thresholds that turn them into growth and yield effects are cities.md's.
- **DIST-440** Flags read by other documents: an Encampment lets its city spawn land units on the Encampment tile, a Harbor lets its city build naval units and spawn them on the Harbor tile (units-combat.md, cities.md); a Commercial Hub or Harbor in any state, pillaged included, makes its city a trade-capacity city, once per city (trade.md); a Theater Square or Acropolis allows Utopia (culture-policies.md); an Industrial Zone with a Factory allows space components (victory-flow.md). Encampment combat is units-combat.md's; destination trade yields and city-state envoy bonuses per district type are trade.md's and city-states.md's.

### 2.8 Buildings

- **DIST-470** A building belongs to the district named in table 3.4 and is stored in that district's `buildings` list (City Center buildings in the City Center's record) in build order. A building is **active** when it is not pillaged and its district is active.
- **DIST-480** A building can be queued in a city when: its unlock (tech, belief or unique, REG-100) is available to the owner; the city has its district complete, or the same queue contains that district's item earlier; its prerequisite building (column "Requires") is built in the same district, or is earlier in the same queue; the city does not already have it; and REG-110 permits it. Each building exists at most once per city.
- **DIST-490** Building production is stored in `city.progress['building:<id>']` (cities.md) and is kept when the item leaves the queue. On completion, `{id, pillaged: false, turn}` is appended to the district's `buildings`, and `BuildingCompleted {city, building, tile}` is emitted.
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
- **DIST-600** While a district project is `queue[0]` and not blocked at the start of the `yields` step, the city gains, as a yield part labelled with the project, `pctOf(P, DISTRICT_PROJECT_YIELD_PCT)` of the project's yield type (table 3.6), where P is the city's production total for that project, computed earlier in the same step. The production itself still goes into the project in the production step.
- **DIST-610** When a district project completes, the city's owner gains `pctOf(cost, DISTRICT_PROJECT_GPP_PCT)` great-person points of the project's class (emitted as `EffectGranted`, applied by great-people.md; table 3.6 lists them). Then, if the project is the only item in the queue, it restarts at progress 0 and stays `queue[0]`; otherwise it leaves the queue. Excess production becomes overflow; cities.md emits `ProjectCompleted {city, project, civ}`.

### 2.11 Pillage and repair

- **DIST-630** `Pillage {unit, tile}` (owner: districts, architecture.md 3.9) on a district tile is valid when the unit may pillage under units-combat.md (military unit, movement left, at war with the tile's owner, naval coastal raid for an adjacent coastal tile) and the district is complete, is not a City Center or Encampment, and has an unpillaged target. Wonders and sites cannot be pillaged. On a tile with an improvement the command is passed to tiles-improvements.md.
- **DIST-640** Target order: the unpillaged building latest in the district's `buildings` list; when no unpillaged building remains, the district itself. One command pillages one target and sets its `pillaged` flag. Movement cost and healing are units-combat.md's.
- **DIST-650** Loot (table 3.8) goes to the pillaging civilization if it is a major civilization: with `L = PILLAGE_LOOT_BASE + PILLAGE_LOOT_PER_ERA x e` (e = the pillager's eraIndex), the district itself gives L of its loot yield, a building gives `pctOf(L, PILLAGE_BUILDING_PCT)`; gold loot is multiplied by `PILLAGE_GOLD_MULT`. Gold and faith go to the treasuries, culture to the culture pool and its lifetime total (culture-policies.md), science to the research bank (`overflow`, TECH-310). City-states, Free Cities and barbarians gain no loot. `Pillaged {tile, target, id, by, unit, loot, healed}` is emitted.
- **DIST-660** An Encampment is never pillaged. When units-combat.md emits `DistrictCaptured` for an Encampment, the districts system sets the Encampment and all its buildings to pillaged; its owner does not change.
- **DIST-670** A pillaged district or building is restored by a repair item `{kind: 'repair', tile, building}` (`building: null` for the district) in its city's queue. A building repair is valid only if its district is not pillaged or the district's repair is earlier in the same queue. Repair costs: district `round5T10(pctOf(District.cost, REPAIR_COST_PCT))`, building `round5T10(pctOf(buildingCost, REPAIR_COST_PCT))` (table 3.4 cost). On completion the flag clears and `DistrictRepaired {tile, building}` is emitted. Repair items can be bought with gold at the cities.md purchase price; not with faith.
- **DIST-680** A pillaged or inactive district or building gives none of its effects (yields, adjacency yield, great-person points, specialist slots, housing, amenities, AoE, project eligibility) but still counts for adjacency sources, DIST-160, DIST-170, the discount counts, trade capacity (DIST-440), city combat strength (units-combat.md) and eureka counts (TECH-430). Its maintenance continues (DIST-420).

### 2.12 Capture and raze

- **DIST-710** When a city changes owner (`CityTransferred`), its districts, sites (with locked cost and progress), buildings and pillage flags pass to the new owner. Unique districts and buildings become their replaced type for an owner who is not the unique's civilization, and back again for that civilization (REG edge cases).
- **DIST-720** When a city changes owner, every wonder site of that city is deleted with its progress (no refund); built wonders pass to the new owner (DIST-850).
- **DIST-730** When a city is razed (`CityRemoved`), its districts, sites and wonder sites are removed; their tiles keep their road and terrain, have no feature, resource or improvement, and become workable plain tiles (cities.md makes them neutral). A city holding a world wonder cannot be razed (cities.md).

### 2.13 World wonders: placement, sites and the race

- **DIST-750** The game has exactly the 18 wonders of table 3.5. Each can be built once in the world. A wonder is available to a major civilization that knows its tech while no civilization has built it. City-states and Free Cities never build wonders.
- **DIST-760** A wonder site for wonder W may be created on tile X for city Y when X passes the tile test DIST-200 and W's placement column of table 3.5 (terms in table 3.5a). The placement column replaces DIST-210: X must be a land tile whose relief is not `ter.mountain`, except that `won.machu_picchu` requires a Mountain tile and `won.colossus` and `won.venetian_arsenal` require a `ter.coast` tile. A requirement naming a district means a complete district of that type (or its unique), owned by the same civilization (any of its cities), with the named building built (pillaged or not). Requirements are checked only when the site is created.
- **DIST-770** Sites are created through `SetQueue` like district sites (DIST-280), emitting `WonderPlaced {city, wonder, tile}`; DIST-270 applies to the tile. A civilization has at most one site per wonder. A `SetQueue` that places W on a tile other than the civilization's existing W site is valid if the new tile passes DIST-760; applying it deletes the old site and its progress (the UI states the loss) and removes W items that point at the old tile from every queue of the civilization.
- **DIST-780** Production assigned to a wonder item goes to `WonderSite.progress`. Production granted directly to a wonder (great-people.md) adds to the same progress. When `progress >= cost` the wonder completes at once: a `BuiltWonder` record is written, the site is removed, the item leaves the queue, excess becomes overflow (cities.md), the tile becomes a wonder tile, and `WonderCompleted {city, wonder, tile, civ}` is emitted with global scope. Wonders cannot be bought.
- **DIST-790** In the production step, completions follow architecture.md Table 3.11 order (civilization ID, then city ID); the first city to complete a wonder gets it, so the human wins same-round ties.
- **DIST-800** When a wonder completes, every other site of it (any civilization) is deleted at once, in civilization-ID then city-ID order. Each deleted site's city receives `pctOf(progress, WONDER_LOSS_REFUND_PCT)` added to `city.overflow`, which is not reduced by the cities.md overflow cap; its W items leave its queue; `WonderLost {city, wonder, to, refund}` is emitted. A site with 0 progress refunds 0.
- **DIST-810** After all completions of the production step, for every major civilization C with a site for wonder W and every civilization R that C has met with a site for W that is `queue[0]` of its city: if R's city production toward W this round (`RoundScratch`) is above 0 and `ceil((cost - progress) / production) <= WONDER_WARNING_TURNS`, emit `WonderRaceWarning {civ: C, wonder: W, rival: R, turnsLeft}`. It is emitted every round while the condition holds.
- **DIST-820** Difficulty multipliers that favour an AI (production bonus, cost reduction; victory-flow.md) do not apply to wonder production or wonder costs. Multipliers that disfavour an AI (Chieftain's cost increase) do apply.
- **DIST-830** A wonder's cost is the fixed value of table 3.5 (canonical ruling A3). `production.pct` effects toward wonders (for example Tradition's Aristocracy, Brussels) apply to the production a wonder receives (cities.md); no `cost.pct` effect applies to wonders.

### 2.14 Wonder effects

- **DIST-850** A built wonder's ongoing effects (table 3.5, "Ongoing") apply for the current owner of its city: "this city" means the wonder's city, "all cities" every city of that owner, "cities within 6" every City Center of that owner within `AOE_RANGE` of the wonder tile. When the city changes owner, ongoing effects move to the new owner at once.
- **DIST-860** One-time effects (table 3.5, "On completion") happen once, at completion, for the completing civilization, as `EffectGranted` events resolved by the owning system. They never repeat on capture.
- **DIST-870** A wonder tile yields nothing, cannot be worked and has a road. It counts as a world wonder for Theater Square and Acropolis adjacency (owner only, DIST-340). Completing a wonder claims free tiles under cities.md and earns era score under eras-ages.md.
- **DIST-880** Stonehenge's one-time effect: if great-people.md can still give this civilization a Great Prophet, the civilization gains Great Prophet points equal to its current Great Prophet cost minus its current Great Prophet points (at least 0), so the next prophet is claimable at once (religion.md handles founding); otherwise it gains `STONEHENGE_FALLBACK_FAITH` faith.

### 2.15 Chopping cap

- **DIST-900** The yield of one chop or harvest (tiles-improvements.md decides which actions, which yield type and which city receives it) is based on `chopAmount(e) = round5T10(pctOf(c1(specialty, e), CHOP_PCT_OF_DISTRICT_COST))`, with e the eraIndex of the builder's owner: 20 / 35 / 45 / 60 / 70 / 85 production (table 3.7). Because the district cost stops rising in the Modern era, so does the chop; this is the chopping cap.
- **DIST-910** No percentage modifier ever applies to chop or harvest production (wonder, district, unit or golden-age bonuses included). Chop production entering an item counts as production toward that item; when it completes the item, the excess follows the cities.md overflow rule.

### 2.16 District-planning data and pins

- **DIST-930** The districts system exports these selectors (`rules/districts/selectors.ts`), used by the UI and the AI alike (ARCH-250): `districtCost(city, type)` (a `Breakdown` plus `discounted`), `districtCapacity(city)` (`{used, max, nextAtPop}`, where `nextAtPop = DIST_CAP_POP_STEP x (used - k - DIST_CAP_FIRST + 1) + 1`, the smallest population whose capacity exceeds `used`), `districtPlacements(city, type)` and `wonderPlacements(city, wonder)` (every tile within radius 3 with `valid` or the first failing reason key), `adjacency(civ, type, tile, assumed)` (a `Breakdown`; `assumed` is a list of `{tile, kind}` treated as sites, or as built wonders for wonder kinds), `adjacencyDelta(civ, type, tile, assumed)` (for each own district, site or assumed entry adjacent to tile, its adjacency before and after placing type on tile) and `tileLoss(civ, tile)` (table 3.9 formula).
- **DIST-940** Pins: `DistrictsSlice.pins: Record<CivId, Record<TileIndex, DistrictTypeId | WonderId>>`, set by the command `SetPin {tile, kind: DistrictTypeId | WonderId | null}` (owner: districts; out of turn: yes; valid for any tile the civilization has explored; at most `PIN_MAX` pins per civilization). Pins never affect rules. A pin is removed when a site, district or wonder of any kind is created on its tile, or when the tile becomes a City Center.
- **DIST-950** Each district type carries the planning data of table 3.9 in `districts.json`. ai.md's planner (`planCity`, canonical rulings section C) combines it with the DIST-930 selectors; the algorithm and its use for builds and tile purchases are ai.md's. The AI keeps its plans in its memory slice (ARCH-550), never in `pins`.
- **DIST-960** "Suggest layout" runs ai.md's `planCity` for a human city on a copy of the state, through the host (worker or sync, ARCH-520), and returns `{tile, kind}` suggestions. The UI shows them as ghost pins; accepting issues one `SetPin` per suggestion. Suggestions are never applied without the player's action.

## 3. Data tables

### 3.1 Districts

Costs in production at placement (DIST-100 to DIST-120). "GP" is the great-person class of DIST-400. Specialist yields per specialist (DIST-410). Loot yield for DIST-650.

| ID | Unlocked by | Base | Maint. (gold) | Placement (besides DIST-200) | Adjacency yield | GP class | Specialist yield | Other effects | Loot yield |
|---|---|---|---|---|---|---|---|---|---|
| `dist.campus` | `tech.writing` | 60 | 1 | land, not Mountain | science | `gp.great_scientist` | +2 science | — | science |
| `dist.holy_site` | `tech.astrology` | 60 | 1 | land, not Mountain | faith | `gp.great_prophet` | +2 faith | religion.md (pressure, missionaries, founding) | faith |
| `dist.encampment` | `tech.bronze_working` | 60 | 1 | land, not Mountain; not adjacent to own City Center | none | `gp.great_general` | +1 production, +2 gold | land-unit spawn tile; Encampment combat (units-combat.md); captured, never pillaged (DIST-660) | none |
| `dist.theater_square` | `tech.drama_poetry` | 60 | 1 | land, not Mountain | culture | `gp.great_artist` | +2 culture | allows Utopia | culture |
| `dist.commercial_hub` | `tech.currency` | 60 | 0 | land, not Mountain | gold | `gp.great_merchant` | +4 gold | trade-capacity city | gold |
| `dist.harbor` | `tech.shipbuilding` | 60 | 0 | Coast or Lake adjacent to land | gold | `gp.great_admiral` | +1 food, +2 gold | naval production and spawn tile; trade-capacity city | gold |
| `dist.entertainment_complex` | `tech.horseback_riding` | 60 | 1 | land, not Mountain | none | none | no slots | +1 amenity (DIST-430) | gold |
| `dist.industrial_zone` | `tech.apprenticeship` | 60 | 1 | land, not Mountain | production | `gp.great_engineer` | +2 production | allows space components with a Factory | science |
| `dist.aqueduct` | `tech.mathematics` | 40 | 0 | land, not Mountain; adjacent to own City Center; fresh-water source (DIST-230) | none | none | no slots | water housing (DIST-430); not specialty, no capacity, no discount | gold |
| `dist.city_center` | founding (cities.md) | — | 0 | cities.md | none | none | no slots | holds City Center buildings; never pillaged | none |
| `dist.seowon` | `tech.writing` (`civ.korea`) | 60, halved | 1 | as Campus; Hills only | science | `gp.great_scientist` | +2 science | civilizations.md | science |
| `dist.acropolis` | `tech.drama_poetry` (`civ.greece`) | 60, halved | 1 | as Theater Square; Hills only | culture | `gp.great_artist` | +2 culture | civilizations.md | culture |
| `dist.royal_navy_dockyard` | `tech.shipbuilding` (`civ.england`) | 60, halved | 0 | as Harbor | gold | `gp.great_admiral` | +1 food, +2 gold | civilizations.md | gold |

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
| | T3 | `ter.mountain` relief, only while the owner has built `won.machu_picchu` | +1 (10) |
| | T4 | district | +0.5 (5) |
| Commercial Hub | M0 | own tile: a river on any edge of the Commercial Hub tile (once) | +2 (20) |
| | M1 | `dist.harbor` or `dist.royal_navy_dockyard` | +2 (20) |
| | M2 | `ter.mountain` relief, only with `won.machu_picchu` | +1 (10) |
| | M3 | district | +0.5 (5) |
| Harbor, Royal Navy Dockyard | B1 | `dist.city_center` | +2 (20) |
| | B2 | water tile with a resource | +1 (10) |
| | B3 | district | +0.5 (5) |
| Industrial Zone | I1 | `dist.aqueduct` | +2 (20) |
| | I2 | strategic resource on a tile with no district or wonder | +1 (10) |
| | I3 | `imp.quarry` | +1 (10) |
| | I4 | `ter.mountain` relief, only with `won.machu_picchu` | +1 (10) |
| | I5 | `imp.mine` | +0.5 (5) |
| | I6 | `imp.lumber_mill` | +0.5 (5) |
| | I7 | district | +0.5 (5) |
| Seowon (civilizations.md values) | S0 | own tile: flat base | +4 (40) |
| | S1 | district | -1 (-10) |
| Acropolis (civilizations.md values) | A1 | built world wonder | +2 (20) |
| | A2 | `dist.entertainment_complex` | +2 (20) |
| | A3 | `dist.city_center` | +2 (20) |
| | A4 | `ter.mountain` relief, only with `won.machu_picchu` | +1 (10) |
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
| `bld.military_academy` | 3 | `bld.armory` | `tech.military_science` | 265 | 2 | +4 production; +1 housing; land military units cost 15% less production in this city (`cost.pct` -15, class land military unit) |

**Commercial Hub** (each building: 1 slot, +1 Great Merchant point)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.market` | 1 | — | `tech.currency` | 95 | 0 | +3 gold |
| `bld.bank` | 2 | `bld.market` | `tech.banking` | 230 | 0 | +5 gold |
| `bld.stock_exchange` | 3 | `bld.bank` | `tech.steam_power` | 265 | 0 | +7 gold; Commercial Hub specialists +2 gold |

**Harbor** (each building: 1 slot, +1 Great Admiral point; also in a Royal Navy Dockyard)

| ID | Tier | Requires | Unlocked by | Cost | Maint. | Effects |
|---|---|---|---|---|---|---|
| `bld.lighthouse` | 1 | — | `tech.shipbuilding` | 95 | 0 | +1 food; +1 gold; +1 housing, +1 more if the City Center is adjacent to a `ter.coast` or `ter.ocean` tile; naval units trained or bought here +25% combat experience (DIST-520) |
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
| `won.machu_picchu` | Classical | `tech.currency` | 260 | `ter.mountain` relief, not a natural wonder | +4 gold in this city; Mountains give +1 adjacency to the owner's Commercial Hubs, Theater Squares (Acropolis) and Industrial Zones (rows M2, T3, A4, I4) | — |
| `won.angkor_wat` | Medieval | `tech.theology` | 415 | adjacent to an Aqueduct | +2 faith in this city; +1 housing in all cities | +1 population in every city the owner has (cities.md) |
| `won.alhambra` | Medieval | `tech.castles` | 415 | hills; adjacent to an Encampment | +2 amenities and +1 Great General point in this city | one free social policy (culture-policies.md) |
| `won.forbidden_city` | Renaissance | `tech.printing_press` | 520 | flat; adjacent to this city's City Center | +5 culture in this city | one free social policy |
| `won.venetian_arsenal` | Renaissance | `tech.mass_production` | 520 | coast tile; adjacent to an Industrial Zone | +2 Great Engineer points in this city; each naval unit the owner trains by production in any city is created twice (second copy on the next valid spawn tile of cities.md; none if no tile or no free strategic slot) | — |
| `won.oxford_university` | Industrial | `tech.scientific_theory` | 680 | flat `ter.grassland` or `ter.plains`; adjacent to a Campus with `bld.university` (or `bld.madrasa`) | +20% science in this city | one free tech (TECH-600) |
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
| Specialty district `c1` | 60 | 95 | 130 | 170 | 205 | 240 |
| Discounted (40% off) | 35 | 55 | 80 | 100 | 125 | 145 |
| Unique district | 30 | 50 | 65 | 85 | 105 | 120 |
| Unique and discounted | 20 | 30 | 40 | 50 | 65 | 75 |
| Aqueduct | 40 | 65 | 90 | 110 | 135 | 160 |
| District repair at `c1` (25%) | 15 | 25 | 35 | 45 | 50 | 60 |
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

A building's loot yield is its district's loot yield (table 3.1).

### 3.9 District planning data (DIST-950)

Fields in `districts.json` per specialty type and the Aqueduct. Weights are percent (100 = 1.0). ai.md applies its personality jitter and religion weight on top.

| Type | Weight: science focus | culture | domination | other focus | Min. planned adjacency to build (unless discounted) | Planning synergy (added when the named kind is planned or built adjacent) |
|---|---|---|---|---|---|---|
| Campus | 150 | 100 | 100 | 100 | 1 | +1 per adjacent planned district |
| Holy Site | 100 | 100 | 100 | 100 | 1 | +1 per adjacent planned district (its Woods neighbours are protected by `PLAN_LOSS_HOLY_WOODS` in `tileLoss`) |
| Encampment | 100 | 100 | 120 | 100 | none | +1 per adjacent planned district |
| Theater Square | 100 | 150 | 100 | 100 | 1 | +1 per adjacent planned district; +2 next to a planned wonder or Entertainment Complex |
| Commercial Hub | 100 | 100 | 100 | 100 | 1 | +1 per adjacent planned district; +2 next to the planned Harbor |
| Harbor | 100 | 100 | 100 | 100 | none | +1 per adjacent planned district |
| Entertainment Complex | 100 | 100 | 100 | 100 | none | +1 per adjacent planned district |
| Industrial Zone | 100 | 100 | 130 | 100 | 1 | +1 per adjacent planned district; +2 next to the planned Aqueduct |
| Aqueduct | — (reserved first, see below) | — | — | — | none | — |

Planning formulas (constants in section 4):

- `tileLoss(civ, tile) = PLAN_LOSS_SCALE_PCT/100 x (PLAN_W_FOOD x F + PLAN_W_PROD x P + PLAN_W_GOLD x G) + PLAN_LOSS_RESOURCE (if a bonus resource or an improvement would be removed) + PLAN_LOSS_HOLY_WOODS (if the tile has Woods adjacent to a planned Holy Site)`, where F, P, G are the tile's current food, production and gold for that civilization. Result in tenths.
- `siteScore(T, tile) = weight_T x adjacency(civ, T, tile, plan) / 100 + synergy - tileLoss`, with unowned tiles that the city can claim multiplied by `PLAN_CLAIMABLE_PCT` / 100.
- Build value input: `weight_T x (plannedAdjacency + PLAN_BUILD_BONUS) / 100 + need`, where need is `PLAN_NEED_EC_PER_AMENITY x` amenity deficit for the Entertainment Complex, `PLAN_NEED_ENCAMPMENT` in a border city or at war, and `PLAN_NEED_HARBOR` for a coastal city of a civilization with no Harbor.
- Settling input: `PLAN_SETTLE_FACTOR x (best Campus + best Commercial Hub + best Industrial Zone adjacency within 3 tiles of the candidate)`.
- Reserve order: the Aqueduct tile first, then one tile per wonder the civilization intends to build in that city, then specialty types.

### 3.10 Effect kinds used by this document

| Kind | Parameters | Used by |
|---|---|---|
| `yield.flat` | yield, amount (tenths) | districts (adjacency part), buildings, wonders |
| `yield.pct` | yield, pct | Oxford, Ruhr Valley, Broadway |
| `yield.perTile` | yield, amount, terrain or improvement filter, `unimproved` flag | Shipyard, Seaport, Ruhr Valley |
| `yield.fromAdjacency` | yield, district type | Shipyard (and civilizations.md's Madrasa) |
| `housing.flat`, `amenity.flat` | amount; scope `thisCity`, `citiesInRange` (range 6, `noStack`), `allCities` | buildings, wonders |
| `growth.pct` | pct | Hanging Gardens |
| `gpp.flat` | class, amount | wonders |
| `gpp.perDistrict` | amount | Oracle |
| `specialist.yield` | district type, yield, amount | tier-3 buildings |
| `cost.pct` | item class, currency, pct | Military Academy, Oracle (faith patronage) |
| `xp.pct` | domain (land, naval), pct | Barracks, Armory, Lighthouse |
| `charges.flat` | unit type, amount | Pyramids |
| `loyalty.flat` | amount | Monument |
| `tradeRoute.capacity` | amount | Colossus |
| `adjacency.sourceBonus` | district types, source, amount | Machu Picchu |
| `district.capacity` | amount | read from great-people.md |
| `grant` | `freeTech`, `freePolicy`, `unit`, `population`, `treasuryPct`, `promotionLevel`, `prophetPoints`, `eurekas`, `builderCharges` | one-time wonder effects (DIST-860) |
| `special` | handler `doubleNavalUnits` | Venetian Arsenal |

### 3.11 Reason keys

`ERR_DIST_NOT_UNLOCKED`, `ERR_DIST_TYPE_LIMIT`, `ERR_DIST_CAPACITY` (params: used, max, nextAtPop), `ERR_DIST_RANGE`, `ERR_DIST_NOT_OWNED`, `ERR_DIST_OCCUPIED_TILE` (district, site, wonder, City Center or natural wonder), `ERR_DIST_NEAR_OTHER_CITY`, `ERR_DIST_RESOURCE`, `ERR_DIST_FEATURE` (params: ability needed), `ERR_DIST_TERRAIN`, `ERR_DIST_ENCAMPMENT_ADJACENT`, `ERR_DIST_AQUEDUCT_SITE`, `ERR_DIST_ENEMY_UNIT`, `ERR_DIST_BUILDING_REQUIRES`, `ERR_DIST_DISTRICT_INACTIVE`, `ERR_DIST_WONDER_BUILT`, `ERR_DIST_WONDER_PLACEMENT` (params: failed term), `ERR_DIST_NOT_PURCHASABLE`, `ERR_DIST_NOTHING_TO_PILLAGE`, `ERR_DIST_NOT_AT_WAR`, `ERR_DIST_REPAIR_ORDER`, `ERR_DIST_PIN_LIMIT`.

### 3.12 Ruleset fields

Amounts in tenths, as every converted ruleset value (architecture.md 3.7). The JSON schemas of the content work package follow this table.

| Definition (file) | Fields |
|---|---|
| `DistrictDef` (`districts.json`) | `id`; `tech`; `replaces` (unique only) and `civ`; `specialty` (boolean); `baseCost` (600 or 400); `costPct` (100, or 50 for uniques); `maintenance`; `placement` (`domain` land or water, `waterTerrains`, `hillsOnly`, `notAdjacentOwnCenter`, `adjacentOwnCenter`, `freshWater`); `adjacencyYield` (yield or null); `adjacency` (ordered rows of table 3.2: `match`, `value`, `ownTile`, `requiresWonder`); `gpClass` (or null); `specialistYield` (`YieldAmounts`, zero for no slots); `lootYield` (or null); `flags` (`spawnsLand`, `spawnsNaval`, `navalProduction`, `tradeCapacity`, `pillageable`); `effects`; `plan` (table 3.9: `weights` by focus, `minAdjacency`, `synergy` list) |
| `BuildingDef` (`buildings.json`) | `id`; `district`; `tier`; `requires` (building or null); `requiresDistrict` (Sewer: `dist.aqueduct`); `tech` or `belief` (or null); `replaces` and `civ` (unique only); `cost`; `maintenance`; `slots` (0 or 1); `gpp` (0 or 10); `greatWorkSlots`; `aoe` (`range`, `effects`, or null); `effects`; `buildable` (false for the Palace); `pillageable` (false in the City Center) |
| `WonderDef` (`wonders.json`) | `id`; `tech`; `cost`; `placement` (list of table 3.5a terms with parameters); `effects` (ongoing, DIST-850); `onComplete` (`grant` list, DIST-860) |
| `ProjectDef` (`projects.json`, district projects) | `id`; `kind: 'district'`; `district`; `yield`; `yieldPct`; `gpClass`; `baseCost` (500); `repeats: true`; `purchasable: false` |

Adjacency `match` values: `naturalWonder` (with an ID or `any`), `relief:mountain`, `feature:<id>`, `district` (any of the owner's), `district:<type>`, `wonder`, `waterResource`, `strategicResource`, `improvement:<id>`, `ownRiver`, `ownFlat`.

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `DIST_BASE_COST` | 60 | production | 50 to 70 | canonical ruling A2 |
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
| `WONDER_LOSS_REFUND_PCT` | 50 | % of progress | 25 to 75 | Civ VI; world-systems.md 3.7 |
| `WONDER_WARNING_TURNS` | 3 | turns | 2 to 5 | world-systems.md 3.7 |
| `STONEHENGE_FALLBACK_FAITH` | 60 | faith | 30 to 90 | design: the third prophet threshold (canonical ruling B3) |
| `BIG_BEN_TREASURY_PCT` | 50 | % of treasury | 25 to 100 | Civ VI GS |
| `CHOP_PCT_OF_DISTRICT_COST` | 35 | % of `c1` | 25 to 45 | districts.md 3.8 (Civ VI 20 / 54) |
| `PIN_MAX` | 100 | pins per civilization | 50 to 200 | design |
| `PLAN_CLAIMABLE_PCT` | 80 | % | 50 to 100 | districts.md 3.10 |
| `PLAN_LOSS_SCALE_PCT` | 50 | % | 25 to 100 | districts.md 3.10 |
| `PLAN_W_FOOD` | 3 | weight | 2 to 4 | districts.md 3.10 |
| `PLAN_W_PROD` | 2 | weight | 1 to 3 | districts.md 3.10 |
| `PLAN_W_GOLD` | 1 | weight | 0 to 2 | districts.md 3.10 |
| `PLAN_LOSS_RESOURCE` | 6 | score | 3 to 10 | districts.md 3.10 |
| `PLAN_LOSS_HOLY_WOODS` | 4 | score | 2 to 6 | districts.md 3.10 |
| `PLAN_BUILD_BONUS` | 2 | adjacency units | 0 to 4 | districts.md 3.10 |
| `PLAN_NEED_EC_PER_AMENITY` | 3 | score per amenity | 2 to 5 | districts.md 3.10 |
| `PLAN_NEED_ENCAMPMENT` | 4 | score | 2 to 6 | districts.md 3.10 |
| `PLAN_NEED_HARBOR` | 4 | score | 2 to 6 | districts.md 3.10 |
| `PLAN_SETTLE_FACTOR` | 2 | multiplier | 1 to 3 | districts.md 3.10 |

Values owned by other documents and read here: water housing 5/3/2 and overflow rules (cities.md), purchase price 4 gold per production (cities.md, canonical ruling A5), pillage movement cost and heal (units-combat.md), great-person costs (great-people.md), unique district adjacency (civilizations.md), free tiles on wonder completion (cities.md), wonder era score (eras-ages.md).

## 5. Edge cases

- **Discount at the moment of placement only.** A civilization places a Theater Square while it is discounted (cost 55 locked), then completes more Campuses so the type is no longer under-built. The site keeps 55 (DIST-130).
- **Two new sites in one `SetQueue`.** The second item sees the first site in C(T), capacity and the discount test (DIST-280). Placing two types that were both discounted before the command can leave the second undiscounted.
- **City shrinks after placing.** A size-4 city with 2 districts starves to size 3: both stay; it cannot place a third until size 7 (DIST-180).
- **Placing on a hidden strategic resource.** Allowed; when Coal is later revealed under an Industrial Zone, it gives no yield, no supply slot and does not count as an I2 source for neighbours (DIST-250, row I2).
- **Natural-wonder mountain.** A Holy Site next to `nw.mount_kilimanjaro` takes row H1 (+2), not H1 + H2; a Campus next to it takes C2 (+1).
- **Two-tile natural wonder.** A Holy Site adjacent to both tiles of `nw.torres_del_paine` gets +2 twice.
- **Enemy unit standing on a district.** The district is inactive: no yields, no slots (cities.md moves its specialists), its buildings and projects are blocked; it becomes active again the moment the unit leaves.
- **Building queued behind its district.** `[Campus@X, Library]` is valid; if the Campus site is blocked at the production step, the city's production goes to overflow (DIST-310), not to the Library.
- **Wonder requirement lost after placement.** The Campus next to a Great Library site is pillaged or captured: the site continues and can complete (DIST-760).
- **Wonder completed by a Great Engineer mid-turn.** Rival sites are deleted and refunded at once, during that command (DIST-780, DIST-800).
- **Rival completes the wonder in the same production step, earlier in order.** The later city's site is already deleted when its turn in the step comes; its production that round goes to its new `queue[0]` (or to overflow if the queue is empty).
- **Refund into an empty queue.** The refund waits in `city.overflow` and is not reduced by the overflow cap; `QueueEmpty` is emitted as usual.
- **Stonehenge when prophets are gone or the civilization has a religion.** 60 faith (DIST-880); the +2 faith is unaffected.
- **Terracotta Army with embarked units.** Embarked land military units count; civilians, great people and naval units do not.
- **Venetian Arsenal and purchase.** A bought Frigate is not doubled; a trained one is, if a second spawn tile and a strategic slot (for Coal ships) exist.
- **Big Ben with debt.** The treasury cannot be negative (cities.md), so 0 gold gives +0.
- **Hanging Gardens city within 6 of itself.** Its own city gets +2 housing only, not +2 and +1.
- **Tile swap.** A tile holding a district, site or wonder cannot be moved to another city by `SwapTile` (cities.md applies this).

## 6. Interactions

- **content-registry.md (REG):** IDs and initial costs (REG-200), unique replacement (REG-110) and capture reversion.
- **technology.md (TECH):** unlocks (table 3.2); eureka predicates counting districts, buildings and wonders (TECH-430); Great Library eurekas (TECH-450) and Oxford's free tech (TECH-600), triggered here.
- **cities.md (CITY):** the production step, overflow and its cap (this document adds the uncapped wonder refund, DIST-800, and the blocked-item rule, DIST-310); purchase of buildings and repairs (DIST-500, DIST-670); water housing base and housing and amenity thresholds; specialist assignment; tile workability, free tiles on wonder completion and the `SwapTile` refusal for district and wonder tiles; Angkor Wat's population grant; raze.
- **tiles-improvements.md (TILE):** removals on site creation (DIST-270); chop and harvest actions using DIST-900's amount; improvement pillage and repair.
- **units-combat.md (UNIT):** Encampment combat and `DistrictCaptured`; pillage eligibility, movement cost and heal; city strength per specialty district; per-unit experience bonuses (DIST-520); spawn tiles and naval production; promotion levels for the Terracotta Army; walls.
- **religion.md (REL):** Holy Site religion effects, Shrine and Temple permissions, worship buildings (DIST-530), faith purchases, Stonehenge's prophet (DIST-880).
- **great-people.md (GP):** points from districts, buildings, wonders and projects; Oracle's patronage discount; production granted to wonders (DIST-780); `district.capacity`; prophet points turned into faith.
- **culture-policies.md (POL):** Great Work slots and yields; free policies; policy effects on districts and wonders (`cost.pct`, `production.pct`, `adjacency.flat`); Utopia's Theater Square.
- **trade.md (TRADE), city-states.md (CS):** trade-capacity cities and destination yields per district; the Colossus Trader and capacity; envoy bonuses per matching district, district quests, Industrial city-state production toward districts and wonders, Jerusalem's faith purchases.
- **eras-ages.md (ERA):** civilization and world era (DIST-100, DIST-020); wonder and adjacency moments; Monumentality; Free Inquiry reads Commercial Hub and Harbor adjacency.
- **civilizations.md (CIV):** the unique districts and the Madrasa; Rome's free Monuments. **loyalty.md (LOY):** Monument loyalty; Free City builds.
- **victory-flow.md (VIC):** difficulty multipliers and the wonder exemption (DIST-820); space components need an Industrial Zone with a Factory.
- **map.md (MAP), world.md (WORLD):** river edges, natural-wonder tiles (Great Barrier Reef for row C1), barbarian pillage. **diplomacy.md (DIP):** war state for pillage and blocking; pillage grievances.
- **ai.md (AI), ui-ux.md (UI):** sections 8 and 7.
- **architecture.md (ARCH):** `DistrictsSlice.byTile` (this document adds `pins`, DIST-940), `WondersSlice` (`built`, `sites`); commands `SetQueue`, `PurchaseItem` (buildings and repairs), `Pillage` and the new `SetPin`; events `DistrictPlaced`, `DistrictCompleted`, `BuildingCompleted`, `DistrictRepaired`, `Pillaged`, `ProjectCompleted`, `WonderPlaced`, `WonderCompleted`, `WonderLost`, `WonderRaceWarning`, `TileChanged`, `RoadBuilt`, `EffectGranted`; round steps 2, 4 and 6; systems `districts` (order 90) and `wonders` (order 100). The contract work package for this document adds `pins`, `SetPin`, repairs in `PurchaseItem`, and the host call for "Suggest layout" (DIST-960).

## 7. Player-facing information

- **District placement lens** (opens when a district or wonder is chosen in the production list; ui-ux.md): every tile within radius 3 is marked valid or invalid; invalid tiles show the reason key's text on hover. Valid tiles show the adjacency value (one decimal when fractional) and an icon of the yield type. Hover lists each matched row ("Mountain x2: +2", "District x3: +1.5", "Machu Picchu: Mountain x1: +1", "Free Thought: +1"), the removals the placement causes (feature, bonus resource with "Harvest first" button, improvement), and the change it causes to each adjacent own district or pin (`adjacencyDelta`, for example "Campus 2.5 -> 3"). Placement asks for confirmation: "Districts are permanent."
- **Cost `Breakdown`** (production list and lens): "Base (Medieval era): 130", "Under-built type: -50" (when discounted, the difference between steps), "Unique district: -x", "Policy name: ±x", total. The production list marks discounted types with a tag and shows "Cost locked at placement" on sites.
- **District capacity** in the city panel: "Districts 2 / 3" and "Next district slot at population 7" (`districtCapacity`).
- **District tooltip** (map and city screen): type, adjacency `Breakdown`, buildings with active or pillaged state, specialists and slots, great-person points, maintenance, repair cost when pillaged, "Inactive: enemy unit" when occupied.
- **City yield `Breakdown`s** (cities.md composes them): one part per district adjacency ("Campus adjacency +3.5"), per building ("Library +2"), per AoE source ("Factory in Lyon +3"), per specialist group ("Campus specialists 2 x 3"), per wonder ("Great Library +2"), per active project ("Research Grants: 25% of production +6.2").
- **Pins:** a pin mode places, moves and removes district and wonder pins; pins show their projected adjacency with `assumed = pins`. "Suggest layout" on the city screen shows ghost pins with "Accept all" and "Dismiss" (DIST-960).
- **Wonder screen:** all 18 wonders with era, cost, placement rule, effect, and state: locked (tech), available, "in progress here" (progress and turns), "in progress by n met civilizations" (count only), built (by a met civilization's name, or "an unknown civilization", plus turn).
- **Notifications** (ui-ux.md priorities): wonder completed anywhere (info; alert if you had a site); `WonderLost` with refund (alert); `WonderRaceWarning` "Rival will complete Pyramids in 2 turns" (alert, once per round, grouped); district completed and building completed (info); district pillaged (alert for the owner); repair finished (info).
- **Repair:** pillaged districts and buildings are badged on the map; the city panel has "Repair all", which inserts every repair of the city at the front of the queue, district first, then buildings in build order.
- **Pillage preview:** the unit action button shows the target and the loot ("Pillage University: +20 science").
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

1. **Cost by era with discount.** Given civilization A in the Classical era (e = 1) knows Writing, Astrology, Bronze Working and Drama and Poetry (A = 4 specialty types), owns 2 complete Campuses, 1 complete Holy Site and 1 complete Encampment (B = 4) and no Theater Square, when `districtCost` is read for a Theater Square, then it is discounted (`0 x 4 < 4`) and costs `round5T10(pctOf(950, 60)) = 550` tenths (55); for a Holy Site (`1 x 4 < 4` is false) it costs 950 tenths (95).
2. **Unique district.** Given Korea in the Classical era with the counts of test 1 (its 2 Campus-type districts are Seowons in two other cities, so C(Campus) = 2), when the cost of a Seowon is read for a third city, then it is not discounted and costs `round5T10(pctOf(950, 50)) = 500` tenths (50). In a variant where Korea's 4 complete specialty districts are 2 Holy Sites and 2 Encampments (C(Campus) = 0), the Seowon is discounted and costs `round5T10(pctOf(550, 50)) = 300` tenths (30).
3. **Capacity.** Given a population-6 city with a complete Campus and a Holy Site site with 0 progress, when it tries to place a Theater Square, then `SetQueue` is refused with `ERR_DIST_CAPACITY {used: 2, max: 2, nextAtPop: 7}`; placing an Aqueduct on a valid tile in the same city succeeds; at population 7 the Theater Square succeeds.
4. **Campus adjacency.** Given a Campus at X with NW Mountain, NE Mountain, W Rainforest, E the City Center, SW a Holy Site site, SE grassland, when its adjacency is read, then it is `10 + 10 + 5 + 5 + 5 = 35` tenths (3.5 science) with three `Breakdown` lines (Mountain x2 +2, Rainforest +0.5, District x2 +1).
5. **First match per tile.** Given a Holy Site at X with NW `nw.mount_kilimanjaro`, NE Mountain, W Woods, E, SW, SE plains, when its adjacency is read, then it is `20 + 10 + 5 = 35` tenths: Kilimanjaro counts once, as a natural wonder (H1).
6. **Industrial Zone adjacency.** Given an Industrial Zone at X with NW an Aqueduct, NE Iron with a Mine (Iron visible), W a Quarry on Stone, E a Mine on hills, SW a Lumber Mill, SE the City Center, when its adjacency is read, then it is `20 + 10 + 10 + 5 + 5 + 5 = 55` tenths (5.5 production).
7. **Placement rules.** Given city Y whose City Center is at C, when Y places an Encampment adjacent to C, then it is refused with `ERR_DIST_ENCAMPMENT_ADJACENT`; when Y places an Aqueduct adjacent to C on a tile with no river edge and no lake, oasis or mountain neighbour, then it is refused with `ERR_DIST_AQUEDUCT_SITE`; when Y places a Campus on Woods without `abl.remove_woods`, it is refused with `ERR_DIST_FEATURE`.
8. **Site creation.** Given a valid Campus tile with Woods that the city works, a known `abl.remove_woods`, the Ancient era and no discount, when `SetQueue [{district, campus, tile}]` is applied, then the Woods are removed with no yield, the tile has a road, `DistrictPlaced {cost: 600}` is emitted and the city's worked tiles no longer include the tile; when the item is then removed from the queue, the site remains with its progress.
9. **Factory area of effect.** Given civilization A's cities P, Q and R, P's Industrial Zone with a Factory at distance 4 from Q's City Center and 7 from R's, and Q's own Industrial Zone with a Factory, when yields are computed, then P and Q each have exactly one "+3 production" Factory part and R has none.
10. **Wonder race and refund.** Given the human (civ 0) has a Pyramids site with progress 1,600 tenths and 150 production per turn toward it, and civ 1 has a Pyramids site with progress 1,200 tenths as `queue[0]` followed by a Library, when the production step runs, then civ 0 completes the Pyramids (1,750 >= 1,700, overflow 50), civ 1's site is deleted, civ 1's city gets `overflow += 600`, `WonderLost {to: 0, refund: 600}` is emitted, and civ 1's production that round goes to the Library.
11. **Race warning.** Given human H has a Colossus site and has met civ 2, whose Colossus site has progress 2,200 of 2,600 tenths and 150 tenths of production per round as `queue[0]`, when the production step ends, then `WonderRaceWarning {civ: H, wonder: won.colossus, rival: 2, turnsLeft: 3}` is emitted (`ceil(400 / 150) = 3`); with 100 tenths per round it is not (4 turns).
12. **Pillage order and loot.** Given a Medieval-era (e = 2) Knight at war standing on a Campus with Library and University, when it pillages three times (with movement each time), then the University (+20 science to its civilization's bank), the Library (+20) and the district (+40) are pillaged in that order, and a fourth `Pillage` is refused with `ERR_DIST_NOTHING_TO_PILLAGE`. On a Commercial Hub with a Market the loot is 40 gold, then 80 gold.
13. **Repair.** Given a pillaged Campus whose locked cost is 950 tenths, with a pillaged Library and University, when the owner queues repairs, then the district repair costs 250 tenths, the University 500 and the Library 200; queuing the Library repair before the district repair is refused with `ERR_DIST_REPAIR_ORDER`; buying the district repair costs `4 x 25 = 100` gold.
14. **District project.** Given a Classical-era city with an active Campus, production 24 toward the project and only `proj.campus_research_grants` in its queue, when 4 rounds pass, then each round its science `Breakdown` has "Research Grants +6", the project completes in round 4 (96 >= 80), the civilization gains 8 Great Scientist points, the project restarts with progress 0 and the 16 excess goes to overflow.
15. **Stonehenge fallback.** Given civilization A has founded a religion, when A completes Stonehenge, then A gains 60 faith and no Great Prophet points, and the city has +2 faith.
16. **Terracotta Army.** Given units-combat.md's level thresholds 10 / 30 / 60 / 100 XP and A owns a Warrior with 5 XP, a Swordsman with 35 XP, a Knight with 120 XP (top level) and an embarked Archer with 0 XP, when A completes the Terracotta Army, then the Warrior has 10 XP, the Swordsman 60, the Knight 120 and the Archer 10.
17. **Machu Picchu.** Given A's Commercial Hub at X with a river edge, NW and NE Mountains and no other sources, when A has not built Machu Picchu its adjacency is 20 tenths; after A completes Machu Picchu it is 40.
18. **Capture of a unique district.** Given Korea's city with a Seowon (locked cost 300) and a Library, when Rome captures it, then the district type is `dist.campus`, its cost is 300, its Library remains, and its adjacency uses rows C1 to C4.
19. **Big Ben.** Given A has 3,400 tenths of gold, when A completes Big Ben, then A has 5,100 tenths.
20. **Chop cap.** Given a Renaissance-era civilization (e = 3), when its Builder chops Woods, then the chop amount is `round5T10(pctOf(1700, 35)) = 600` tenths; a city with Brussels' wonder bonus receives exactly 600 tenths toward its wonder.

## 10. Out of scope

- **Districts the decisions or research cut:** Neighborhood, Government Plaza, Diplomatic Quarter, Water Park, Preserve, Dam, Canal, Aerodrome, Spaceport (canonical ruling A13; space components need an Industrial Zone with a Factory).
- **Buildings cut:** Stable, Water Mill, Archaeological Museum, Observatory, Public School, Bath, Food Market and every other franchise building not in table 3.4; any power or electricity network (the Power Plant is a flat AoE building).
- **Civ VI rules not adopted:** district cost by tech and civic progress (replaced by the era step); discount re-evaluated only on tech completion (ours is live); per-category flooring of minor adjacency (ours is never floored); buying districts through governors; appeal; tourism and Great Work theming; Great Work types (writing, art, music: merged); wonder Great Work slots; archaeology; district-specific policy cards; Dam and Canal adjacency to the Industrial Zone; strategic-resource stockpiles in Encampment buildings.
- **Wonders** other than the 18 (Great Wall and Statue of Zeus dropped; districts.md 3.9).
- **Victory projects** (`proj.launch_*`, `proj.utopia`): victory-flow.md and culture-policies.md.
- **Holy Site religion rules, housing and amenity thresholds:** religion.md and cities.md.
- **District projects for the Encampment, Industrial Zone and Entertainment Complex** (their output would be production or amenities; content-registry.md 11).
- **A walls repair item** (walls regenerate, units-combat.md).

## 11. Derivation

- **District cost.** Canonical ruling A2: `60 x (1 + 0.6 x eraIndex)` with Civ VI's 40% discount, locked at placement. The economy check (`_check-economy-pacing.md`, canonical values) set 60 because 35 gave a 3.9-turn first district; at 60 the first district takes 6.7 turns in the capital and 11.1 in a typical city (target 6 to 8 and 9 to 12, ruling A17). The era step and its 4x ceiling answer the cost-creep complaints (districts.md 2). Each step of DIST-120 rounds to 5, so every cost is a multiple of 5 and the `Breakdown` shows each step as a difference. Aqueduct 40 keeps Civ VI's 36/54 ratio; uniques at half are Civ VI's.
- **Discount.** Civ VI's exact test (districts.md 1.1, verified), evaluated live instead of only on tech completion, so the production list never shows a stale price (districts.md 3.3).
- **Capacity, placement and tile rules.** Civ VI unchanged (districts.md 1.1, 3.3): `1 + floor((pop - 1) / 3)`, radius 3 (ruling A9), forbidden tiles, Encampment and Aqueduct rules. Sites are permanent as in Civ VI, so locking a low cost early is limited by capacity; the lock itself is ruling A2.
- **Adjacency.** Civ VI Gathering Storm values (districts.md 1.2 and 3.2, verified on the wiki), with Dam and Canal removed. Two simplifications for readability: each neighbour matches one row (a natural-wonder mountain is not double-counted; an Aqueduct gives an Industrial Zone +2, not +2.5), and the sum is never floored (canonical ruling D3 shows adjacency with one decimal; hidden flooring confused players). Only the owner's districts count (districts.md 3.2). Unique adjacency is civilizations.md's (policies-civs.md 3.6, Civ VI exact); Acropolis's "+1 per district, +1 next to the City Center" becomes City Center +2 under the one-row rule.
- **Buildings.** Costs from the economy check's canonical list (0.8 x Civ VI, ruling A1); effects and maintenance from districts.md 3.4 (Civ VI, with BBG's buffs for Barracks, Armory, Military Academy and Amphitheater, the districts players rated weakest). Great-person points and slots per building are Civ VI's (civ6-extras.md 4; the economy check's simulation used district +1 and building +1). Great-work slots 2 / 3 / 1 are Civ VI's Amphitheater, Art Museum and Broadcast Center counts with the three artist classes merged (civ6-extras.md 4). The Sewer needs an Aqueduct as in Civ VI. Tier-3 specialist bonuses follow the June 2019 Civ VI rule (districts.md 3.4). AoE range 6 with no stacking is Civ VI's.
- **Wonders.** The 18 of districts.md 3.9 at ruling A3 costs; the economy check's simulation gives 15.2 to 21.9 turns in the capital at unlock in every era (target 15 to 22). Effects are Civ VI's as summarised in districts.md 3.9, plus the Civ VI great-person points of the Great Library (+1), Colossus (+1), Terracotta Army (+2) and Venetian Arsenal (+2), and the Oracle's patronage discount (civ6-extras.md, great-people franchise table); Alhambra keeps districts.md's +1 Great General point. Oxford gives 1 free tech instead of 2 (one tech is 2.5% of the tree). Stonehenge grants exactly the points the next prophet needs, so it works through great-people.md's one recruiting path; the fallback (60, the top prophet threshold) replaces Civ VI's "cannot be built" rule, which would be a hidden mid-build failure. Race rules: 50% refund (Civ VI, world-systems.md 3.7), a warning at 3 turns (world-systems.md 3.7, Civ VII visibility), human first in same-round ties, no AI difficulty bonus toward wonders (world-systems.md 3.3, `_check-completeness.md` G5). Placement requirements are checked once, at placement, as in Civ VI. Wonder sites in captured cities are lost, as in Civ VI.
- **District projects.** districts.md 3.4's optional projects (25% of production to the yield, Civ VI 15 to 30%), which content-registry.md kept; the economy simulation used one as its production sink. The great-person reward (10% of the project cost: 5 to 20 points) is ours: a city running projects full time earns 1 to 2.5 extra points per turn, about one to two buildings' worth, so a project is a sink, not a strategy. Automatic repeat answers "re-picking city projects" (player-feedback.md 2.1).
- **Pillage and repair.** Target order and the Encampment exception are Civ VI's (districts.md 1.3, combat.md 3.7). Loot uses combat.md 3.4's era formula (`20 + 10 x era`, district double for gold) in the yield type of districts.md 3.5, halved for buildings so that a fully built Medieval Campus yields 80 science (about 0.44 of a Medieval tech), not a whole tech. Repair at 25% of the locked cost and buyable with gold answers CFC 647670 (districts.md 3.5).
- **Chopping cap.** districts.md 3.8: Civ VI ties a chop to about 37% of a district's cost (20 / 54); ours is 35% of the era cost, so it stops rising with the district cost at 85 in the Modern era instead of Civ VI's tenfold growth, and no modifier applies ("chop everything", CFC 633528; Firaxis's own Magnus and overflow fixes).
- **Planning data.** districts.md 3.10, the forum-proposed "plan at founding" fix (CFC 648444), split so that this document owns the numbers and ai.md the algorithm. Pins and "Suggest layout" follow the Detailed Map Tacks and Mega Auto Pins mods that players install (districts.md 3.11).

## 12. Tuning notes

- **Watch:** first district turn and turns to build (capital and typical city) against ruling A17; districts per city at T100, T150 and T200 (the simulation's balanced civ: 8, 23 and 31 districts in 7 cities); share of placed districts with adjacency below 1 for the AI (target under 20%); wonder build turns at unlock (15 to 22) and how many wonders the human and each AI profile complete; wonders lost per game and the refund total; district-project share of production per profile; pillage loot per war; repair turns after a war.
- **Move first:** `DIST_BASE_COST` for district timing; wonder costs one by one in the data table (ruling A3 is the formula; the JSON is authoritative after the content package, ruling D4); `DISTRICT_PROJECT_GPP_PCT` if any profile's great-person count changes by more than one per era because of projects; `PILLAGE_BUILDING_PCT` if loot exceeds 20% of a warring civilization's science in any era.
- **Known shift from the economy check's model:** its simulation floored each district's +0.5 neighbour bonus and gave no great-person points for projects (its project never completed). Unfloored adjacency adds at most 0.5 per district; if the science-focused AI finishes the tree before T150, floor the adjacency value per district (one-line change in DIST-350) before touching tech costs.
- **Do not move:** the district, building and wonder lists and their tech homes during tuning (REG-300); the 40% discount and the population step are recognisable Civ VI rules that players rely on.
