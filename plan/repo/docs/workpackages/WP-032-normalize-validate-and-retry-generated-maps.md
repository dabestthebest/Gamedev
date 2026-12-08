# WP-032: Normalize, validate and retry generated maps

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-012](WP-012-place-starts-and-distribute-resources.md) |
| Unblocks | [WP-013](WP-013-track-explored-tiles-and-current-visibility.md) |
| Human checkpoint | PT-1 |
| Owned rules | `MAP-800..MAP-855`, `MAP-880..MAP-900` |

## Scope and deliverables

Repair the documented unfair start, reject irreparable attempts and expose deterministic map diagnostics.

- **Owns in the game repo:** `src/rules/mapgen/**/!(slice|commands|events).ts`, `tests/unit/rules/mapgen/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-032-normalize-validate-and-retry-generated-maps.test.ts`, `docs/progress/log/WP-032.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/map.md](../design/map.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.12 Normalisation

Canonical input: [map.md](../design/map.md#212-normalisation).

- **MAP-800** Start quality (`setup.startQuality`): `balanced` (default) runs MAP-810 to MAP-840; `standard` runs MAP-810 and MAP-820 only; `legendary` runs MAP-810 to MAP-850; every quality then runs MAP-855. Starts are processed in CivId order within each rule. Terms:
- **MAP-810** Every quality: a mountain (not a natural wonder) at distance at most `CHOKE_RADIUS` of a start and adjacent to a water tile becomes hills; the start tile loses its feature unless it is floodplains.
- **MAP-820** Every quality, per start: if no ring-1 tile has base production at least `R1_PRODUCTION_MIN` (2), the poorest ring-1 conversion tile becomes relief hills, terrain plains, feature removed (1 food, 2 production); if ring 1 has no conversion tile, nothing changes. Then, while fewer than `FOOD_TILES_MIN` tiles at distance 1 to 2 are food tiles, add a food bonus at distance 2, or at distance 1 when no food bonus can be added at distance 2; stop when neither is possible.
- **MAP-830** Balanced and Legendary: a **good tile** is a passable land or non-ice water tile with base food plus production at least `GOOD_TILE_MIN_FP` (3). While ring d has fewer good tiles than `GOOD_TILE_FLOOR[d]` (2, 3, 4 for d = 1, 2, 3), convert the poorest conversion tile of ring d to hills; stop for that ring when it has no conversion tile.
- **MAP-840** Balanced and Legendary: recompute `S` (no jitter) for every start. While `1000 × Smin < SCORE_BALANCE_PERMILLE × Smax`: take the lowest-scoring start that still has actions (ties CivId); if its total base food at distance 1 to 2 is at most its total base production there, add a food bonus at distance 2 (then 3), otherwise convert the poorest conversion tile at distance 2 (then 3) to hills; that counts one action. A start stops having actions after `NORMALIZE_MAX_ACTIONS` actions or when neither action is possible. The loop ends when no start has actions.
- **MAP-850** Legendary: each start then gets `LEGENDARY_FOOD_BONUSES` more food bonuses, each added at distance 2, or at distance 3 when none can be added at distance 2.
- **MAP-855** Every quality, city-state sites in index order: while fewer than `CS_FOOD_TILES_MIN` tiles at distance 1 to `CS_RES_DIST_MAX` of the site are food tiles (MAP-800), add a food bonus at distance 1, or at distance 2 when none can be added at distance 1; stop when neither is possible. A site therefore gets at most `CS_FOOD_TILES_MIN` food bonuses (the light city-state normalisation of mapgen.md 3.7). City-state sites are at least `CS_MIN_DIST_MAJOR` from every start, so these bonuses never fall within distance 3 of a start.

### 2.14 Acceptance, retries and the batch test

Canonical input: [map.md](../design/map.md#214-acceptance-retries-and-the-batch-test).

- **MAP-880** Every placement is checked against table 3.13 (checks F1 to F14) after stage 12. A placement passes when every check that applies to its options passes.
- **MAP-890** Retries: a failed placement reruns stages 7 to 13 with `b + 1` on the same land map, up to `PLACEMENT_ATTEMPTS_MAX` placements per land map. A placement that stops in stage 7 because a start mainland's candidate list (MAP-550) holds fewer tiles than the starts it needs, or because no set has `dmin >= D` (MAP-560), **abandons** its land map: the remaining placements on it are skipped (jitter rarely changes which tiles can lie `D` apart, so retrying there is wasted work). After a land map is exhausted or abandoned, a new land map is made from the next land attempt; at most `LAND_MAPS_MAX` land maps and `LAND_ATTEMPTS_MAX` land attempts are used. A placement that stops in stage 7 for any reason has no map to check and counts as failing all 14 checks of table 3.13.
- **MAP-900** Batch test (CI nightly job `mapgen-batch`, `tools/mapcheck.ts`, testing-balance.md TEST-750). Inputs: the 16 configurations of section 9 test 17 (every size, type and allowed number of majors, plus both 4-major Continents layouts), each with 100 seeds `"mapcheck-<n>"` for n = 0 to 99, the default city-state count, villages on, Balanced starts and every player's `civType` `'random'`, resolved by victory-flow.md VIC-030 like any setup (so start biases vary as in play), generated in Node. A map's placement attempts are its `MapGenLog.placementAttempts`: every placement generated on every land map, fallback and last resort included (MAP-130, MAP-890). Percentiles follow testing-balance.md TEST-460 (p99 is element `ceil(0.99n) − 1` of the ascending list). The job fails for a configuration unless all of these hold:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-032-AC1 — Package outcome.** Repair the documented unfair start, reject irreparable attempts and expose deterministic map diagnostics.
2. **WP-032-AC2 — `MAP-800`, `MAP-810`, `MAP-820`, `MAP-830`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Ring-1 production and food floors (MAP-820). Given a start whose ring 1 is 6 flat grassland tiles with no river edge, resource or bias (base production 0), then the lowest-`TileIndex` ring-1 tile becomes plains hills (1 food, 2 production) and ring 1 has a tile with production 2 (converting to grassland hills, 1 production, would not have met the floor). Given a start whose tiles at distance 1 to 2 hold no food tile and, at distance 2, the only tiles that allow a food-bonus type are a coast tile C (`v = 4`), a flat plains tile P (`v = 6`) and a flat grassland tile G (`v = 6`), every other tile at distance 1 to 2 being a mountain: the first addition is Rice on G (the only pairs reaching 3 food are Rice and Cattle on G; Rice is earlier in the list); the second is Fish on C (no pair reaches 3 food any more, and C has the lowest `v`); then 2 food tiles exist and the rule stops, leaving P empty.
3. **WP-032-AC3 — `MAP-840`, `MAP-850`, `MAP-855`, `MAP-880`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Score balance (MAP-840, F9). Given Balanced starts with site values 410 and 452, then `1000 × 410 = 410,000 >= 900 × 452 = 406,800` and no balancing action runs; with 400 and 452 (`400,000 < 406,800`) the first action goes to the 400 start.
4. **WP-032-AC4 — `MAP-890`, `MAP-900`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Abandoning a land map (MAP-890). Given a Small Continents 3+0 setup whose first accepted land map (land attempt `a`) has start candidates but no three of them at least 12 apart, and whose next accepted land map passes at its first placement, then exactly one placement (`b = 0`) runs on the first land map, the second land map's placement `b = 0` is the one used, and `MapGenLog` shows `landMaps = 2`, `placementAttempts = 2` and `fallback = false`. Given instead a first land map whose `b = 0` placement has sets at distance 12 that all fail MAP-570, then placement `b = 1` runs on the same land map.
5. **WP-032-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-032-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-032` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-032.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
