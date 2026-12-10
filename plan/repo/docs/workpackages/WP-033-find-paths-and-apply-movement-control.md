# WP-033: Find paths and apply movement control

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-015](WP-015-place-and-stack-starting-units.md) |
| Unblocks | [WP-018](WP-018-predict-and-resolve-land-attacks.md), [WP-070b](WP-070b-wire-end-turn-automation-and-unit-orders.md), [WP-107b](WP-107b-settle-illegal-unit-positions.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UNIT-160..UNIT-190`, `UNIT-210..UNIT-300` |

## Scope and deliverables

Exercise weighted paths, exact point expenditure and zone-of-control stops using seeded maps.

- **Owns in the game repo:** `src/rules/movement/**/!(slice|commands|events).ts`, `tests/unit/rules/movement/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-033-find-paths-and-apply-movement-control.test.ts`, `docs/progress/log/WP-033.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Movement

Canonical input: [units-combat.md](../design/units-combat.md#24-movement).

- **UNIT-160** A step's cost is paid before entering. It is allowed when `cost <= moves`, or when `moves == maxMoves > 0` (full movement, `maxMoves` being the stored field of UNIT-030), in which case `moves` becomes 0. A unit with `moves == 0` or `movementLocked` cannot step (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`, `ERR_MOVEMENT_LOCKED`).
- **UNIT-170** **Land step cost:** a step between two land tiles costs `stepCost(state, ctx, unit, from, to)` (tiles-improvements.md TILE-300 to TILE-370: terrain, features, river crossing, road tiers, `min(off-road, road)` and `moves.ignoreTerrain`). Embarking, disembarking and water steps: UNIT-330, UNIT-340, UNIT-380.
- **UNIT-180** **Impassable** to all units: Mountains, impassable natural wonders, Ice. To land units not embarked: water, except by embarking (UNIT-310). To ships: land, except own City Centers (UNIT-360). Barbarian camp tiles are closed to civilian, religious and great-person units (world.md WORLD-400, `ERR_WORLD_CAMP_CIVILIAN`). A barbarian unit may not enter (or pass through, UNIT-140) a camp tile whose `world.camps` entry has a `guard` that is not null (world.md WORLD-300); it may enter a guardless one, where world.md makes a land military unit the guard. A major's unit may not step or swap (UNIT-150) onto a `world.villages` tile while `villageOffers[civ]` of its civilization is not null (`ERR_WORLD_VILLAGE_PENDING`, world.md WORLD-510). A City Center or Encampment can be entered only by its owner's units, except by capture (UNIT-740) or occupation (UNIT-690). No unit enters a tile holding another civilization's units (Traders excepted, UNIT-120), except to capture lone enemy civilians (UNIT-760) or a 0-HP City Center (UNIT-740), whose units UNIT-750 removes. Refusals (order in UNIT-995): the terrain and domain closures and a guarded camp `ERR_MOVEMENT_IMPASSABLE`; another civilization's units, City Center or Encampment `ERR_MOVEMENT_OCCUPIED`.
- **UNIT-190** **Borders:** no unit of a major or city-state enters a tile owned by a major its civilization has not met (diplomacy.md DIP-040). Units of `faction.barbarian` and `faction.free_city` have no pairs (DIP-010); they are exempt and enter any major's tile as if at war (UNIT-460), subject to the barbarian border grace below. Otherwise a unit enters a tile owned by another major civilization only if they are at war, the owner grants its civilization open borders or they are allied (diplomacy.md), or it is a religious unit (religion.md REL-640). City-state tiles are open. **Barbarian border grace** (world.md WORLD-320): while `meta.turn < rules.difficulties[meta.setup.difficulty].barbarianBorderTurn` (victory-flow.md table 3.4: Chieftain 20, others 0), a barbarian unit whose `world.homes` entry is not a city (a camp entry, or none: raiders, guards and homeless units; rebels are exempt) may not enter a tile owned by the human major (`isHuman = true`; nobody in a spectator game, VIC-105); UNIT-390 applies the same grace to its attacks. Every closure of this rule, the grace included, is refused with `ERR_MOVEMENT_BORDERS`. Traders move only by trade.md (TRADE-140).
- **UNIT-200** **Expulsion:** a unit other than a Trader on a tile it may no longer occupy under UNIT-180 or UNIT-190 (borders or alliance ended, peace signed, tile changed owner) is moved by movement's exported `relocateIllegalUnits(state, ctx, civs)`, at the end of the causing command or round step, to the nearest tile by hex distance where it may stand (ties: lowest index), emitting `UnitMoved` (cause `expelled`). If the new tile changes `embarked`, `maxMoves` is recomputed (UNIT-030) and `moves = min(moves, maxMoves)`. diplomacy.md and cities.md call it. Traders are re-validated by trade.md (TRADE-350).
- **UNIT-210** **`MoveUnit`** walks the path step by step, each step obeying UNIT-120 to UNIT-190, UNIT-290 and UNIT-310 to UNIT-380. It stops when movement runs out, when the next step is illegal, after a step that sets `movementLocked`, after an embark or disembark that costs all movement, after a step onto a tribal village tile (world.md WORLD-510), at a barbarian sack (UNIT-740; no `goto` is left), and after a step that makes a previously unseen enemy military unit visible to the mover's civilization. The unwalked remainder becomes a `goto` order to the path's last tile. A command whose first step is illegal is refused (reason per UNIT-995). `MoveUnit` and `SwapUnits` naming a Trader are refused (`ERR_UNITS_TRADER_NO_MOVE`, trade.md TRADE-140).
- **UNIT-220** **Entering a tile** subtracts the cost, sets `movedTurn` to the current turn and `fortifyTurns = 0`, applies ZOC (UNIT-290) and captures lone enemy civilians (UNIT-760); then other systems react (villages and camps: world.md; trader plunder: trade.md TRADE-710).
- **UNIT-230** **Selectors.** `reachable(unit)` gives every tile the unit can end on this turn with its remaining Q4, under all movement rules (a tile whose matching slot holds an own unit is passable but never an end tile, UNIT-140). `findPath(unit, target)` returns the path and per-step turn numbers (1 = this turn) from an A* search over states `(tile, embarked)`:
- **UNIT-240** **`goto` orders** keep the stored path while its next step is legal, otherwise call `findPath` again; with no path, the order is cleared and `UnitOrderChanged` (`none`) is emitted. The controller dispatches them (ARCH-510).
- **UNIT-250** **Movement reset** (`units` round step, UNIT-990): `maxMoves` is recomputed (UNIT-030), then `moves = maxMoves`, `attacksThisTurn = 0`, `movementLocked = false`.

### 2.5 Zone of control

Canonical input: [units-combat.md](../design/units-combat.md#25-zone-of-control).

- **UNIT-270** **ZOC sources**, acting only on units of civilizations at war with the source's owner: non-embarked land military units of a ZOC-exerting class (table 3.3) or with `exertZoc`; ships; every City Center; Encampments with HP above 0, not pillaged.
- **UNIT-280** **Covered tiles:** land units cover adjacent land tiles; ships adjacent water tiles; City Centers all adjacent tiles; Encampments adjacent land tiles. No land tile is covered across a river edge. Hidden sources still cover.
- **UNIT-290** **Effect:** a unit entering a covered tile gets `movementLocked = true` if military (remaining movement stays usable for attacks, pillage and orders, not for steps) or `moves = 0` if civilian. A unit starting its turn on a covered tile may leave; entering another covered tile locks it again.
- **UNIT-300** **Exempt:** units with `ignoreZoc` (light and heavy cavalry) and Traders. ZOC never prevents the advance after a melee kill (UNIT-580, which lists the cases where the attacker stays); the advance locks as in UNIT-290.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-033-AC1 — Package outcome.** Exercise weighted paths, exact point expenditure and zone-of-control stops using seeded maps.
2. **WP-033-AC2 — `UNIT-160`, `UNIT-170`, `UNIT-180`, `UNIT-190`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Stored maximum movement (UNIT-030, UNIT-160). Given A's Heavy Chariot on flat grassland at the movement reset, then `maxMoves = 12` and `moves = 12`; when it steps onto Hills (8 Q4), then it has 4 Q4 and `maxMoves` stays 12, and a further step onto Hills with Woods (12 Q4) is refused (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`). At the next reset on the Hills, `maxMoves = 8`; the step onto Hills with Woods is then allowed by full movement and leaves 0.
3. **WP-033-AC3 — `UNIT-200`, `UNIT-210`, `UNIT-220`, `UNIT-230`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Traders (UNIT-120, UNIT-210). Given A's route Trader on an unowned tile T, when A moves its Warrior and then its Builder onto T, then both moves are legal and `checkInvariants` passes; when A sends `MoveUnit` or `SwapUnits` naming the Trader, then it is refused (`ERR_UNITS_TRADER_NO_MOVE`); when B (at war, not immune) moves a Swordsman onto T after A's units have left, then the Trader is plundered (TRADE-710).
4. **WP-033-AC4 — `UNIT-240`, `UNIT-250`, `UNIT-270`, `UNIT-280`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-033-AC5 — `UNIT-290`, `UNIT-300`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-033-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-033` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-033.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
