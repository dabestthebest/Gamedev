# WP-050: Grow and purchase city borders

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-016](WP-016-found-cities-and-capitals.md) |
| Unblocks | [WP-051](WP-051-add-housing-specialists-and-amenities.md), [WP-054](WP-054-place-districts-and-lock-construction-costs.md) |
| Human checkpoint | PT-2 |
| Owned rules | `CITY-140..CITY-210` |

## Scope and deliverables

Check deterministic border scoring and refusal of occupied and unaffordable tile purchases.

- **Owns in the game repo:** `src/rules/cities/**/!(slice|commands|events).ts`, `tests/unit/rules/cities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-050-grow-and-purchase-city-borders.test.ts`, `docs/progress/log/WP-050.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/cities.md](../design/cities.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Territory, border growth and tile purchase

Canonical input: [cities.md](../design/cities.md#23-territory-border-growth-and-tile-purchase).

- **CITY-140** Each tile has at most one owning city (`Tile.city`) and civilization (`Tile.owner`); a city's territory is the tiles it owns. Work radius `WORK_RADIUS`, claim radius `CLAIM_RADIUS` (ruling A9). Owned tiles at distance 4 cannot be worked or hold districts, but their improvements count for housing and their resources for luxuries and strategic supply. A tile changes owner only by founding, the claims below, `SwapTile`, the transfer of its city (the whole territory moves, engine `transferCity`) or a raze (CITY-870). Culture never takes owned tiles.
- **CITY-145** **Expulsion after ownership changes**: whenever tiles change `owner` through this document (founding, culture, growth, purchase, wonder and reward claims, transfers of every `how`, raze), cities requests relocation with `ctx.requestRelocation(civs)` (architecture.md ARCH-445), `civs` being every civilization that has a unit on a tile whose owner changed. The settle pass at the end of the command or round step then calls movement's `relocateIllegalUnits(state, ctx, civs)` (UNIT-200) once for every civilization collected, in CivId order (ARCH-445 settle step 1); cities never calls it directly. Units that may no longer stand on such a tile move under UNIT-200 (`UnitMoved`, cause `expelled`).
- **CITY-160** **Claim selection** (every claim): candidates are tiles with `owner` null, within `CLAIM_RADIUS` of the City Center, adjacent to the city's territory, without a barbarian camp. Take the candidate with (1) the smallest distance, then (2) a resource visible to the owner, then (3) the highest claim score (CITY-250 score with balanced weights and the `growing` food weight, table 3.10, on current yields), then (4) the lowest TileIndex. Selector `nextClaimTile(city)`.
- **CITY-170** **Culture claims** (round step 9 `borders`, CivId order, then city ID): the city adds its border culture (CITY-560) to `border.store`; while a candidate exists and the store covers the claim cost, it claims (`TileClaimed`, cause `culture`), pays the cost and adds 1 to `border.claimed` (`t`). Cost in tenths: `(CULTURE_TILE_BASE + CULTURE_TILE_STEP x t) x 10`, times `RING4_COST_PERCENT / 100` for a tile at distance 4 (table 3.11). With no candidate, the store is capped at `(CULTURE_TILE_BASE + CULTURE_TILE_STEP x t) x 10 x RING4_COST_PERCENT / 100`.
- **CITY-180** **Growth claims**: each citizen gained by growth (CITY-370) or by a population grant (CITY-375) claims `GROWTH_CLAIM_TILES` tile by CITY-160 at no cost (cause `growth`); a ring-4 tile is claimed at no cost like any other (`RING4_COST_PERCENT` applies to culture claims only); `t` and the store do not change.
- **CITY-190** **Purchase**: `PurchaseTile {city, tile}` is valid when the city has no pending capture choice, the tile is unowned, within `CLAIM_RADIUS`, adjacent to the territory, without a barbarian camp, and the treasury covers the price. Price in whole gold, all integer arithmetic: `x = (TILE_BUY_DISTANCE_STEP x (d - 1) + TILE_BUY_PER_CLAIM x t) x (100 + TILE_BUY_ERA_PERCENT x eraIndex)` (gold x 100, no earlier rounding); base price `= 5 x floor((x + 250) / 500)` (round5 of `x / 100`, halves up); price `= floor(base x (100 + p) / 100)`; with `d = max(2, distance)`, `t = border.claimed` (ruling A9), `eraIndex` the civilization's era (eras-ages.md), `p` the `cost.pct` sum for class `tile`, currency `gold`. The tile is claimed (cause `purchase`); `t` does not change.
- **CITY-200** **Free claims**: a city claims `WONDER_CLAIM_TILES` tiles when a wonder completes there (cause `wonder`); the `tiles` grant of great-people.md (GP-790), which cities applies in its reaction to `EffectGranted`, claims `n` tiles for the target city through cities' internal `claimTiles(city, n, 'reward')`. Each claim takes the CITY-160 candidate; world.md grants no tiles (WORLD-560). Neither changes `t` or the store.
- **CITY-210** `SwapTile {tile, toCity}` is valid when another city of the civilization owns the tile, it is not a City Center, district, wonder or site tile, it lies within `WORK_RADIUS` of `toCity` and touches `toCity`'s territory. Its lock is removed and `TileSwapped {tile, from, to}` is emitted.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-050-AC1 — Package outcome.** Check deterministic border scoring and refusal of occupied and unaffordable tile purchases.
2. **WP-050-AC2 — `CITY-140`, `CITY-145`, `CITY-160`, `CITY-170`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-050-AC3 — `CITY-180`, `CITY-190`, `CITY-200`, `CITY-210`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-050-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-050-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-050-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-050` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-050.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
