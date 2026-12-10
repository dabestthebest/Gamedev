# WP-118: Race for world wonders

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-071](WP-071-transcribe-world-system-ruleset-data.md), [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-117e](WP-117e-wonder-production-grants.md), [WP-118a](WP-118a-register-world-wonder-effect-kinds.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-155](WP-155-complete-science-and-culture-projects.md), [WP-028a](WP-028a-queue-world-wonders-in-the-browser.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIST-750..DIST-880` |

## Scope and deliverables

Race two civilizations to the same wonder; verify moved sites, refunds, placement and unique effects.

WP-117e supplies GP-760's mid-turn completion path; reuse its city-side completion and refund handling for regular production.

- **Owns in the game repo:** `src/rules/wonders/**/!(slice|commands|events).ts`, `src/rules/_generated/registry.ts`, city queue and effect consumers listed in the index, `tests/unit/rules/wonders/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-118-race-for-world-wonders.test.ts`, `docs/progress/log/WP-118.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 World wonders: placement, sites and the race

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#213-world-wonders-placement-sites-and-the-race).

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

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#214-wonder-effects).

- **DIST-850** A built wonder's ongoing effects (table 3.5, "Ongoing") apply for the current owner of its city: "this city" means the wonder's city, "all cities" every city of that owner, "cities within 6" every City Center of that owner within `AOE_RANGE` of the wonder tile. When the city changes owner, ongoing effects move to the new owner at once.
- **DIST-860** One-time effects (table 3.5, "On completion") happen once, at completion, for the completing civilization, as `EffectGranted` events (emitted by `completeWonder` right after `WonderCompleted`, DIST-990 (3)) resolved by the owning system. They never repeat on capture.
- **DIST-870** A wonder tile yields nothing and cannot be worked; a land wonder tile already has the road laid when its site was created (DIST-270), and a coast wonder tile (Colossus, Venetian Arsenal) has none. It counts as a world wonder for Theater Square and Acropolis adjacency (owner only, DIST-340). Completing a wonder claims free tiles under cities.md and earns era score under eras-ages.md.
- **DIST-880** Stonehenge's one-time effect: if great-people.md can still give this civilization a Great Prophet, the civilization gains Great Prophet points equal to its current Great Prophet cost minus its current Great Prophet points (at least 0), so the next prophet is claimable at once (religion.md handles founding); otherwise it gains `STONEHENGE_FALLBACK_FAITH` faith.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-118-AC1 — Package outcome.** Race two civilizations to the same wonder; verify moved sites, refunds, placement and unique effects.
2. **WP-118-AC2 — `DIST-750`, `DIST-760`, `DIST-770`, `DIST-775`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Wonder race and refund. Given the human (civ 0) has a Pyramids site with progress 1,600 tenths and 150 tenths (15 production) per turn toward it, and civ 1 has a Pyramids site with progress 1,200 tenths as `queue[0]` followed by a Library (cost 700 tenths, no progress, its Campus active) and 50 tenths of production toward the Library (CITY-610), both cities with overflow 0, when the production step runs, then civ 0 completes the Pyramids (1,750 >= 1,700, overflow 50), civ 1's site is deleted, `completeWonder` returns `{excess: 50, losses: [{city: civ 1's city, wonder: won.pyramids, refund: 600}]}` and cities.md applies it at once, so civ 1's city gets `overflow` 600 (uncapped) and its Pyramids item leaves its queue, `WonderLost {to: 0, refund: 600}` is emitted and civ 1's site tile becomes workable with `TileChanged {fields: ['wonder']}` (DIST-775); when civ 1's city then takes its turn in the same step, its Library receives `50 + 600` (CITY-620 step 4), giving 650 of 700 tenths, and its `overflow` is 0.
3. **WP-118-AC3 — `DIST-780`, `DIST-790`, `DIST-800`, `DIST-810`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-118-AC4 — `DIST-820`, `DIST-830`, `DIST-850`, `DIST-860`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-118-AC5 — `DIST-870`, `DIST-880`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-118-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-118` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-118.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
