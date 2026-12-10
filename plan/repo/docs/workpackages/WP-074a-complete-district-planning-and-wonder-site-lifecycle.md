# WP-074a: Complete district planning and wonder site lifecycle

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-074](WP-074-repair-and-transfer-district-infrastructure.md) |
| Unblocks | [WP-069](WP-069-plan-district-placement-and-civic-economics.md), [WP-077](WP-077-expose-district-management-and-map-placement.md), [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-100a](WP-100a-wire-city-lifecycle-helpers.md), [WP-077b](WP-077b-expose-read-only-district-selectors.md) |
| Human checkpoint | PT-2 |
| Owned rules | `DIST-720..DIST-730`, `DIST-930..DIST-960`, `DIST-990` |

## Scope and deliverables

Publish district and wonder planning selectors, maintain player pins and wonder sites, and connect layout suggestions to the shared planner.

Land the independent planning selectors before WP-069. Integrate DIST-960 once WP-069 supplies `planCity`; the planner implementation remains in WP-069 and WP-077 waits for both packages.

- **Owns in the game repo:** `src/rules/districts/**/!(slice|commands|events).ts`, `src/rules/wonders/**/!(slice|commands|events).ts`, `src/rules/api.ts`, `tests/unit/rules/districts/**/!(slice|commands|events).test.ts`, `tests/unit/rules/wonders/**/!(slice|commands|events).test.ts`, `tests/unit/rules/api.test.ts`, `tests/acceptance/wp-074a-complete-district-planning-and-wonder-site-lifecycle.test.ts`, `docs/progress/log/WP-074a.md`.
- **Contract integration:** `src/rules/cities/amenities.ts` supplies the existing amenity surplus calculation to the DIST-930 public selector without reversing the rules import order.
- **DIST-960 integration:** `src/host/controller.ts`, `src/host/syncAIHost.ts`, `src/client/main.tsx`, `src/client/render/board.tsx`, `src/client/state/tileMark.ts`, `tests/e2e/smoke.spec.ts`, `tests/support/layoutSmokeSave.ts`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.12 Capture and raze

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#212-capture-and-raze).

- **DIST-720** When a city changes owner, every wonder site of that city is deleted with its progress (no refund); built wonders pass to the new owner (DIST-850).
- **DIST-730** When a city is razed (`CityRemoved`), its districts, sites and wonder sites are removed; their tiles keep their road, if any, and their terrain, have no feature, resource or improvement, and become workable plain tiles (cities.md makes them neutral). A city holding a world wonder cannot be razed (cities.md).

### 2.16 District-planning data and pins

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#216-district-planning-data-and-pins).

- **DIST-930** The districts system exports these selectors (`rules/districts/selectors.ts`), used by the UI and the AI alike (ARCH-250): `districtCost(city, type)` (a `Breakdown` plus `discounted`), `districtCapacity(city)` (`{used, max, nextAtPop}`, where `nextAtPop = DIST_CAP_POP_STEP x (max(used, max) - k - DIST_CAP_FIRST + 1) + 1`, the smallest population whose capacity exceeds both `used` and the current `max`), `districtPlacements(city, type, opts)` and `wonderPlacements(city, wonder, opts)` (every tile within radius 3 with `valid` or the first failing reason key in DIST-245's order; `opts` is an optional `{assumeOwned: boolean}`, default `{assumeOwned: false}`. With `assumeOwned: true`, the ownership term of DIST-200 item 1 also accepts a tile the city could buy, judged by CITY-190's tile terms: `Tile.owner` is null, at least one neighbour has `Tile.city` = the city, and the tile holds no barbarian camp (the tile is already within `DIST_PLACE_RADIUS`, inside `CLAIM_RADIUS`); the range term of item 1 and every later condition are tested as usual, in DIST-245's order. CITY-190's treasury and pending-capture terms are not tested, because `rules/districts` (order 90) does not import `rules/cities` (order 110, ARCH-100); ui-ux.md UI-490 shows "Buy N gold" only where `PurchaseTile` is also valid. The option exists only in these two selectors: `SetQueue` always requires `Tile.city` = the city (DIST-280)), `adjacency(civ, type, tile, assumed)` (a `Breakdown`; `assumed` is a list of `{tile, kind}` treated as sites, or as built wonders for wonder kinds), `adjacencyDelta(civ, type, tile, assumed)` (for each own district, site or assumed entry adjacent to tile, its adjacency before and after placing type on tile), `tileLoss(civ, tile, assumed)`, `siteScore(civ, type, tile, assumed, weightPct)` and `buildValue(civ, city, type, tile, assumed, weightPct)` (table 3.9 formulas, in tenths; `weightPct` is the caller's table 3.9 weight column entry, ai.md applying its jitter and religion weight before passing it). The chop amount is not a districts selector: it is tiles-improvements.md's `chopBase` and `chopAmount` (TILE-280), the implementation of DIST-900.
- **DIST-940** Pins: `DistrictsSlice.pins: Record<CivId, Record<TileIndex, DistrictTypeId | WonderId>>`, set by the command `SetPin {tile, kind: DistrictTypeId | WonderId | null}` (owner: districts; out of turn: yes; valid for any tile the civilization has explored; at most `PIN_MAX` pins per civilization). Pins never affect rules. A pin is removed when a site, district or wonder of any kind is created on its tile, or when the tile becomes a City Center.
- **DIST-950** Each district type carries the planning data of table 3.9 in `districts.json`. ai.md's planner (`planCity`, canonical rulings section C) combines it with the DIST-930 selectors; the algorithm and its use for builds and tile purchases are ai.md's. The AI keeps its plans in its memory slice (ARCH-550), never in `pins`.
- **DIST-960** "Suggest layout" runs ai.md's `planCity` for a human city with table 3.9's "no focus" weights on a copy of the state, through the host (worker or sync, ARCH-520), and returns `{tile, kind}` suggestions. The UI shows them as ghost pins; accepting issues one `SetPin` per suggestion. Suggestions are never applied without the player's action.

### 2.17 Exports (ARCH-100, ARCH-450 (a))

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#217-exports-arch-100-arch-450-a).

- **DIST-990** **Exports of `rules/wonders`.** Each writes only `state.wonders` (and, through DIST-270, calls tiles' exports), emits only the events named and returns what is stated:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-074a-AC1 — Package outcome.** Publish district and wonder planning selectors, maintain player pins and wonder sites, and connect layout suggestions to the shared planner.
2. **WP-074a-AC2 — `DIST-720`, `DIST-730`, `DIST-930`, `DIST-940`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-074a-AC3 — `DIST-950`, `DIST-960`, `DIST-990`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-074a-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-074a-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-074a-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-074a` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-074a.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
