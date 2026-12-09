# WP-073: Remove features and harvest resources

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-053d](WP-053d-register-features.md), [WP-056](WP-056-spend-builder-charges-and-place-improvements.md) |
| Unblocks | [WP-057](WP-057-connect-roads-and-read-resource-stocks.md) |
| Human checkpoint | PT-2 |
| Owned rules | `TILE-700..TILE-770` |

## Scope and deliverables

Verify charges, feature removal and exact production/food grant in the documented cases.

- **Owns in the game repo:** `src/rules/tiles/**/!(slice|commands|events).ts`, `tests/unit/rules/tiles/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-073-remove-features-and-harvest-resources.test.ts`, `docs/progress/log/WP-073.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/tiles-improvements.md](../design/tiles-improvements.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Removing features and harvesting resources

Canonical input: [tiles-improvements.md](../design/tiles-improvements.md#28-removing-features-and-harvesting-resources).

- **TILE-700** `RemoveFeature` removes the tile's feature. It is valid when the general conditions hold (TILE-630, TILE-650) and: the tile has `feat.woods`, `feat.rainforest` or `feat.marsh`; the acting civilization knows the matching ability (`abl.remove_woods` from `tech.mining`, `abl.remove_rainforest` from `tech.bronze_working`, `abl.remove_marsh` from `tech.pottery`); the tile has no resource visible to the acting civilization; and the tile holds no City Center, district or wonder. `feat.floodplains`, `feat.oasis` and `feat.ice` can never be removed.
- **TILE-710** The **chop amount** Y of an action, in tenths, is DIST-900's chop base for the acting civilization's eraIndex `e` (its civ era, ERA-040) at the moment of the action: `Y = chopBase(ctx, e) = round5T10(pctOf(c1, CHOP_PCT_OF_DISTRICT_COST))`, where `c1` is DIST-100's undiscounted specialty-district cost for `e` in tenths, `round5T10(mulDivFloor(DIST_BASE_COST x 10, 100 + DIST_ERA_STEP_PCT x e, 100))` (750, 1200, 1650, 2100, 2550, 3000), and `CHOP_PCT_OF_DISTRICT_COST`, `DIST_BASE_COST` and `DIST_ERA_STEP_PCT` are districts-buildings-wonders.md's constants. `pctOf` floors and `round5T10` rounds to the nearest multiple of 50 tenths (ARCH-220); there is no other rounding. This gives 200, 350, 450, 600, 700, 850 tenths (table 3.7). `rules/tiles` exports `chopBase` as the single implementation of DIST-900's formula, because `rules/tiles` (order 50) may not import `rules/districts` (order 90, ARCH-100).
- **TILE-720** Yield of a feature removal: `feat.woods` gives Y production; `feat.rainforest` gives Y / 2 production and Y / 2 food (exact in tenths, for example 17.5 and 17.5 in the Classical era); `feat.marsh` gives Y food.
- **TILE-730** The yield goes to the city that owns the tile (`Tile.city`). The event is `FeatureRemoved {tile, feature, city, gained}`, where `gained` holds the amounts in tenths. cities.md applies `gained` in its reaction: production under CITY-680 (into `queue[0]`'s progress whatever its kind, district and wonder sites, projects and repairs included; into `overflow`, uncapped, if the queue is empty), food under CITY-390, gold to the owner's treasury. Chops therefore enter Utopia and the space components (POL-720, VIC-520). No percentage modifier ever applies to a chop or a harvest (no production bonus, golden age or policy), and the amount does not depend on the item being built.
- **TILE-740** After the removal `Tile.feature` is null and `TileChanged {tile, fields: ['feature']}` is emitted. If the tile's improvement is no longer valid under the tile conditions of TILE-510 (TILE-575; a Lumber Mill without woods), it is removed in the same action and `TileChanged` lists `improvement` too. A marsh removed from flat grassland leaves flat grassland; rainforest removed from hills leaves hills.
- **TILE-750** `HarvestResource` removes a bonus resource and pays its harvest yield. It is valid when the general conditions hold and: the tile has a bonus resource (luxury and strategic resources can never be harvested); the acting civilization knows the harvest tech of table 3.4 (the tech of the improvement that works the resource; none for `res.wheat` and `res.rice`); and the tile holds no City Center, district or wonder.
- **TILE-760** Harvest yield: Y of the resource's harvest yield type (table 3.4) for food and production; `HARVEST_GOLD_MULTIPLIER x Y` for gold (`res.copper`, `res.crabs`). The yield goes to the tile's city as in TILE-730, with the event `ResourceHarvested {tile, resource, city, gained}`.
- **TILE-770** After the harvest `Tile.resource` is null and `TileChanged {tile, fields: ['resource']}` is emitted. If the improvement is no longer valid under the tile conditions of TILE-510 (TILE-575: a Pasture after Cattle is harvested; Fishing Boats after Fish or Crabs is harvested; a Mine on Copper hills stays valid as a hills Mine; a Farm on Wheat plains stays valid as a plains Farm), it is removed in the same action and `TileChanged` lists `improvement` too.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-073-AC1 — Package outcome.** Verify charges, feature removal and exact production/food grant in the documented cases.
2. **WP-073-AC2 — `TILE-700`, `TILE-710`, `TILE-720`, `TILE-730`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Chop into a project (TILE-730). Given A is in the Medieval era and owns a city whose `queue[0]` is `proj.utopia` with progress 1,000 tenths and `overflow` 0, when A's Builder removes woods from a tile of that city, then the Utopia progress is 1,450 tenths and `overflow` is still 0.
3. **WP-073-AC3 — `TILE-740`, `TILE-750`, `TILE-760`, `TILE-770`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lumber Mill removed with its woods (TILE-740). Given A is in the Classical era, knows `tech.mining` and `tech.iron_working`, and owns flat plains with woods and an unpillaged Lumber Mill (tile 1 F, 4 P), with A's Builder (2 charges) on it, when A sends `RemoveFeature`, then `FeatureRemoved` has `gained.production = 350`, `Tile.feature` and `Tile.improvement` are null, `TileChanged {tile, fields: ['feature', 'improvement']}` is emitted, the tile yields 1 F, 1 P, and the Builder has 1 charge.
4. **WP-073-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-073-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-073-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-073` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-073.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
