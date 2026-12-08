# WP-035: Resolve city defence, capture triggers and healing

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-016](WP-016-found-cities-and-capitals.md), [WP-018](WP-018-predict-and-resolve-land-attacks.md) |
| Unblocks | [WP-020](WP-020-wire-setup-dispatch-and-end-turn-blockers.md), [WP-027](WP-027-expose-unit-selection-and-combat-preview.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UNIT-630..UNIT-670`, `UNIT-740..UNIT-800` |

## Scope and deliverables

Verify the defended city's HP and capture attribution, then apply ordered healing without resolving M3 capture choices.

- **Owns in the game repo:** `src/rules/combat/**/!(slice|commands|events).ts`, `src/rules/units/**/!(slice|commands|events).ts`, `tests/unit/rules/combat/**/!(slice|commands|events).test.ts`, `tests/unit/rules/units/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-035-resolve-city-defence-capture-triggers-and-healing.test.ts`, `docs/progress/log/WP-035.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Cities and Encampments

Canonical input: [units-combat.md](../design/units-combat.md#210-cities-and-encampments).

- **UNIT-630** **City strength:** every city has `CITY_MAX_HP` (200) HP and defends with
- **UNIT-640** **B** is the highest CS among melee and anti-cavalry types the owner has unlocked by tech (REG-110 applied, resources ignored, obsolete types included): 20 at the start (Aztecs 28). City-states and Free Cities, which research nothing, use B = the base CS of the tech system's `bestUnitKnownByHalf(state, melee)` (technology.md TECH-910: melee and anti-cavalry types whose tech `isHalfKnown`, TECH-900, plus `start` types, uniques excluded, never null; ruling B6's barbarian rule, city-states.md CS-020), the same call as loyalty.md LOY-520's Free City defender.
- **UNIT-650** **Walls:** tier = highest of `bld.ancient_walls` (1), `bld.medieval_walls` (2), `bld.renaissance_walls` (3) in the City Center. Maximum wall HP 0/75/150/225 by tier; 300 for every city whose owner knows `tech.steel` (`abl.urban_defenses`). A city-state or Free City owner knows Steel while the tech system's `isHalfKnown(state, tech.steel)` is true (TECH-900; city-states.md CS-020), recomputed when read. `wallBonus = WALL_CS_PER_TIER (3) x tier` while walls stand and the owner does not know Steel, otherwise 0. **Standing walls:** `wallHp > 0` while the city's HP is above 0; a city at 0 HP has no standing walls whatever its `wallHp` (no wall layer, wall bonus or strike until its HP is above 0 again).
- **UNIT-660** **Wall layer:** while walls stand, an attack on the city computes damage against `cityCS`; the city's HP is unchanged and the walls lose `max(1, roundHalfUp(damage x rate, 100))`, floored at 0, `rate` from table 3.7 (Urban Defenses use the later column). Excess is lost. Melee attackers take full retaliation. In `CombatResolved` the city `Combatant` then has `damage` 0 and `hpAfter = hpBefore`, and `wallsDamage` holds the wall HP actually lost. Walls reaching 0 emit `WallsDestroyed`. Any damage to walls or HP sets `lastDamagedTurn`.
- **UNIT-670** **City strike** (`CityStrike`): on its owner's turn, once per turn (`strikeTurn`; a second strike `ERR_COMBAT_STRIKE_USED`), a city with standing walls (otherwise `ERR_COMBAT_CANNOT_STRIKE`) attacks a tile within `CITY_STRIKE_RANGE` (2), visible to its owner, holding an enemy military unit (ships and embarked units included, never cities or Encampments). Strength: `max(CITY_STRIKE_MIN_RS (15), R)`, where R is the best RS among ranged-class types the owner has unlocked or, for city-states and Free Cities, the RS of the tech system's `bestUnitKnownByHalf(state, ranged)` (technology.md TECH-910; `CITY_STRIKE_MIN_RS` alone while it is null), `+ GARRISON_STRIKE_BONUS` (5) if the land military unit on the striking tile has `strikeSupport`, plus applicable `combat.strength` effects. Resolution: UNIT-590.

### 2.11 Capture

Canonical input: [units-combat.md](../design/units-combat.md#211-capture).

- **UNIT-740** **City capture:** a city at 0 HP, whatever its `wallHp`, is captured by a unit of a civilization at war with its owner that enters its City Center: a melee-capable land unit (embarked or not) or an adjacent naval melee unit, by `MoveUnit` (normal step cost), by `MeleeAttack` on the 0-HP city, or by the advance after the melee attack that zeroed it (free). A `MeleeAttack` capture costs exactly what a `MoveUnit` step onto the City Center would (UNIT-160 to UNIT-380, full-movement rule included; an embarked unit pays the disembark cost), is refused whenever that step would be (a `movementLocked` unit included), and is not an attack: no `attacksThisTurn`, `attackedTurn` or attack XP, only the capture XP of UNIT-750; it emits `UnitMoved` (cause `order`), through movement's export `moveUnitTo` with the `MoveUnit` step cost (ARCH Table 3.1b; UNIT-750's move-in). A `MoveUnit` capture moves in by its own step, and the advance capture through `moveUnitTo` with cost 0 and cause `advance` (UNIT-580). Ranged, siege and naval ranged attacks can zero a city but never capture; any other unit trying to enter is refused (`ERR_MOVEMENT_CANNOT_CAPTURE`). **Sack:** when the unit that would capture belongs to `faction.barbarian` (by `MoveUnit`, by `MeleeAttack` on the 0-HP city, or by the advance after the melee attack that zeroed it), the command is not refused (every condition above still applies, the step's legality included, so the border grace of UNIT-190 also binds it): the unit does not move and pays no step cost, `MoveUnit` stops there, UNIT-750 does not run, no capture XP is given (barbarians gain none, UNIT-960), a `MeleeAttack` sack is not an attack (no `CombatResolved`, `attacksThisTurn` or `attackedTurn`), and `SackTriggered {city, unit}` is emitted (world.md WORLD-330; event owned by combat, emitted by the handler of the command: movement for `MoveUnit`, combat for `MeleeAttack` and the advance). world.md's reaction then applies the sack and removes the unit. City-state units never capture (city-states.md CS-150, `ERR_CS_UNIT_FORBIDDEN`); a Free City captor keeps the city with no dialog (cities.md CITY-850).
- **UNIT-750** **Capture execution**, in order: military units in the City Center are removed (`UnitRemoved`, `cityLost`); civilians there are captured (UNIT-760); the captor moves in; HP becomes `CITY_CAPTURE_HP` (100), `wallHp` 0, `lastDamagedTurn` the current turn, `strikeTurn` null; then the engine's `transferCity(city, captor, how)` runs, with `how = 'returned'` when `city.founder` is the captor's civilization, else `'captured'` (cities.md CITY-820), and cities.md applies population loss, the keep/raze/liberate choice and the rest (`_check-completeness.md` G2). Wall buildings stay. The captor gains `XP_CITY_ZERO` unless the same attack already gave it.
- **UNIT-760** **Civilian capture:** a military unit (land, embarked or ship) entering a tile whose only units are enemy civilians takes them: Settlers and Builders become the captor's (engine `transferUnit`, `UnitCaptured`; Builders keep charges; `moves = 0`, order cleared); Missionaries and great-person units are removed (cause `killed`). Traders are never captured: a hostile military unit entering a Trader's tile plunders it (trade.md TRADE-710 to TRADE-730), and a Trader does not stop the capture of other civilians on that tile. Barbarian captors remove every civilian. Capturing does not end the captor's movement.
- **UNIT-770** Civilians whose military defender dies stay until an enemy unit enters (the advance of UNIT-580 counts).

### 2.12 Healing

Canonical input: [units-combat.md](../design/units-combat.md#212-healing).

- **UNIT-780** In the `units` round step every unit below 100 HP whose `movedTurn`, `attackedTurn` and `pillagedTurn` all differ from the current turn heals by UNIT-790 for its tile, up to 100, and emits `UnitHealed {unit, amount}` with the HP actually gained (none when 0). Embarked units do not heal; barbarians follow world.md (WORLD-310), with the same event.
- **UNIT-790** **Amounts** (plus applicable `heal.flat`):
- **UNIT-800** **Other healing:** promotion +`PROMOTION_HEAL` (50) at once (UNIT-850). Pillaging any improvement, district or building heals the pillaging land unit `PILLAGE_HEAL` (25), except pillaging `dist.entertainment_complex` or one of its buildings, which heals `PILLAGE_HEAL_ENTERTAINMENT` (50; districts-buildings-wonders.md's constant, DIST-650); coastal raids heal nothing. All healing stops at 100 HP. The units system exports `healUnit(state, ctx, unit, amount): number` (ARCH Table 3.1b), which adds up to `amount` HP up to 100 and returns the HP gained; the `Pillage` handler (districts system) calls it and records the result in `Pillaged.healed`. Unsupplied units heal only in an own City Center or Encampment (ships: City Center or Harbor).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-035-AC1 — Package outcome.** Verify the defended city's HP and capture attribution, then apply ordered healing without resolving M3 capture choices.
2. **WP-035-AC2 — `UNIT-630`, `UNIT-640`, `UNIT-650`, `UNIT-660`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Walls bought at 0 HP (UNIT-650, UNIT-730). Given B's city at 0 HP with no walls, when B buys `bld.ancient_walls`, then `wallHp` is 75, `cityStrength` has no wall part and B's `CityStrike` is refused (`ERR_COMBAT_CANNOT_STRIKE`); when A's Warrior then enters the City Center, the city is captured and `wallHp` becomes 0.
3. **WP-035-AC3 — `UNIT-670`, `UNIT-740`, `UNIT-750`, `UNIT-760`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Capture by `MeleeAttack` (UNIT-740). Given B's city at 0 HP with walls 0 and no units, its City Center flat with no river, and A's full Swordsman (8 Q4) on an adjacent flat tile without a road, when A sends `MeleeAttack` on the City Center, then the city is captured, the Swordsman stands there with 4 Q4, `attacksThisTurn` 0 and 10 XP, `UnitMoved {cause: 'order'}` and `CityTransferred (captured)` are emitted and no `CombatResolved`. Given a city-state's Swordsman in its place, the command is refused (`ERR_CS_UNIT_FORBIDDEN`, CS-150, checked before `ERR_MOVEMENT_CANNOT_CAPTURE` by UNIT-995).
4. **WP-035-AC4 — `UNIT-770`, `UNIT-780`, `UNIT-790`, `UNIT-800`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-035-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-035-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-035` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-035.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
