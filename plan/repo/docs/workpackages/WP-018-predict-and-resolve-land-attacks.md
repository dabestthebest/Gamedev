# WP-018: Predict and resolve land attacks

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-033](WP-033-find-paths-and-apply-movement-control.md) |
| Unblocks | [WP-035](WP-035-resolve-city-defence-capture-triggers-and-healing.md), [WP-060](WP-060-resolve-walls-bombardment-and-siege.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UNIT-390..UNIT-620` |

## Scope and deliverables

Compare combat preview and resolution, nonlethal ranged damage, retreat and deterministic ties in minimal fixtures.

- **Owns in the game repo:** `src/rules/combat/**/!(slice|commands|events).ts`, `src/rules/units/**/!(slice|commands|events).ts`, `tests/unit/rules/combat/**/!(slice|commands|events).test.ts`, `tests/unit/rules/units/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-018-predict-and-resolve-land-attacks.test.ts`, `docs/progress/log/WP-018.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 Attacks

Canonical input: [units-combat.md](../design/units-combat.md#27-attacks).

- **UNIT-390** **Every attack** requires the owner's turn, a military attacker with `moves > 0` and `attacksThisTurn` below its limit (`ATTACKS_PER_TURN`, 1; `ATTACKS_WITH_EXTRA`, 2, with `extraAttack`; otherwise `ERR_COMBAT_NO_ATTACKS`), and a target owned by a civilization at war with the attacker's (UNIT-460, `ERR_COMBAT_NOT_AT_WAR`). Civilian, religious and great-person units are never targets. **Barbarian border grace** (world.md WORLD-320): while `meta.turn < rules.difficulties[meta.setup.difficulty].barbarianBorderTurn`, an attack by a barbarian unit whose `world.homes` entry is not a city (UNIT-190) on a unit, city or Encampment of the human major standing on a tile the human owns is refused (`ERR_COMBAT_BORDER_GRACE`). An attack sets `attackedTurn`, `fortifyTurns = 0` and `attacksThisTurn += 1`.
- **UNIT-400** **Melee targets** (adjacent tile):
- **UNIT-410** **Ranged targets:** a non-embarked ranged, siege or naval ranged unit may attack a tile within `range + range.flat` (hex distance), **visible to its civilization** (line of sight never blocks, ruling B9; otherwise `ERR_COMBAT_TARGET_NOT_VISIBLE`), holding an enemy military unit, an enemy City Center with HP above 0, or an enemy Encampment with HP above 0. Ranged classes use RS; siege makes bombard attacks with bombard strength.
- **UNIT-420** **Attack cost:** `moves = 0`, except with `moveAfterAttack` (light cavalry; Guerrilla, Elite Guard, Breakthrough): `ATTACK_COST_MOVE_AFTER` (1 MP, or all if less), and the unit may act on.
- **UNIT-430** A siege unit cannot attack in a turn in which it moved (`movedTurn` = current turn) unless it has `attackAfterMove` (Expert Crew) (`ERR_COMBAT_SIEGE_MOVED`).
- **UNIT-440** Units in a City Center, or in an Encampment with HP above 0, cannot be targeted; attacks on the tile target the city or Encampment. They may attack out.
- **UNIT-450** On a land tile with a military unit and a civilian, the military unit is the target; the civilian is affected only by capture (UNIT-760).
- **UNIT-460** War status is diplomacy.md's. `faction.barbarian` and `faction.free_city` are at war with every other owner. Attacks on others are refused (`ERR_COMBAT_NOT_AT_WAR`).

### 2.8 Strength and damage

Canonical input: [units-combat.md](../design/units-combat.md#28-strength-and-damage).

- **UNIT-470** A combatant's strength is a `Breakdown` (ARCH-250) built in this order: (1) **base**: CS when defending or melee-attacking, RS for ranged attacks, bombard for bombard attacks, table 3.8's value for embarked defenders; (2) class pairing (UNIT-510); (3) terrain, river, amphibious (UNIT-480); (4) fortification and Fort (UNIT-490); (5) flanking or support (UNIT-500); (6) attack-type modifiers (UNIT-520); (7) content effects (UNIT-530); (8) wound penalty (UNIT-540); (9) a `clamp` part raising totals below 1 to 1. A defending city or Encampment uses its formula's parts (UNIT-630, UNIT-680) instead of steps 2 to 8; a striking one uses its strike strength (UNIT-670) and step 7. Both melee damage directions use the same two strengths.
- **UNIT-480** **Terrain:** a defender on a land tile (not embarked) adds its tile's defence modifiers from tiles-improvements.md (Hills +3, Woods +3, Rainforest +3, Marsh -2, Floodplains -2, summed) in every kind of attack. **River:** a defender attacked in melee across a river edge adds `RIVER_DEFENCE_BONUS` (+5) unless the attacker has `ignoreRiverDefence`. **Amphibious:** an embarked attacker subtracts `AMPHIBIOUS_PENALTY` (-10) unless it has `ignoreAmphibious`.
- **UNIT-490** **Fortification:** a non-embarked land military unit of a fortifying class (table 3.3) adds `FORTIFY_BONUS` (+4) when defending if `fortifyTurns >= 1` or it stands on an unpillaged Fort. Any non-embarked land military unit on an unpillaged Fort, of any class, also adds `FORT_DEFENCE_BONUS` (+4) (UNIT-980). A tile with a `tile.fort` effect (the Alhambra, districts-buildings-wonders.md) counts as an unpillaged Fort. No order is needed (UNIT-990 sets `fortifyTurns`).
- **UNIT-500** **Flanking and support** (unit against unit only): a non-embarked melee attacker not crossing a river edge adds `FLANKING_BONUS` (+2) per other non-embarked military unit of its civilization and domain adjacent to the defender (x2 with `doubleFlanking`). A non-embarked defender attacked in melee adds `SUPPORT_BONUS` (+2) per other non-embarked military unit of its civilization and domain adjacent to it (x2 with `doubleSupport`).
- **UNIT-510** **Class pairing** (melee combat, either role): melee against anti-cavalry `MELEE_VS_ANTICAV_BONUS` (+5); anti-cavalry against cavalry `ANTICAV_VS_CAVALRY_BONUS` (+10).
- **UNIT-520** **Attack type:** land ranged attackers subtract `RANGED_VS_STRUCTURE_PENALTY` (-17) against cities, Encampments and ships; bombard attackers subtract `BOMBARD_VS_UNIT_PENALTY` (-17) against any unit; siege defenders add `SIEGE_VS_STRIKE_BONUS` (+10) against city and Encampment strikes (package F3). Naval ranged attackers get no modifier against cities.
- **UNIT-530** **Content effects:** each `combat.strength` effect (table 3.14) returned by `collectEffects` for the combatant whose conditions hold adds its amount, labelled with its source: promotions (table 3.5), Great General and Admiral auras (great-people.md), abilities (civilizations.md), policies, beliefs, dedications, alliances. The **difficulty bonus against barbarians** (ruling B5: Chieftain +7, Prince +5, King +2, Emperor 0; values in victory-flow.md) is such an effect, source `difficulty`, for every human combatant (unit, city, Encampment) whose opponent belongs to `faction.barbarian`. Unsupplied units (UNIT-950) get `SHORTAGE_PENALTY` (-10).
- **UNIT-540** **Wound penalty:** `min(WOUND_PENALTY_MAX, floor((105 - pctHp) / 10))` with `pctHp = floor(100 x hp / maxHp)` (max HP 100 for units and Encampments, 200 for cities): 0 at 96 to 100%, 1 at 86 to 95%, 7 at 30%, 10 at 1%. Strikes have none.
- **UNIT-550** **Damage:** `d = clamp(S_attacker - S_target, -100, 100)`; `roll = int(rng.combat, COMBAT_ROLL_MIN, COMBAT_ROLL_MAX)` (90 to 110 inclusive); `damage = min(targetHp, max(COMBAT_MIN_DAMAGE, roundHalfUp(COMBAT_BASE_X100[d + 100] x roll, 10000)))`, where `COMBAT_BASE_X100` is architecture.md's committed table `round(3000 x e^(d/25))` (ARCH-590; excerpt in table 3.9) and `roundHalfUp(a, b) = floor((2a + b) / 2b)`. For a hit on standing walls the value is not capped by HP (UNIT-660 applies). One roll per damage application from the stored `combat` stream: first the damage to the target, then the retaliation.
- **UNIT-560** **Prediction:** `predict(state, ctx, attack)` returns both strength `Breakdown`s; for each damage application the damage at rolls 90, 100 and 110 and the resulting HP or wall HP; whether a kill or capture is certain (roll 90 suffices), possible (roll 110) or impossible; and each side's XP. It never draws from the RNG. The AI's `expectedDamage` is the roll-100 value.

### 2.9 Resolution

Canonical input: [units-combat.md](../design/units-combat.md#29-resolution).

- **UNIT-570** **Melee:** compute both strengths, draw the damage to the defender, then the retaliation (`d = S_defender - S_attacker`), apply both at once. A combatant at 0 HP is defeated. If the defender is defeated the attacker keeps at least 1 HP; if only the attacker reaches 0 it is destroyed. Against standing walls UNIT-660 applies to the damage to the city.
- **UNIT-580** **Advance:** when a melee attack destroys the defending unit and no enemy military unit remains there, a land attacker (embarked or not) moves in at no cost, capturing civilians (UNIT-760); a naval melee attacker advances only onto water. The attacker stays where it is instead when the tile is a `world.villages` tile and its civilization's `villageOffers` entry is not null, or when it is a barbarian unit bound by the border grace and the tile is owned by the human (UNIT-180, UNIT-190). The advance goes through movement's export `moveUnitTo(state, ctx, unit, tile, 0, 'advance')` (ARCH Table 3.1b), which sets `movedTurn` and emits `UnitMoved` (cause `advance`, `path` the one tile). An embarked attacker advancing onto land disembarks (`maxMoves` recomputed, UNIT-030, then `moves = min(moves, maxMoves)`). City and Encampment captures: UNIT-740, UNIT-690.
- **UNIT-590** **Ranged, bombard and strikes:** one damage draw, no retaliation, the attacker stays.
- **UNIT-600** **Events:** each attack emits one `CombatResolved` (ARCH 3.10: `kind` `melee`, `ranged`, `bombard`, `cityStrike` or `encampmentStrike`; both `Combatant`s; rolls in draw order; `wallsDamage`, the wall HP lost, 0 when no walls stand); each destroyed unit emits `UnitRemoved` (cause `killed`, `by` the other side's owner). A MeleeAttack capture (UNIT-740) is not an attack and emits no `CombatResolved`.
- **UNIT-610** **Kill counters** (ARCH-330, read by TECH-430): when a unit is destroyed in melee, ranged or bombard combat by another unit (as attacker, or as defender through retaliation), the killer's owner adds 1 to `combat.kills_total`, and to each other key of table 3.11 whose condition holds. Strikes, city retaliation, captured civilians and other removals add nothing.
- **UNIT-620** XP is applied after damage (UNIT-810 to UNIT-830); destroyed units gain none.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-018-AC1 — Package outcome.** Compare combat preview and resolution, nonlethal ranged damage, retreat and deterministic ties in minimal fixtures.
2. **WP-018-AC2 — `UNIT-390`, `UNIT-400`, `UNIT-410`, `UNIT-420`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Barbarian movement limits (UNIT-180, UNIT-190, UNIT-320, UNIT-390, UNIT-580). Given difficulty Chieftain (`barbarianBorderTurn` 20) and turn 19, a raider whose `world.homes` entry is a camp stands on an unowned tile next to the human's Warrior, which stands on a tile the human owns: its `MeleeAttack` on the Warrior (`ERR_COMBAT_BORDER_GRACE`) and its `MoveUnit` onto any human-owned tile (`ERR_MOVEMENT_BORDERS`) are refused, while a rebel (home entry a city) may attack the Warrior; if the raider destroys AI-controlled C's unit standing on a human-owned tile, it stays on its own tile (no advance); on turn 20 the raider may enter and attack. On Prince, a raider enters a tile of major B, which has met no one, while A's Scout (A has not met B) is refused (`ERR_MOVEMENT_BORDERS`). A barbarian Warrior next to a camp whose `guard` is set cannot step onto it (`ERR_MOVEMENT_IMPASSABLE`) or pass through it, and `findPath` to a tile beyond the camp returns a path that avoids the camp tile; once the guard is killed (`guard` null) the step is legal. With 4 living majors of which 1 knows Navigation, a barbarian Galley's step onto Ocean is refused (`ERR_MOVEMENT_OCEAN`); with 2, it is legal. While `villageOffers[A]` is not null, A's Scout stepping onto a second village tile, or a `SwapUnits` that would put an A unit on one, is refused (`ERR_WORLD_VILLAGE_PENDING`); after `ChooseVillageReward` the step is legal.
3. **WP-018-AC3 — `UNIT-430`, `UNIT-440`, `UNIT-450`, `UNIT-460`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-018-AC4 — `UNIT-470`, `UNIT-480`, `UNIT-490`, `UNIT-500`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-018-AC5 — `UNIT-510`, `UNIT-520`, `UNIT-530`, `UNIT-540`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-018-AC6 — `UNIT-550`, `UNIT-560`, `UNIT-570`, `UNIT-580`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Wounds and death. Given A's Warrior at 30 HP and B's full Warrior, when A attacks, then A's strength is 13, B takes 23 (77 left), A takes 30 (roll-100 value 40, capped at its 30 HP by UNIT-550) and is destroyed (its `Combatant` has `damage` 30, `hpAfter` 0), B gains 4 XP, and B's `combat.kills_total` and `combat.kills_by_melee` rise by 1.
7. **WP-018-AC7 — `UNIT-590`, `UNIT-600`, `UNIT-610`, `UNIT-620`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-018` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-018.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
