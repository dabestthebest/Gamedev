# WP-015: Place and stack starting units

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-014](WP-014-build-tile-yields-and-movement-costs.md) |
| Unblocks | [WP-022](WP-022-plan-bounded-early-exploration-and-settling.md), [WP-025](WP-025-render-the-board-units-and-camera.md), [WP-033](WP-033-find-paths-and-apply-movement-control.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UNIT-010..UNIT-150` |

## Scope and deliverables

Prove allowed placement and stacking; a rejected placement must leave the unit and RNG untouched.

- **Owns in the game repo:** `src/rules/units/**/!(slice|commands|events).ts`, `tests/unit/rules/units/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-015-place-and-stack-starting-units.test.ts`, `docs/progress/log/WP-015.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Units and classes

Canonical input: [units-combat.md](../design/units-combat.md#21-units-and-classes).

- **UNIT-010** Every unit has a type (table 3.1 military, table 3.2 civilian), a class (table 3.3), a domain (`land` or `naval`) and `UNIT_MAX_HP` (100) maximum HP. Its statistics are its row's. A unique unit's row is in civilizations.md; by REG-110 it takes the replaced unit's place in its line, class and obsolescence.
- **UNIT-020** A unit type's era is its registry Era column (REG-130). **Melee-capable land classes:** melee, anti-cavalry, light cavalry, heavy cavalry, recon. **Cavalry:** light or heavy cavalry. **Ships:** naval melee and naval ranged units. **Military:** the nine classes so marked in table 3.3; the others are civilian.
- **UNIT-030** **Maximum movement** is the stored field `Unit.maxMoves` (Q4). It is set, and only set, at creation, at every movement reset (UNIT-250), on every embark or disembark (UNIT-330) or relocation that changes `embarked` (UNIT-200), and on an upgrade (UNIT-910), to `maxMoves = baseQ4 + sum of the Q4 amounts of the applicable moves.flat effects` (all values already in Q4, ARCH-210, ARCH-740):
- **UNIT-040** **Sight** is the Sight column plus `sight.flat` effects; embarked units have `EMBARKED_SIGHT` (2). map.md computes visibility and line of sight from it.

### 2.2 Availability, placement, upkeep, disbanding

Canonical input: [units-combat.md](../design/units-combat.md#22-availability-placement-upkeep-disbanding).

- **UNIT-050** A unit type is **available** to a civilization when its tech is known (or it is `start`), REG-110 allows it, and it needs no strategic resource or the civilization has a free slot of it (UNIT-940).
- **UNIT-060** `canTrain(civ, type, city)` for a military type is true when the type is available, no later type of its upgrade line (table 3.4) is available (**obsolescence**, ruling B10), and, for a ship, the City Center is adjacent to Coast, Ocean or Lake or the city has a completed Harbor. `SetQueue` and `PurchaseItem` (cities.md) accept a military unit only then; the `Validation` reason names the failed condition. Civilian, religious and great-person units follow their owning documents (table 3.2).
- **UNIT-070** When a military unit completes in the production step, or is bought, only the resource condition is checked again. If it fails, the unit is not created and its production waits at full cost until a production step with a free slot; a purchase is refused. A queued unit whose type has become obsolete (UNIT-060, ruling B10) never completes as that type: at the start of the next production step cities.md CITY-670 replaces it with its **successor**, the last type after it in its line (table 3.4) that `canTrain` accepts in that city, moving its progress as CITY-670 says (never to more than the successor's cost minus 1), or removes it when no type qualifies; a purchase of an obsolete type is refused (UNIT-060).
- **UNIT-080** **Placement:** a new unit goes to the first tile below on which it may stand (UNIT-120 to UNIT-140, UNIT-180, UNIT-360). Land military: the city's completed Encampment if its HP is above 0, then the City Center. Ship: the city's Harbor, then the City Center's naval slot. Civilian: the City Center. Otherwise tiles at distance 1 to `UNIT_PLACE_RADIUS` (3) from the City Center, in ring order (ARCH-260) then ascending tile index, owned by the civilization or unowned. If none is free, produced units wait as in UNIT-070, purchases are refused (`ERR_UNITS_NO_SPACE`), and granted units (villages, great people, wonders) are searched to distance `GRANT_PLACE_RADIUS` (6), then lost. Traders need no slot and appear on the City Center (trade.md TRADE-120).
- **UNIT-090** **New units' movement:** units created in the production step or at turn start move on the next turn; units bought, granted or spawned during their owner's turn get `moves = maxMoves` at once; captured civilians and upgraded units have `moves = 0` for the rest of the turn. Units created by `createGame` (cause `start`: victory-flow.md VIC-110's starting units and difficulty extras, its table 3.3, and city-states.md CS-080's units) get `moves = maxMoves`, so they move on turn 1; the units reaction to their `UnitCreated` runs after `createGame` step 7 (architecture.md ARCH-490, ruling E15). New units have `fortifyTurns = 0`, no order, and `xpBonusPct` per UNIT-830.
- **UNIT-100** **Upkeep:** in the gold round step (cities.md) each major civilization pays `floor(sum of upkeep10 of its living units x UNIT_UPKEEP_SCALE / 100)` tenths, `upkeep10` being ten times the Upkeep column, then `cost.pct` effects of item class `unitUpkeep` (one percentage step, floored). City-state, Free City and barbarian units cost nothing, and so do units under an active levy (city-states.md CS-730). The `Breakdown` has one part per unit type. Deficit disbanding is cities.md's.
- **UNIT-110** **Disband** (`DisbandUnit`): removes an own unit not under an active levy (`ERR_CS_LEVIED_UNIT`, city-states.md CS-730) on its owner's turn, whatever its movement, with no refund; frees its slot; `UnitRemoved` (cause `disbanded`).

### 2.3 Stacking

Canonical input: [units-combat.md](../design/units-combat.md#23-stacking).

- **UNIT-120** A land tile holds at most one land military unit and one civilian, religious or great-person unit, all of one civilization. A Trader never uses a stacking slot, never blocks a step and neither exerts nor suffers ZOC (trade.md TRADE-130); every stacking and blocking rule of this document ignores Traders.
- **UNIT-130** A water tile holds at most one ship, one embarked military unit and one embarked civilian, and at most two units in all, all of one civilization (a ship with one embarked unit is a **convoy**); Traders are not counted (UNIT-120). A Harbor tile is a water tile for movement and stacking. A City Center adjacent to water has an extra naval slot for one of its owner's ships (Civ V and Civ VI ports). `checkInvariants` (ARCH-310) enforces UNIT-120 and UNIT-130 and ignores Traders.
- **UNIT-140** **Pass-through:** a step onto a tile whose matching slot holds an own unit is legal only if the unit can make the next step of the path in the same command (enough movement, not locked on this tile, next step legal). A move cannot end there, so the unit stops before it; a command whose first step would end there is refused (`ERR_MOVEMENT_STACKING`).
- **UNIT-150** **Swap** (`SwapUnits`): two own units of one slot on adjacent tiles exchange tiles when each could legally enter the other's tile with its current movement, ignoring the other unit. Each pays its step cost; ZOC applies to each.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-015-AC1 — Package outcome.** Prove allowed placement and stacking; a rejected placement must leave the unit and RNG untouched.
2. **WP-015-AC2 — `UNIT-010`, `UNIT-020`, `UNIT-030`, `UNIT-040`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Stored maximum movement (UNIT-030, UNIT-160). Given A's Heavy Chariot on flat grassland at the movement reset, then `maxMoves = 12` and `moves = 12`; when it steps onto Hills (8 Q4), then it has 4 Q4 and `maxMoves` stays 12, and a further step onto Hills with Woods (12 Q4) is refused (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`). At the next reset on the Hills, `maxMoves = 8`; the step onto Hills with Woods is then allowed by full movement and leaves 0.
3. **WP-015-AC3 — `UNIT-050`, `UNIT-060`, `UNIT-070`, `UNIT-080`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-015-AC4 — `UNIT-090`, `UNIT-100`, `UNIT-110`, `UNIT-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Setup units move on turn 1 (UNIT-090). Given an Emperor setup in which AI-controlled B (a civilization with no `moves.flat` effect) and one city-state are created, when `createGame` returns, then B's Settler, both Warriors and Builder have `moves = maxMoves = 8` and its Scout 12, and the city-state's Warrior and Archer 8 each, all with `fortifyTurns = 0` and no order (VIC-110, CS-080; architecture.md T20 checks the same in a spectator game).
5. **WP-015-AC5 — `UNIT-130`, `UNIT-140`, `UNIT-150`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-015-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-015` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-015.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
