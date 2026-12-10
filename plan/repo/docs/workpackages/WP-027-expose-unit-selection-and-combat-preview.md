# WP-027: Expose unit selection and combat preview

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-026](WP-026-build-screens-map-hud-and-input-routing.md), [WP-035](WP-035-resolve-city-defence-capture-triggers-and-healing.md) |
| Unblocks | [WP-028](WP-028-expose-cities-production-and-basic-research.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UI-250..UI-350` |

## Scope and deliverables

The Missionary spread action ships in [WP-121d](WP-121d-expose-missionary-and-inquisition-actions.md).

Show legal destinations, blocked actions and preview numbers for selected units; confirm and cancel targeting without stray commands.

The Activate/Retire action and refusal from UI-350 ship with [WP-027a](WP-027a-activate-great-people-in-the-browser.md). This package retains activation tile highlights, aura indicators and Go to nearest.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/input/**`, `tests/unit/client/ui/**`, `tests/unit/client/input/**`, `tests/acceptance/wp-027-expose-unit-selection-and-combat-preview.test.ts`, `docs/progress/log/WP-027.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Selection, unit panel and unit actions

Canonical input: [ui-ux.md](../design/ui-ux.md#25-selection-unit-panel-and-unit-actions).

- **UI-250** `selection` is none, own unit, foreign unit, own city, foreign city or tile. Left click follows ARCH Table 3.14 priority 6: military unit first, a second click selects the civilian; a city tile with no own unit selects the city and opens `city` for an own city; foreign units and cities show read-only panels. On the map Tab cycles own units needing orders, then own cities, by ID (Shift+Tab reverses); in screens and modals Tab moves focus.
- **UI-260** **Camera rule**: the camera moves only on an explicit jump (minimap, notification, blocker, Home, End, list row), centring the target over `CAMERA_GLIDE_MS` (instant with reduce motion); when a newly selected unit is outside the viewport, centring on it; when the city screen opens, centring the city in the map area left of the panel (UI-380); and when the keyboard cursor moves out of view, keeping it in view (UI-870). With `autoCycleUnits` (default off), when a unit's movement is spent or it receives an order, the next unit needing orders by ID is selected.
- **UI-270** **Unit panel**: badge, name, class; HP "73 / 100"; movement "1¼ / 2"; CS, RS or bombard, range; sight (map.md sight `Breakdown`); XP "18 / 30" to the next threshold; promotions; charges as pips; upkeep; resource and "Unsupplied (−10)" (units-combat.md section 7); Trader home and route; great person name, era and ability (great-people.md section 7); Missionary religion, strength, spreads (religion.md section 7). Foreign units show it read-only without XP, upkeep and actions. "All units (n)" opens `reports` Units.
- **UI-280** **Action bar**: one 40 x 40 button per action of table 3.3 that the unit type can ever take, in table order; actions the type can never take are omitted, actions not valid now are disabled with the reason. Builders get a second row with one button per unlocked improvement whose terrain or resource rule can apply to the tile, each previewing its result (tiles-improvements.md section 7: "+1 P, +0.5 housing", "Replaces Farm"). Hover previews every action's effect from its owning document (pillage loot, chop yield, spread result, activation grants, upgrade cost `Breakdown`). Table 3.3 row "Remove feature, Harvest, Repair" is three buttons, each disabled with its reason when its tile rule does not apply. **Pillage** (P): when the unit's own tile holds a pillageable target, the button sends `Pillage {unit, tile}` for that tile at once; a naval melee unit whose tile holds none enters `pillage` mode instead: the adjacent land tiles with a valid target are outlined, left click on one sends `Pillage {unit, tile}`, right click or Esc cancels.
- **UI-290** **Promotion picker** (`promotion`, modal): the class's promotions (units-combat.md table 3.5) as taken, available or locked; click sends `Promote`. **Upgrade all** (`reports` Units) first shows "Upgrade n units for g gold" ("Upgrade 4 units for 310 gold"), where n and g are the count and total `upgradeCost` of the longest prefix of the eligible units in UNIT-910 order (highest XP first, ties lowest ID) whose cumulative cost is at most the treasury; on confirmation it sends `UpgradeUnit` for each unit in that order until the gold no longer covers the next one. A unit whose `UpgradeUnit` is refused for any other reason (for example a strategic-resource slot) is skipped; the final toast states what was done and names the skipped units with their reasons.
- **UI-300** Ctrl+Z calls the controller's `undo()` (ARCH-710) when `canUndo`; otherwise it toasts "Cannot undo: the move revealed tiles" (or "...: combat happened"). The unit panel shows Undo only while `canUndo`.

### 2.6 Movement, targeting and the combat preview

Canonical input: [ui-ux.md](../design/ui-ux.md#26-movement-targeting-and-the-combat-preview).

- **UI-310** With an own unit selected the overlay layer (ARCH Table 3.13 layer 4) draws: tiles reachable this turn (`reachable`) filled and outlined; enemy zone-of-control tiles hatched; attackable targets with an outcome icon from `predict` (art-audio.md 3.6.12 keys: `ui/kill` when the roll-90 result kills, "kill certain"; `ui/may_kill` when only the roll-110 result kills, "kill possible"; `ui/no_kill` when no roll kills, "no kill possible"), each with its text in the icon's tooltip; ranged and strike range as a dashed outline. Hover draws the `findPath` path with a numbered circle at each turn's end and total turns at the target; an unreachable tile shows a red X with the reason ("Ocean needs Navigation"); hovering a path step shows its movement-cost `Breakdown` (tiles-improvements.md section 7).
- **UI-320** Right click with an own unit selected (with or without a lens, UI-790): a reachable tile sends `MoveUnit` with the full path (the remainder becomes a `goto`, ARCH 3.9); an adjacent tile holding an own unit of the same slot (military or civilian) sends `SwapUnits {unit, other}` when valid, otherwise it toasts the validation reason; a valid target in reach sends `MeleeAttack` or `RangedAttack` at once (the preview showed on hover); an enemy beyond reach sends `MoveUnit` to the last path tile before it; a unit or city of a civilization at peace sends nothing and toasts "At peace with England" with "Declare war..." (opens `warPreview`). Keys: M enters `move` mode, R `attack` mode (melee or ranged by class); the Swap action enters `swapUnits` mode (left click on an adjacent own unit of the same slot sends `SwapUnits`); left click or Enter applies, right click or Esc cancels (ARCH Table 3.14 priority 4). The banner's strike icon or the city screen's Strike enters `cityStrike` mode (`CityStrike`). An own Encampment for which some `EncampmentStrike` is valid shows a strike-ready badge on its tile (overlay layer); clicking the badge, or its Strike button on the city screen Buildings tab (UI-430), enters `encampmentStrike` mode: valid targets within range are outlined, left click on one sends `EncampmentStrike {district, target}`, and right click or Esc cancels.
- **UI-330** **Combat preview**, shown while hovering a valid target, from `predict` (UNIT-560), drawing no randomness. Left the attacker, right the defender: name, glyph, HP bar with the remaining-HP range shaded between the roll-110 and roll-90 results, strength total in 28 px digits, every strength `Breakdown` line in UNIT-470 order with units-combat.md section 7's labels. Centre: damage dealt "41 (37–45)" (roll 100, then rolls 90 to 110; a single number when all three are equal), damage taken likewise or "No retaliation", walls "Walls −8 (50%)", tags "Kills", "May kill", "Captures city", "Breaches walls", XP per side, and when a capture is possible the `captureOptions` list ("Capture: Keep / Raze / Liberate", `_check-completeness.md` G2).
- **UI-340** **Tile tooltip** (hover, after the tooltip delay): terrain, relief, feature, river, fresh water, resource (only if visible to the human), improvement and "Pillaged", road and tier, owner and city, district or wonder with DIST section 7's tooltip, units, natural wonder (world.md section 7's tooltip), a barbarian camp or tribal village with world.md section 7's camp or village tooltip (a camp adds its guard's type and strength while the guard is visible to the human); the yield `Breakdown`s per yield type (tiles-improvements.md section 7); on a fogged tile the snapshot and "Last seen on turn N" (map.md section 7); with a unit selected, the cost of entering.
- **UI-350** Selecting a great person highlights its valid activation tiles and draws General and Admiral aura rings, and puts `ui/aura` (art-audio.md 3.6.12) as a small icon on each unit receiving the aura (great-people.md section 7). Activate or Retire sends `ActivateGreatPerson`; off a valid tile it is disabled with the reason and offers "Go to nearest" (`MoveUnit` along `findPath` to the nearest valid tile).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-027-AC1 — Package outcome.** Show legal destinations, blocked actions and preview numbers for selected units; confirm and cancel targeting without stray commands.
2. **WP-027-AC2 — `UI-250`, `UI-260`, `UI-270`, `UI-280`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-027-AC3 — `UI-290`, `UI-300`, `UI-310`, `UI-320`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Combat preview (UI-330). Given `predict` damage 37, 41, 45 at rolls 90, 100, 110 against a 100 HP defender, the preview reads "41 (37–45)" with no kill tag; against a 40 HP defender (37, 40, 40) it reads "40 (37–40)" with "May kill"; against 30 HP (30, 30, 30) it reads "30" with "Kills". The target's outcome icons (UI-310) are `ui/no_kill`, `ui/may_kill` and `ui/kill` in the three cases. `hash()` is unchanged after each hover.
4. **WP-027-AC4 — `UI-330`, `UI-340`, `UI-350`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-027-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-027-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-027` and, when its browser fixture is available, `npm run e2e -- --grep WP-027`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-027.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
