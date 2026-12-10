# WP-077: Expose district management and map placement

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-068b](WP-068b-complete-shared-ui-explanations.md), [WP-074a](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md), [WP-069](WP-069-plan-district-placement-and-civic-economics.md), [WP-070c](WP-070c-register-automation-scoring-constants.md), [WP-077b](WP-077b-expose-read-only-district-selectors.md) |
| Unblocks | [WP-077a](WP-077a-expose-city-map-placement-modes.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UI-430..UI-440` |

## Scope and deliverables

Show district cards and repair costs, and queue eligible repairs. [WP-077a](WP-077a-expose-city-map-placement-modes.md) implements UI-440 pins and layout, tile purchase, and district placement.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/input/**`, `tests/unit/client/ui/**`, `tests/unit/client/input/**`, `tests/acceptance/wp-077-expose-district-management-and-map-placement.test.ts`, `docs/progress/log/WP-077.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 City banner and city screen

Canonical input: [ui-ux.md](../design/ui-ux.md#27-city-banner-and-city-screen).

- **UI-430** **Buildings tab**: a card per district, City Center first: state (complete; site with progress, locked cost, turns; pillaged with repair cost), adjacency `Breakdown`, buildings (built, pillaged, buildable), slots, maintenance, great-person points; Great Works per building (culture-policies.md section 7); wonders. An Encampment's card has a Strike button that enters `encampmentStrike` mode (UI-320); it is enabled while `validateCommand` accepts `EncampmentStrike {district, target}` for at least one tile within range, and otherwise disabled with the reason returned for the nearest visible enemy unit's tile, or "No target in range" when there is none.
- **UI-440** "Repair all" (shown while anything is pillaged) sends one `SetQueue` inserting every repair at the front, district first, then buildings in build order (DIST section 7); entries pushed past `MAX_QUEUE_ITEMS` are dropped and named in the toast. "Pin mode" (map mode): click a tile, choose a district or wonder from a radial list (`SetPin`); right click a pin removes it (`SetPin {kind: null}`). "Suggest layout" runs DIST-960 through `AIHost.suggestLayout(state, city)` (ai.md's `planCity` in the worker; ARCH-140) and shows the returned `{tile, kind}` list as ghost pins with "Accept all" (one `SetPin` each) and "Dismiss"; while the promise is pending the button shows a spinner and is disabled.

### 2.8 Production chooser, purchase and placement

Canonical input: [ui-ux.md](../design/ui-ux.md#28-production-chooser-purchase-and-placement).

- **UI-480** **Tile-purchase mode**: every tile `PurchaseTile` accepts shows its `tilePrice` in a coin badge, hatched when unaffordable; ring-4 tiles say "claim only" (cities.md section 7); click sends `PurchaseTile`; right click or Esc leaves.
- **UI-490** **Placement mode** implements DIST section 7. Every tile within `DIST_PLACE_RADIUS` is valid or invalid per `districtPlacements` or `wonderPlacements`. Valid tiles show the `adjacency` value with its yield icon (wonders a check mark); the valid tile with the highest adjacency (ties: lower TileIndex) carries a star. Invalid tiles are hatched and show the reason key's text on hover. An unowned tile in range that `PurchaseTile` accepts and for which `districtPlacements(city, type, {assumeOwned: true})` (or `wonderPlacements(city, wonder, {assumeOwned: true})`, DIST-930's option) reports `valid` shows "Buy N gold" (N = `tilePrice`). Clicking it opens one dialog, "Buy this tile for N gold and place {district}? Districts are permanent." (never skipped by `confirmDistrictPlacement`); Confirm sends `PurchaseTile`, then `SetQueue`; if `SetQueue` is refused, the tile stays bought and the reason is toasted. Hover on a valid tile lists the matched adjacency rows, removals (feature, bonus resource with "Harvest first", improvement) and `adjacencyDelta` per neighbouring district, site or pin ("Campus 2.5 → 3"). Click on a valid tile opens "Districts are permanent." (skippable via "Don't ask again", setting `confirmDistrictPlacement`), then sends `SetQueue`. Moving an existing wonder site states the progress lost (DIST-770). Pins and sites stay visible.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-077-AC1 — Package outcome.** Show district costs and pins, repair eligible items, enter and exit tile purchase or placement, and retain the exact rejection reasons.
2. **WP-077-AC2 — `UI-430`, `UI-440`, `UI-480`, `UI-490`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Placement (UI-490). Given valid Campus tiles 812, 760 and 905 with adjacency 25, 30 and 30 tenths, the labels read "2.5", "3" and "3" and the star is on 760; a tile adjacent to another city's centre shows `ERR_DIST_NEAR_OTHER_CITY`'s text on hover. An unowned tile 3 away that `PurchaseTile` accepts at `tilePrice` 600 tenths and for which `districtPlacements(city, dist.campus, {assumeOwned: true})` reports `valid` shows "Buy 60 gold"; Confirm sends `PurchaseTile`, then `SetQueue`.
3. **WP-077-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-077-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-077-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-077-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-077` and, when its browser fixture is available, `npm run e2e -- --grep WP-077`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-077.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
