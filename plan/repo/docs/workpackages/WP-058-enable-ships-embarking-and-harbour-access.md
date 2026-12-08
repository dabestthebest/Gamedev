# WP-058: Enable ships, embarking and harbour access

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-057](WP-057-connect-roads-and-read-resource-stocks.md) |
| Unblocks | [WP-059](WP-059-promote-upgrade-and-resupply-units.md), [WP-060](WP-060-resolve-walls-bombardment-and-siege.md), [WP-065](WP-065-manage-trader-units-and-route-legality.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UNIT-310..UNIT-380` |

## Scope and deliverables

Test boarding, disembarking, route legality and naval occupancy with coastal and inland fixtures.

- **Owns in the game repo:** `src/rules/movement/**/!(slice|commands|events).ts`, `src/rules/units/**/!(slice|commands|events).ts`, `tests/unit/rules/movement/**/!(slice|commands|events).test.ts`, `tests/unit/rules/units/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-058-enable-ships-embarking-and-harbour-access.test.ts`, `docs/progress/log/WP-058.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.6 Embarkation and naval movement

Canonical input: [units-combat.md](../design/units-combat.md#26-embarkation-and-naval-movement).

- **UNIT-310** **Embarking:** Builders may embark once the civilization knows `abl.embark_civilian` (`tech.sailing`); every land unit except Traders once it knows `abl.embark_land` (`tech.shipbuilding`). A land unit embarks by stepping onto water and disembarks by stepping onto land; `Unit.embarked` records it. Traders move only by trade.md (TRADE-140), which sets their `embarked` flag.
- **UNIT-320** **Ocean:** ships and embarked units enter Coast and Lake; they enter Ocean only once their civilization knows `abl.ocean` (`tech.navigation`). This includes Galleys and Quadriremes. Barbarian ships (barbarians know no techs and never embark, world.md WORLD-010, WORLD-300) enter Ocean while the tech system's `isHalfKnown(state, tech.navigation)` is true (world.md WORLD-030); otherwise `ERR_MOVEMENT_OCEAN`.
- **UNIT-330** **Embark or disembark cost:** all remaining movement, allowed whenever `moves > 0`; afterwards `maxMoves` is recomputed for the new state (UNIT-030) and `moves = 0`. **Port exception:** if the step's land tile is an own City Center or its water tile an own Harbor, the step costs `EMBARK_PORT_COST` (1 MP = 4 Q4), or all remaining movement if less, and movement continues: `maxMoves` is recomputed for the new state and `moves = min(moves - cost, maxMoves)`. Example: a Cavalry unit with 20 Q4 embarking at its own City Center without Navigation keeps `min(16, 8) = 8` Q4.
- **UNIT-340** **Embarked movement:** `EMBARKED_MOVES_BASE` (2 MP); 3 MP with `abl.embark_move_3` (`tech.navigation`); 4 MP with `abl.embark_move_4` (`tech.steam_power`); plus only the `moves.flat` effects that UNIT-030 admits while embarked (England's `self.embarked` effect, civilizations.md CIV-500; Leif Erikson, great-people.md; the Great General aura). Water steps cost `MOVE_COST_WATER` (1 MP, tiles-improvements.md TILE-310).
- **UNIT-350** **Embarked units** defend with their owner's era value (table 3.8) instead of CS (city-states, Free Cities and barbarians, which have no civ era, use the world era: eras-ages.md ERA-040, ERA-050); get no terrain, fortification or support; do not heal or exert ZOC; cannot fortify, pillage, upgrade or make ranged attacks. Melee-capable ones may attack an adjacent land tile with the amphibious penalty (UNIT-400, UNIT-480).
- **UNIT-360** **Ships** enter their owner's City Center when it is adjacent to water and leave it onto any adjacent water tile (a City Center joins water bodies). There they occupy the naval slot and cannot be attacked (UNIT-440). Ships enter no other land.
- **UNIT-370** **Convoy:** attacks on a tile with a ship and an embarked unit target the ship; the embarked unit is a target only with no ship of its civilization on the tile. A melee attacker that destroys the ship advances only if the remaining unit is a civilian, which it captures or destroys (UNIT-760).
- **UNIT-380** Ships pay `MOVE_COST_WATER` (1 MP) per water tile and 1 MP to enter an own City Center (or, by UNIT-740, an enemy one being captured); rivers do not affect them.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-058-AC1 — Package outcome.** Test boarding, disembarking, route legality and naval occupancy with coastal and inland fixtures.
2. **WP-058-AC2 — `UNIT-310`, `UNIT-320`, `UNIT-330`, `UNIT-340`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Barbarian movement limits (UNIT-180, UNIT-190, UNIT-320, UNIT-390, UNIT-580). Given difficulty Chieftain (`barbarianBorderTurn` 20) and turn 19, a raider whose `world.homes` entry is a camp stands on an unowned tile next to the human's Warrior, which stands on a tile the human owns: its `MeleeAttack` on the Warrior (`ERR_COMBAT_BORDER_GRACE`) and its `MoveUnit` onto any human-owned tile (`ERR_MOVEMENT_BORDERS`) are refused, while a rebel (home entry a city) may attack the Warrior; if the raider destroys AI-controlled C's unit standing on a human-owned tile, it stays on its own tile (no advance); on turn 20 the raider may enter and attack. On Prince, a raider enters a tile of major B, which has met no one, while A's Scout (A has not met B) is refused (`ERR_MOVEMENT_BORDERS`). A barbarian Warrior next to a camp whose `guard` is set cannot step onto it (`ERR_MOVEMENT_IMPASSABLE`) or pass through it, and `findPath` to a tile beyond the camp returns a path that avoids the camp tile; once the guard is killed (`guard` null) the step is legal. With 4 living majors of which 1 knows Navigation, a barbarian Galley's step onto Ocean is refused (`ERR_MOVEMENT_OCEAN`); with 2, it is legal. While `villageOffers[A]` is not null, A's Scout stepping onto a second village tile, or a `SwapUnits` that would put an A unit on one, is refused (`ERR_WORLD_VILLAGE_PENDING`); after `ChooseVillageReward` the step is legal.
3. **WP-058-AC3 — `UNIT-350`, `UNIT-360`, `UNIT-370`, `UNIT-380`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-058-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-058-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-058-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-058` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-058.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
