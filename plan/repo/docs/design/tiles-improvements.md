# Tiles, resources, improvements, builders and roads (TILE)

What a hex is made of and what it yields; how much it costs to cross; which resources exist and what they do; every improvement; the Builder and its actions (build, remove a feature, harvest, road, repair); roads and their era tiers; pillaging and repairing improvements; the Fort. Content IDs are defined in `content-registry.md` (REG). Districts and adjacency are in `districts-buildings-wonders.md` (DIST), trader road-laying in `trade.md` (TRADE), the combat rule for terrain defence (the values are data here, tables 3.1 and 3.2), stacking, zone of control, embarkation and strategic supply slots in `units-combat.md` (UNIT).

## 1. Purpose and player experience

Tiles are the ground every other system stands on: city yields, district adjacency, wonder sites, unit movement and war all read them. The player should be able to look at a tile and know what it gives, what it could give and what it costs to cross, and should spend Builder charges on decisions, not chores.

The design answers these complaints from the research:

- **Opaque numbers.** Every tile yield, movement cost, chop and harvest amount is a `Breakdown` shown before the action (canonical ruling D3). An improvement that cannot be built says why. No action removes a feature silently: Civ VI deletes woods without yield when a mine is built over them, which players learn the hard way, so here the improvement is refused until the feature is removed with its yield (TILE-520).
- **Builder micromanagement.** Builders keep Civ VI's charges, which 64.5% of a CivFanatics poll preferred over permanent workers, with instant actions and no work-in-progress state ("tedious managing 40+ cities just to build farm clusters" was aimed at permanent workers). Optional automation builds and repairs but never chops or harvests, because those choices decide where production goes (ruling B12).
- **Chop escalation and "chop everything".** Chop and harvest yields rise by era in six steps and stop at 4.25 times the Ancient value, instead of Civ VI's roughly tenfold creep (`districts.md` 3.8: "stop escalating" versus "just chop everything a city will ever build").
- **Roads only from traders.** Builders get a whole-turn road action from The Wheel, so a road between two own cities no longer needs "a crappy trade route just to make a road" (`trade-citystates-wonders.md` 2). Roads need no upkeep and are never pillaged, so there is no road repair chore.
- **Hill starts and production.** Hills and woods are additive (+1 production), as in Civ VI (canonical ruling A8). With Civ V's overrides, late wonders took 26 to 47 turns and victories slipped 20 to 30 turns in the economy simulation.
- **Pillage with little downside.** Loot is a modest, visible gold amount per improvement, and repair costs the defender one Builder turn and no charge.

## 2. Rules

### 2.1 Tiles, terrain, features and rivers

- **TILE-010** Every tile has exactly one terrain (`Tile.terrain`, architecture.md 3.6): a base land terrain (`ter.grassland`, `ter.plains`, `ter.desert`, `ter.tundra`, `ter.snow`) or a water terrain (`ter.coast`, `ter.ocean`, `ter.lake`). A land tile also has a relief (`Tile.relief`): `flat`, `hills` (the content item `ter.hills`) or `mountain` (`ter.mountain`). Water tiles always have relief `flat`.
- **TILE-020** A tile has at most one feature (`Tile.feature`). A feature may exist only on the terrain, relief and feature combinations of table 3.2 ("Valid on"); map.md generates only those, and the content check of section 9 test 1 enforces it on every generated map.
- **TILE-030** Rivers lie on tile edges (`Tile.rivers`, a 6-bit mask, bit d = river on the edge toward direction d, mirrored on the neighbour). `riverBetween(a, b)` is true when tiles a and b are adjacent and the edge between them carries a river. `hasRiver(t)` is true when any of the six edges of t carries a river. Rivers are placed by map.md.
- **TILE-040** These tiles are impassable to every unit: relief `mountain`, feature `feat.ice`, and every tile of a natural wonder that world.md marks impassable (`nw.mount_kilimanjaro`, `nw.torres_del_paine`, `nw.matterhorn`, `nw.cerro_de_potosi`, `nw.uluru`). Which units may enter water, foreign territory or tiles holding other units is units-combat.md's.
- **TILE-050** A tile is **workable** (may be worked by a city's citizen, cities.md) when it is a land tile with relief `flat` or `hills` and no impassable natural wonder, or a water tile without `feat.ice`; and it holds no City Center, district or wonder (districts-buildings-wonders.md). Mountains and ice are never workable.
- **TILE-060** Natural wonder tiles never hold an improvement, a road or a district. Their own yields and the effects they give to adjacent tiles are world.md's; this document applies them through effects (TILE-200).

### 2.2 Fresh water and coast

- **TILE-100** A land tile has **fresh water** when at least one of these holds: `hasRiver(t)`; a neighbour is a `ter.lake` tile (this includes `nw.crater_lake`); a neighbour has `feat.oasis`. Nothing else gives fresh water: mountains, coast and ocean do not. Selector: `hasFreshWater(state, tile)`.
- **TILE-110** A land tile is **coastal** when at least one neighbour is a `ter.coast` or `ter.ocean` tile. A lake neighbour does not make a tile coastal (it gives fresh water instead). Selector: `isCoastal(state, tile)`. This is the predicate used by the Sailing eureka (TECH table 3.5, `found_coastal_city`), coastal housing (cities.md) and coastal unit production (units-combat.md).
- **TILE-120** **Shallow water** is `ter.coast` or `ter.lake`. Every water tile adjacent to a land tile is shallow water (map.md, coast = water next to land); `ter.ocean` is never adjacent to land. A lake is a water body of at most 9 tiles (map.md); its tiles are `ter.lake`.
- **TILE-130** Fresh water, rivers and coast give no tile yield (TILE-260). They are read by housing (cities.md), Aqueduct and Harbor placement and Commercial Hub adjacency (districts-buildings-wonders.md), wonder placement (districts-buildings-wonders.md) and movement (TILE-300).
- **TILE-140** The predicates of TILE-030, TILE-100 and TILE-110 are selectors of `rules/map` (architecture Table 3.1b: rivers and adjacency helpers), so that every later system can import them: `riverBetween(state, a, b)`, `hasRiver(state, tile)`, `hasFreshWater(state, tile)`, `isCoastal(state, tile)`, `isShallowWater(state, tile)`, `isPassable(state, tile)`, `isWorkable(state, tile)`.

### 2.3 Tile yields

- **TILE-200** The yield of a tile, for an evaluating civilization `civ`, is a `Breakdown` per yield type (food, production, gold, science, culture, faith) built in this order (architecture ARCH-470): base parts (1) terrain (table 3.1), (2) relief `hills` (+1 production), (3) feature (table 3.2), (4) resource, when visible to `civ` (TILE-410), (5) improvement, when present and not pillaged (table 3.5), (6) one part per improvement upgrade `civ` knows (table 3.6); then flat additions from every active effect collected for the target `{kind: 'tile', tile, civ}` (ARCH-460; for example natural wonders, pantheons, civilization abilities, city-state bonuses and buildings that change tile yields), in ARCH-470 source order; then a `clamp` part that raises any negative total to 0. No percentage modifier applies at tile level; city-level percentages are cities.md's.
- **TILE-210** The terrain parts are those of table 3.1. Relief `mountain` gives no yield. Features add to the terrain; they never replace it (canonical ruling A8). Table 3.3 lists the resulting yield of every legal land combination.
- **TILE-220** City yields use `civ = Tile.owner`. Tooltips, previews and the AI's view of a tile that viewer V does not own (an unowned tile included) use `tileYield(state, ctx, tile, V)`: resource visibility (TILE-410) and improvement upgrades (table 3.6) as V knows them, so a resource hidden from V never shows. Only a tile a city works contributes to that city (cities.md).
- **TILE-230** An improvement adds its yield only while `Tile.pillaged` is false. Its upgrades (table 3.6) apply only while the improvement adds its yield and only when `civ` knows the upgrade's tech (TECH-520). An effect whose condition names an improvement (for example `bel.stone_circles`, Quarries +2 faith; `bel.god_of_the_sea`, Fishing Boats +1 production; `won.ruhr_valley`, +1 production per Mine and Quarry; `civ.korea`, Mines +science and Farms +food per adjacent Seowon, CIV-300) treats a pillaged improvement as absent. The condition kind is `tile.improvement {improvement}` and is true only for an improvement that is present and not pillaged.
- **TILE-240** The resource part is added whether or not the tile is improved and whether or not the improvement is pillaged (a Wheat tile gives +1 food unimproved).
- **TILE-250** Yields are computed when read (a derived cache is allowed, ARCH-290). A change to a tile (feature removed, improvement built, pillaged or repaired, tech learned) affects city yields from the next yield computation; the round's yields are fixed in round step 2 (ARCH-570).
- **TILE-260** Rivers, fresh water, coast and roads add no yield.
- **TILE-270** A tile holding a City Center, district or wonder yields what cities.md (City Center) or districts-buildings-wonders.md says. cities.md computes the City Center tile's yield from this document's breakdown of the tile.
- **TILE-280** `rules/tiles` exports these selectors (re-exported through `rules/api`, ARCH-490), used by cities, districts, units, diplomacy, the UI and the AI alike: `tileYield(state, ctx, tile, civ)` (one `Breakdown` per yield type, TILE-200); `canBuild(state, ctx, unit, action, improvement)` (the `Validation` of table 3.11 for any build action); `chopAmount(state, ctx, civ, tile)` (the `YieldAmounts` an action would give on the tile now, for `civ`'s era: the `HarvestResource` yield of TILE-760 if the tile has a bonus resource, else the `RemoveFeature` yield of TILE-720 if it has `feat.woods`, `feat.rainforest` or `feat.marsh`, else zero `YieldAmounts`; computed whether or not the action is currently valid); `chopBase(ctx, eraIndex)` (TILE-710); `resourcesOf(state, ctx, civ)` (TILE-440); `availableCopies(state, ctx, civ)` (TILE-450); `isSource(state, ctx, tile, civ)` (TILE-430). It also exports these functions, through which later systems change tile and unit state that they may not write themselves (ARCH-450 (a)): `addRoad` (TILE-820), `clearTileForSite` (TILE-780), `removeImprovement` (TILE-570), `placeImprovement` (TILE-565), `repairImprovementAt` (TILE-945), `initialCharges` (TILE-610) and `pillageImprovement` (TILE-900).

### 2.4 Movement costs

All costs are in movement points (MP); the code stores quarter points (`Q4`, 1 MP = 4, ARCH-210).

- **TILE-300** The off-road cost for a land unit to move from land tile `a` to adjacent land tile `b` is `MOVE_COST_BASE` + `MOVE_COST_HILLS` if `b` has relief `hills` + `MOVE_COST_FEATURE` if `b` has `feat.woods`, `feat.rainforest` or `feat.marsh` + `MOVE_COST_RIVER` if `riverBetween(a, b)`. `feat.floodplains` and `feat.oasis` add nothing. Table 3.3 gives the off-road cost of every legal combination without a river: 1, 2 or 3.
- **TILE-310** Entering a water tile from a water tile costs `MOVE_COST_WATER` for naval units and embarked units. The cost of embarking (land to water) and disembarking (water to land), the Ocean restriction and embarked movement allowances are units-combat.md's. `MOVE_COST_RIVER` applies only between two land tiles.
- **TILE-320** The **road cost** applies when both `a` and `b` have a road (`Tile.road`). It is the cost of the moving unit's civilization's road tier (TILE-330): `ROAD_COST_TIER1`, `ROAD_COST_TIER2`, `ROAD_COST_TIER3` or `ROAD_COST_TIER4` (table 3.8), plus `MOVE_COST_RIVER` if `riverBetween(a, b)` and the tier has no bridges (tier 1 only). The road cost ignores relief and features.
- **TILE-330** The road tier of a major civilization is set by its era (eras-ages.md): tier 1 in the Ancient era, tier 2 from `ROAD_TIER2_ERA`, tier 3 from `ROAD_TIER3_ERA`, tier 4 from `ROAD_TIER4_ERA` (table 3.8). City-states, Free Cities (`faction.free_city`) and barbarians (`faction.barbarian`) use the world era (eras-ages.md). A tile stores only whether it has a road; there are no per-tile tiers, and every civilization uses every road, its own, a rival's or an enemy's, at its own tier.
- **TILE-340** The cost of the step is `min(off-road cost, road cost)` when the road cost applies, else the off-road cost.
- **TILE-350** The effect kind `moves.ignoreTerrain {what}` (scope `units` or `unitsInRange`), where `what` is one of `hills`, `woods`, `rainforest`, `marsh`, `river`, sets to 0, for the units it applies to: with `hills`, the hills term of TILE-300; with `woods`, `rainforest` or `marsh`, the feature term of TILE-300 when `b` has that feature; with `river`, the river term of TILE-300 and also the river term of the tier-1 road cost of TILE-320. Its users are exactly: `promo.alpine` `{what: hills}`; `promo.ranger` `{what: woods}` and `{what: rainforest}`; Alpine Training (WORLD-650, source `nw.matterhorn`) `{what: hills}`. This effect kind is the only mechanism that lowers a land step's terrain cost; units-combat.md uses no capability flag for it. Embarkation, zone of control, the "a unit with full movement may always move one tile" rule, the order in which MP are paid and pathfinding are units-combat.md's, using the step cost defined here.
- **TILE-360** The movement cost of a step is shown as a `Breakdown` in unit `Q4` (section 7). The path preview sums them.
- **TILE-370** `rules/movement` implements TILE-300 to TILE-350 as the selector `stepCost(state, ctx, unit, from, to)`, returning the step's `Breakdown` in `Q4`, or `null` when `to` is impassable under TILE-040. It is the land step cost for every unit and system (units-combat.md's movement, pathfinding and AI). The off-road breakdown has the parts base, hills, feature and river, each present when its TILE-300 condition holds; a term that TILE-350 sets to 0 is a part of value 0 labelled with the effect's source. The road breakdown has one base part labelled with the road tier, plus the river part for tier 1 (0 and labelled with its source under `{what: river}`). The step uses the road breakdown when the road cost applies and its total is at most the off-road total; otherwise the off-road breakdown (TILE-340).

### 2.5 Resources

- **TILE-400** Every resource is bonus, luxury or strategic (table 3.4). `res.cinnamon` and `res.cloves` are luxuries that are never placed on the map (city-states.md: supplied to the suzerain of `cs.zanzibar`).
- **TILE-410** Bonus and luxury resources are visible to every civilization from turn 1. A strategic resource is visible to a civilization only once it knows the reveal tech in table 3.4 (TECH-510). For a civilization that cannot see a tile's strategic resource, the tile behaves in every rule of this document as if it had no resource: no resource yield (TILE-200), no source (TILE-430), and any improvement valid on the tile without a resource may be built (REG section 5).
- **TILE-420** Map generation (map.md) places a resource only on a tile that matches its "Placed on" entry in table 3.4: the tile's feature is in the resource's feature list, or the tile has no feature and its terrain and relief are in the resource's terrain list. Table 3.4 is the only source of these lists: map.md table 3.7 holds no tile list of its own and refers to this column (MAP-710), so the two documents cannot drift. These lists bind map generation only: a resource stays on its tile when the tile changes later (a feature removed, a district built next to it) until it is harvested (TILE-760) or a district or wonder removes it (districts-buildings-wonders.md).
- **TILE-430** A tile is a **source** of resource R for civilization C when `Tile.owner` is C, the tile has resource R, R is visible to C (TILE-410), and one of these holds:
  1. the tile holds the City Center of one of C's cities: no improvement is needed (CITY-080);
  2. the tile holds no district or wonder, placed or complete, and has the improvement that table 3.4 lists for R (for `res.oil`: `imp.oil_well` on land, `imp.offshore_platform` on water) with `Tile.pillaged` false.

  The tile need not be worked and may lie in ring 4 (canonical ruling A9: claimed but not workable). A tile holding any district other than a City Center (specialty districts, the Harbor and the Aqueduct included) or a wonder, placed or complete, is never a source.
- **TILE-440** The selector `resourcesOf(state, ctx, civ)` (architecture Table 3.1b, `rules/tiles`) returns, for every resource, the number of the civilization's own sources. It is recomputed when read.
- **TILE-450** The **available copies** of resource R for civilization C are returned by the selector `availableCopies(state, ctx, civ)` (TILE-280): for every resource R, `max(0, resourcesOf(C)[R] + k)`, where `k` is the sum of the `count` parameters of the active `resource.copy {resource: R, count}` effects for C (ARCH-460). City-state suzerainty and `cs.zanzibar` supply positive counts (CS-530); a running resource deal (DIP-680) supplies, from diplomacy.md's effect provider, `+1` to the receiver and `-1` to the giver for each traded copy that delivers; a copy that misses (the giver has fewer own sources of R than running deals giving R, for example after its source is pillaged or captured) counts for neither side, so the receiver loses that copy until the giver has the source again or the deal ends (DIP-680 counts the missed turns). With that delivery rule the sum is never negative; the clamp is a safeguard against a provider error. cities.md (CITY-450) and units-combat.md (UNIT-920) read available copies through this selector; deal validity reads own sources (`resourcesOf`, DIP-640).
- **TILE-460** **Luxury amenities** are cities.md's (CITY-450, with its constants `LUXURY_AMENITY` and `LUXURY_CITIES`); this document supplies only the available copies (TILE-450).
- **TILE-470** **Strategic resources.** Each available copy of a strategic resource is one source for the supply slots of units-combat.md (canonical ruling B10). This document owns only what counts as a source.
- **TILE-480** Bonus resources give no amenity and no supply. They may be harvested (TILE-750).

### 2.6 Improvements

- **TILE-500** A tile holds at most one improvement (`Tile.improvement`). The improvements are those of table 3.5. `imp.road` is not an improvement in this sense: it is the tile flag `Tile.road` (section 2.9). `imp.barbarian_camp` and `imp.tribal_village` are map objects owned by world.md and are never built. `Tile.pillaged` is false whenever `Tile.improvement` is null: every removal of an improvement (replacement, TILE-560 and TILE-565; chop, TILE-740; harvest, TILE-770; site creation or founding, TILE-780; raze, TILE-570) sets `Tile.pillaged` to false in the same action, and the `TileChanged` of that action lists `pillaged` whenever the flag was true (TILE-670 and TILE-565 always list it).
- **TILE-510** Improvement I is **valid** on tile T for civilization C when all hold:
  1. T is not a mountain, not `feat.ice`, not a natural wonder tile, holds no City Center, district or wonder, placed or complete, and is not a tribal village tile (a tile in `state.world.villages`, world.md WORLD-560; an entered village leaves that list, WORLD-500, and its tile is then judged like any other).
  2. I's domain matches T: `imp.fishing_boats` and `imp.offshore_platform` need a water tile; every other improvement needs a land tile.
  3. If T has a resource visible to C (TILE-410): I is that resource's improvement in table 3.4. No other improvement is valid on a resource tile.
  4. If T has no resource visible to C: T matches I's "Valid without a resource" entry in table 3.5 (the `withoutResource` field and its matching rule, section 3.13). Quarry, Pasture, Camp, Plantation, Fishing Boats, Oil Well and Offshore Platform have no such entry and are valid only on their resources.
  5. T's feature is allowed by TILE-520.
- **TILE-520** Features under improvements:
  - An improvement built on its resource (rule 3 of TILE-510) keeps whatever feature the tile has.
  - `imp.lumber_mill` requires `feat.woods` and keeps it.
  - `imp.farm` without a resource is valid on a tile with no feature or with `feat.floodplains` (kept).
  - `imp.mine` without a resource is valid only on a tile with no feature.
  - `imp.fort` keeps any feature.
  - A tile with `feat.woods`, `feat.rainforest` or `feat.marsh` is therefore not valid for a Farm or Mine without a resource; the feature must first be removed with `RemoveFeature` (TILE-700), which pays its yield. The refusal reason names the feature and the yield its removal would give.
- **TILE-530** A civilization can build improvement I only once it knows I's tech in table 3.5 (null = from the start). Building is by unit action only (TILE-600 to TILE-690), on tiles the acting civilization owns. The one exception is city-states.md's placement without a unit (CS-080, CS-120), made through `placeImprovement` (TILE-565).
- **TILE-540** Improvement yields are those of table 3.5. Upgrades from techs are the abilities of table 3.6; each applies to every improvement of its type the civilization owns, now and later (TECH-520).
- **TILE-550** **Housing.** Each `imp.farm`, `imp.pasture`, `imp.camp`, `imp.plantation` and `imp.fishing_boats` that is not pillaged gives `IMPROVEMENT_HOUSING` housing to the city that owns its tile (`Tile.city`). cities.md adds these values to the city's housing and floors the total (districts.md 3.6). Other improvements give no housing.
- **TILE-560** Building a valid improvement on a tile that already has a different improvement (pillaged or not) replaces it: the old improvement is removed with no refund and the new one is not pillaged. Building the same improvement that the tile already has is invalid; a pillaged one is repaired instead (TILE-940).
- **TILE-565** **Placement without a unit.** `rules/tiles` exports `placeImprovement(state: GameState, ctx: RulesContext, tile: TileIndex, civ: CivId, improvement: ImprovementId, emit: boolean): ('feature' | 'improvement' | 'pillaged')[]`, through which city-states.md places improvements without a Builder: CS-080 at creation with `emit` false (the `citystates` `init` emits no events), CS-120 in round step 15 with `emit` true.
  - **Validity.** The placement is valid when the tile does not already hold `improvement` (pillaged or not; a pillaged one is repaired through TILE-945 instead) and the tile conditions of TILE-510 rules 1 to 4 hold for `civ` (resource visibility per TILE-410 for `civ`). Rule 5 is read in one way only: when the tile has no resource visible to `civ` and fails the `withoutResource` match of section 3.13 only because it has `feat.woods`, `feat.rainforest` or `feat.marsh` not in `features` (the case table 3.11 check 9 refuses with `ERR_TILES_FEATURE_BLOCKS`), the feature is removed instead of refusing. Every other failure of TILE-510 makes the placement invalid. `placeImprovement` checks neither the tech of TILE-530 nor tile ownership; the caller does (CS-120 tests the tech with CS-020 and places only on its own territory).
  - **Application.** A valid placement, in this order: removes that feature (`Tile.feature` = null), with no yield and no `FeatureRemoved`; replaces an existing different improvement, pillaged or not, with no refund (TILE-560); sets `Tile.improvement` = `improvement` and `Tile.pillaged` = false; returns the fields `'feature'` (only when a feature was removed), `'improvement'` and `'pillaged'`, in that order. When `emit` is true it then emits `ImprovementBuilt {tile, improvement, civ, unit: null}` and `TileChanged {tile, fields}` with the returned fields, in that order; when `emit` is false it emits nothing.
  - **Invalid.** An invalid placement changes nothing, emits nothing and returns `[]`.
  - An improvement placed on its own resource keeps every feature (TILE-520), so CS-120's placements, which are all resource improvements, never remove a feature; the removal applies only to a placement without a resource. `placeImprovement` touches no unit, charge or movement.
- **TILE-570** An improvement belongs to its tile, not to a civilization. When a tile changes owner (culture claim, purchase, swap, capture, revolt, liberation, cession) the improvement and its pillaged state stay; the new owner gets its yield, housing and source status. When its city is razed, a tile loses its owner and its improvement is removed, pillaged or not, with no refund (canonical ruling B2, `_check-completeness.md` G2; cities.md CITY-870 step 2); its road, feature and resource stay (TILE-800). cities.md makes this removal through the exported function `removeImprovement(state: GameState, ctx: RulesContext, tile: TileIndex): ('improvement' | 'pillaged')[]`, which sets `Tile.improvement` to null and `Tile.pillaged` to false, emits nothing and returns the fields it changed (empty for a tile without an improvement), so that the caller lists them in its own `TileChanged`.
- **TILE-575** An existing improvement yields, gives housing and can be repaired whatever techs its tile's owner knows; only its upgrades need the owner's techs (TILE-230). Validity (TILE-510) is checked only when an improvement is built (TILE-670) or placed (TILE-565) and after a removal or harvest (TILE-740, TILE-770), never when a tile changes owner or a resource becomes visible; TILE-740 and TILE-770 check only the tile conditions of TILE-510 (rules 1 to 5), not the tech of TILE-530. Whether the improvement makes its tile a source is decided by TILE-430 alone: the resource must be visible to the owner.
- **TILE-580** When a district or wonder site is created, or a city founded, on a tile with an improvement, the improvement is removed with no refund (TILE-780; districts-buildings-wonders.md owns placement and confirms it with the player).
- **TILE-590** **Invariants** registered in the `tiles` `SystemModule` (ARCH-430, ARCH-310): (1) `Tile.pillaged` is true only when `Tile.improvement` is not null; (2) `Tile.road` is true only on a land tile that is passable (TILE-040) and not a natural wonder tile; (3) no tile with relief `mountain`, `feat.ice` or a natural wonder, and no tile holding a City Center, a district or a wonder (placed or complete), has an improvement; (4) every `Tile.improvement` is a buildable improvement of table 3.5 (never `imp.road`, `imp.barbarian_camp` or `imp.tribal_village`).

### 2.7 Builders and build actions

- **TILE-600** `unit.builder` is a civilian unit (`uclass.civilian`) with the stats of table 3.9: cost `BUILDER_COST_BASE + BUILDER_COST_STEP x n` production, where n is the civilization's `buildersTrained` (architecture 3.6), which cities.md increments each time the civilization trains or buys a Builder (granted Builders, for example from `bel.fertility_rites`, a tribal village or `unit.eagle_warrior`, do not count); `BUILDER_MOVES` movement; sight `BUILDER_SIGHT`; no gold upkeep; may embark from `tech.sailing` (`abl.embark_civilian`, units-combat.md). It can be bought with gold at the price of canonical ruling A5 (cities.md).
- **TILE-610** A unit gets its build charges when it is created. `rules/tiles` exports `initialCharges(state: GameState, ctx: RulesContext, civ: CivId, unitType: UnitTypeId, base: number): number`, and every caller of the engine helper `createUnit` (cities, religion, culture, great people, loyalty, city-states, world, abilities, the game start: all later than `tiles` in ARCH Table 3.1b) passes its result as the new unit's `charges`:
  - `unit.builder`: `base` plus the sum of the `amount` parameters of the active `charges.flat` effects for `civ` whose `unitType` is `unit.builder`, read at that moment (for example `won.pyramids`, +1). `base` is `BUILDER_CHARGES` unless the creating rule names another base: `EAGLE_BUILDER_CHARGES` for the Builders that `unit.eagle_warrior` spawns (CIV-240).
  - `unit.legion`: `LEGION_CHARGES` (civilizations.md, CIV-730); `base` and `charges.flat` are ignored. units-combat.md's upgrade into a Legion sets the upgraded unit's charges from `initialCharges` in the same way.
  - Every other type: `base` unchanged (0 for a type without charges; missionary charges are religion.md's, REL-630).

  `charges.flat` effects gained or lost later do not change the charges of existing units; only one-time grants do (TILE-615). A captured Builder keeps its remaining charges (units-combat.md owns capture).
- **TILE-615** On `EffectGranted` whose effect is the grant `builderCharges {amount}` and whose target is civilization C (`won.pyramids` on completion, DIST-860), the `tiles` reaction adds `amount` to the charges of every `unit.builder` that C owns at that moment. Legions and other units are unaffected. A Builder created before the grant gets the grant, and one created after it gets the ongoing `charges.flat` effect (TILE-610), so every Builder gets the Pyramids' +1 exactly once.
- **TILE-620** The units with build actions, and which actions they have, are in table 3.9. Each build action is one command of architecture 3.9 ("Tiles and builders"): `BuildImprovement {unit, improvement}`, `RemoveFeature {unit}`, `HarvestResource {unit}`, `BuildRoad {unit}`, `RepairImprovement {unit}`. Each acts on the tile the unit stands on.
- **TILE-630** Every build action requires: the unit belongs to the acting civilization and its type has the action (table 3.9); the unit has more than 0 movement left; on a land tile, the unit is not embarked; on a water tile, the unit is an embarked `unit.builder` (a Builder on water is always embarked, UNIT-310) and the action is `BuildImprovement` or `RepairImprovement` of `imp.fishing_boats` or `imp.offshore_platform`, or `HarvestResource` of a sea bonus resource (`res.fish`, `res.crabs`); the tile is owned by the acting civilization, except for `BuildRoad` (TILE-830). Validation checks the conditions in the order of table 3.11 and returns the first failing reason.
- **TILE-640** Every successful build action sets the unit's movement to 0. It does not change the unit's order except that a `goto` order is cleared.
- **TILE-650** Charges: `BuildImprovement`, `RemoveFeature` and `HarvestResource` cost 1 charge and require at least 1. `BuildRoad` costs 1 charge for a unit whose table 3.9 row says so (`unit.legion`) and no charge for `unit.builder`. `RepairImprovement` costs no charge.
- **TILE-660** A `unit.builder` whose charges reach 0 is removed at once through the engine helper `removeUnit` with cause `consumed`, after the action's own events (`ImprovementBuilt`, `FeatureRemoved` or `ResourceHarvested`). A unit of another type keeps existing at 0 charges and only loses its charge actions.
- **TILE-670** `BuildImprovement` applies: the old improvement, if any, is replaced (TILE-560); `Tile.improvement` = I; `Tile.pillaged` = false; charges and movement change per TILE-640 and TILE-650; events `ImprovementBuilt {tile, improvement, civ, unit}` and `TileChanged {tile, fields: ['improvement', 'pillaged']}`.
- **TILE-680** **Automation** (canonical ruling B12). A Builder with the `automate` order (`SetUnitOrder`, architecture 3.9) is moved and acted for by `planAutomation` (architecture ARCH-510) with the Builder logic of ai.md. Automated Builders issue only `MoveUnit`, `BuildImprovement`, `RepairImprovement` and `BuildRoad`. They never issue `RemoveFeature` or `HarvestResource`, and they never replace an existing improvement that is not pillaged. The `automate` order stays until the player clears it, the unit is removed, or `planAutomation` replaces it with `sleep`. A **job** is a valid `BuildImprovement` or `RepairImprovement` on an own tile, or a valid `BuildRoad` on an own or unowned tile of a road path between two own cities (ai.md's Builder road job), on a tile within `AUTOMATION_SEARCH_RADIUS` tiles of an own City Center. With no job, `planAutomation` issues `SetUnitOrder {unit, order: 'sleep'}` for the Builder; the turn summary shows "Builder has nothing to do" for each such command that `planAutomation` issued (the controller dispatches them, ARCH-510), from the resulting `UnitOrderChanged` (order `sleep`).
- **TILE-690** An idle Builder (movement left, no order, not automated) counts for the `unitsNeedOrders` end-turn blocker like any other unit (architecture Table 3.11b); a sleeping or automated Builder does not.

### 2.8 Removing features and harvesting resources

- **TILE-700** `RemoveFeature` removes the tile's feature. It is valid when the general conditions hold (TILE-630, TILE-650) and: the tile has `feat.woods`, `feat.rainforest` or `feat.marsh`; the acting civilization knows the matching ability (`abl.remove_woods` from `tech.mining`, `abl.remove_rainforest` from `tech.bronze_working`, `abl.remove_marsh` from `tech.pottery`); the tile has no resource visible to the acting civilization; and the tile holds no City Center, district or wonder. `feat.floodplains`, `feat.oasis` and `feat.ice` can never be removed.
- **TILE-710** The **chop amount** Y of an action, in tenths, is DIST-900's chop base for the acting civilization's eraIndex `e` (its civ era, ERA-040) at the moment of the action: `Y = chopBase(ctx, e) = round5T10(pctOf(c1, CHOP_PCT_OF_DISTRICT_COST))`, where `c1` is DIST-100's undiscounted specialty-district cost for `e` in tenths, `round5T10(mulDivFloor(DIST_BASE_COST x 10, 100 + DIST_ERA_STEP_PCT x e, 100))` (750, 1200, 1650, 2100, 2550, 3000), and `CHOP_PCT_OF_DISTRICT_COST`, `DIST_BASE_COST` and `DIST_ERA_STEP_PCT` are districts-buildings-wonders.md's constants. `pctOf` floors and `round5T10` rounds to the nearest multiple of 50 tenths (ARCH-220); there is no other rounding. This gives 200, 350, 450, 600, 700, 850 tenths (table 3.7). `rules/tiles` exports `chopBase` as the single implementation of DIST-900's formula, because `rules/tiles` (order 50) may not import `rules/districts` (order 90, ARCH-100).
- **TILE-720** Yield of a feature removal: `feat.woods` gives Y production; `feat.rainforest` gives Y / 2 production and Y / 2 food (exact in tenths, for example 17.5 and 17.5 in the Classical era); `feat.marsh` gives Y food.
- **TILE-730** The yield goes to the city that owns the tile (`Tile.city`). The event is `FeatureRemoved {tile, feature, city, gained}`, where `gained` holds the amounts in tenths. cities.md applies `gained` in its reaction: production under CITY-680 (into `queue[0]`'s progress whatever its kind, district and wonder sites, projects and repairs included; into `overflow`, uncapped, if the queue is empty), food under CITY-390, gold to the owner's treasury. Chops therefore enter Utopia and the space components (POL-720, VIC-520). No percentage modifier ever applies to a chop or a harvest (no production bonus, golden age or policy), and the amount does not depend on the item being built.
- **TILE-740** After the removal `Tile.feature` is null and `TileChanged {tile, fields: ['feature']}` is emitted. If the tile's improvement is no longer valid under the tile conditions of TILE-510 (TILE-575; a Lumber Mill without woods), it is removed in the same action and `TileChanged` lists `improvement` too. A marsh removed from flat grassland leaves flat grassland; rainforest removed from hills leaves hills.
- **TILE-750** `HarvestResource` removes a bonus resource and pays its harvest yield. It is valid when the general conditions hold and: the tile has a bonus resource (luxury and strategic resources can never be harvested); the acting civilization knows the harvest tech of table 3.4 (the tech of the improvement that works the resource; none for `res.wheat` and `res.rice`); and the tile holds no City Center, district or wonder.
- **TILE-760** Harvest yield: Y of the resource's harvest yield type (table 3.4) for food and production; `HARVEST_GOLD_MULTIPLIER x Y` for gold (`res.copper`, `res.crabs`). The yield goes to the tile's city as in TILE-730, with the event `ResourceHarvested {tile, resource, city, gained}`.
- **TILE-770** After the harvest `Tile.resource` is null and `TileChanged {tile, fields: ['resource']}` is emitted. If the improvement is no longer valid under the tile conditions of TILE-510 (TILE-575: a Pasture after Cattle is harvested; Fishing Boats after Fish or Crabs is harvested; a Mine on Copper hills stays valid as a hills Mine; a Farm on Wheat plains stays valid as a plains Farm), it is removed in the same action and `TileChanged` lists `improvement` too.
- **TILE-780** Creating a district or wonder site on a tile (DIST-270, DIST-770) removes, with no yield, a removable feature (`feat.woods`, `feat.rainforest`, `feat.marsh`; `feat.floodplains` stays), a bonus resource and any improvement. Founding a city (CITY-030 step 4) removes the same features and any improvement but keeps the resource. Both go through the exported function `clearTileForSite(state: GameState, ctx: RulesContext, tile: TileIndex, keepResource: boolean): ('feature' | 'resource' | 'improvement' | 'pillaged')[]`, which makes these removals (setting `Tile.pillaged` to false, TILE-500), emits nothing and returns the changed fields (`'feature'`, `'resource'`, `'improvement'`, `'pillaged'`) so that the caller lists them in its own `TileChanged`. Sites pass `keepResource: false`, founding passes `true`. The placement screen offers to remove or harvest first.

### 2.9 Roads

- **TILE-800** A road is the boolean `Tile.road`. Roads are neutral: they belong to no civilization and every unit may use any road (TILE-330). A road is never removed: it cannot be pillaged, does not decay, and survives changes of tile ownership, the razing of a city and the removal of a feature or improvement.
- **TILE-810** Roads come from the seven sources of table 3.12 and from no other, each of which sets the road by calling `addRoad` (TILE-820): the City Center at founding (CITY-030 step 4), a district site when it is created (DIST-270), a wonder site when it is created (DIST-770, which applies DIST-270), a Trader's shuttle (TRADE-620), a Builder's `BuildRoad` and a Legion's `BuildRoad` (TILE-830), and the path tiles of `civ.rome`'s `romeCityLinks` handler on `CityFounded` and on `CityTransferred` to Rome (CIV-710, CIV-720). `rules/tiles` has no reaction that lays a road.
- **TILE-820** `rules/tiles` exports `addRoad(state: GameState, ctx: RulesContext, tile: TileIndex, by: 'city' | 'trader' | 'builder' | 'legion'): boolean`, the only writer of `Tile.road`. When the tile is a land tile that is passable (TILE-040), is not a natural wonder tile (TILE-060) and has no road, it sets `Tile.road` to true, emits `RoadBuilt {tile, by}` and `TileChanged {tile, fields: ['road']}`, and returns true. Otherwise it changes nothing, emits nothing and returns false: a tile that already has a road gets no second event, and a water tile (a Harbor site, the site of a wonder built on Coast, DIST-210, DIST-760) never gets a road.
- **TILE-830** `BuildRoad` is valid when: the unit's type has the road action (table 3.9); for `unit.builder` the acting civilization knows `tech.the_wheel` (`abl.build_road`); for a unit whose road costs a charge (`unit.legion`), it has at least 1; the unit has more than 0 movement and is not embarked; the tile is land, passable (TILE-040), not a natural wonder, holds no City Center, district or wonder (placed or complete), and has no road; the tile is unowned or owned by the acting civilization. It calls `addRoad(state, ctx, tile, 'builder')` (`'legion'` for a Legion), spends the charge if any (TILE-650) and sets the unit's movement to 0 (TILE-640).
- **TILE-840** Roads have no gold maintenance and no production cost.
- **TILE-850** There are no railroads, canals or bridges as separate items. Later eras speed up roads through the tiers of table 3.8 (`content-registry.md` section 10).

### 2.10 Pillage, repair and forts

- **TILE-900** Pillaging an improvement is done through the `Pillage` command of districts-buildings-wonders.md, which validates the unit side (which units may pillage, war status, movement cost, healing: units-combat.md) and calls the exported function `pillageImprovement(state, ctx, tile, civ)` of `rules/tiles` for a tile whose target is an improvement. On the tile side, pillaging is valid when the tile has an improvement whose `Tile.pillaged` is false and the tile holds no City Center, district or wonder. A tile with no owner cannot be pillaged (there is no one to be at war with).
- **TILE-910** Effects of pillaging an improvement: `Tile.pillaged` = true; the improvement's yield and upgrades stop (TILE-230), its housing stops (TILE-550), it stops being a source (TILE-430), and effects conditioned on it stop (TILE-230). The tile keeps its terrain, feature and resource yields. `TileChanged {tile, fields: ['pillaged']}` is emitted.
- **TILE-920** Loot: a major civilization that pillages an improvement gains `PILLAGE_LOOT_BASE + PILLAGE_LOOT_PER_ERA x eraIndex` gold, where eraIndex is its civ era (ERA-040; table 3.7: 20 to 70) and both constants are districts-buildings-wonders.md's (the district loot of DIST-650 uses the same two). City-states, Free Cities (`faction.free_city`) and barbarians (`faction.barbarian`) gain no loot, as for districts (DIST-650). `imp.fort` gives no loot to anyone. `pillageImprovement` returns the loot as `YieldAmounts`; the `Pillage` handler puts it in the `Pillaged` event (`loot`, architecture 3.10), and it reaches the pillager's treasury as districts-buildings-wonders.md specifies for all pillage loot.
- **TILE-930** A pillaged improvement cannot be pillaged again until repaired. Roads cannot be pillaged (TILE-800).
- **TILE-940** `RepairImprovement` repairs the pillaged improvement on the unit's tile. It is valid when the general conditions hold (TILE-630) and the tile has an improvement with `Tile.pillaged` true. It costs no charge, sets the unit's movement to 0 and makes the repair through `repairImprovementAt` (TILE-945), which sets `Tile.pillaged` to false and emits `ImprovementRepaired {tile, improvement}` and `TileChanged {tile, fields: ['pillaged']}`. The improvement yields again from the next yield computation (TILE-250).
- **TILE-945** **Repair without a unit.** `rules/tiles` exports `repairImprovementAt(state: GameState, ctx: RulesContext, tile: TileIndex): boolean`, the single implementation of the tile side of a repair. When the tile has an improvement whose `Tile.pillaged` is true, it sets `Tile.pillaged` to false, emits `ImprovementRepaired {tile, improvement}` and then `TileChanged {tile, fields: ['pillaged']}`, and returns true. Otherwise it changes nothing, emits nothing and returns false. `RepairImprovement` (TILE-940) calls it after its validation; city-states.md calls it for CS-120's repairs in round step 15. It checks no owner, unit or war condition: CS-120's condition (no unit at war with the city-state within distance 1) is the caller's.
- **TILE-950** **Fort.** `imp.fort` (unlocked by `tech.machinery`) is built with `BuildImprovement` by `unit.builder` or `unit.legion` for 1 charge. It is valid without a resource on any owned land tile with relief `flat` or `hills`, with any feature, which it keeps (TILE-510, TILE-520); it is not valid on a tile with a visible resource; an existing improvement there is replaced (TILE-560). It gives no yield and no housing. Its combat effect (occupying unit +4 defence and immediate full fortification, `content-registry.md` 3.4) is units-combat.md's and applies only while the Fort is not pillaged. It can be pillaged (no loot, TILE-920) and repaired like any improvement.

## 3. Data tables

All yields in whole units (stored as tenths). F = food, P = production, G = gold, S = science, C = culture, Fa = faith. Movement in MP (stored as Q4).

### 3.1 Terrains (`ter`)

| ID | Kind | Yield | Off-road move cost (TILE-300) | Workable | Defence modifier (applied by UNIT-480) | Notes |
|---|---|---|---|---|---|---|
| `ter.grassland` | base land | 2 F | 1 | yes | 0 | |
| `ter.plains` | base land | 1 F, 1 P | 1 | yes | 0 | |
| `ter.desert` | base land | 0 | 1 | yes | 0 | Floodplains and oasis appear only on flat desert |
| `ter.tundra` | base land | 1 F | 1 | yes | 0 | |
| `ter.snow` | base land | 0 | 1 | yes | 0 | |
| `ter.hills` | relief | +1 P on the base land terrain | +1 (`MOVE_COST_HILLS`) | yes | +3 | Sight effects: map.md |
| `ter.mountain` | relief | none | impassable | no | 0 | District and wonder rules: districts-buildings-wonders.md |
| `ter.coast` | water | 1 F, 1 G | 1 (`MOVE_COST_WATER`) | yes | 0 | Shallow water; every water tile next to land |
| `ter.ocean` | water | 1 F | 1 | yes | 0 | Never adjacent to land; entry rules: units-combat.md (`abl.ocean`) |
| `ter.lake` | water | 1 F, 1 G | 1 | yes | 0 | Shallow water; gives fresh water to adjacent land (TILE-100) |

The defence modifier is combat strength (field `defence`, section 3.13), added to a defender on the tile by units-combat.md's UNIT-480; a relief's value adds to its base land terrain's.

### 3.2 Features (`feat`)

| ID | Valid on (TILE-020) | Yield added | Move cost added | Defence modifier (applied by UNIT-480) | Removable (ability, tech) | Removal yield (TILE-720) |
|---|---|---|---|---|---|---|
| `feat.woods` | grassland, plains, tundra; flat or hills | +1 P | +1 | +3 | `abl.remove_woods`, `tech.mining` | Y production |
| `feat.rainforest` | grassland, plains; flat or hills; map.md: latitude below 0.35 (`lat < 350`) | +1 F | +1 | +3 | `abl.remove_rainforest`, `tech.bronze_working` | Y/2 production, Y/2 food |
| `feat.marsh` | flat grassland | +1 F | +1 | -2 | `abl.remove_marsh`, `tech.pottery` | Y food |
| `feat.floodplains` | flat desert with `hasRiver` | +3 F | 0 | -2 | never | — |
| `feat.oasis` | flat desert, no river edge, not adjacent to any water tile (coast, ocean or lake) or to another oasis | +3 F, +1 G | 0 | 0 | never | — |
| `feat.ice` | ocean | none; tile impassable and unworkable | impassable | 0 | never | — |

A feature's defence modifier adds to the terrain's (field `defence`, section 3.13): grassland hills with woods give +6.

### 3.3 Yield and off-road cost of every legal land tile

Without resource or improvement. Add +2 MP for a river crossing (TILE-300).

| Terrain | Relief | Feature | Yield | Cost |
|---|---|---|---|---|
| grassland | flat | none | 2 F | 1 |
| grassland | flat | woods | 2 F, 1 P | 2 |
| grassland | flat | rainforest | 3 F | 2 |
| grassland | flat | marsh | 3 F | 2 |
| grassland | hills | none | 2 F, 1 P | 2 |
| grassland | hills | woods | 2 F, 2 P | 3 |
| grassland | hills | rainforest | 3 F, 1 P | 3 |
| plains | flat | none | 1 F, 1 P | 1 |
| plains | flat | woods | 1 F, 2 P | 2 |
| plains | flat | rainforest | 2 F, 1 P | 2 |
| plains | hills | none | 1 F, 2 P | 2 |
| plains | hills | woods | 1 F, 3 P | 3 |
| plains | hills | rainforest | 2 F, 2 P | 3 |
| desert | flat | none | 0 | 1 |
| desert | flat | floodplains | 3 F | 1 |
| desert | flat | oasis | 3 F, 1 G | 1 |
| desert | hills | none | 1 P | 2 |
| tundra | flat | none | 1 F | 1 |
| tundra | flat | woods | 1 F, 1 P | 2 |
| tundra | hills | none | 1 F, 1 P | 2 |
| tundra | hills | woods | 1 F, 2 P | 3 |
| snow | flat | none | 0 | 1 |
| snow | hills | none | 1 P | 2 |

### 3.4 Resources (`res`): placement, yield, improvement, harvest

"Placed on" is read by map.md (TILE-420; map.md table 3.7 has no tile list of its own). "Improve needs" lists the techs a civilization must know to build the improvement (improvement tech) and, for strategic resources, to see the resource (reveal tech); an improvement that already exists needs only the reveal tech to make the tile a source (TILE-575), and a City Center needs no improvement (TILE-430). Harvest applies to bonus resources only (TILE-750); `res.fish` and `res.crabs` are harvested by an embarked Builder on the tile (TILE-630).

| ID | Class | Placed on: terrain (no feature) / feature | Tile yield | Improvement | Improve needs | Harvest: yield type, tech | As a source |
|---|---|---|---|---|---|---|---|
| `res.wheat` | bonus | flat plains / floodplains | 1 F | `imp.farm` | none | food, none | — |
| `res.rice` | bonus | flat grassland / marsh | 1 F | `imp.farm` | none | food, none | — |
| `res.cattle` | bonus | flat grassland / — | 1 F | `imp.pasture` | `tech.animal_husbandry` | food, `tech.animal_husbandry` | — |
| `res.sheep` | bonus | hills of grassland, plains, desert, tundra / — | 1 F | `imp.pasture` | `tech.animal_husbandry` | food, `tech.animal_husbandry` | — |
| `res.deer` | bonus | tundra, flat or hills / woods | 1 P | `imp.camp` | `tech.animal_husbandry` | production, `tech.animal_husbandry` | — |
| `res.bananas` | bonus | — / rainforest | 1 F | `imp.plantation` | `tech.pottery` | food, `tech.pottery` | — |
| `res.stone` | bonus | grassland, flat or hills / — | 1 P | `imp.quarry` | `tech.mining` | production, `tech.mining` | — |
| `res.copper` | bonus | hills of grassland, plains, desert, tundra, snow / — | 2 G | `imp.mine` | `tech.mining` | gold (x2), `tech.mining` | — |
| `res.fish` | bonus | coast, lake / — | 1 F | `imp.fishing_boats` | `tech.sailing` | food, `tech.sailing` | — |
| `res.crabs` | bonus | coast, lake / — | 2 G | `imp.fishing_boats` | `tech.sailing` | gold (x2), `tech.sailing` | — |
| `res.wine` | luxury | flat grassland, flat plains / — | 1 F, 1 G | `imp.plantation` | `tech.pottery` | — | amenity (TILE-460) |
| `res.silk` | luxury | — / woods | 1 C | `imp.plantation` | `tech.pottery` | — | amenity |
| `res.spices` | luxury | — / woods, rainforest | 2 F | `imp.plantation` | `tech.pottery` | — | amenity |
| `res.incense` | luxury | flat desert, flat plains / — | 1 Fa | `imp.plantation` | `tech.pottery` | — | amenity |
| `res.cotton` | luxury | flat grassland, flat plains / floodplains | 3 G | `imp.plantation` | `tech.pottery` | — | amenity |
| `res.dyes` | luxury | — / rainforest, woods | 1 Fa | `imp.plantation` | `tech.pottery` | — | amenity |
| `res.furs` | luxury | flat tundra / woods | 1 F, 1 G | `imp.camp` | `tech.animal_husbandry` | — | amenity |
| `res.ivory` | luxury | flat desert, flat plains, plains hills / rainforest, woods | 1 P, 1 G | `imp.camp` | `tech.animal_husbandry` | — | amenity |
| `res.salt` | luxury | flat desert, flat plains, flat tundra / — | 1 F, 1 G | `imp.mine` | `tech.mining` | — | amenity |
| `res.silver` | luxury | desert or tundra, flat or hills / — | 3 G | `imp.mine` | `tech.mining` | — | amenity |
| `res.diamonds` | luxury | hills of grassland, plains, desert, tundra / rainforest | 3 G | `imp.mine` | `tech.mining` | — | amenity |
| `res.marble` | luxury | grassland flat or hills, plains hills / — | 1 C | `imp.quarry` | `tech.mining` | — | amenity |
| `res.pearls` | luxury | coast, lake / — | 1 Fa | `imp.fishing_boats` | `tech.sailing` | — | amenity |
| `res.whales` | luxury | coast / — | 1 P, 1 G | `imp.fishing_boats` | `tech.sailing` | — | amenity |
| `res.cinnamon` | luxury (city-state) | never placed | — | none | — | — | amenity, when supplied (city-states.md) |
| `res.cloves` | luxury (city-state) | never placed | — | none | — | — | amenity, when supplied (city-states.md) |
| `res.horses` | strategic | flat grassland, flat plains / — | 1 F, 1 P | `imp.pasture` | `tech.animal_husbandry` (reveals and improves) | — | supply (TILE-470) |
| `res.iron` | strategic | hills of grassland, plains, desert, tundra / — | 1 S | `imp.mine` | `tech.mining`, reveal `tech.bronze_working` | — | supply |
| `res.niter` | strategic | flat grassland, plains, desert, tundra / floodplains | 1 F, 1 P | `imp.mine` | `tech.mining`, reveal `tech.machinery` | — | supply |
| `res.coal` | strategic | hills of grassland, plains / — | 2 P | `imp.mine` | `tech.mining`, reveal `tech.industrialization` | — | supply |
| `res.oil` | strategic | flat desert, flat tundra, flat snow, coast / marsh | 3 P | `imp.oil_well` (land), `imp.offshore_platform` (coast) | `tech.steel` (reveals; Oil Well); `tech.combustion` (Offshore Platform) | — | supply |

**Improved yields.** Resource plus improvement at unlock (before upgrades, without terrain), and one example tile on a typical terrain:

| ID | Resource + improvement | Example tile: unimproved → improved |
|---|---|---|
| `res.wheat` | 2 F | flat plains: 2 F, 1 P → 3 F, 1 P |
| `res.rice` | 2 F | flat grassland: 3 F → 4 F |
| `res.cattle` | 1 F, 1 P | flat grassland: 3 F → 3 F, 1 P |
| `res.sheep` | 1 F, 1 P | grassland hills: 3 F, 1 P → 3 F, 2 P |
| `res.deer` | 1 P, 2 G | tundra woods: 1 F, 2 P → 1 F, 2 P, 2 G |
| `res.bananas` | 1 F, 2 G | grassland rainforest: 4 F → 4 F, 2 G |
| `res.stone` | 2 P | flat grassland: 2 F, 1 P → 2 F, 2 P |
| `res.copper` | 1 P, 2 G | plains hills: 1 F, 2 P, 2 G → 1 F, 3 P, 2 G |
| `res.fish` | 2 F | coast: 2 F, 1 G → 3 F, 1 G |
| `res.crabs` | 1 F, 2 G | coast: 1 F, 3 G → 2 F, 3 G |
| `res.wine` | 1 F, 3 G | flat plains: 2 F, 1 P, 1 G → 2 F, 1 P, 3 G |
| `res.silk` | 2 G, 1 C | grassland woods: 2 F, 1 P, 1 C → 2 F, 1 P, 2 G, 1 C |
| `res.spices` | 2 F, 2 G | grassland rainforest: 5 F → 5 F, 2 G |
| `res.incense` | 2 G, 1 Fa | flat desert: 1 Fa → 2 G, 1 Fa |
| `res.cotton` | 5 G | flat plains: 1 F, 1 P, 3 G → 1 F, 1 P, 5 G |
| `res.dyes` | 2 G, 1 Fa | plains rainforest: 2 F, 1 P, 1 Fa → 2 F, 1 P, 2 G, 1 Fa |
| `res.furs` | 1 F, 3 G | flat tundra: 2 F, 1 G → 2 F, 3 G |
| `res.ivory` | 1 P, 3 G | flat plains: 1 F, 2 P, 1 G → 1 F, 2 P, 3 G |
| `res.salt` | 1 F, 1 P, 1 G | flat desert: 1 F, 1 G → 1 F, 1 P, 1 G |
| `res.silver` | 1 P, 3 G | desert hills: 1 P, 3 G → 2 P, 3 G |
| `res.diamonds` | 1 P, 3 G | grassland hills: 2 F, 1 P, 3 G → 2 F, 2 P, 3 G |
| `res.marble` | 1 P, 1 C | flat grassland: 2 F, 1 C → 2 F, 1 P, 1 C |
| `res.pearls` | 1 F, 1 Fa | coast: 1 F, 1 G, 1 Fa → 2 F, 1 G, 1 Fa |
| `res.whales` | 1 F, 1 P, 1 G | coast: 1 F, 1 P, 2 G → 2 F, 1 P, 2 G |
| `res.horses` | 1 F, 2 P | flat grassland: 3 F, 1 P → 3 F, 2 P |
| `res.iron` | 1 P, 1 S | plains hills: 1 F, 2 P, 1 S → 1 F, 3 P, 1 S |
| `res.niter` | 1 F, 2 P | flat plains: 2 F, 2 P → 2 F, 3 P |
| `res.coal` | 3 P | grassland hills: 2 F, 3 P → 2 F, 4 P |
| `res.oil` | 5 P | flat desert: 3 P → 5 P; coast with Offshore Platform: 1 F, 3 P, 1 G → 1 F, 5 P, 1 G |

### 3.5 Improvements (`imp`)

| ID | Tech | Valid on its resources | Valid without a resource (TILE-510 rule 4) | Feature (TILE-520) | Yield | Housing | Pillage loot | Built by |
|---|---|---|---|---|---|---|---|---|
| `imp.farm` | none | `res.wheat`, `res.rice` | flat `ter.grassland` or `ter.plains` with no feature; flat desert with `feat.floodplains` | keeps floodplains (and marsh under Rice) | +1 F | 0.5 | gold (TILE-920) | `unit.builder` |
| `imp.mine` | `tech.mining` | `res.copper`, `res.salt`, `res.silver`, `res.diamonds`, `res.iron`, `res.niter`, `res.coal` | relief `hills` (any base land terrain) with no feature | keeps the feature on resource tiles; none allowed otherwise | +1 P | 0 | gold | `unit.builder` |
| `imp.quarry` | `tech.mining` | `res.stone`, `res.marble` | none | keeps | +1 P | 0 | gold | `unit.builder` |
| `imp.pasture` | `tech.animal_husbandry` | `res.cattle`, `res.sheep`, `res.horses` | none | keeps | +1 P | 0.5 | gold | `unit.builder` |
| `imp.camp` | `tech.animal_husbandry` | `res.deer`, `res.furs`, `res.ivory` | none | keeps | +2 G | 0.5 | gold | `unit.builder` |
| `imp.plantation` | `tech.pottery` | `res.bananas`, `res.wine`, `res.silk`, `res.spices`, `res.incense`, `res.cotton`, `res.dyes` | none | keeps | +2 G | 0.5 | gold | `unit.builder` |
| `imp.fishing_boats` | `tech.sailing` | `res.fish`, `res.crabs`, `res.pearls`, `res.whales` | none | — (water) | +1 F | 0.5 | gold | `unit.builder` (embarked on the tile) |
| `imp.lumber_mill` | `tech.iron_working` | none | `feat.woods`, flat or hills | requires and keeps woods | +2 P | 0 | gold | `unit.builder` |
| `imp.oil_well` | `tech.steel` | `res.oil` on land | none | keeps | +2 P | 0 | gold | `unit.builder` |
| `imp.offshore_platform` | `tech.combustion` | `res.oil` on water | none | — (water) | +2 P | 0 | gold | `unit.builder` (embarked on the tile) |
| `imp.fort` | `tech.machinery` | none | owned land, relief `flat` or `hills` | keeps any | none | 0 | none | `unit.builder`, `unit.legion` |

### 3.6 Improvement upgrades (`abl`)

| Ability | Tech | Effect | Era |
|---|---|---|---|
| `abl.farm_upgrade` | `tech.education` | Farms +1 F | Medieval |
| `abl.mine_upgrade_1` | `tech.apprenticeship` | Mines +1 P | Medieval |
| `abl.mine_upgrade_2` | `tech.industrialization` | Mines +1 P (with the first: +2) | Industrial |
| `abl.quarry_upgrade` | `tech.gunpowder` | Quarries +1 P | Renaissance |
| `abl.pasture_upgrade` | `tech.chivalry` | Pastures +1 F | Medieval |
| `abl.plantation_upgrade` | `tech.scientific_theory` | Plantations +1 F | Industrial |
| `abl.fishing_boats_upgrade` | `tech.navigation` | Fishing Boats +2 G | Renaissance |
| `abl.lumber_mill_upgrade` | `tech.steel` | Lumber Mills +1 P | Modern |

Camps, Oil Wells, Offshore Platforms and Forts have no upgrade. Fully upgraded: Farm 2 F, Mine 3 P, Quarry 2 P, Pasture 1 F 1 P, Plantation 1 F 2 G, Fishing Boats 1 F 2 G, Lumber Mill 3 P.

### 3.7 Chop, harvest and pillage amounts by era

Era = the acting civilization's civ era (ERA-040) at the moment of the action. Whole units; the code holds tenths (Y = 200 to 850).

| Era (eraIndex) | District base `c1` (DIST-100; ruling A2) | Chop amount Y (TILE-710, DIST-900) | Woods | Rainforest | Marsh | Harvest food or production | Harvest gold | Pillage loot (TILE-920) |
|---|---|---|---|---|---|---|---|---|
| Ancient (0) | 75 | 20 | 20 P | 10 P + 10 F | 20 F | 20 | 40 | 20 G |
| Classical (1) | 120 | 35 | 35 P | 17.5 P + 17.5 F | 35 F | 35 | 70 | 30 G |
| Medieval (2) | 165 | 45 | 45 P | 22.5 P + 22.5 F | 45 F | 45 | 90 | 40 G |
| Renaissance (3) | 210 | 60 | 60 P | 30 P + 30 F | 60 F | 60 | 120 | 50 G |
| Industrial (4) | 255 | 70 | 70 P | 35 P + 35 F | 70 F | 70 | 140 | 60 G |
| Modern (5) | 300 | 85 | 85 P | 42.5 P + 42.5 F | 85 F | 85 | 170 | 70 G |

### 3.8 Road tiers

| Tier | Name | From the civilization's era | Road cost per step (TILE-320) | Bridges (river crossing between road tiles adds nothing) |
|---|---|---|---|---|
| 1 | Track | Ancient | `ROAD_COST_TIER1` = 1 MP (4 Q4) | no (+2 MP across a river) |
| 2 | Road | Classical (`ROAD_TIER2_ERA`) | `ROAD_COST_TIER2` = 1 MP (4 Q4) | yes |
| 3 | Paved road | Renaissance (`ROAD_TIER3_ERA`) | `ROAD_COST_TIER3` = 0.5 MP (2 Q4) | yes |
| 4 | Highway | Modern (`ROAD_TIER4_ERA`) | `ROAD_COST_TIER4` = 0.25 MP (1 Q4) | yes |

### 3.9 Units with build actions

| Unit | Cost | Moves | Sight | Upkeep | Charges at creation | Actions |
|---|---|---|---|---|---|---|
| `unit.builder` | `40 + 3 x buildersTrained` | 2 | 2 | 0 | `BUILDER_CHARGES` (3), or the base its creating rule names (`EAGLE_BUILDER_CHARGES` 2, CIV-240), + `charges.flat` effects for `unit.builder` (TILE-610) | `BuildImprovement` (every improvement, 1 charge), `RemoveFeature` (1 charge), `HarvestResource` (1 charge), `BuildRoad` (from `tech.the_wheel`, no charge), `RepairImprovement` (no charge) |
| `unit.legion` | civilizations.md | civilizations.md | civilizations.md | civilizations.md | `LEGION_CHARGES` (1, civilizations.md), unaffected by `charges.flat` (TILE-610) | `BuildImprovement` (`imp.fort` only, 1 charge), `RemoveFeature` (1 charge), `BuildRoad` (1 charge), `RepairImprovement` (no charge) |

### 3.10 Build actions

| Action | Command | Charge | Tech | Tile | Result | Events |
|---|---|---|---|---|---|---|
| Build improvement | `BuildImprovement {unit, improvement}` | 1 | improvement's tech | own; valid per TILE-510 | improvement set, old one replaced | `ImprovementBuilt`, `TileChanged` |
| Remove feature | `RemoveFeature {unit}` | 1 | removal ability | own; woods, rainforest or marsh; no visible resource | feature removed, chop yield to the tile's city | `FeatureRemoved`, `TileChanged` |
| Harvest | `HarvestResource {unit}` | 1 | harvest tech (table 3.4) | own; bonus resource | resource removed, harvest yield to the tile's city | `ResourceHarvested`, `TileChanged` |
| Build road | `BuildRoad {unit}` | 0 (Builder), 1 (Legion) | `tech.the_wheel` (Builder) | own or unowned land, passable, no road | road set | `RoadBuilt`, `TileChanged` |
| Repair | `RepairImprovement {unit}` | 0 | none | own; pillaged improvement | pillaged cleared | `ImprovementRepaired`, `TileChanged` |

Every action needs movement left and ends the unit's movement (TILE-640); a Builder at 0 charges is then removed (`UnitRemoved`, cause `consumed`).

City-states place and repair improvements without a unit (CS-080, CS-120) through `placeImprovement` (TILE-565; `ImprovementBuilt` with `unit: null` when it emits) and `repairImprovementAt` (TILE-945). These are function calls, not commands: no charge, movement or table 3.11 validation is involved.

### 3.11 Validation order and refusal reasons

Checked in this order; the first failure is returned (ARCH-350). Reasons are i18n keys.

| # | Check | Reason |
|---|---|---|
| 1 | Unit type has this action (table 3.9); for `BuildImprovement` the improvement is allowed for the unit | `ERR_TILES_UNIT_CANNOT` |
| 2 | Charge required and `charges` is 0 | `ERR_TILES_NO_CHARGES` |
| 3 | `moves` is 0 | `ERR_TILES_NO_MOVES` |
| 4 | Required tech or ability unknown: `BuildImprovement`, the improvement's tech (table 3.5); `RemoveFeature`, the removal ability's tech (table 3.2), only if the tile has `feat.woods`, `feat.rainforest` or `feat.marsh`; `HarvestResource`, the harvest tech (table 3.4), only if the tile has a bonus resource; `BuildRoad`, `tech.the_wheel` for `unit.builder` (none for `unit.legion`); `RepairImprovement`, none | `ERR_TILES_TECH_REQUIRED {tech}` |
| 5 | Tile not owned by the acting civilization (unowned allowed for `BuildRoad`) | `ERR_TILES_NOT_OWN_TILE` |
| 6 | Tile holds a City Center, a district or a wonder (placed or complete), or a natural wonder, or is impassable; or, for `BuildImprovement`, is a tribal village tile (`state.world.villages`, TILE-510 rule 1, WORLD-560) | `ERR_TILES_TILE_UNAVAILABLE` |
| 7 | Domain (TILE-630): the tile is land and the unit is embarked; or the tile is water and the unit is not `unit.builder`, or the action is `RemoveFeature`, `BuildRoad`, or `BuildImprovement` of a land improvement; or the tile is land and the action is `BuildImprovement` of `imp.fishing_boats` or `imp.offshore_platform` | `ERR_TILES_WRONG_DOMAIN` |
| 8 | Action-specific state: the same improvement already present and not pillaged (`ERR_TILES_ALREADY_BUILT`; a different improvement is replaced, TILE-560); pillaged same improvement (`ERR_TILES_REPAIR_INSTEAD`); nothing to remove (`ERR_TILES_NO_FEATURE`); feature never removable (`ERR_TILES_NOT_REMOVABLE {feature}`); resource on the tile blocks removal (`ERR_TILES_RESOURCE_PRESENT {resource}`); no bonus resource (`ERR_TILES_NOT_HARVESTABLE`); road present (`ERR_TILES_HAS_ROAD`); nothing pillaged (`ERR_TILES_NOT_PILLAGED`) | as listed |
| 9 | Improvement not valid (TILE-510): resource needs another improvement (`ERR_TILES_RESOURCE_NEEDS {improvement}`); feature must be removed first (`ERR_TILES_FEATURE_BLOCKS {feature, yield}`); terrain or relief not allowed (`ERR_TILES_INVALID_TERRAIN`) | as listed |

### 3.12 Road sources (TILE-810)

Every source calls `addRoad` (TILE-820), which lays the road only on passable land that is not a natural wonder tile and has no road yet.

| Source | Caller and trigger | Tile | Charge | `RoadBuilt.by` |
|---|---|---|---|---|
| City Center | cities.md, founding (CITY-030 step 4), before `CityFounded` | the City Center | — | `city` |
| District site | districts-buildings-wonders.md, site created (DIST-270) | the site tile (none on a Harbor's water tile) | — | `city` |
| Wonder site | districts-buildings-wonders.md, wonder site created (DIST-770 applying DIST-270) | the site tile (none on a Coast tile) | — | `city` |
| Rome | civilizations.md, `romeCityLinks` on `CityFounded` and on `CityTransferred` to Rome (CIV-710, CIV-720) | every tile of the path to the nearest Roman city, both City Centers included | — | `city` |
| Trader | trade.md, the shuttle (TRADE-620) | every land tile the Trader enters | — | `trader` |
| Builder | `BuildRoad` (TILE-830), from `tech.the_wheel` | own or unowned land | 0 | `builder` |
| Legion | `BuildRoad` (TILE-830) | own or unowned land | 1 | `legion` |

### 3.13 Ruleset fields

Amounts in tenths (`T10`) and movement in quarter points (`Q4`), as every converted ruleset value (architecture.md 3.7). The JSON schemas of the content work package follow these definitions; field lists for files this document owns (`terrains.json`, `features.json`, `resources.json`, and every record of `improvements.json`) come only from here.

```ts
type Relief = 'flat' | 'hills';                    // land relief a feature, resource or improvement can use
interface TileKind { terrain: TerrainId; relief: Relief }   // a tile without a feature; water terrains use 'flat'

interface TerrainDef {                             // terrains.json, table 3.1
  id: TerrainId;
  kind: 'land' | 'relief' | 'water';               // 'relief' = ter.hills, ter.mountain
  yields: YieldAmounts;                            // for a relief: added to the base land terrain (TILE-200 part 2)
  moveCost: Q4 | null;                             // TILE-300 term: MOVE_COST_BASE (land), MOVE_COST_HILLS (hills), MOVE_COST_WATER (water); null = impassable
  workable: boolean;                               // TILE-050
  defence: number;                                 // combat strength, UNIT-480; for a relief: added
}

interface FeatureDef {                             // features.json, table 3.2
  id: FeatureId;
  validTerrains: TerrainId[];                      // TILE-020
  validReliefs: Relief[];                          // every terrain x relief pair is valid
  needsRiver: boolean;                             // floodplains: hasRiver(t)
  forbidsRiver: boolean;                           // oasis: no river edge
  forbidsWaterOrOasisNeighbour: boolean;           // oasis: no adjacent coast, ocean or lake tile and no adjacent oasis
  latBelowPermille: number | null;                 // rainforest 350 (map.md's lat < 350); read by map.md only
  yields: YieldAmounts;                            // added to the terrain (TILE-210)
  moveCost: Q4 | null;                             // added (TILE-300): MOVE_COST_FEATURE or 0; null = impassable (ice)
  removeAbility: AbilityId | null;                 // TILE-700 (AbilityId: ARCH 3.5); null = never removable
  removal: 'production' | 'food' | 'half' | null;  // TILE-720: Y production, Y food, Y/2 of each
  defence: number;                                 // combat strength, UNIT-480; added to the terrain's
}

interface ResourceDef {                            // resources.json, table 3.4
  id: ResourceId;
  class: 'bonus' | 'luxury' | 'strategic';
  placed: boolean;                                 // false for res.cinnamon, res.cloves (TILE-400)
  placedOnTiles: TileKind[];                       // TILE-420: tiles without a feature
  placedOnFeatures: FeatureId[];                   // TILE-420: any tile with one of these features
  yields: YieldAmounts;
  landImprovement: ImprovementId | null;           // TILE-430, TILE-510 rule 3
  waterImprovement: ImprovementId | null;          // res.oil: imp.offshore_platform; sea resources: imp.fishing_boats
  revealTech: TechId | null;                       // strategic resources only (TILE-410)
  harvest: { yield: 'food' | 'production' | 'gold'; tech: TechId | null } | null;  // bonus only (TILE-750, TILE-760); tech null = none needed
}

interface ImprovementDef {                         // improvements.json, table 3.5
  id: ImprovementId;
  tech: TechId | null;                             // TILE-530; null = from the start
  buildable: boolean;                              // false for imp.road, imp.barbarian_camp, imp.tribal_village
  domain: 'land' | 'water';                        // TILE-510 rule 2
  resources: ResourceId[];                         // TILE-510 rule 3: the resources it works
  withoutResource: { tiles: TileKind[]; features: FeatureId[] } | null;  // TILE-510 rule 4; null = only on its resources
  yields: YieldAmounts;
  housing: T10;                                    // 5 = IMPROVEMENT_HOUSING (TILE-550); 0 otherwise
  loot: boolean;                                   // TILE-920; false for imp.fort
  builtBy: UnitTypeId[];                           // table 3.9
}
```

The `moveCost` fields hold the section 4 constants in `Q4` (`MOVE_COST_BASE`, `MOVE_COST_HILLS`, `MOVE_COST_FEATURE`, `MOVE_COST_WATER`) and `housing` holds `IMPROVEMENT_HOUSING`; the content check fails when a field differs from its constant, so the constant is what tuning changes.

**Matching `withoutResource`.** A tile with no feature matches when its `{terrain, relief}` is in `tiles`; a tile with a feature matches when the feature is in `features`. When the tile has `feat.woods`, `feat.rainforest` or `feat.marsh` that is not in `features` and its `{terrain, relief}` is in `tiles`, validation refuses with `ERR_TILES_FEATURE_BLOCKS` (TILE-520); any other mismatch is `ERR_TILES_INVALID_TERRAIN`. The records are:

| Improvement | `withoutResource.tiles` | `withoutResource.features` |
|---|---|---|
| `imp.farm` | flat grassland, flat plains | `feat.floodplains` |
| `imp.mine` | hills on grassland, plains, desert, tundra, snow | none |
| `imp.lumber_mill` | none | `feat.woods` |
| `imp.fort` | flat or hills on grassland, plains, desert, tundra, snow (10 pairs) | `feat.woods`, `feat.rainforest`, `feat.marsh`, `feat.floodplains`, `feat.oasis` |
| every other buildable improvement | `withoutResource` is null | |

`imp.road`, `imp.barbarian_camp` and `imp.tribal_village` have records with `tech` null, `buildable` false, `domain` `'land'`, `resources` empty, `withoutResource` null, zero `yields`, `housing` 0, `loot` false and `builtBy` empty (REG-400 needs a record for every registry row; their rules are TILE-800, world.md and this table).

**Abilities.** The records of `abilities.json` that this document owns (REG 3.17 rows with Owner tiles-improvements.md) carry, beyond the common ability fields of the content work package: the removal abilities `{id, tech, feature}` (table 3.2: `abl.remove_woods` `feat.woods`, `abl.remove_rainforest` `feat.rainforest`, `abl.remove_marsh` `feat.marsh`); the improvement upgrades `{id, tech, improvement, yields}` (table 3.6).

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `MOVE_COST_BASE` | 1 | MP | fixed | Civ VI Terrains.xml (`MovementCost` 1) |
| `MOVE_COST_HILLS` | 1 | MP | 1 | Civ VI (hills `MovementCost` 2) |
| `MOVE_COST_FEATURE` | 1 | MP | 1 | Civ VI Features.xml (`MovementChange` 1 for woods, rainforest, marsh) |
| `MOVE_COST_RIVER` | 2 | MP | 1 to 3 | Civ VI GlobalParameters `MOVEMENT_RIVER_COST` 2; tech-arch.md 3.6 |
| `MOVE_COST_WATER` | 1 | MP | fixed | Civ VI |
| `ROAD_COST_TIER1` | 1 | MP | fixed | Civ VI ancient road |
| `ROAD_COST_TIER2` | 1 | MP | fixed | Civ VI medieval road (bridges) |
| `ROAD_COST_TIER3` | 0.5 | MP | 0.5 to 0.75 | trade-citystates-wonders.md 3.2 |
| `ROAD_COST_TIER4` | 0.25 | MP | 0.25 to 0.5 | trade-citystates-wonders.md 3.2 (Civ VI GS railroad value) |
| `ROAD_TIER2_ERA` | 1 (Classical) | eraIndex | 1 to 2 | technology.md table 3.7 |
| `ROAD_TIER3_ERA` | 3 (Renaissance) | eraIndex | 3 to 4 | technology.md table 3.7 |
| `ROAD_TIER4_ERA` | 5 (Modern) | eraIndex | 5 | technology.md table 3.7 |
| `BUILDER_COST_BASE` | 40 | production | 30 to 50 | canonical ruling A4 |
| `BUILDER_COST_STEP` | 3 | production per Builder trained | 0 to 5 | canonical ruling A4 |
| `BUILDER_CHARGES` | 3 | charges | 2 to 4 | canonical ruling A4; Civ VI |
| `BUILDER_MOVES` | 2 | MP | 2 | Civ VI Units.xml |
| `BUILDER_SIGHT` | 2 | tiles | 2 | Civ VI Units.xml |
| `HARVEST_GOLD_MULTIPLIER` | 2 | x chop amount | 2 | Civ VI Resources.xml (gold 40 vs food 20) |
| `IMPROVEMENT_HOUSING` | 0.5 | housing | 0.5 | Civ VI (`Housing` 1 per 2 tiles); districts.md 3.6 |
| `AUTOMATION_SEARCH_RADIUS` | 6 | tiles from an own City Center | 4 to 8 | design |

Constants this document reads from their owners (not redefined here): `CHOP_PCT_OF_DISTRICT_COST` (28), `DIST_BASE_COST` (75) and `DIST_ERA_STEP_PCT` (60) (TILE-710), `PILLAGE_LOOT_BASE` (20) and `PILLAGE_LOOT_PER_ERA` (10) (TILE-920), all districts-buildings-wonders.md; `LUXURY_AMENITY` and `LUXURY_CITIES` (TILE-460), cities.md; `EAGLE_BUILDER_CHARGES` and `LEGION_CHARGES` (TILE-610), civilizations.md.

## 5. Edge cases

- **Last charge.** A Builder with 1 charge builds a Farm: `ImprovementBuilt` is emitted, then the Builder is removed with cause `consumed` (TILE-660). Undo is not possible.
- **Hidden strategic resource under an improvement.** A civilization without `tech.bronze_working` builds a Mine on grassland hills that hold Iron: it is a plain hills Mine (2 F, 2 P). When the civilization learns Bronze Working, the same Mine becomes an Iron source and the tile shows 2 F, 2 P, 1 S, from the next yield computation, with no action.
- **Hidden resource under the wrong improvement.** A Farm on flat plains with hidden Niter stays a Farm after Machinery reveals Niter; it is not a source until the player builds a Mine there (replacing the Farm, TILE-560).
- **Strategic resource visible to the owner but not to a viewer.** B's mined Iron on grassland hills yields 2 F, 2 P, 1 S to B's city (`civ` = owner, TILE-220). A, without Bronze Working, sees 2 F, 2 P in the tooltip and in its AI view (`tileYield(..., A)`), so the hidden Iron never leaks.
- **Wooded hills and a Mine.** `BuildImprovement {imp.mine}` on grassland hills with woods is refused with `ERR_TILES_FEATURE_BLOCKS {feature: feat.woods, yield}`. After `RemoveFeature` (Y production) the Mine is valid. Total: 2 charges, as in Civ VI's best play.
- **Resource on a feature.** Silk in woods cannot have its woods removed (`ERR_TILES_RESOURCE_PRESENT`); its Plantation keeps the woods. Deer, Furs, Ivory, Spices, Dyes, Bananas, Diamonds and Rice behave the same.
- **Bananas.** Harvesting Bananas (20 food in the Ancient era) leaves a rainforest tile; removing the rainforest then pays 10 P + 10 F: two charges, two yields.
- **Era change between plans.** The chop amount uses the era at the moment of the command. A civilization that enters the Classical era mid-turn chops for 35, not 20.
- **Tile flips while a Builder stands on it.** If the tile becomes foreign (culture, purchase, capture), every charge action and repair there is refused with `ERR_TILES_NOT_OWN_TILE`; `BuildRoad` too, because the tile is owned by another civilization.
- **Razed city.** Its tiles become unowned and every improvement in its territory, pillaged or not, is removed (TILE-570, CITY-870); roads, features and resources stay. A civilization that later claims such a tile finds no improvement and must build one.
- **Pillaged improvement replaced.** A Builder may build a different valid improvement on a pillaged tile for 1 charge (TILE-560); the result is not pillaged.
- **Pillaged luxury.** The owner loses the source at once; if it was the only copy, the amenity disappears from the next yield computation and cities.md re-distributes.
- **Fort on hidden Oil.** A Fort on flat tundra with hidden Oil is valid; after `tech.steel` it stays a Fort and the Oil is not a source until an Oil Well replaces the Fort.
- **Legion with no charge left.** It remains a normal melee unit; its charge actions are refused with `ERR_TILES_NO_CHARGES`; it can still repair.
- **Captured Builder.** It keeps its charges (TILE-610). Its new owner's `buildersTrained` does not change.
- **Enemy roads.** An invader uses the defender's roads at the invader's own tier (TILE-330). Roads cannot be removed to stop it.
- **River crossing at a river mouth.** A move between a land tile and a water tile never pays `MOVE_COST_RIVER`; embarking costs are units-combat.md's.
- **Floodplains and fresh water.** Floodplains always lie next to a river, so a floodplains tile always has fresh water through `hasRiver`.
- **Eurekas from improvements.** `own_improvement` predicates count pillaged improvements (TECH-430); building, pillaging and repairing do not re-trigger an already boosted tech.
- **City Center on a resource.** A city founded on Wine, or on Horses once Animal Husbandry is known, makes its City Center a source at once without an improvement (TILE-430 case 1, CITY-080); founding keeps the resource and removes the woods, rainforest or marsh (TILE-780).
- **Hidden resource under a district.** A district site on grassland hills with hidden Iron: after Bronze Working the tile is still not an Iron source (TILE-430: a district tile is never a source; DIST-250).
- **Chop into a project.** A chop while `proj.utopia` or a space component is `queue[0]` adds to that project's progress (TILE-730, CITY-680); there is no exception for projects.
- **Harbor and Coast wonder sites.** DIST-270 calls `addRoad` on the water tile; it returns false and emits nothing (TILE-820).
- **Pyramids completed with Builders in the field.** A's Builders with 2 and 1 charges become 3 and 2 at completion (TILE-615); A's next trained Builder has 4 (TILE-610). A's Legion is unchanged.
- **Aztec captive Builder.** An Eagle Warrior's kill spawns a Builder with `EAGLE_BUILDER_CHARGES` = 2 charges, 3 with `won.pyramids` (TILE-610, CIV-240); `buildersTrained` is unchanged.
- **Captured Oil Well without Steel.** B captures a city whose flat desert tile holds Oil under an Oil Well; B lacks `tech.steel`, so the Oil is hidden from B: the tile yields 2 P (Oil Well +2 P, no Oil yield), is not an Oil source and can be repaired after a pillage (TILE-575). Once B learns Steel it yields 5 P and is a source.
- **Captured Pasture before Animal Husbandry.** The Pasture on Cattle keeps its +1 P and 0.5 housing for a captor without Animal Husbandry (TILE-575); the captor cannot build a new Pasture elsewhere.
- **Pillaged improvement chopped away.** A pillaged Lumber Mill whose woods are removed is removed too, and `Tile.pillaged` becomes false; `TileChanged` lists `feature`, `improvement` and `pillaged` (TILE-500, TILE-740).
- **Traded luxury lost.** A trades its only Silk to B, then the Silk tile is pillaged: the delivery misses (DIP-680), so `availableCopies(A)[res.silk]` stays 0, never -1, and B's falls to 0 until A repairs the Plantation or the deal ends `resourceLost` (TILE-450).
- **Automated Builder with nothing to do.** `planAutomation` puts it to sleep (TILE-680); it no longer counts as automated, and the end-turn blocker ignores it while it sleeps (TILE-690).
- **City-state placement on a wooded resource.** CS-120 places a Plantation on Silk in woods: `placeImprovement` keeps the woods (TILE-520, TILE-565), so CS-120's "feature removed first" clause never applies to a resource improvement.
- **Placement without a resource over woods.** `placeImprovement` of a Farm on flat plains with woods and no visible resource removes the woods with no yield and no `FeatureRemoved`; `TileChanged` lists `feature`, `improvement` and `pillaged` (TILE-565). The same call on grassland hills with woods is invalid (Farms need flat land) and changes nothing.
- **City-state repair under threat.** Whether a pillaged improvement in a city-state's territory is repaired this round (no unit at war with it within distance 1) is CS-120's test; `repairImprovementAt` repairs whenever the improvement is pillaged (TILE-945).
- **`ImprovementBuilt` without a unit.** A city-state's placement emits `unit: null` (TILE-565). Its readers use only `tile`, `improvement` and `civ`; technology.md's `own_improvement` predicates never fire for a city-state, which never researches (CS-020).

## 6. Interactions

- **content-registry.md (REG):** every content ID; REG section 5 (hidden strategic resources); REG-040 makes this document the owner of `ter`, `feat` and `res` and of the field lists of section 3.13. Owners: `imp.fort` (units-combat.md, combat effect) is a registry row owned elsewhere; this document owns `imp.road` (Traders lay roads under trade.md TRADE-620, through `addRoad`). This document owns the construction, placement, movement and pillage rules of both (TILE-800 to TILE-850, TILE-950) and their record shape (section 3.13).
- **technology.md (TECH):** improvement unlocks and upgrades (TECH-500, TECH-520), feature removal permissions, strategic reveal (TECH-510), harvest permissions (TECH table 3.6), road tiers by era (TECH table 3.7, whose road-tier rows name this document as owner, not trade.md: the tier rules are TILE-320 to TILE-330 and table 3.8). Eurekas read `ImprovementBuilt` (`own_improvement` predicates: Masonry, The Wheel, Iron Working, Horseback Riding, Shipbuilding, Apprenticeship, Mass Production, Rifling, Steel, Combustion); a hidden Iron or Coal under a Mine becomes a resource Mine when its reveal tech completes, with no `ImprovementBuilt` (section 5), so technology.md also evaluates the `own_improvement` predicates of `tech.the_wheel` (`on_resource`), `tech.iron_working` (`res.iron`), `tech.rifling` (`res.niter`, reachable through a Niter Mine gained with a captured city) and `tech.steel` (`res.coal`) after the owner's `TechResearched` (TECH table 3.4, "Evaluated after").
- **map.md (MAP):** generates terrain, relief, features, rivers, lakes and resources within TILE-020, TILE-120 and TILE-420; map.md table 3.6 ("Eligible tiles") copies table 3.2 "Valid on", which wins where they differ; map.md table 3.7 lists no tiles and reads table 3.4 "Placed on" (TILE-420, MAP-710); places natural wonders; visibility and sight heights.
- **cities.md (CITY):** worked tiles and the yield of worked tiles (TILE-200, TILE-220), the City Center tile yield (TILE-270) and City Center sources (CITY-080, TILE-430), housing from improvements (TILE-550, sum and floor), luxury amenities (CITY-450, reading `availableCopies`, TILE-450, TILE-460), lump chop and harvest yields (CITY-680 production, CITY-390 food; TILE-730), `buildersTrained` (TILE-600), Builder purchase, freshwater and coastal housing (TILE-100, TILE-110), territory and ownership changes, raze (CITY-870 step 2 removes each territory tile's improvement through `removeImprovement` and lists the returned fields in its `TileChanged`; roads stay; TILE-570), founding (CITY-030 step 4 calls `clearTileForSite` with `keepResource: true` and `addRoad`, TILE-780, TILE-810).
- **districts-buildings-wonders.md (DIST):** district and wonder site creation removes features, bonus resources and improvements without yield and lays a road (DIST-270, DIST-770 calling `clearTileForSite` and `addRoad`; TILE-580, TILE-780, TILE-810); adjacency reads Mines, Quarries, Lumber Mills, woods, rainforest, mountains, rivers and strategic resources from this document's tile state (whether a pillaged improvement counts for adjacency is DIST's rule); the `Pillage` command and district pillage (TILE-900); loot constants (DIST-650, TILE-920); the chop base (DIST-900, implemented as `chopBase` in `rules/tiles`, TILE-710); Aqueduct placement uses TILE-100; `won.pyramids` gives `charges.flat {unit.builder, +1}` (TILE-610) and the one-time grant `builderCharges {1}` (DIST-860, TILE-615); `won.ruhr_valley` uses the `tile.improvement` condition (TILE-230); Shipyard and Seaport coast-tile yields are tile effects (TILE-200).
- **units-combat.md (UNIT):** movement payment, full-movement rule, zone of control, embarkation, Ocean entry and pathfinding using `stepCost` (TILE-370) as the land step cost; `promo.alpine` and `promo.ranger` use `moves.ignoreTerrain` (TILE-350); terrain defence: UNIT-480 applies the `defence` values of tables 3.1 and 3.2; strategic supply slots from `availableCopies` (TILE-450, TILE-470); who may pillage, its movement cost and healing (TILE-900); civilian capture (TILE-610); upgrade into or out of a Legion sets charges from `initialCharges` (TILE-610); Fort combat effect and Fort placement (TILE-950, TILE-560: an existing improvement is replaced).
- **trade.md (TRADE):** traders lay roads by calling `addRoad` with `by: 'trader'` (TRADE-620, TILE-820); `abl.build_road` row; trade-route paths use TILE-300 costs where trade.md says so.
- **world.md (WORLD):** natural wonder tile yields and adjacent-tile effects (TILE-060, TILE-200); Alpine Training `moves.ignoreTerrain {hills}` (WORLD-650, TILE-350); barbarian pillage gets no loot (TILE-920); tribal-village Builder rewards (TILE-600, TILE-610); an unentered village tile (`state.world.villages`) takes no improvement (WORLD-560, TILE-510 rule 1, table 3.11 check 6).
- **religion.md (REL):** `bel.stone_circles`, `bel.god_of_the_sea` (tile effects conditioned on improvements, TILE-230); `bel.fertility_rites` free Builder (TILE-600, TILE-610); missionary charges stay religion.md's (REL-630).
- **civilizations.md (CIV):** `unit.legion` charges (`LEGION_CHARGES`, CIV-730) and stats (table 3.9); `civ.korea` Mine science and Farm food (CIV-300, TILE-230); `civ.aztec` luxury city count (CITY-450); `civ.rome` roads on the path between Roman cities (CIV-720 calling `addRoad`, TILE-810); `unit.eagle_warrior` Builder spawns with `EAGLE_BUILDER_CHARGES` (CIV-240, TILE-610).
- **city-states.md (CS):** `cs.zanzibar` luxuries and suzerain resource copies as `resource.copy` effects (CS-530, TILE-450); `cs.auckland` worked-coast production (tile effect); city-state units use the world era for road tiers (CS-030, TILE-330) and gain no pillage loot (TILE-920); self-improving tiles without Builders: CS-080 places the starting improvements through `placeImprovement` with `emit` false, and CS-120 places improvements through `placeImprovement` with `emit` true and repairs through `repairImprovementAt` in round step 15 (TILE-565, TILE-945); CS-120's tech test (CS-020), territory scope and "no unit at war within distance 1" repair condition stay city-states.md's.
- **diplomacy.md (DIP):** resource deals add and remove available copies as `resource.copy` effects with counts +1 and -1 (DIP-680, TILE-450); deal validity reads own sources (`resourcesOf`, DIP-640).
- **eras-ages.md (ERA):** civ era for chop amounts, pillage loot and road tiers (ERA-040); world era for non-major road tiers (TILE-330); `ded.monumentality` Builder movement and faith purchase.
- **ai.md (AI):** Builder jobs and the automation search radius (AI-380, TILE-680); AI chops and harvests (AI-390) read `chopAmount`.
- **architecture.md (ARCH):** `Tile` fields `terrain`, `relief`, `feature`, `resource`, `rivers`, `naturalWonder`, `improvement`, `pillaged`, `road`, `owner`, `city`; `Unit.charges`, `Unit.moves`, `Unit.order`; commands `BuildImprovement`, `BuildRoad`, `RemoveFeature`, `HarvestResource`, `RepairImprovement`, `Pillage`, `SetUnitOrder`; events `ImprovementBuilt`, `RoadBuilt`, `FeatureRemoved`, `ResourceHarvested`, `ImprovementRepaired`, `Pillaged`, `TileChanged`, `UnitRemoved`, `UnitOrderChanged`, `EffectGranted`; selector `resourcesOf`; the `tiles` system at order 50 and `movement` at 60 (Table 3.1b). **Contract additions** made by the contract work package for this document:
  - effect kind `moves.ignoreTerrain {what}` (TILE-350), condition kind `tile.improvement {improvement}` (TILE-230), effect kind `resource.copy {resource, count}` with a signed `count` (TILE-450; shared with city-states.md and diplomacy.md);
  - exported selectors `tileYield`, `canBuild`, `chopAmount`, `chopBase`, `resourcesOf`, `availableCopies`, `isSource` (TILE-280) and `stepCost` in `rules/movement` (TILE-370);
  - exported functions `addRoad` (TILE-820), `clearTileForSite` (TILE-780), `removeImprovement` (TILE-570), `placeImprovement` (TILE-565), `repairImprovementAt` (TILE-945), `initialCharges` (TILE-610) and `pillageImprovement` (TILE-900), all named in the `tiles` row of Table 3.1b;
  - event payload in 3.10: `ImprovementBuilt {tile, improvement, civ, unit: UnitId | null}`, where `unit` is null when `placeImprovement` emits it (TILE-565); its consumers (technology.md's `own_improvement` predicates, art-audio.md's build animation and sound, ui-ux.md's tutorial trigger) read only `tile`, `improvement` and `civ`;
  - Table 3.6 write ownership, after map generation: `Tile.road` is written by `tiles` alone, through `addRoad` (trade, districts, cities and abilities call it); `Tile.feature`, `Tile.resource`, `Tile.improvement` and `Tile.pillaged` by `tiles` alone (site creation and founding through `clearTileForSite`, raze through `removeImprovement`, city-state placement through `placeImprovement`, every repair through `repairImprovementAt`); `Unit.charges` of the units with build actions (table 3.9) by `tiles` for build actions and TILE-615 grants, and otherwise only at creation or type change with the value of `initialCharges`; the `tiles` build handlers may set the acting unit's `moves` to 0 and clear its `goto` order (TILE-640);
  - the engine helper `createUnit` takes the new unit's `charges` (callers pass `initialCharges`, TILE-610);
  - a `tiles` reaction to `EffectGranted` for the grant `builderCharges {amount}` (TILE-615);
  - the invariants of TILE-590.

## 7. Player-facing information

- **Tile tooltip** (hover): terrain, relief, feature, river, fresh water, resource (with "hidden" never shown to a civilization that cannot see it), improvement (with "Pillaged"), road, owner and city. Yields as a `Breakdown` per yield type, in TILE-200 order, computed for the viewer on a tile the viewer does not own (TILE-220), for example "Plains 1 F 1 P", "Hills +1 P", "Woods +1 P", "Iron +1 S", "Mine +1 P", "Apprenticeship: Mine +1 P", "Mount Kilimanjaro +2 F". Values show one decimal only where fractional.
- **Movement cost:** the path preview shows turns and, on hover over a step, its cost `Breakdown` in MP: "Flat 1", "Hills +1", "Woods +1", "River crossing +2", or "Road (Paved, tier 3) 0.5" when the road cost applies, and "Ignored: Hills (Alpine)" for a term that a TILE-350 effect sets to 0 (a 0 part labelled with its source, TILE-370). A step shows the road breakdown only when it is the cheaper one (TILE-370).
- **Resource tooltip and Civilopedia page:** class, tile yield, improvement and techs needed, improved yield, harvest yield and tech (bonus), "Amenity: +`LUXURY_AMENITY` to up to `LUXURY_CITIES` cities" with the values of cities.md's constants (luxury; "+1 to up to 4 cities" at the initial values), "Supplies: Swordsman, Man-at-Arms, Knight, Cuirassier" (strategic, from units-combat.md), and placement terrains.
- **Builder unit panel:** charges left as pips; one button per action with its hotkey. Each button shows, before clicking: Build: the tile's yield after the improvement and the change ("+1 P, +0.5 housing"), and "Replaces Farm" when replacing. Remove feature: "Woods: +35 production to Rome (Library 40/70)". Harvest: "Wheat: +35 food to Rome". Road: "Ends the Builder's turn; no charge". Repair: "Restores Farm (+1 F, +0.5 housing); no charge". A disabled button shows its table 3.11 reason; `ERR_TILES_FEATURE_BLOCKS` reads "Remove the Woods first (+35 production)".
- **Builder lens** (ui-ux.md): own tiles where an improvement is available, coloured by improvement, with resource tiles that are not yet sources highlighted; pillaged improvements marked. **Resource lens:** every visible resource, its class and whether it is a source.
- **City screen:** housing breakdown lists "Improvements 3.5 (7 x 0.5)", floored by cities.md; the amenity breakdown lists each luxury with its source ("Silk: own source", "Cloves: Zanzibar").
- **Notifications** (G8 classes): improvement pillaged (alert to the owner, from `Pillaged`); repair finished (info); advisor warning "Builder idle with charges while the city works an unimproved resource"; strategic or luxury source lost (from units-combat.md and cities.md). **Turn summary:** "Builder has nothing to do" for each automated Builder that `planAutomation` put to sleep (TILE-680).
- **Civilopedia:** terrain, feature, resource and improvement pages generated from tables 3.1 to 3.6, including the road tier table 3.8 and the chop table 3.7.

## 8. AI hooks

The decisions below are made in ai.md; this document supplies the data and the selectors of TILE-280 and TILE-370 (`tileYield`, `canBuild`, `chopAmount`, `resourcesOf`, `availableCopies`, `isSource`, `stepCost`). The AI evaluates a tile it does not own with `tileYield(..., itself)` (TILE-220), so it never uses resources hidden from it.

- **Builder count and production:** how many Builders each city trains or buys (ai.md build utility), with `BUILDER_COST_STEP` escalation.
- **Builder jobs:** score improving a worked or soon-worked tile (yield gain under the AI's yield weights, +housing), making a luxury or strategic source (amenity need, slot shortage), repairing pillaged improvements (high priority after war), and roads between own cities that lack a connecting road; never on a tile in danger (ai.md danger map).
- **Chop and harvest:** spend a charge on `RemoveFeature` or `HarvestResource` when the yield finishes or advances a wanted item (wonder in a race, district, settler) by at least one turn, or clears a planned district site; never remove woods a planned Holy Site needs for adjacency (districts.md 3.10).
- **Forts:** at most one per border chokepoint during a defensive war; optional.
- **Pillage targets:** value of loot (TILE-920), denial of luxury and strategic sources, and healing (units-combat.md).
- **Automation for the human** (TILE-680) uses the same job scoring with chops and harvests disabled.
- **Movement:** pathfinding and threat estimates use `stepCost` (TILE-370) at the AI's own road tier.

## 9. Test scenarios

Tiles in the examples are named; a river edge is written `A|B`. All amounts are shown in whole units; tests compare tenths.

1. **Legal combinations.** Given the ruleset and 100 generated maps of each size and type, when every tile is checked, then every feature satisfies table 3.2 "Valid on", every resource satisfies table 3.4 "Placed on", every water tile adjacent to land is `ter.coast` or `ter.lake`, and every floodplains tile has `hasRiver`.
2. **Additive yields.** Given an owned plains hills tile with woods and no resource, when its yield is computed, then the food `Breakdown` is [Plains 10] = 10 and the production `Breakdown` is [Plains 10, Hills 10, Woods 10] = 30 tenths (1 F, 3 P).
3. **Plantation on Wine.** Given civilization A knows `tech.pottery` and owns flat plains with Wine, and A's Builder (3 charges, 2 moves) stands on it, when A sends `BuildImprovement {unit, imp.plantation}`, then the tile yields 2 F, 1 P, 3 G (resource plus improvement: +1 F, +3 G), its city's improvement housing rises by 0.5, the Builder has 2 charges and 0 moves, A has a Wine source, and `ImprovementBuilt {tile, imp.plantation, civ: A, unit}` is emitted.
4. **Hidden Iron.** Given A knows `tech.mining` but not `tech.bronze_working` and owns grassland hills with Iron, when A builds a Mine there, then the tile yields 2 F, 2 P and `resourcesOf(A)[res.iron]` is 0; when A then learns Bronze Working, the tile yields 2 F, 2 P, 1 S and `resourcesOf(A)[res.iron]` is 1, with no other command.
5. **Mine upgrades.** Given A knows `tech.mining`, `tech.apprenticeship` and `tech.industrialization` and owns a Mine on plains hills (no resource), when the yield is computed, then production is [Plains 10, Hills 10, Mine 10, Apprenticeship 10, Industrialization 10] = 50 tenths and food is 10.
6. **Wooded hills.** Given A knows `tech.mining`, is in the Classical era and owns grassland hills with woods, with a Builder with 3 charges on it, when A sends `BuildImprovement {imp.mine}`, then it is refused with `ERR_TILES_FEATURE_BLOCKS {feature: feat.woods, yield: 350}` and nothing changes; when A sends `RemoveFeature`, then the tile's city receives 35 production (`FeatureRemoved` with `gained.production = 350`), the Builder has 2 charges and 0 moves; on the next turn `BuildImprovement {imp.mine}` succeeds, leaving 1 charge, and the tile yields 2 F, 2 P.
7. **Rainforest in the Renaissance.** Given A is in the Renaissance era and its Builder stands on own plains rainforest without a resource, when A sends `RemoveFeature`, then `gained` is food 300 and production 300 tenths, both credited to the tile's city, and the tile becomes flat plains (1 F, 1 P; movement cost 1).
8. **Harvest Copper, keep the Mine.** Given A is in the Medieval era, knows `tech.mining` but not `tech.apprenticeship`, and owns a Mine on plains hills with Copper, with a Builder (1 charge) on it, when A sends `HarvestResource`, then A's treasury gains 90 gold (`ResourceHarvested`, `gained.gold = 900`), `Tile.resource` is null, the Mine remains (now a hills Mine), the tile yields 1 F, 3 P, and the Builder is removed with `UnitRemoved` cause `consumed` after `ResourceHarvested`.
9. **Harvest refusals.** Given A owns flat plains with Wine and a Builder on it, when A sends `HarvestResource`, then it is refused with `ERR_TILES_NOT_HARVESTABLE`; given the tile instead has Cattle and A does not know `tech.animal_husbandry`, then it is refused with `ERR_TILES_TECH_REQUIRED {tech: tech.animal_husbandry}`.
10. **Movement and road tiers.** Map, one row: `A | B C`, with a river on edge A|B; A flat grassland, B grassland hills with woods, C flat plains; all three have roads. For a unit of a civilization in the Ancient era: step A→B costs 3 MP (road 1 + river 2; off-road would be 1 + 1 + 1 + 2 = 5), B→C costs 1. In the Classical era: A→B 1, B→C 1. In the Renaissance era: A→B 0.5 (2 Q4), B→C 0.5. In the Modern era: 0.25 each (1 Q4). Without roads, in any era: A→B 5, B→C 1, C→B 3.
11. **Fresh water and coast.** Map: tile L is `ter.lake`; tile G (flat grassland) is adjacent to L and to no river, coast or oasis; tile H is adjacent to a `ter.coast` tile only. Then `hasFreshWater(G)` is true and `isCoastal(G)` is false; `hasFreshWater(H)` is false and `isCoastal(H)` is true.
12. **Pillage and repair.** Given B, a major civilization, is at war with A, B is in the Medieval era, A does not know `tech.education`, and B's Swordsman stands on A's Farm on flat grassland (worked by A's city), when B pillages it, then B gains 40 gold (`Pillaged` with `loot.gold = 400`), the tile yields 2 F, A's city loses 0.5 improvement housing before flooring, and a second pillage of the tile is refused (TILE-930); when, after B leaves, A's Builder (2 charges) on the tile sends `RepairImprovement`, then `Tile.pillaged` is false, the tile yields 3 F, the Builder still has 2 charges and has 0 moves, and `ImprovementRepaired` is emitted.
13. **Pillaged luxury.** Given A's only Silk source is pillaged, when `resourcesOf(A)` is read, then `res.silk` is 0 and the Silk amenity is absent from A's cities' next amenity computation.
14. **Builder road.** Given A does not know `tech.the_wheel` and its Builder stands on an unowned flat tile without a road, when A sends `BuildRoad`, then it is refused with `ERR_TILES_TECH_REQUIRED {tech: tech.the_wheel}`; after A learns The Wheel, `BuildRoad` succeeds: `Tile.road` is true, `RoadBuilt {tile, by: 'builder'}` is emitted, the Builder keeps its 3 charges and has 0 moves. On a tile owned by another civilization it is refused with `ERR_TILES_NOT_OWN_TILE`.
15. **Fort by Legion.** Given Rome knows `tech.machinery` and its Legion (1 charge) stands on own grassland hills with woods, when Rome sends `BuildImprovement {imp.fort}`, then the Fort is built keeping the woods, the Legion has 0 charges and is not removed, and a further `RemoveFeature` is refused with `ERR_TILES_NO_CHARGES`. Given the Legion instead sends `BuildImprovement {imp.farm}`, it is refused with `ERR_TILES_UNIT_CANNOT`.
16. **Resource tile accepts only its improvement.** Given A owns flat grassland with Cattle and knows `tech.animal_husbandry`, when A sends `BuildImprovement {imp.farm}`, then it is refused with `ERR_TILES_RESOURCE_NEEDS {improvement: imp.pasture}`.
17. **Fishing Boats while embarked.** Given A knows `tech.sailing` and `tech.navigation` and its Builder is embarked on an own coast tile with Fish, when A sends `BuildImprovement {imp.fishing_boats}`, then the tile yields 3 F, 3 G (coast 1 F 1 G, Fish 1 F, Fishing Boats 1 F, Navigation +2 G). Given instead the Builder stands on an own land tile next to the Fish, the same command is refused with `ERR_TILES_WRONG_DOMAIN`, because a build action always targets the unit's own tile.
18. **Automation never chops.** Given an automated Builder whose only reachable jobs are a chop of own woods and a Farm on own flat grassland, when `planAutomation` runs, then its commands contain `BuildImprovement {imp.farm}` and no `RemoveFeature` or `HarvestResource`.
19. **Pyramids charges.** Given A owns a Builder with 2 charges and a Legion with 1 charge, when A completes `won.pyramids` (`EffectGranted` with the grant `builderCharges {amount: 1}`, TILE-615) and then trains a Builder, then the old Builder has 3 charges, the new Builder has 4 (`BUILDER_CHARGES` 3 + `charges.flat` 1, TILE-610) and the Legion still has 1.
20. **City Center source (TILE-430, CITY-080).** Given A knows `tech.animal_husbandry` and its Settler stands on flat grassland with Horses, when A founds a city there, then `resourcesOf(A)[res.horses]` is 1 while `Tile.improvement` is null. Given instead A does not know Animal Husbandry, it is 0 after founding and becomes 1 when A learns it, with no other command.
21. **Harvest Fish while embarked (TILE-630, TILE-760, TILE-770).** Given A is in the Classical era and knows `tech.sailing`, and its embarked Builder (3 charges) stands on an own coast tile with Fish and an unpillaged Fishing Boats (tile 3 F, 1 G), when A sends `HarvestResource`, then `ResourceHarvested` has `gained.food = 350` for the tile's city, `Tile.resource` and `Tile.improvement` are null and `Tile.pillaged` is false, `TileChanged` lists `resource` and `improvement`, the tile yields 1 F, 1 G, the city's improvement housing falls by 0.5, and the Builder has 2 charges and 0 moves. Given instead an embarked Builder (3 charges, 2 moves) on an own coast tile with Pearls and no improvement, `HarvestResource` is refused with `ERR_TILES_NOT_HARVESTABLE` (check 8) and `RemoveFeature` with `ERR_TILES_WRONG_DOMAIN` (check 7).
22. **Replacing an improvement (TILE-560, table 3.11 check 8).** Given A knows `tech.machinery` and owns an unpillaged Farm on flat grassland without a resource (tile 3 F), and A's Builder (2 charges) stands on it, when A sends `BuildImprovement {imp.fort}`, then `Tile.improvement` is `imp.fort`, the tile yields 2 F, the city's improvement housing falls by 0.5, the Builder has 1 charge and 0 moves, and `ImprovementBuilt {tile, imp.fort, civ: A, unit}` and `TileChanged {tile, fields: ['improvement', 'pillaged']}` are emitted. On the next turn `BuildImprovement {imp.fort}` on the same tile is refused with `ERR_TILES_ALREADY_BUILT`.
23. **Lumber Mill removed with its woods (TILE-740).** Given A is in the Classical era, knows `tech.mining` and `tech.iron_working`, and owns flat plains with woods and an unpillaged Lumber Mill (tile 1 F, 4 P), with A's Builder (2 charges) on it, when A sends `RemoveFeature`, then `FeatureRemoved` has `gained.production = 350`, `Tile.feature` and `Tile.improvement` are null, `TileChanged {tile, fields: ['feature', 'improvement']}` is emitted, the tile yields 1 F, 1 P, and the Builder has 1 charge.
24. **Road sources (TILE-810, TILE-820).** Given A knows `tech.the_wheel` and its Settler stands on a flat tile without a road, when A founds a city there, then `RoadBuilt {tile, by: 'city'}` for the City Center is emitted before `CityFounded`. A's Builder on that City Center sending `BuildRoad` is refused with `ERR_TILES_TILE_UNAVAILABLE`; on an own flat tile that already has a road, with `ERR_TILES_HAS_ROAD`. `addRoad` on a coast tile, or on a land tile that already has a road, returns false, changes nothing and emits nothing.
25. **World-era road tier (TILE-330).** Given the world era is the Renaissance and two adjacent flat grassland tiles with roads and no river between them, when a city-state's unit or a barbarian unit steps from one to the other, then the step costs 0.5 MP (2 Q4); a unit of a major civilization in the Classical era pays 1 MP (4 Q4) for the same step.
26. **No loot (TILE-920).** Given a barbarian unit pillages A's unpillaged Farm, then `pillageImprovement` returns zero loot and the Farm is pillaged; given a city-state at war with A pillages another of A's Farms, the loot is zero; given B, a major civilization in the Medieval era at war with A, pillages A's unpillaged Fort, the loot is zero and the Fort is pillaged.
27. **Available copies (TILE-450).** Given A owns one Silk source, B owns none, and a running deal gives B a copy of A's Silk, then `availableCopies(A)[res.silk]` is 0 and `availableCopies(B)[res.silk]` is 1; when A's Silk tile is then pillaged, the delivery misses (DIP-680): `availableCopies(A)[res.silk]` is 0, not -1, and `availableCopies(B)[res.silk]` is 0; when A repairs the Plantation while the deal still runs, they are 0 and 1 again. Given A is suzerain of `cs.zanzibar`, `availableCopies(A)[res.cinnamon]` is 1.
28. **Automation with nothing to do (TILE-680).** Given an automated Builder of A, every own tile within `AUTOMATION_SEARCH_RADIUS` of A's City Centers either improved and unpillaged or without a valid improvement, and A's two cities already joined by roads, when `planAutomation` runs, then it returns `SetUnitOrder {unit, order: 'sleep'}` for that Builder and no other command for it; applying it emits `UnitOrderChanged {unit, order: 'sleep'}`, and the turn summary shows "Builder has nothing to do".
29. **Viewer yield (TILE-220).** Given B knows `tech.bronze_working` and owns grassland hills with Iron and an unpillaged Mine, and A does not know Bronze Working, then `tileYield(state, ctx, tile, B)` is 2 F, 2 P, 1 S and `tileYield(state, ctx, tile, A)` is 2 F, 2 P.
30. **Chop into a project (TILE-730).** Given A is in the Medieval era and owns a city whose `queue[0]` is `proj.utopia` with progress 1,000 tenths and `overflow` 0, when A's Builder removes woods from a tile of that city, then the Utopia progress is 1,450 tenths and `overflow` is still 0.
31. **Terrain-cost effects (TILE-350, TILE-370).** Given no roads and no river, when a land unit with `promo.alpine` steps from flat grassland onto grassland hills with woods, then `stepCost` is 8 Q4 (2 MP) with parts base 4, hills 0 (labelled Alpine), feature 4; with `promo.ranger` instead, 8 Q4 with parts base 4, hills 4, feature 0 (labelled Ranger); with neither, 12 Q4 (3 MP).
32. **Raze removes improvements (TILE-570, CITY-870).** Given a city whose territory holds tile F (flat grassland, unpillaged Farm, road) and tile M (plains hills, pillaged Mine, road), when cities.md razes the city and calls `removeImprovement` on each, then it returns `['improvement']` for F and `['improvement', 'pillaged']` for M; afterwards both tiles have `improvement` null, `pillaged` false, `road` true and `owner` null, F yields 2 F and M 1 F, 2 P to nobody, and `removeImprovement` on a tile without an improvement returns `[]` and changes nothing.
33. **Placement without a unit (TILE-565).** Given 2 living majors, neither of which knows `tech.education` or `tech.scientific_theory`, and a city-state S that owns tile T1 (flat grassland, woods, Silk, no improvement; yields 2 F, 1 P, 1 C), tile T2 (flat plains, woods, no resource, no improvement; 1 F, 2 P) and tile T3 (grassland hills, woods, no resource, no improvement). When `placeImprovement(state, ctx, T1, S, imp.plantation, true)` is called, then it returns `['improvement', 'pillaged']`, T1 keeps `feat.woods`, `Tile.improvement` is `imp.plantation` and `Tile.pillaged` is false, T1 yields 2 F, 1 P, 2 G, 1 C, `resourcesOf(S)[res.silk]` is 1, and the events are exactly `ImprovementBuilt {tile: T1, improvement: imp.plantation, civ: S, unit: null}` then `TileChanged {tile: T1, fields: ['improvement', 'pillaged']}`, with no `FeatureRemoved`. The same call again returns `[]` and emits nothing. `placeImprovement(state, ctx, T2, S, imp.farm, false)` returns `['feature', 'improvement', 'pillaged']`, leaves T2 with `feature` null and `improvement` `imp.farm`, emits no event and credits no yield to any city; T2 yields 2 F, 1 P. `placeImprovement(state, ctx, T3, S, imp.farm, true)` returns `[]`, T3 keeps its woods and no event is emitted.
34. **Repair without a unit (TILE-945, TILE-940).** Given scenario 33's T1 with its Plantation pillaged (T1 yields 2 F, 1 P, 1 C; `resourcesOf(S)[res.silk]` is 0), when `repairImprovementAt(state, ctx, T1)` is called, then it returns true, `Tile.pillaged` is false, T1 yields 2 F, 1 P, 2 G, 1 C, `resourcesOf(S)[res.silk]` is 1, and the events are exactly `ImprovementRepaired {tile: T1, improvement: imp.plantation}` then `TileChanged {tile: T1, fields: ['pillaged']}`. A second call returns false, changes nothing and emits nothing; so does a call on a tile without an improvement. A Builder's `RepairImprovement` (scenario 12) emits the same two events in the same order.
35. **Tribal village tile (TILE-510 rule 1, table 3.11 check 6, WORLD-560).** Given A owns tile V (flat grassland, no feature, no resource, no improvement) that is in `state.world.villages`, and A's Builder (3 charges, 2 moves) stands on V without having entered it (it was expelled onto V, WORLD-500), when A sends `BuildImprovement {imp.farm}`, then it is refused with `ERR_TILES_TILE_UNAVAILABLE` and nothing changes. Given instead that V has been entered and is no longer in `state.world.villages`, the same command succeeds: `Tile.improvement` is `imp.farm`, V yields 3 F and the Builder has 2 charges and 0 moves.

## 10. Out of scope

- **Railroads,** canals, bridges as items, and Civ VI's iron-and-coal railroad cost (`content-registry.md` 10): roads have four era tiers instead.
- **Road pillage and road repair** (Civ VI allows both): cut as a chore; roads are permanent and neutral.
- **Road maintenance** (Civ V 1 gold per tile): none.
- **Military Engineer** and its works: Builders and the Legion build Forts and roads.
- **Planting woods** (Civ VI Conservation), national parks, preserves, appeal, tourism from improvements, ski resorts, seaside resorts, solar and wind farms, dams, canals, mountain tunnels.
- **Farm adjacency** (Civ VI Feudalism and Replaceable Parts): a flat +1 food at Education replaces it. **Farms on hills** (Civ VI Civil Engineering civic): not available; hills take Mines.
- **Climate** effects: floods, droughts, floodplain fertility, coastal flooding, volcanoes (decisions.md defaults).
- **Unique improvements** of civilizations, and every franchise improvement and resource not in tables 3.4 and 3.5 (Aluminium, Uranium, Jade, Truffles and the like).
- **Resource stockpiles** and per-turn strategic accumulation (units-combat.md slots instead).
- **Builder work-in-progress** turns (Civ V): actions are instant.
- **Tile yields from rivers** (Civ V +1 gold): Civ VI gives none.
- **Combat rules of terrain** (units-combat.md: UNIT-480 applies the `defence` values that tables 3.1 and 3.2 hold as data) and **district adjacency** (districts-buildings-wonders.md): referred to, not specified here.

## 11. Derivation

Franchise values were checked this session against the Civ VI base-game data files (`Terrains.xml`, `Features.xml`, `Resources.xml`, `Improvements.xml`, `Routes.xml`, saved in `plan/research/_work/spec/tiles-improvements/dl/`; `GlobalParameters.xml` and `Units.xml` in `_work/checks/dl/civ6xml/`). The scratch script `_work/spec/tiles-improvements/tables.py` computes tables 3.3, 3.4 and 3.7.

- **Terrain and feature yields:** Civ VI exactly (Terrains.xml, Features.xml): grassland 2 F, plains 1 F 1 P, tundra 1 F, desert and snow 0, hills +1 P, coast and lake 1 F 1 G, ocean 1 F, woods +1 P, rainforest +1 F, marsh +1 F, oasis +3 F +1 G, floodplains +3 F. Additive per canonical ruling A8 and `_check-economy-pacing.md` (Civ V overrides cost 20 to 30 turns of victory timing). economy.md 1.1 lists desert floodplains at +2 F from the Gathering Storm Civilopedia; the base-game file read this session has +3, and +3 is used. Lake uses Civ VI's 1 F 1 G, not Civ V's 2 F 1 G. Valid feature terrains are Features.xml's (woods on grassland, plains, tundra; rainforest on grassland and plains; marsh on grassland; floodplains and oasis on desert); the oasis and ice placement conditions match map.md table 3.6 and MAP-480 (ice only on ocean). Defence modifiers are Civ VI's `DefenseModifier` (Terrains.xml hills +3; Features.xml woods and rainforest +3, marsh and floodplains -2), the values UNIT-480 quotes.
- **Movement:** Civ VI: hills and woods, rainforest and marsh +1 each (`MovementCost` 2, `MovementChange` 1), mountains and ice impassable, river crossing +2 on top (`MOVEMENT_RIVER_COST` 2). tech-arch.md 3.6 chose the same +2 after finding the wiki inconsistent; the data file settles it. Roads: `trade-citystates-wonders.md` 3.2 (four tiers by the mover's era, Unciv-style; Civ VI's 0.75 tier skipped because a 2-movement unit gains no tile from it; Civ VI's medieval road is the first with bridges), era positions from technology.md 3.7.
- **Resources:** list and yields from `_check-completeness.md` G7 (Civ VI values); placement terrains from Resources.xml, mapped onto our terrains (Wine's woods entry dropped; Fish, Crabs and Pearls also on lakes, Whales not, as Civ VI's `LakeEligible`). Harvest yields from Resources.xml (food or production 20, gold 40 at the start). Strategic reveal techs from technology.md 3.2. Table 3.4's placement column is checked row by row against Resources.xml's `Resource_ValidTerrains` and `Resource_ValidFeatures` (TILE-420 makes it the only source; map.md table 3.7 refers to it and lists no tiles). Luxury amenities are cities.md's (CITY-450: +1 to 4 cities, Civ VI `Happiness` 4); Zanzibar's two at the normal 4 (BBG; trade-citystates-wonders.md 3.3). A City Center counts as improving its resource (CITY-080), as in Civ VI.
- **Improvements:** G7 (Civ VI Gathering Storm values: Camp +2 gold, Lumber Mill +2 production, Quarry +1 at Gunpowder) with technology.md's homes (Plantation at Pottery for Irrigation, Lumber Mill at Iron Working per the economy check's canonical value, Fort at Machinery, upgrades as table 3.6). Valid tiles from Improvements.xml; Civ VI's `MustRemoveFeature="false"` on resource tiles gives "keeps the feature". Farms only on flat tiles (G7; Civ VI's hill farms need the Civil Engineering civic, which has no home in a tech-only game). Housing 0.5 is Civ VI's `Housing="1"` per `TilesRequired="2"`.
- **Feature in the way (TILE-520):** Civ VI silently deletes a removable feature when an improvement is built over it. Players are told to "harvest first", so the optimal Civ VI play already spends two charges. Requiring the removal keeps that play and removes the trap (opaque-number feedback).
- **Only the resource's improvement on a resource tile:** Civ VI rule; keeps sources predictable and the Builder lens simple.
- **Chop and harvest amounts:** districts.md 3.8 ties chops to the district base (Civ VI woods 20 against district 54 = 37%) and inherits the stepped, capped district curve; DIST-900 owns the formula and its constant `CHOP_PCT_OF_DISTRICT_COST`, and this document applies it (TILE-710), so one constant tunes both. Re-based on canonical ruling A2's base of 75 (amended from 60): 28% of 75 = 21, which `round5T10` makes 20 at the start (the former 35% of the base of 60 gave the same amounts, 20 to 85). That 20 also matches Civ VI's chop at the moment of a first district (20 x 1.45 x 0.8 = 23 on our 0.8 scale). The Modern value 85 is about 60% of Civ VI's late chop on our scale, answering "stop escalating"; rainforest's half-and-half and marsh's food follow Features.xml (10 P + 10 F, 20 F). Sea bonus resources can be harvested by an embarked Builder, as Civ VI's `Resource_Harvests` allows for Fish and Crabs (TILE-630). Chops enter any item, projects included, as in Civ VI and under CITY-680.
- **Pillage:** loot `20 + 10 x eraIndex` gold for every improvement from combat.md 3.4 (BBG's post-nerf 35 gold, GS-style era scaling), instead of Civ VI's per-type gold, faith or heal (Improvements.xml `PlunderType`), so the number is one visible formula. The two constants are DIST-650's, shared with district loot, and only major civilizations gain loot, as DIST-650 rules for districts. Healing and movement cost stay with units-combat.md. Repair: one Builder action, no charge (Civ VI; G7).
- **Builder:** canonical ruling A4 (40 + 3, 3 charges; Civ VI 50 + 4 at 0.8), Civ VI moves 2, sight 2, no maintenance (Units.xml). The Pyramids give existing Builders +1 at completion and new ones +1 at creation (DIST table 3.5, TILE-610, TILE-615). Actions consume remaining movement (Civ VI unit-action rule: "must have moves remaining; consumes all remaining moves").
- **Builder roads:** trade-citystates-wonders.md 3.2 ("Build road" from the trade tech, whole turn, no charge), restricted to own or unowned tiles so a Builder cannot pave a rival's land; the Legion's road costs its charge (`content-registry.md` 3.5).
- **Roads never pillaged, no upkeep:** trade-citystates-wonders.md 3.2; architecture.md's `Tile` has no road-pillaged state. Roads only on land (TILE-820), as in Civ VI, so Harbor and Coast wonder sites get none. Civ VI allows road pillage, but a road repair action is the kind of chore the micromanagement feedback names.
- **Fort:** `_check-completeness.md` G7 (a Builder builds it for 1 charge, owned land only); Improvements.xml (no yield, no plunder, any land terrain). Features kept so that the Fort does not punish a wooded hill; no resource tiles so it cannot block a source; it replaces an existing improvement like any other (TILE-560, Civ VI).
- **Existing improvements keep working (TILE-575):** Civ VI keeps a captured improvement's yield whatever the captor's techs; rechecking validity on every ownership change would delete improvements silently, which the opaque-number feedback warns against.
- **Razing removes improvements (TILE-570):** canonical ruling B2 takes keep, raze and liberate from `_check-completeness.md` G2, whose raze row removes the improvements in the razed territory and keeps the neutral roads. Civ VI leaves them in place; the binding ruling wins (precedence list of `canonical-rulings.md`).
- **Placement and repair without a unit (TILE-565, TILE-945):** city-states have no Builders and improve and repair their own tiles (CS-120, as Civ VI city-states do). Because `tiles` alone writes `Tile.feature`, `Tile.improvement` and `Tile.pillaged` (ARCH-450), city-states.md does so through these two exported functions; the blocking-feature removal without yield is CS-120's rule, and `ImprovementBuilt.unit` becomes nullable for it.
- **Automation without chops:** ruling B12 requires optional automation; the restriction comes from the chop-timing feedback (a chop is a timing decision, CFC 658870) and keeps the AI's chop logic out of the human's economy.

## 12. Tuning notes

- **Watch (nightly simulation):** share of worked tiles improved at T50, T100, T150 (expect over 60% by T100); Builders trained per city per era; charges spent by action type (build, chop, harvest); chop production as a share of all production before T60 and in wonder completions; wonder build times at unlock against ruling A17 (15 to 22 turns in the capital), with and without chops; luxury sources per civilization at T60; pillage events and loot per war; turns improvements stay pillaged.
- **Known gap:** the economy check's simulation did no chopping (`_check-economy-pacing.md`, Assumptions), so early production and wonder times in the real game will be shorter than its tables. If the median Ancient or Classical wonder in the capital finishes in under 15 turns at unlock, lower districts-buildings-wonders.md's `CHOP_PCT_OF_DISTRICT_COST` (28 to 24 gives 20, 30, 40, 50, 60, 70) before touching wonder costs; chops into Utopia and the space components count toward A12 and A13 timing.
- **Move first:** `CHOP_PCT_OF_DISTRICT_COST` (districts-buildings-wonders.md) for chop pacing; `BUILDER_COST_STEP` if AIs field too few Builders after T80; `PILLAGE_LOOT_BASE` and `PILLAGE_LOOT_PER_ERA` (districts-buildings-wonders.md; they also move district loot) if pillage farming pays more than 10% of an aggressor's gold income during a war; `ROAD_TIER3_ERA` if Renaissance wars feel too slow or too fast.
- **Do not move:** terrain, feature, resource and improvement yields are franchise content calibrated by the economy check; change them only through a content decision.
