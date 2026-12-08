# WP-014: Build tile yields and movement costs

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-013](WP-013-track-explored-tiles-and-current-visibility.md) |
| Unblocks | [WP-015](WP-015-place-and-stack-starting-units.md), [WP-016](WP-016-found-cities-and-capitals.md), [WP-056](WP-056-spend-builder-charges-and-place-improvements.md), [WP-078](WP-078-clear-tile-features-before-placing-sites.md) |
| Human checkpoint | PT-1 |
| Owned rules | `TILE-200..TILE-370` |

## Scope and deliverables

Recompute tile yields and exact quarter-move costs from fixture terrain, features and rivers; leave improvement mutations to WP-056.

- **Owns in the game repo:** `src/rules/tiles/**/!(slice|commands|events).ts`, `tests/unit/rules/tiles/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-014-build-tile-yields-and-movement-costs.test.ts`, `docs/progress/log/WP-014.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/tiles-improvements.md](../design/tiles-improvements.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Tile yields

Canonical input: [tiles-improvements.md](../design/tiles-improvements.md#23-tile-yields).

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

Canonical input: [tiles-improvements.md](../design/tiles-improvements.md#24-movement-costs).

- **TILE-300** The off-road cost for a land unit to move from land tile `a` to adjacent land tile `b` is `MOVE_COST_BASE` + `MOVE_COST_HILLS` if `b` has relief `hills` + `MOVE_COST_FEATURE` if `b` has `feat.woods`, `feat.rainforest` or `feat.marsh` + `MOVE_COST_RIVER` if `riverBetween(a, b)`. `feat.floodplains` and `feat.oasis` add nothing. Table 3.3 gives the off-road cost of every legal combination without a river: 1, 2 or 3.
- **TILE-310** Entering a water tile from a water tile costs `MOVE_COST_WATER` for naval units and embarked units. The cost of embarking (land to water) and disembarking (water to land), the Ocean restriction and embarked movement allowances are units-combat.md's. `MOVE_COST_RIVER` applies only between two land tiles.
- **TILE-320** The **road cost** applies when both `a` and `b` have a road (`Tile.road`). It is the cost of the moving unit's civilization's road tier (TILE-330): `ROAD_COST_TIER1`, `ROAD_COST_TIER2`, `ROAD_COST_TIER3` or `ROAD_COST_TIER4` (table 3.8), plus `MOVE_COST_RIVER` if `riverBetween(a, b)` and the tier has no bridges (tier 1 only). The road cost ignores relief and features.
- **TILE-330** The road tier of a major civilization is set by its era (eras-ages.md): tier 1 in the Ancient era, tier 2 from `ROAD_TIER2_ERA`, tier 3 from `ROAD_TIER3_ERA`, tier 4 from `ROAD_TIER4_ERA` (table 3.8). City-states, Free Cities (`faction.free_city`) and barbarians (`faction.barbarian`) use the world era (eras-ages.md). A tile stores only whether it has a road; there are no per-tile tiers, and every civilization uses every road, its own, a rival's or an enemy's, at its own tier.
- **TILE-340** The cost of the step is `min(off-road cost, road cost)` when the road cost applies, else the off-road cost.
- **TILE-350** The effect kind `moves.ignoreTerrain {what}` (scope `units` or `unitsInRange`), where `what` is one of `hills`, `woods`, `rainforest`, `marsh`, `river`, sets to 0, for the units it applies to: with `hills`, the hills term of TILE-300; with `woods`, `rainforest` or `marsh`, the feature term of TILE-300 when `b` has that feature; with `river`, the river term of TILE-300 and also the river term of the tier-1 road cost of TILE-320. Its users are exactly: `promo.alpine` `{what: hills}`; `promo.ranger` `{what: woods}` and `{what: rainforest}`; Alpine Training (WORLD-650, source `nw.matterhorn`) `{what: hills}`. This effect kind is the only mechanism that lowers a land step's terrain cost; units-combat.md uses no capability flag for it. Embarkation, zone of control, the "a unit with full movement may always move one tile" rule, the order in which MP are paid and pathfinding are units-combat.md's, using the step cost defined here.
- **TILE-360** The movement cost of a step is shown as a `Breakdown` in unit `Q4` (section 7). The path preview sums them.
- **TILE-370** `rules/movement` implements TILE-300 to TILE-350 as the selector `stepCost(state, ctx, unit, from, to)`, returning the step's `Breakdown` in `Q4`, or `null` when `to` is impassable under TILE-040. It is the land step cost for every unit and system (units-combat.md's movement, pathfinding and AI). The off-road breakdown has the parts base, hills, feature and river, each present when its TILE-300 condition holds; a term that TILE-350 sets to 0 is a part of value 0 labelled with the effect's source. The road breakdown has one base part labelled with the road tier, plus the river part for tier 1 (0 and labelled with its source under `{what: river}`). The step uses the road breakdown when the road cost applies and its total is at most the off-road total; otherwise the off-road breakdown (TILE-340).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-014-AC1 — Package outcome.** Recompute tile yields and exact quarter-move costs from fixture terrain, features and rivers; leave improvement mutations to WP-056.
2. **WP-014-AC2 — `TILE-200`, `TILE-210`, `TILE-220`, `TILE-230`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Viewer yield (TILE-220). Given B knows `tech.bronze_working` and owns grassland hills with Iron and an unpillaged Mine, and A does not know Bronze Working, then `tileYield(state, ctx, tile, B)` is 2 F, 2 P, 1 S and `tileYield(state, ctx, tile, A)` is 2 F, 2 P.
3. **WP-014-AC3 — `TILE-240`, `TILE-250`, `TILE-260`, `TILE-270`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-014-AC4 — `TILE-280`, `TILE-300`, `TILE-310`, `TILE-320`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-014-AC5 — `TILE-330`, `TILE-340`, `TILE-350`, `TILE-360`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: World-era road tier (TILE-330). Given the world era is the Renaissance and two adjacent flat grassland tiles with roads and no river between them, when a city-state's unit or a barbarian unit steps from one to the other, then the step costs 0.5 MP (2 Q4); a unit of a major civilization in the Classical era pays 1 MP (4 Q4) for the same step.
6. **WP-014-AC6 — `TILE-370`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Terrain-cost effects (TILE-350, TILE-370). Given no roads and no river, when a land unit with `promo.alpine` steps from flat grassland onto grassland hills with woods, then `stepCost` is 8 Q4 (2 MP) with parts base 4, hills 0 (labelled Alpine), feature 4; with `promo.ranger` instead, 8 Q4 with parts base 4, hills 4, feature 0 (labelled Ranger); with neither, 12 Q4 (3 MP).

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-014` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-014.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
