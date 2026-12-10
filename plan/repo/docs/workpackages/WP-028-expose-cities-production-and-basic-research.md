# WP-028: Expose cities, production and basic research

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-017](WP-017-run-production-queues-and-purchases.md), [WP-019](WP-019-choose-and-advance-research.md), [WP-027](WP-027-expose-unit-selection-and-combat-preview.md) |
| Unblocks | [WP-030](WP-030-expose-setup-and-save-menus.md), [WP-067](WP-067-expose-the-technology-tree.md), [WP-028a](WP-028a-queue-world-wonders-in-the-browser.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UI-360..UI-420`, `UI-450..UI-470`, `UI-750..UI-780` |

## Scope and deliverables

Faith purchase entry points ship in [WP-121d](WP-121d-expose-missionary-and-inquisition-actions.md).

Select basic city, production and research entries and resolve blockers through the visible UI; full empire tabs can follow their systems.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/input/**`, `tests/unit/client/ui/**`, `tests/unit/client/input/**`, `tests/acceptance/wp-028-expose-cities-production-and-basic-research.test.ts`, `docs/progress/log/WP-028.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 City banner and city screen

Canonical input: [ui-ux.md](../design/ui-ux.md#27-city-banner-and-city-screen).

- **UI-360** **City banner** (DOM, ARCH Table 3.13 layer 8), one per city whose tile the human has explored:
- **UI-380** **City screen** (`city`, side panel): the camera centres on the city once when it opens. Header: previous and next own city ("[" and "]", by ID), name (click opens `renameCity`: `RenameCity`), population, capital star, close. Tabs Overview, Production, Citizens, Buildings, Religion, Loyalty (table 3.5), switched by click or by 1 to 6 while the panel is open (it takes digit keys before the lens hotkeys, ARCH Table 3.14 priority 3). The map shows the city overlay: work radius, a citizen icon on each worked tile, a padlock on locked tiles, an empty circle on workable unworked tiles, yield icons on every radius tile, and the next culture claim with "Next tile in N turns" (cities.md section 7).
- **UI-390** A city with a pending `captureChoice` opens with the capture dialog on top (UI-970); its production and citizen controls are disabled with the reason until the choice is made (CITY-580).
- **UI-400** **Overview tab**: six yields with CITY-540 `Breakdown`s; growth "food / foodToGrow", turns and growth `Breakdown`; housing with cities.md table 3.5's text and `Breakdown`; amenities with surplus, level, effects in words and `Breakdown` (each luxury and its source); loyalty value, level, change; majority religion; "Districts 2 / 3", "Next district slot at population 10" for a population-7 city with 2 specialty districts (`districtCapacity`, DIST-930; districts-buildings-wonders.md test 24); trade routes; great-person points. All labels are the owning documents' (section 7).
- **UI-420** **Citizens tab**: focus selector with the seven `CityFocus` values (`SetCityFocus`); worked tiles with yields and lock toggles (`LockTile`); per district with slots: specialists, slots, "−", "+" (`SetSpecialists` with the new count) and "Unlock" (`SetSpecialists` with −1); unemployed count; "3 of 7 locked". Clicking a radius tile on the map toggles its lock. "Buy tile" enters tile-purchase mode (UI-480); "Swap tile" outlines the tiles of other own cities that `SwapTile` accepts and sends it on click.

### 2.8 Production chooser, purchase and placement

WP-028a supplies the browser path for queuing a wonder and stating the loss of progress on a moved site. The full chooser and placement lens stay with their existing UI owners.

Canonical input: [ui-ux.md](../design/ui-ux.md#28-production-chooser-purchase-and-placement).

- **UI-450** The **Production tab** shows the queue above the chooser. The chooser lists every item the civilization has unlocked (TECH-500, REG-110) in the groups of table 3.6, ruleset `order` within a group (ARCH-770). Unlocked items not buildable here (CITY-590) sit under "Not available (n)", collapsed, at the end of their group, each with its reason. Items not unlocked are not listed.
- **UI-460** A chooser row shows: icon; name (uniques with "Replaces X"); cost (`itemCost` or `districtCost` with its `Breakdown` and the "Under-built type" tag when discounted); turns `max(1, ceil((cost − progress − overflow) / P))` as if it were `queue[0]`, where `P` is the city's production toward the item (CITY-610, with `q` the `production.pct` of the item's class, as `turnsToComplete` computes it; "-" when `P = 0`), so stored production that already covers the cost still reads 1 turn, the next production step (CITY-620); a progress bar when progress is stored; gold and faith price buttons when that currency may buy it (`purchasePrice`, CITY-700, CITY-710), disabled with the reason when short ("Not enough gold: 280 needed"); for a district "Best adjacency +3" (highest `adjacency` over its valid placements); for a wonder "Built by England (turn 84)", "Built by an unknown civilization" or "In progress by 2 civilizations". Hover shows description and effects.
- **UI-470** Clicking a unit, building or project replaces `queue[0]` (`SetQueue`; the replaced item's progress is kept, CITY-680); Shift+click appends; Ctrl+click (Cmd+click on macOS, where Ctrl+click opens the context menu) inserts at the front; a full queue disables append and insert with "Queue full (5 / 5)". A district or wonder enters placement mode (UI-490) and applies the same rule with the modifier held at the click. The queue lists up to `MAX_QUEUE_ITEMS` entries with icon, name, blocked badge and reason (CITY-670), remove button and drag handle (drag sends `SetQueue` in the new order), cumulative turns `T0 = max(1, ceil((remaining0 − overflow) / P0))`, `Tk = T(k−1) + max(1, ceil(remainingk / Pk))` with `remaining = cost − progress` and `Pk` the city's production toward item k (CITY-610 with item k's class, as in UI-460; "-" from the first `P = 0`), the repeat toggle (`SetQueue` `repeat`) and "Overflow +12".

### 2.12 End-turn button and blockers

Canonical input: [ui-ux.md](../design/ui-ux.md#212-end-turn-button-and-blockers).

- **UI-750** **End-turn button** states, first applicable shown:
- **UI-760** **Force end**: Shift+Enter, Shift+click or right click on the button. If any current blocker is hard, the gesture jumps to the first hard blocker and sends nothing. Otherwise, with `confirmForceEnd` on (default), a dialog lists every soft blocker ("Units need orders (2)", "Choose research") and "End turn anyway" sends `EndTurn {force: true}`; with it off the command is sent at once. If standing moves create a blocker, the button shows it and the turn does not end (ARCH-510).
- **UI-770** Once `EndTurn` is accepted the button shows the AI phase; when the human's turn starts it shows "Next turn" or the new first blocker and the turn summary opens. No dialog or animation ever delays `EndTurn`.
- **UI-775** **Turn-start presentation.** At the start of the human's turn, and after a load, modals open one at a time, each after the previous one closes or is minimised, in this order: (1) the victory banner (UI-950); (2) Welcome back (UI-160; after a load only); (3) the era transition, then the dedication picker (UI-570); (4) the other hard-blocker dialogs in Table 3.11b order (capture, village reward, Free City offer; UI-970); (5) natural-wonder cards in discovery order (UI-985); (6) leader messages in event `seq` order (UI-680); (7) proposals, oldest first (UI-670). The turn summary panel opens at once beneath them (it is not modal). Lessons wait until the modal stack is empty (UI-890). During the player phase a modal opens when its trigger occurs and stacks on top of any open one.
- **UI-780** The `unitsNeedOrders` target is the lowest-ID unit with movement left and no order (ARCH-510), selected and centred under UI-260. Space on it sends `SetUnitOrder skip` and the button moves on to the next unit.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-028-AC1 — Package outcome.** Select basic city, production and research entries and resolve blockers through the visible UI; full empire tabs can follow their systems.
2. **WP-028-AC2 — `UI-360`, `UI-380`, `UI-390`, `UI-400`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lost subject (UI-100). With the city screen open on city 41, `CityTransferred {city: 41, from: 0}` in the AI phase closes it at the start of the human's turn, clears the selection and toasts the captor. With the city screen open on a just-captured city 52 and its capture dialog on top (UI-390), `ResolveCapture` with the Raze option closes the dialog and the city screen at once, during the player phase, clears the selection and toasts the cause.
3. **WP-028-AC3 — `UI-420`, `UI-450`, `UI-460`, `UI-470`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Purchase (UI-460, UI-030, CITY-700). Given a Library with effective cost 700 tenths, no progress and `cost.pct` 0, `purchasePrice` totals 2800 tenths (`floor(4 x 70 x 100 / 100)` = 280 whole gold) and the gold button shows "280"; with a treasury of 3000 tenths it sends `PurchaseItem {currency: 'gold'}`; with 2500 tenths it is disabled with "Not enough gold: 280 needed".
4. **WP-028-AC4 — `UI-750`, `UI-760`, `UI-770`, `UI-775`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: End-turn precedence (UI-750, UI-760). Given `ui-blockers`, the button reads "Choose a village reward" and Shift+Enter opens the village dialog and sends nothing. After `ChooseVillageReward {reward: <the offer's gold reward>}` the button reads "Choose research"; Shift+Enter lists "Choose research", "Choose production (2)", "Answer Trajan" and "Units need orders (3)"; "End turn anyway" sends `EndTurn {force: true}`, which succeeds.
5. **WP-028-AC5 — `UI-780`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-028-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-028` and, when its browser fixture is available, `npm run e2e -- --grep WP-028`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-028.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
