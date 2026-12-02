# Units, movement, combat, promotions and strategic resources (UNIT)

Every military and civilian unit of version 1 and the rules that move them, make them fight, heal, promote and upgrade them, and limit them through upkeep and strategic resources; city and Encampment combat (strength, walls, strikes, capture); Forts, pillaging by units and unit orders. Content IDs come from `content-registry.md`, tech homes from `technology.md`. Unique units are specified in `civilizations.md` and follow every rule here; AI tactics are in `ai.md`.

## 1. Purpose and player experience

Units explore, settle, defend and conquer; war is the only road to the domination victory (decisions.md 3; ruling A14). The system should feel like Civ VI's one-unit-per-tile tactical layer (decision 2) with fewer clicks, no hidden numbers and an AI that can still fight.

| Player complaint (research) | Answer here |
|---|---|
| "The AI cannot fight under 1UPT"; traffic jams, carpet of doom (combat.md 2) | No support units, corps or air units; pass-through and swaps (UNIT-140, UNIT-150); automatic fortification (UNIT-490); self-repairing walls (UNIT-720); enemy-land healing 10 (UNIT-790); one `predict` shared by the AI and the preview (UNIT-560) |
| Opaque combat numbers (player-feedback.md "explain every number") | One integer damage table, a ±10% roll, a preview with the 90%/110% band and every modifier (UNIT-550, UNIT-560, section 7) |
| Walled cities are "a get out of jail free card"; conquest is tedious (combat.md 2) | Walls 75 HP per tier, wall strength only while standing, Urban Defenses +0, siege +10 against strikes, melee 50% against Ancient Walls, Artillery in the Industrial era (ruling B9, package F3; UNIT-650 to UNIT-670) |
| City strength "magically jumps" with the strongest unit ever built | Strength from units unlocked by tech, garrison, walls, districts, hills, capital (UNIT-630, UNIT-640) |
| Early siege weak, rams do the work | Siege deals full damage to walls; the ram is built into melee against Ancient Walls (UNIT-660) |
| Anti-cavalry overpriced, heavy cavalry underpriced | Pikeman 130, Knight 175 (table 3.1) |
| Units "obsolete before use" (tech-pacing.md poll, 56%) | Cheap upgrades straight to the newest unit of the line; "Upgrade all" (UNIT-880 to UNIT-910) |
| Pillage has no downside | Pillage heals 25, not 50, only at war (UNIT-970) |
| Navies optional; the AI ignores the sea (late-units-naval.md 2) | Blockade needed to besiege coastal cities (UNIT-700), coastal raids (UNIT-970), convoys and embarked defence by era (UNIT-350, UNIT-370) |
| GS strategic stockpiles "underwhelming", easy to game | Civ V supply slots, no stockpiles or fuel (UNIT-920 to UNIT-960) |
| Late-game war "a unit-moving chore" | Upkeep limits armies, "Upgrade all", scout automation, no air layer, sieges of about 8 turns (ruling B11) |

## 2. Rules

### 2.1 Units and classes

- **UNIT-010** Every unit has a type (table 3.1 military, table 3.2 civilian), a class (table 3.3), a domain (`land` or `naval`) and `UNIT_MAX_HP` (100) maximum HP. Its statistics are its row's. A unique unit's row is in civilizations.md; by REG-110 it takes the replaced unit's place in its line, class and obsolescence.
- **UNIT-020** A unit type's era is its registry Era column (REG-130). **Melee-capable land classes:** melee, anti-cavalry, light cavalry, heavy cavalry, recon. **Cavalry:** light or heavy cavalry. **Ships:** naval melee and naval ranged units. **Military:** the nine classes so marked in table 3.3; the others are civilian.
- **UNIT-030** **Maximum movement** (Q4), computed at creation and at every movement reset: `maxMoves = 4 x (base + sum of applicable moves.flat effects)`, where `base` is the Move column, or UNIT-340's embarked movement while embarked. A Heavy Chariot adds `HEAVY_CHARIOT_FLAT_BONUS` (1) to `base` when its tile at that moment is land without Hills, Woods, Rainforest or Marsh.
- **UNIT-040** **Sight** is the Sight column plus `sight.flat` effects; embarked units have `EMBARKED_SIGHT` (2). map.md computes visibility and line of sight from it.

### 2.2 Availability, placement, upkeep, disbanding

- **UNIT-050** A unit type is **available** to a civilization when its tech is known (or it is `start`), REG-110 allows it, and it needs no strategic resource or the civilization has a free slot of it (UNIT-940).
- **UNIT-060** `canTrain(civ, type, city)` for a military type is true when the type is available, no later type of its upgrade line (table 3.4) is available (**obsolescence**, ruling B10), and, for a ship, the City Center is adjacent to Coast, Ocean or Lake or the city has a completed Harbor. `SetQueue` and `PurchaseItem` (cities.md) accept a military unit only then; the `Validation` reason names the failed condition. Civilian, religious and great-person units follow their owning documents (table 3.2).
- **UNIT-070** When a military unit completes in the production step, or is bought, only the resource condition is checked again. If it fails, the unit is not created and its production waits at full cost until a production step with a free slot; a purchase is refused. A unit queued before its type became obsolete still completes.
- **UNIT-080** **Placement:** a new unit goes to the first tile below on which it may stand (UNIT-120 to UNIT-140, UNIT-180, UNIT-360). Land military: the city's completed Encampment if its HP is above 0, then the City Center. Ship: the city's Harbor, then the City Center's naval slot. Civilian: the City Center. Otherwise tiles at distance 1 to 3 from the City Center, in ring order (ARCH-260) then ascending tile index, owned by the civilization or unowned. If none is free, produced units wait as in UNIT-070, purchases are refused (`ERR_UNITS_NO_SPACE`), and granted units (villages, great people, wonders) are searched to distance 6, then lost.
- **UNIT-090** **New units' movement:** units created in the production step or at turn start move on the next turn; units bought, granted or spawned during their owner's turn get `moves = maxMoves` at once; captured civilians and upgraded units have `moves = 0` for the rest of the turn. New units have `fortifyTurns = 0`, no order, and `xpBonusPct` per UNIT-830.
- **UNIT-100** **Upkeep:** in the gold round step (cities.md) each major civilization pays `floor(sum of upkeep10 of its living units x UNIT_UPKEEP_SCALE / 100)` tenths, `upkeep10` being ten times the Upkeep column, then `cost.pct` effects of item class `unitUpkeep` (one percentage step, floored). City-state, Free City and barbarian units cost nothing. The `Breakdown` has one part per unit type. Deficit disbanding is cities.md's.
- **UNIT-110** **Disband** (`DisbandUnit`): removes an own unit on its owner's turn, whatever its movement, with no refund; frees its slot; `UnitRemoved` (cause `disbanded`).

### 2.3 Stacking

- **UNIT-120** A land tile holds at most one land military unit and one civilian, religious or great-person unit, all of one civilization. A Trader running a route uses neither slot (trade.md moves it).
- **UNIT-130** A water tile holds at most one ship, one embarked military unit and one embarked civilian, and at most two units in all, all of one civilization (a ship with one embarked unit is a **convoy**). A Harbor tile is a water tile for movement and stacking. A City Center adjacent to water has an extra naval slot for one of its owner's ships (Civ V and Civ VI ports). `checkInvariants` (ARCH-310) enforces UNIT-120 and UNIT-130.
- **UNIT-140** **Pass-through:** a step onto a tile whose matching slot holds an own unit is legal only if the unit can make the next step of the path in the same command (enough movement, not locked on this tile, next step legal). A move cannot end there, so the unit stops before it.
- **UNIT-150** **Swap** (`SwapUnits`): two own units of one slot on adjacent tiles exchange tiles when each could legally enter the other's tile with its current movement, ignoring the other unit. Each pays its step cost; ZOC applies to each.

### 2.4 Movement

- **UNIT-160** A step's cost is paid before entering. It is allowed when `cost <= moves`, or when `moves == maxMoves > 0` (full movement), in which case `moves` becomes 0. A unit with `moves == 0` or `movementLocked` cannot step.
- **UNIT-170** **Land step cost:** between two road tiles, the mover's road tier cost (trade.md: tiers 1 and 2: 1 MP, tier 3: 0.5, tier 4: 0.25), plus `RIVER_CROSSING_COST` (2 MP) across a river edge at tier 1 only; otherwise `moveCost(destination)` from tiles-improvements.md (1, +1 Hills, +1 Woods, Rainforest or Marsh) plus `RIVER_CROSSING_COST` across a river edge. `woodsCost1` removes the Woods and Rainforest +1, `hillsCost1` the Hills +1. Water steps: UNIT-330, UNIT-380.
- **UNIT-180** **Impassable** to all units: Mountains, impassable natural wonders, Ice. To land units not embarked: water, except by embarking (UNIT-310). To ships: land, except own City Centers (UNIT-360). A City Center or Encampment can be entered only by its owner's units, except by capture (UNIT-740) or occupation (UNIT-690). No unit enters a tile holding another civilization's units, except to capture lone enemy civilians (UNIT-760).
- **UNIT-190** **Borders:** a unit enters a tile owned by another major civilization only if they are at war, the owner grants its civilization open borders or they are allied (diplomacy.md), or it is a Trader or religious unit. City-state tiles are open. Free Cities and barbarians are at war with all (UNIT-460); barbarian entry limits by difficulty are world.md's.
- **UNIT-200** **Expulsion:** a unit on a tile it may no longer occupy under UNIT-180 or UNIT-190 (borders or alliance ended, peace signed, tile changed owner) is moved by movement's exported `relocateIllegalUnits(state, ctx, civs)`, at the end of the causing command or round step, to the nearest tile by hex distance where it may stand (ties: lowest index), emitting `UnitMoved` (cause `expelled`). diplomacy.md and cities.md call it.
- **UNIT-210** **`MoveUnit`** walks the path step by step, each step obeying UNIT-120 to UNIT-190, UNIT-290 and UNIT-310 to UNIT-380. It stops when movement runs out, when the next step is illegal, after a step that sets `movementLocked`, after an embark or disembark that costs all movement, and after a step that makes a previously unseen enemy military unit visible to the mover's civilization. The unwalked remainder becomes a `goto` order to the path's last tile. A command whose first step is illegal is refused.
- **UNIT-220** **Entering a tile** subtracts the cost, sets `movedTurn` to the current turn and `fortifyTurns = 0`, applies ZOC (UNIT-290) and captures lone enemy civilians (UNIT-760); then other systems react (villages and camps: world.md; trader plunder: trade.md).
- **UNIT-230** **Selectors:** `reachable(unit)` gives every tile the unit can end on this turn with its remaining Q4, under all movement rules. `findPath(unit, target)` is A* with priority `turns x 1000 + Q4 spent`, rolling to the next turn when a step costs more than the remaining movement and movement is not full, returning per-step turn numbers. Unexplored tiles cost 1 MP and are assumed passable land (Coast for ships); visible enemy units and remembered foreign cities block. Heuristic: hex distance x the civilization's cheapest step (4 Q4, or its road tier cost).
- **UNIT-240** **`goto` orders** keep the stored path while its next step is legal, otherwise call `findPath` again; with no path, the order is cleared and `UnitOrderChanged` (`none`) is emitted. The controller dispatches them (ARCH-510).
- **UNIT-250** **Movement reset** (`units` round step, UNIT-990): `moves = maxMoves`, `attacksThisTurn = 0`, `movementLocked = false`.

### 2.5 Zone of control

- **UNIT-270** **ZOC sources**, acting only on units of civilizations at war with the source's owner: non-embarked land military units of a ZOC-exerting class (table 3.3) or with `exertZoc`; ships; every City Center; Encampments with HP above 0, not pillaged.
- **UNIT-280** **Covered tiles:** land units cover adjacent land tiles; ships adjacent water tiles; City Centers all adjacent tiles; Encampments adjacent land tiles. No land tile is covered across a river edge. Hidden sources still cover.
- **UNIT-290** **Effect:** a unit entering a covered tile gets `movementLocked = true` if military (remaining movement stays usable for attacks, pillage and orders, not for steps) or `moves = 0` if civilian. A unit starting its turn on a covered tile may leave; entering another covered tile locks it again.
- **UNIT-300** **Exempt:** units with `ignoreZoc` (light and heavy cavalry) and Traders. The advance after a melee kill (UNIT-580) is always allowed and locks as in UNIT-290.

### 2.6 Embarkation and naval movement

- **UNIT-310** **Embarking:** Builders and Traders may embark once the civilization knows `abl.embark_civilian` (`tech.sailing`); every land unit once it knows `abl.embark_land` (`tech.shipbuilding`). A land unit embarks by stepping onto water and disembarks by stepping onto land; `Unit.embarked` records it.
- **UNIT-320** **Ocean:** ships and embarked units enter Coast and Lake; they enter Ocean only once their civilization knows `abl.ocean` (`tech.navigation`). This includes Galleys and Quadriremes.
- **UNIT-330** **Embark or disembark cost:** all remaining movement, allowed whenever `moves > 0`. **Port exception:** if the step's land tile is an own City Center or its water tile an own Harbor, it costs `EMBARK_PORT_COST` (1 MP) and movement continues.
- **UNIT-340** **Embarked movement:** `EMBARKED_MOVES_BASE` (2); 3 with `abl.embark_move_3` (`tech.navigation`); 4 with `abl.embark_move_4` (`tech.steam_power`); plus `moves.flat` effects conditioned on `self.embarked` (England, civilizations.md). Water steps cost 1 MP.
- **UNIT-350** **Embarked units** defend with their owner's era value (table 3.8) instead of CS; get no terrain, fortification or support; do not heal or exert ZOC; cannot fortify, pillage, upgrade or make ranged attacks. Melee-capable ones may attack an adjacent land tile with the amphibious penalty (UNIT-400, UNIT-480).
- **UNIT-360** **Ships** enter their owner's City Center when it is adjacent to water and leave it onto any adjacent water tile (a City Center joins water bodies). There they occupy the naval slot and cannot be attacked (UNIT-440). Ships enter no other land.
- **UNIT-370** **Convoy:** attacks on a tile with a ship and an embarked unit target the ship; the embarked unit is a target only with no ship of its civilization on the tile. A melee attacker that destroys the ship advances only if the remaining unit is a civilian, which it captures or destroys (UNIT-760).
- **UNIT-380** Ships pay 1 MP per water tile and 1 MP to enter an own City Center; rivers do not affect them.

### 2.7 Attacks

- **UNIT-390** **Every attack** requires the owner's turn, a military attacker with `moves > 0` and `attacksThisTurn` below its limit (1; 2 with `extraAttack`), and a target owned by a civilization at war with the attacker's (UNIT-460). Civilian, religious and great-person units are never targets. An attack sets `attackedTurn`, `fortifyTurns = 0` and `attacksThisTurn += 1`.
- **UNIT-400** **Melee targets** (adjacent tile):

| Attacker | Targets |
|---|---|
| Melee-capable land unit on land | land tile with an enemy military unit, an enemy City Center, or an enemy Encampment with HP above 0 |
| Embarked melee-capable unit | the same, with the amphibious penalty |
| Naval melee | water tile with an enemy ship or embarked unit; land tile with an enemy land military unit, an enemy City Center, or an enemy Encampment with HP above 0 |
| Ranged, siege, naval ranged, civilians | none |

A `MeleeAttack` on an enemy City Center at 0 HP is a capture without combat (UNIT-740) if the attacker may capture, otherwise refused.

- **UNIT-410** **Ranged targets:** a non-embarked ranged, siege or naval ranged unit may attack a tile within `range + range.flat` (hex distance), **visible to its civilization** (line of sight never blocks, ruling B9), holding an enemy military unit, an enemy City Center with HP above 0, or an enemy Encampment with HP above 0. Ranged classes use RS; siege makes bombard attacks with bombard strength.
- **UNIT-420** **Attack cost:** `moves = 0`, except with `moveAfterAttack` (light cavalry; Guerrilla, Elite Guard, Breakthrough): `ATTACK_COST_MOVE_AFTER` (1 MP, or all if less), and the unit may act on.
- **UNIT-430** A siege unit cannot attack in a turn in which it moved (`movedTurn` = current turn) unless it has `attackAfterMove` (Expert Crew).
- **UNIT-440** Units in a City Center, or in an Encampment with HP above 0, cannot be targeted; attacks on the tile target the city or Encampment. They may attack out.
- **UNIT-450** On a land tile with a military unit and a civilian, the military unit is the target; the civilian is affected only by capture (UNIT-760).
- **UNIT-460** War status is diplomacy.md's. `faction.barbarian` and `faction.free_city` are at war with every other owner. Attacks on others are refused.

### 2.8 Strength and damage

- **UNIT-470** A combatant's strength is a `Breakdown` (ARCH-250) built in this order: (1) **base**: CS when defending or melee-attacking, RS for ranged attacks, bombard for bombard attacks, table 3.8's value for embarked defenders; (2) class pairing (UNIT-510); (3) terrain, river, amphibious (UNIT-480); (4) fortification and Fort (UNIT-490); (5) flanking or support (UNIT-500); (6) attack-type modifiers (UNIT-520); (7) content effects (UNIT-530); (8) wound penalty (UNIT-540); (9) a `clamp` part raising totals below 1 to 1. A defending city or Encampment uses its formula's parts (UNIT-630, UNIT-680) instead of steps 2 to 8; a striking one uses its strike strength (UNIT-670) and step 7. Both melee damage directions use the same two strengths.
- **UNIT-480** **Terrain:** a defender on a land tile (not embarked) adds its tile's defence modifiers from tiles-improvements.md (Hills +3, Woods +3, Rainforest +3, Marsh -2, Floodplains -2, summed) in every kind of attack. **River:** a defender attacked in melee across a river edge adds `RIVER_DEFENCE_BONUS` (+5) unless the attacker has `ignoreRiverDefence`. **Amphibious:** an embarked attacker subtracts `AMPHIBIOUS_PENALTY` (-10) unless it has `ignoreAmphibious`.
- **UNIT-490** **Fortification:** a non-embarked land military unit of a fortifying class (table 3.3) adds `FORTIFY_BONUS` (+4) when defending if `fortifyTurns >= 1` or it stands on an unpillaged Fort. Any land military unit on an unpillaged Fort also adds `FORT_DEFENCE_BONUS` (+4). No order is needed (UNIT-990 sets `fortifyTurns`).
- **UNIT-500** **Flanking and support** (unit against unit only): a non-embarked melee attacker not crossing a river edge adds `FLANKING_BONUS` (+2) per other non-embarked military unit of its civilization and domain adjacent to the defender (x2 with `doubleFlanking`). A non-embarked defender attacked in melee adds `SUPPORT_BONUS` (+2) per other non-embarked military unit of its civilization and domain adjacent to it (x2 with `doubleSupport`).
- **UNIT-510** **Class pairing** (melee combat, either role): melee against anti-cavalry `MELEE_VS_ANTICAV_BONUS` (+5); anti-cavalry against cavalry `ANTICAV_VS_CAVALRY_BONUS` (+10).
- **UNIT-520** **Attack type:** land ranged attackers subtract `RANGED_VS_STRUCTURE_PENALTY` (-17) against cities, Encampments and ships; bombard attackers subtract `BOMBARD_VS_UNIT_PENALTY` (-17) against any unit; siege defenders add `SIEGE_VS_STRIKE_BONUS` (+10) against city and Encampment strikes (package F3). Naval ranged attackers get no modifier against cities.
- **UNIT-530** **Content effects:** each `combat.strength` effect (table 3.14) returned by `collectEffects` for the combatant whose conditions hold adds its amount, labelled with its source: promotions (table 3.5), Great General and Admiral auras (great-people.md), abilities (civilizations.md), policies, beliefs, dedications, alliances. The **difficulty bonus against barbarians** (ruling B5: Chieftain +7, Prince +5, King +2, Emperor 0; values in victory-flow.md) is such an effect, source `difficulty`, for every human combatant (unit, city, Encampment) whose opponent belongs to `faction.barbarian`. Unsupplied units (UNIT-950) get `SHORTAGE_PENALTY` (-10).
- **UNIT-540** **Wound penalty:** `min(WOUND_PENALTY_MAX, floor((105 - pctHp) / 10))` with `pctHp = floor(100 x hp / maxHp)` (max HP 100 for units and Encampments, 200 for cities): 0 at 96 to 100%, 1 at 86 to 95%, 7 at 30%, 10 at 1%. Strikes have none.
- **UNIT-550** **Damage:** `d = clamp(S_attacker - S_target, -100, 100)`; `roll = int(rng.combat, COMBAT_ROLL_MIN, COMBAT_ROLL_MAX)` (90 to 110 inclusive); `damage = min(targetHp, max(COMBAT_MIN_DAMAGE, roundHalfUp(COMBAT_BASE_X100[d + 100] x roll, 10000)))`, where `COMBAT_BASE_X100` is architecture.md's committed table `round(3000 x e^(d/25))` (ARCH-590; excerpt in table 3.9) and `roundHalfUp(a, b) = floor((2a + b) / 2b)`. For a hit on standing walls the value is not capped by HP (UNIT-660 applies). One roll per damage application from the stored `combat` stream: first the damage to the target, then the retaliation.
- **UNIT-560** **Prediction:** `predict(state, ctx, attack)` returns both strength `Breakdown`s; for each damage application the damage at rolls 90, 100 and 110 and the resulting HP or wall HP; whether a kill or capture is certain (roll 90 suffices), possible (roll 110) or impossible; and each side's XP. It never draws from the RNG. The AI's `expectedDamage` is the roll-100 value.

### 2.9 Resolution

- **UNIT-570** **Melee:** compute both strengths, draw the damage to the defender, then the retaliation (`d = S_defender - S_attacker`), apply both at once. A combatant at 0 HP is defeated. If the defender is defeated the attacker keeps at least 1 HP; if only the attacker reaches 0 it is destroyed. Against standing walls UNIT-660 applies to the damage to the city.
- **UNIT-580** **Advance:** when a melee attack destroys the defending unit and no enemy military unit remains there, a land attacker (embarked or not) moves in at no cost, capturing civilians (UNIT-760); a naval melee attacker advances only onto water. The advance sets `movedTurn`. City and Encampment captures: UNIT-740, UNIT-690.
- **UNIT-590** **Ranged, bombard and strikes:** one damage draw, no retaliation, the attacker stays.
- **UNIT-600** **Events:** each attack emits one `CombatResolved` (ARCH 3.10: `kind` `melee`, `ranged`, `bombard`, `cityStrike` or `encampmentStrike`; both `Combatant`s; rolls in draw order; `wallsDamage`); each destroyed unit emits `UnitRemoved` (cause `killed`, `by` the other side's owner).
- **UNIT-610** **Kill counters** (ARCH-330, read by TECH-430): when a unit is destroyed in melee or ranged combat by another unit, the killer's owner adds 1 to `combat.kills_total`, and to each other key of table 3.11 whose condition holds. Strikes, city retaliation, captured civilians and other removals add nothing.
- **UNIT-620** XP is applied after damage (UNIT-810 to UNIT-830); destroyed units gain none.

### 2.10 Cities and Encampments

- **UNIT-630** **City strength:** every city has `CITY_MAX_HP` (200) HP and defends with

  `cityCS = max(B - CITY_UNIT_OFFSET, G) + wallBonus + DISTRICT_CS x n + (hills ? HILLS_CITY_CS : 0) + (capital ? CAPITAL_CS : 0) + effects - woundPenalty(hp, 200)`

  B: UNIT-640. G: base CS of the land military unit in the City Center if it is melee or anti-cavalry class, else 0. `wallBonus`: UNIT-650. n: completed specialty districts of the city (all types except City Center and Aqueduct; uniques count). `hills`: City Center on Hills. `capital`: holds the Palace. `effects`: the city's `combat.strength` effects (UNIT-530). Offset 10, district 2, hills 3, capital 3.
- **UNIT-640** **B** is the highest CS among melee and anti-cavalry types the owner has unlocked by tech (REG-110 applied, resources ignored, obsolete types included): 20 at the start (Aztecs 28). City-states and Free Cities use the types unlocked by techs known by at least half of the living majors (ruling B6's barbarian rule).
- **UNIT-650** **Walls:** tier = highest of `bld.ancient_walls` (1), `bld.medieval_walls` (2), `bld.renaissance_walls` (3) in the City Center. Maximum wall HP 0/75/150/225 by tier; 300 for every city whose owner knows `tech.steel` (`abl.urban_defenses`). `wallBonus = WALL_CS_PER_TIER (3) x tier` while `wallHp > 0` and the owner does not know Steel, otherwise 0. `wallHp > 0` means **standing walls**.
- **UNIT-660** **Wall layer:** while walls stand, an attack on the city computes damage against `cityCS`; the city's HP is unchanged and the walls lose `max(1, roundHalfUp(damage x rate, 100))`, floored at 0, `rate` from table 3.7 (Urban Defenses use the later column). Excess is lost. Melee attackers take full retaliation. Walls reaching 0 emit `WallsDestroyed`. Any damage to walls or HP sets `lastDamagedTurn`.
- **UNIT-670** **City strike** (`CityStrike`): on its owner's turn, once per turn (`strikeTurn`), a city with standing walls attacks a tile within `CITY_STRIKE_RANGE` (2), visible to its owner, holding an enemy military unit (ships and embarked units included, never cities or Encampments). Strength: `max(CITY_STRIKE_MIN_RS (15), best RS among ranged-class types the owner has unlocked)` (UNIT-640's rule for city-states and Free Cities), `+ GARRISON_STRIKE_BONUS` (5) if the land military unit on the striking tile has `strikeSupport`, plus applicable `combat.strength` effects. Resolution: UNIT-590.
- **UNIT-680** **Encampment:** a completed Encampment has `ENCAMPMENT_MAX_HP` (100) HP (`District.hp`). Its CS is UNIT-630's formula with `B - CITY_UNIT_OFFSET` in place of `max(B - CITY_UNIT_OFFSET, G)`, hills read on its tile and the wound penalty from its HP; it has no wall layer. While its HP is above 0 and it is not pillaged it exerts ZOC, cannot be entered by enemies, shields units on it (UNIT-440) and may strike (`EncampmentStrike`) as UNIT-670, once per turn (`District.strikeTurn`), only while its city's walls stand.
- **UNIT-690** **Encampment at 0 HP:** no strike, no ZOC, units on it are targetable. An enemy melee-capable land unit may enter it (move or advance) when no military unit of its owner is on it: the Encampment and its buildings become pillaged, civilians there are captured (UNIT-760), `DistrictCaptured {tile, by}` is emitted. It stays the city's; repair (districts-buildings-wonders.md) restores 100 HP.
- **UNIT-700** **Besieged:** a city or Encampment whose every adjacent non-impassable tile (water included) is occupied by a military unit at war with its owner or covered (UNIT-280) by such a civilization's ZOC-exerting land unit or ship. Enemy City Centers and Encampments do not count. A coastal city is therefore besieged only with its water neighbours covered.
- **UNIT-710** **Healing** (round step `cityDefense`): a city not besieged gains `CITY_HEAL` (20) HP up to 200; a completed, unpillaged Encampment not besieged gains `ENCAMPMENT_HEAL` (20) up to 100.
- **UNIT-720** **Wall regeneration** (same step, after healing): a city with maximum wall HP above 0 and `wallHp` below it, not besieged, with `lastDamagedTurn` null or at most current turn - `WALL_REGEN_DELAY` (3), gains `floor(maximum / WALL_REGEN_DIVISOR)` (one third), up to the maximum. There is no wall repair project.
- **UNIT-730** **Wall HP changes:** a completed walls building adds its 75 HP up to the new maximum; learning Steel adds `300 - previous maximum` to every city; on an ownership change the maximum is recomputed for the new owner and `wallHp` becomes 0 on capture, `min(wallHp, maximum)` otherwise.

### 2.11 Capture

- **UNIT-740** **City capture:** a city at 0 HP is captured by a unit of a civilization at war with its owner that enters its City Center: a melee-capable land unit (embarked or not) or an adjacent naval melee unit, by `MoveUnit` (normal step cost), by `MeleeAttack` on the 0-HP city, or by the advance after the melee attack that zeroed it (free). Ranged, siege and naval ranged attacks can zero a city but never capture. Barbarians never capture (world.md's sack).
- **UNIT-750** **Capture execution**, in order: military units in the City Center are removed (`UnitRemoved`, `cityLost`); civilians there are captured (UNIT-760); the captor moves in; HP becomes `CITY_CAPTURE_HP` (100), `wallHp` 0, `lastDamagedTurn` the current turn, `strikeTurn` null; then the engine's `transferCity(city, captor, 'captured')` runs and cities.md applies population loss, the keep/raze/liberate choice and the rest (`_check-completeness.md` G2). Wall buildings stay. The captor gains `XP_CITY_ZERO` unless the same attack already gave it.
- **UNIT-760** **Civilian capture:** a military unit (land, embarked or ship) entering a tile whose only units are enemy civilians takes them: Settlers and Builders become the captor's (engine `transferUnit`, `UnitCaptured`; Builders keep charges; `moves = 0`, order cleared); Missionaries and great-person units are removed (cause `killed`); Traders are plundered (trade.md). Barbarian captors remove every civilian. Capturing does not end the captor's movement.
- **UNIT-770** Civilians whose military defender dies stay until an enemy unit enters (the advance of UNIT-580 counts).

### 2.12 Healing

- **UNIT-780** In the `units` round step every unit below 100 HP whose `movedTurn`, `attackedTurn` and `pillagedTurn` all differ from the current turn heals by UNIT-790 for its tile, up to 100. Embarked units do not heal; barbarians follow world.md.
- **UNIT-790** **Amounts** (plus applicable `heal.flat`):

| Unit and tile | HP per turn |
|---|---|
| Land unit in an own City Center or Encampment | `HEAL_OWN_DISTRICT` 20 |
| Land unit elsewhere in own or allied territory | `HEAL_FRIENDLY` 15 |
| Land unit anywhere else | `HEAL_OTHER` 10 |
| Ship in an own City Center or Harbor | `HEAL_SHIP_PORT` 30 |
| Ship elsewhere in own territory | `HEAL_SHIP_OWN` 20 |
| Ship anywhere else | 0 (`HEAL_SHIP_AUXILIARY` 10 with `healAnywhere`) |

- **UNIT-800** **Other healing:** promotion +`PROMOTION_HEAL` (50) at once; pillaging +`PILLAGE_HEAL` (25) to the land unit, or districts-buildings-wonders.md's value for the target (Entertainment Complex 50); coastal raids heal nothing. Unsupplied units heal only in an own City Center or Encampment (ships: City Center or Harbor).

### 2.13 Experience and promotions

- **UNIT-810** **XP from a unit-against-unit combat:** each survivor gains `min(XP_PER_COMBAT_MAX, ratio + kindBonus + attackerBonus)`, with `ratio = roundHalfUp(opponentBase x (opponent destroyed ? XP_KILL_MULT : 1), ownBase)` using each side's step-1 base strength, `kindBonus` `XP_MELEE_BONUS` (2) in melee or `XP_RANGED_BONUS` (1) otherwise, and `attackerBonus` `XP_ATTACKER_BONUS` (1) for the attacker. A Warrior destroying a Warrior gains 5; attacking without destroying, 4; an Archer shooting a Warrior, 3; a Warrior surviving a Warrior's attack, 3.
- **UNIT-820** **Other XP:** attacking a city or Encampment `XP_ATTACK_CITY` (3), or `XP_CITY_ZERO` (10) if the attack zeroed it; capturing a city `XP_CITY_ZERO` (UNIT-750); surviving a strike `XP_DEFEND_CITY` (2); a recon unit entering a tribal village `XP_RECON_VILLAGE` (5), or named as discoverer by world.md's `NaturalWonderDiscovered` `XP_RECON_WONDER` (10). Against barbarians, a unit with at least `XP_LEVEL_2` (10) XP gains at most `XP_BARBARIAN_AFTER_LEVEL_2` (1) per combat.
- **UNIT-830** **Multiplier:** gained XP = `floor(base x (100 + xpBonusPct + applicable xp.pct) / 100)`. `Unit.xpBonusPct` is fixed when the unit is trained or bought: the sum of the city's `xp.pct` effects for its domain (Barracks +25 and Armory +25 for land, Lighthouse +25 for ships; districts-buildings-wonders.md), else 0. XP is capped at `XP_MAX` (100). All XP goes through the units system's exported `gainXp(state, ctx, unit, base, opponent)`.
- **UNIT-840** **Levels:** 1 plus the number of `XP_THRESHOLDS` (10, 30, 60, 100) reached; XP is never spent. **Pending promotions** = level - 1 - promotions taken (at most `MAX_PROMOTIONS`, 4). When `gainXp` raises the level, `PromotionAvailable {unit}` is emitted at once (a reaction).
- **UNIT-850** **`Promote`:** an own military unit with a pending promotion and `moves > 0` takes a promotion of its class (table 3.5) it lacks whose `requires` is empty or contains one it has. The promotion is appended; `hp = min(100, hp + 50)`; `moves = 0`; the order is cleared; `UnitPromoted` is emitted. Movement, sight and range effects apply from the next reset.
- **UNIT-860** **Granted levels:** exported `grantPromotionLevel(state, ctx, unit)` raises XP to the next threshold above it (none at 100) and emits `PromotionAvailable`; used by Terracotta Army (districts-buildings-wonders.md), great generals (great-people.md) and the Emperor AI start (victory-flow.md).
- **UNIT-870** Upgrades keep XP and promotions (lines keep their class). Civilians have no XP or promotions. Uniques use their class's tree.

### 2.14 Upgrades

- **UNIT-880** **Target:** the last type after the unit in its line (table 3.4) that the owner has unlocked, that REG-110 allows, and that needs no resource, the same resource as the unit, or has a free slot. None: no upgrade. The unit jumps straight there.
- **UNIT-890** **`UpgradeUnit` conditions:** own military unit of a major civilization, on a land tile its civilization owns, not embarked, `moves > 0`, not unsupplied, with a target, and treasury at least the cost.
- **UNIT-900** **Cost:** `max(UPGRADE_MIN_GOLD, floor5(pctOf(UPGRADE_BASE_GOLD + UPGRADE_DIFF_MULT x (cost(target) - cost(current)), UPGRADE_GOLD_SCALE + p)))` gold, using table 3.1 production costs (uniques: their own), `p` the sum of `cost.pct` effects of item class `upgrade`, `floor5` rounding down to a multiple of 5. Initially `max(15, floor5(10 + 2 x difference))`. Shown as a `Breakdown`.
- **UNIT-910** **Effects:** gold paid; type becomes the target; HP, XP and promotions unchanged; `moves = 0`; order cleared; resource slots move to the new resource if it differs; `UnitUpgraded {unit, from, to, gold}` then `UnitCreated` (cause `upgraded`, for TECH-430's "own N units" predicates). "Upgrade all" (ui-ux.md) sends `UpgradeUnit` for eligible units, highest XP first (ties: lowest ID), until gold runs out.

### 2.15 Strategic resources

- **UNIT-920** **Sources** of Horses, Iron, Niter, Coal or Oil: owned tiles holding the resource, revealed to the civilization (TECH-510), with the matching unpillaged improvement (Pasture; Mine; Mine; Mine; Oil Well or Offshore Platform), plus whole sources from city-state suzerainty (city-states.md) and deals (diplomacy.md), minus sources traded away.
- **UNIT-930** **Slots per source**, fixed for the game: `SLOTS_PER_SOURCE_LOW_SUPPLY` (4) if the map holds fewer than `STRATEGIC_SUPPLY_THRESHOLD (2) x 5 x majors` strategic resource tiles (all types, land and sea; majors at game start), else `SLOTS_PER_SOURCE` (3) (ruling B10). Slots = sources x slots per source.
- **UNIT-940** **Use:** each living unit whose type needs a resource holds one slot wherever it is. Free slots = slots - holders. Training, buying and upgrading into a gated type need a free slot (UNIT-050, UNIT-070, UNIT-880). Death, disbanding or an upgrade to a type without that resource frees the slot.
- **UNIT-950** **Shortage:** when holders exceed slots, the `missing = holders - slots` holders with the highest IDs are **unsupplied**: -10 in combat (UNIT-530), restricted healing (UNIT-800), no upgrade. This is derived, never stored. The `units` round step emits one `ResourceShortage {civ, resource, missingSlots}` per civilization and resource with `missing > 0`.
- **UNIT-960** **Non-major owners:** city-state, Free City and barbarian units need no resources and pay no upkeep. Barbarian units gain no XP, never upgrade or capture cities and remove captured civilians; their camps, spawns, unit choice (ruling B6), sacking and behaviour are world.md's and ai.md's. City-state caps and levies are city-states.md's.

### 2.16 Pillage, Forts, orders

- **UNIT-970** **Pillage** (`Pillage`, districts system): a non-embarked land military unit with `moves > 0` pillages the improvement or district on its tile when the tile's owner is at war with it (barbarians and Free Cities: any civilization's tile). A naval melee unit may pillage an adjacent land tile the same way (**coastal raid**). Cost `PILLAGE_COST` (3 MP, or all if less), 1 MP with `cheapPillage`; the turn continues. Sets `pillagedTurn` and `fortifyTurns = 0`; heals per UNIT-800. Roads cannot be pillaged (trade.md); targets, loot and repair are tiles-improvements.md's and districts-buildings-wonders.md's.
- **UNIT-980** **Fort** (`imp.fort`, table 3.12): a Builder builds it with 1 charge (tiles-improvements.md) on an owned land tile without district, wonder, improvement or visible resource, once `tech.machinery` is known. Any land military unit on an unpillaged Fort gets UNIT-490's bonuses. It yields nothing, survives ownership changes and is pillaged and repaired like an improvement.
- **UNIT-990** **The `units` round step** (ARCH Table 3.11 step 17), units in ascending ID order: (1) healing (UNIT-780); (2) `fortifyTurns = 1` for non-embarked land military units of a fortifying class created before this turn that did not move, attack or pillage this turn, else 0; (3) shortages (UNIT-950); (4) order upkeep per table 3.13 (`skip` expires; `alert` clears when an enemy military unit is visible within the unit's sight; `heal` clears at 100 HP or with an enemy military unit adjacent; each clear emits `UnitOrderChanged`); (5) movement reset (UNIT-250). The human's unit-needs-orders blocker counts units with `moves > 0`, no order, not automated and not `movementLocked`.

## 3. Data tables

### 3.1 Military unit roster

All 100 HP; cost = production at 0.8 x Civ VI (ruling A1); upkeep in gold per turn before `UNIT_UPKEEP_SCALE`; "Upgrade gold" is UNIT-900 to the next type (jumps use the two costs: Warrior to Man-at-Arms 210, to Musketman 330). `units.json` `UnitDef` fields: `id`, `class`, `domain`, `era`, `tech`, `cs`, `rs`, `bombard`, `range`, `moves` (Q4), `sight`, `cost` (T10), `resource`, `upkeep` (T10), `upgradesTo`, `replaces`, `charges`, `effects`.

| ID | Class | Era | Unlocked by | CS | RS | Bomb. | Range | Move | Sight | Cost | Resource | Upkeep | Upgrades to | Upgrade gold |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `unit.warrior` | melee | Ancient | start | 20 | - | - | - | 2 | 2 | 30 | - | 0 | `unit.swordsman` | 90 |
| `unit.scout` | recon | Ancient | start | 10 | - | - | - | 3 | 3 | 25 | - | 0 | - | - |
| `unit.archer` | ranged | Ancient | `tech.archery` | 15 | 25 | - | 2 | 2 | 2 | 50 | - | 1 | `unit.crossbowman` | 200 |
| `unit.spearman` | anti-cav | Ancient | `tech.bronze_working` | 25 | - | - | - | 2 | 2 | 50 | - | 1 | `unit.pikeman` | 170 |
| `unit.heavy_chariot` | heavy cav | Ancient | `tech.the_wheel` | 28 | - | - | - | 2 (+1, UNIT-030) | 2 | 50 | - | 1 | `unit.knight` | 260 |
| `unit.galley` | naval melee | Ancient | `tech.sailing` | 30 | - | - | - | 3 | 2 | 50 | - | 1 | `unit.caravel` | 290 |
| `unit.horseman` | light cav | Classical | `tech.horseback_riding` | 36 | - | - | - | 4 | 2 | 65 | Horses | 2 | `unit.courser` | 200 |
| `unit.swordsman` | melee | Classical | `tech.iron_working` | 35 | - | - | - | 2 | 2 | 70 | Iron | 2 | `unit.man_at_arms` | 130 |
| `unit.catapult` | siege | Classical | `tech.mathematics` | 25 | - | 35 | 2 | 2 | 2 | 95 | - | 2 | `unit.trebuchet` | 140 |
| `unit.quadrireme` | naval ranged | Classical | `tech.shipbuilding` | 20 | 25 | - | 1 | 3 | 2 | 95 | - | 2 | `unit.frigate` | 270 |
| `unit.crossbowman` | ranged | Medieval | `tech.machinery` | 30 | 40 | - | 2 | 2 | 2 | 145 | - | 3 | `unit.field_cannon` | 250 |
| `unit.trebuchet` | siege | Medieval | `tech.machinery` | 35 | - | 45 | 2 | 2 | 2 | 160 | - | 3 | `unit.bombard` | 140 |
| `unit.pikeman` | anti-cav | Medieval | `tech.castles` | 45 | - | - | - | 2 | 2 | 130 | - | 2 | `unit.pike_and_shot` | 150 |
| `unit.man_at_arms` | melee | Medieval | `tech.apprenticeship` | 45 | - | - | - | 2 | 2 | 130 | Iron | 3 | `unit.musketman` | 130 |
| `unit.knight` | heavy cav | Medieval | `tech.chivalry` | 50 | - | - | - | 4 | 2 | 175 | Iron | 4 | `unit.cuirassier` | 190 |
| `unit.courser` | light cav | Medieval | `tech.chivalry` | 46 | - | - | - | 5 | 2 | 160 | Horses | 3 | `unit.cavalry` | 220 |
| `unit.musketman` | melee | Renaissance | `tech.gunpowder` | 55 | - | - | - | 2 | 2 | 190 | Niter | 4 | `unit.line_infantry` | 210 |
| `unit.pike_and_shot` | anti-cav | Renaissance | `tech.metallurgy` | 55 | - | - | - | 2 | 2 | 200 | - | 4 | `unit.at_crew` | 250 |
| `unit.bombard` | siege | Renaissance | `tech.metallurgy` | 45 | - | 55 | 2 | 2 | 2 | 225 | Niter | 4 | `unit.artillery` | 250 |
| `unit.caravel` | naval melee | Renaissance | `tech.navigation` | 55 | - | - | - | 4 | 3 | 190 | - | 4 | `unit.ironclad` | 240 |
| `unit.frigate` | naval ranged | Renaissance | `tech.navigation` | 45 | 55 | - | 2 | 4 | 2 | 225 | - | 5 | `unit.battleship` | 250 |
| `unit.line_infantry` | melee | Industrial | `tech.rifling` | 65 | - | - | - | 2 | 2 | 290 | Niter | 5 | `unit.infantry` | 120 |
| `unit.cavalry` | light cav | Industrial | `tech.military_science` | 62 | - | - | - | 5 | 2 | 265 | Horses | 5 | - | - |
| `unit.cuirassier` | heavy cav | Industrial | `tech.military_science` | 64 | - | - | - | 4 | 2 | 265 | Iron | 5 | `unit.tank` | 250 |
| `unit.field_cannon` | ranged | Industrial | `tech.ballistics` | 50 | 60 | - | 2 | 2 | 2 | 265 | - | 5 | `unit.machine_gun` | 170 |
| `unit.artillery` | siege | Industrial | `tech.ballistics` | 60 | - | 80 | 2 | 2 | 2 | 345 | - | 6 | - | - |
| `unit.ironclad` | naval melee | Industrial | `tech.steam_power` | 70 | - | - | - | 5 | 3 | 305 | Coal | 5 | `unit.destroyer` | 170 |
| `unit.infantry` | melee | Modern | `tech.replaceable_parts` | 75 | - | - | - | 2 | 2 | 345 | - | 6 | - | - |
| `unit.machine_gun` | ranged | Modern | `tech.replaceable_parts` | 65 | 75 | - | 2 | 2 | 2 | 345 | - | 6 | - | - |
| `unit.at_crew` | anti-cav | Modern | `tech.chemistry` | 75 | - | - | - | 2 | 2 | 320 | - | 4 | - | - |
| `unit.tank` | heavy cav | Modern | `tech.combustion` | 85 | - | - | - | 4 | 2 | 385 | Oil | 6 | - | - |
| `unit.battleship` | naval ranged | Modern | `tech.steel` | 65 | 75 | - | 3 | 5 | 2 | 345 | Coal | 6 | - | - |
| `unit.destroyer` | naval melee | Modern | `tech.combustion` | 80 | - | - | - | 6 | 3 | 385 | Oil | 7 | - | - |

Uniques (civilizations.md): `unit.eagle_warrior` and `unit.legion` stand in the melee line in place of the Warrior and the Swordsman with their own costs (50, 90): Eagle Warrior to Swordsman 50 gold, Legion to Man-at-Arms 90, Rome's Warrior to Legion 130.

### 3.2 Civilian units

The owning document specifies actions and may change values marked "initial". There are no support units.

| ID | Class | Unlocked by | Cost | Move | Sight | Upkeep | Embarks with | When captured | Owner |
|---|---|---|---|---|---|---|---|---|---|
| `unit.settler` | civilian | start | 65 + 25 per Settler built (A4) | 2 | 3 | 0 | `abl.embark_land` | becomes the captor's | cities.md |
| `unit.builder` | civilian | start | 40 + 3 per Builder built (A4) | 2 | 2 | 0 | `abl.embark_civilian` | captor's, keeps charges | tiles-improvements.md |
| `unit.trader` | civilian | `tech.the_wheel` | 30 + 10 per Trader owned (A4) | 2 (initial) | 2 | 0 | `abl.embark_civilian` | plundered | trade.md (ignores ZOC, borders) |
| `unit.missionary` | religious | faith purchase | religion.md | 4 (initial) | 2 | 0 | `abl.embark_land` | removed | religion.md (ignores borders) |
| `unit.great_general`, `unit.great_admiral`, `unit.great_scientist`, `unit.great_engineer`, `unit.great_merchant`, `unit.great_artist` | great person | great-person points | earned | 4 (initial) | 2 | 0 | `abl.embark_land` | removed | great-people.md |

### 3.3 Unit classes (`unit-classes.json`)

| ID | Military | Domain | Attack | Captures cities | Exerts ZOC | Ignores ZOC | Fortifies | Move after attack | Attack after move | Wall rate (table 3.7) |
|---|---|---|---|---|---|---|---|---|---|---|
| `uclass.melee` | yes | land | melee | yes | yes | no | yes | no (Elite Guard) | yes | melee |
| `uclass.anti_cavalry` | yes | land | melee | yes | yes | no | yes | no | yes | melee |
| `uclass.ranged` | yes | land | ranged | no | no (Suppression) | no | yes | no | yes | ranged |
| `uclass.siege` | yes | land | bombard | no | no | no | yes | no | no (Expert Crew) | siege |
| `uclass.light_cavalry` | yes | land | melee | yes | yes | yes | no | yes | yes | other |
| `uclass.heavy_cavalry` | yes | land | melee | yes | yes | yes | no | no (Breakthrough) | yes | other |
| `uclass.recon` | yes | land | melee | yes | yes | no | yes | no (Guerrilla) | yes | other |
| `uclass.naval_melee` | yes | naval | melee | coastal only | water | no | no | no | yes | other |
| `uclass.naval_ranged` | yes | naval | ranged | no | water | no | no | no | yes | ranged |
| `uclass.civilian`, `uclass.religious`, `uclass.great_person` | no | land | none | no | no | Traders | no | - | - | - |

### 3.4 Upgrade lines

| Line | Types in order |
|---|---|
| Melee | `unit.warrior` (Aztecs: `unit.eagle_warrior`), `unit.swordsman` (Rome: `unit.legion`), `unit.man_at_arms`, `unit.musketman`, `unit.line_infantry`, `unit.infantry` |
| Anti-cavalry | `unit.spearman`, `unit.pikeman`, `unit.pike_and_shot`, `unit.at_crew` |
| Ranged | `unit.archer`, `unit.crossbowman`, `unit.field_cannon`, `unit.machine_gun` |
| Siege | `unit.catapult`, `unit.trebuchet`, `unit.bombard`, `unit.artillery` |
| Light cavalry | `unit.horseman`, `unit.courser`, `unit.cavalry` |
| Heavy cavalry | `unit.heavy_chariot`, `unit.knight`, `unit.cuirassier`, `unit.tank` |
| Recon | `unit.scout` (no successor; Ranger cut, ruling B10) |
| Naval melee | `unit.galley`, `unit.caravel`, `unit.ironclad`, `unit.destroyer` |
| Naval ranged | `unit.quadrireme`, `unit.frigate`, `unit.battleship` |

### 3.5 Promotions (`promotions.json`; `promo.*` created here under REG-070)

1a and 1b need nothing; 2a needs 1a; 2b needs 1b; the capstone needs 2a or 2b; at most 4 per unit. Strength effects are `combat.strength` with the conditions in brackets (table 3.14); flags are `capability.flag`. "Opponent unit" excludes cities and Encampments.

| ID | Class | Slot | Requires | Effect |
|---|---|---|---|---|
| `promo.battlecry` | melee | 1a | - | +7 CS (attack, opponent unit) |
| `promo.tortoise` | melee | 1b | - | +10 CS (defend, attack kind ranged, bombard or strike) |
| `promo.amphibious` | melee | 2a | battlecry | `ignoreRiverDefence`, `ignoreAmphibious` |
| `promo.urban_warfare` | melee | 2b | tortoise | +10 CS (attack, opponent city or Encampment) |
| `promo.elite_guard` | melee | cap | amphibious or urban_warfare | `extraAttack`, `moveAfterAttack` |
| `promo.echelon` | anti-cav | 1a | - | +5 CS (opponent class light or heavy cavalry) |
| `promo.thrust` | anti-cav | 1b | - | +5 CS (opponent class melee) |
| `promo.square` | anti-cav | 2a | echelon | `doubleSupport` |
| `promo.schiltron` | anti-cav | 2b | thrust | +10 CS (defend, attack kind melee) |
| `promo.choke_points` | anti-cav | cap | square or schiltron | +7 CS (defend, own tile Hills, Woods or Rainforest) |
| `promo.volley` | ranged | 1a | - | +5 RS (attack, opponent unit, domain land) |
| `promo.garrison` | ranged | 1b | - | +10 CS (defend, own fortification or Fort bonus); `strikeSupport` |
| `promo.arrow_storm` | ranged | 2a | volley | +7 RS (attack, opponent unit) |
| `promo.incendiaries` | ranged | 2b | garrison | +7 RS (attack, opponent city or Encampment) |
| `promo.suppression` | ranged | cap | arrow_storm or incendiaries | `exertZoc`; +5 CS (defend) |
| `promo.grape_shot` | siege | 1a | - | +7 bombard (attack, opponent unit) |
| `promo.crew_weapons` | siege | 1b | - | +7 CS (defend) |
| `promo.shells` | siege | 2a | grape_shot | +10 bombard (attack, opponent city or Encampment) |
| `promo.expert_crew` | siege | 2b | crew_weapons | `attackAfterMove` |
| `promo.forward_observers` | siege | cap | shells or expert_crew | `range.flat` +1 |
| `promo.caparison` | light cav | 1a | - | +5 CS (opponent class anti-cavalry) |
| `promo.coursers` | light cav | 1b | - | +5 CS (opponent class ranged or siege) |
| `promo.depredation` | light cav | 2a | caparison | `cheapPillage` |
| `promo.double_envelopment` | light cav | 2b | coursers | `doubleFlanking` |
| `promo.pursuit` | light cav | cap | depredation or double_envelopment | `moves.flat` +1 |
| `promo.charge` | heavy cav | 1a | - | +7 CS (attack, opponent fortified) |
| `promo.barding` | heavy cav | 1b | - | +7 CS (defend, attack kind ranged, bombard or strike) |
| `promo.rout` | heavy cav | 2a | charge | +5 CS (attack, opponent damaged) |
| `promo.marauding` | heavy cav | 2b | barding | +7 CS (attack, opponent city or Encampment, or opponent unit on a district or Fort) |
| `promo.breakthrough` | heavy cav | cap | rout or marauding | `extraAttack`, `moveAfterAttack` |
| `promo.ranger` | recon | 1a | - | `woodsCost1` |
| `promo.alpine` | recon | 1b | - | `hillsCost1` |
| `promo.spyglass` | recon | 2a | ranger | `sight.flat` +1 |
| `promo.guerrilla` | recon | 2b | alpine | `moveAfterAttack` |
| `promo.ambush` | recon | cap | spyglass or guerrilla | +20 CS (always) |
| `promo.helmsman` | naval melee | 1a | - | `moves.flat` +1 |
| `promo.embolon` | naval melee | 1b | - | +7 CS (opponent domain naval or embarked) |
| `promo.rutter` | naval melee | 2a | helmsman | `sight.flat` +1 |
| `promo.reinforced_hull` | naval melee | 2b | embolon | +10 CS (defend, attack kind ranged, bombard or strike) |
| `promo.auxiliary_ships` | naval melee | cap | rutter or reinforced_hull | `healAnywhere` |
| `promo.line_of_battle` | naval ranged | 1a | - | +7 RS (attack, opponent domain naval or embarked) |
| `promo.bombardment` | naval ranged | 1b | - | +7 RS (attack, opponent city or Encampment) |
| `promo.preparatory_fire` | naval ranged | 2a | line_of_battle | +7 RS (attack, opponent domain land) |
| `promo.rolling_barrage` | naval ranged | 2b | bombardment | +10 RS (attack, opponent city or Encampment) |
| `promo.coincidence_rangefinding` | naval ranged | cap | preparatory_fire or rolling_barrage | `range.flat` +1 |

### 3.6 Walls (City Center buildings owned here)

| ID | Unlocked by | Cost | Requires | Tier | Max wall HP | City CS while standing |
|---|---|---|---|---|---|---|
| `bld.ancient_walls` | `tech.masonry` | 80 | - | 1 | 75 | +3 |
| `bld.medieval_walls` | `tech.castles` | 160 | `bld.ancient_walls` | 2 | 150 | +6 |
| `bld.renaissance_walls` | `tech.metallurgy` | 240 | `bld.medieval_walls` | 3 | 225 | +9 |
| `abl.urban_defenses` (automatic) | `tech.steel` | - | - | replaces tiers | 300, every city | +0 |

No maintenance; not buildable once the owner knows Steel; never pillaged or removed by capture; purchasable with gold (cities.md) and with faith where city-states.md or religion.md allow.

### 3.7 Damage to standing walls

| Attacker (table 3.3 wall rate) | Ancient Walls | Medieval and later, Urban Defenses |
|---|---|---|
| siege (bombard) | 100% | 100% |
| melee (melee, anti-cavalry) | 50% | 15% |
| ranged (land ranged after -17, naval ranged) | 50% | 50% |
| other (cavalry, recon, naval melee) | 15% | 15% |

### 3.8 Embarked defence and movement

| Owner's era (eras-ages.md) | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Embarked defence | 15 | 15 | 15 | 40 | 50 | 60 |
| Embarked movement (by ability, UNIT-340) | 2 | 2 | 2 | 3 with Navigation | 4 with Steam Power | 4 |

### 3.9 Damage table excerpt (`COMBAT_BASE_X100`, before HP caps)

| d | Base x100 | Roll 90 | Roll 100 | Roll 110 | d | Base x100 | Roll 90 | Roll 100 | Roll 110 |
|---|---|---|---|---|---|---|---|---|---|
| -100 | 55 | 1 | 1 | 1 | +2 | 3250 | 29 | 33 | 36 |
| -40 | 606 | 5 | 6 | 7 | +5 | 3664 | 33 | 37 | 40 |
| -30 | 904 | 8 | 9 | 10 | +8 | 4131 | 37 | 41 | 45 |
| -20 | 1348 | 12 | 13 | 15 | +10 | 4475 | 40 | 45 | 49 |
| -18 | 1460 | 13 | 15 | 16 | +15 | 5466 | 49 | 55 | 60 |
| -17 | 1520 | 14 | 15 | 17 | +17 | 5922 | 53 | 59 | 65 |
| -15 | 1646 | 15 | 16 | 18 | +20 | 6677 | 60 | 67 | 73 |
| -10 | 2011 | 18 | 20 | 22 | +25 | 8155 | 73 | 82 | 90 |
| -8 | 2178 | 20 | 22 | 24 | +28 | 9195 | 83 | 92 | 101 |
| -5 | 2456 | 22 | 25 | 27 | +30 | 9960 | 90 | 100 | 110 |
| -2 | 2769 | 25 | 28 | 30 | +33 | 11230 | 101 | 112 | 124 |
| 0 | 3000 | 27 | 30 | 33 | +100 | 163794 | 1474 | 1638 | 1802 |

### 3.10 Experience levels

| Level | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Cumulative XP | 0 | 10 | 30 | 60 | 100 |
| Promotions at most | 0 | 1 | 2 | 3 | 4 |

### 3.11 Counters (`state.stats`, ARCH-330)

| Key | Added when a unit of the civilization destroys an enemy unit and |
|---|---|
| `combat.kills_total` | always |
| `combat.kills_barbarian` | the victim belongs to `faction.barbarian` |
| `combat.kills_by_melee` | the killer is `uclass.melee` |
| `combat.kills_by_heavy_cavalry` | the killer is `uclass.heavy_cavalry` |
| `combat.kills_of_cavalry_by_anti_cavalry` | the killer is `uclass.anti_cavalry` and the victim is cavalry |

### 3.12 Fort (`imp.fort`)

| Field | Value |
|---|---|
| Unlocked by | `tech.machinery` |
| Built by | Builder, 1 charge (tiles-improvements.md); Legion charge (civilizations.md) |
| Valid tile | owned by the builder's civilization; passable land; no district, wonder, improvement or visible resource; features allowed |
| Effect | land military unit on it: +4 defence, counts as fortified at once (UNIT-490) |
| Yield, housing | none |
| Pillage, repair | as an improvement; a pillaged Fort gives no bonus |

### 3.13 Unit actions and orders

| Action | Command | Who | Behaviour |
|---|---|---|---|
| Move, embark, disembark | `MoveUnit` | any | UNIT-160 to UNIT-380 |
| Swap | `SwapUnits` | own units, one slot | UNIT-150 |
| Melee attack | `MeleeAttack` | melee-capable, naval melee | UNIT-390, UNIT-400, UNIT-570 |
| Ranged attack, bombard | `RangedAttack` | ranged, siege, naval ranged | UNIT-410, UNIT-590 |
| Pillage, coastal raid | `Pillage` | land military; naval melee | UNIT-970 |
| Promote | `Promote` | military | UNIT-850 |
| Upgrade | `UpgradeUnit` | military of a major | UNIT-880 to UNIT-910 |
| Delete | `DisbandUnit` | any own | UNIT-110 |
| Skip | `SetUnitOrder skip` | any | no orders this turn; expires in the next `units` step |
| Sleep | `SetUnitOrder sleep` | any | stays until cleared by the player |
| Fortify | `SetUnitOrder fortify` | land military of a fortifying class, not embarked | as sleep; the bonus is automatic (UNIT-490) |
| Alert | `SetUnitOrder alert` | military | as sleep; wakes when an enemy military unit is visible within its sight |
| Heal | `SetUnitOrder heal` | military below 100 HP | as sleep; wakes at 100 HP or with an enemy military unit adjacent |
| Explore | `SetUnitOrder explore` | recon, ships | `planAutomation` (ai.md, ruling B12) |
| Automate | `SetUnitOrder automate` | Builders, Traders | tiles-improvements.md, trade.md |
| Clear | `SetUnitOrder none` | any | removes the order |

Founding, building, spreading religion, trade routes and great-person activation belong to the owning documents. Any command that moves the unit or makes it act clears `skip`, `sleep`, `fortify`, `alert` and `heal`.

### 3.14 Effect kinds and conditions defined here

| Kind | Parameters | Meaning |
|---|---|---|
| `combat.strength` | `amount` | Adds to a unit's, city's or Encampment's strength when its conditions hold |
| `range.flat` / `moves.flat` / `sight.flat` / `heal.flat` | `amount` | Adds to range, `base` movement (UNIT-030), sight, healing |
| `xp.pct` | `pct` | Adds to the XP multiplier; scope `thisCity` effects feed `xpBonusPct` |
| `capability.flag` | `flag`: `ignoreZoc`, `exertZoc`, `moveAfterAttack`, `extraAttack`, `attackAfterMove`, `ignoreRiverDefence`, `ignoreAmphibious`, `doubleSupport`, `doubleFlanking`, `cheapPillage`, `woodsCost1`, `hillsCost1`, `healAnywhere`, `strikeSupport` | Capability used by the rule that names it |

| Condition kind | Parameters | True when |
|---|---|---|
| `combat.role` | `is`: `attack`, `defend` | the combatant's role |
| `combat.attackKind` | `in`: `melee`, `ranged`, `bombard`, `strike` | kind of the current combat |
| `combat.opponentKind` | `in`: `unit`, `city`, `encampment` | what the opponent is |
| `combat.opponentClass` | `in`: `uclass.*` | the opponent unit's class |
| `combat.opponentDomain` | `in`: `land`, `naval`, `embarked` | the opponent unit's domain or embarked state |
| `combat.opponentOwner` | `is`: `barbarian` | opponent of `faction.barbarian` |
| `combat.opponentFortified` | - | the opponent gets UNIT-490's fortification or Fort bonus here |
| `combat.opponentDamaged` | - | opponent below maximum HP before the combat |
| `combat.opponentOnDistrictOrFort` | - | opponent unit on a district tile or unpillaged Fort |
| `combat.ownTile` | `in`: `hills`, `woods`, `rainforest` | own tile has any listed relief or feature |
| `combat.ownFortified` | - | the combatant gets UNIT-490's fortification or Fort bonus |
| `self.embarked` | - | the unit is embarked |
| `self.territory` | `is`: `own`, `friendly`, `neutral`, `enemy` | owner of the unit's tile relative to it |
| `self.adjacentMilitary` | `min` | at least `min` own military units adjacent |

Other documents may add condition kinds (for example religion.md's territory of cities following a religion).

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `UNIT_MAX_HP` | 100 | HP | fixed | Civ VI |
| `COMBAT_ROLL_MIN` / `COMBAT_ROLL_MAX` | 90 / 110 | % | 100/100 to 85/115 | ruling B9 |
| `COMBAT_MIN_DAMAGE` | 1 | HP | fixed | Civ VI |
| `WOUND_PENALTY_MAX` | 10 | CS | 5 to 10 | Civ VI |
| `FORTIFY_BONUS` / `FORT_DEFENCE_BONUS` | 4 / 4 | CS | 3 to 6 | combat.md 3.2 (BBG); G7 |
| `RIVER_DEFENCE_BONUS` / `AMPHIBIOUS_PENALTY` | 5 / 10 | CS | 3 to 5 / 5 to 10 | Civ VI |
| `FLANKING_BONUS` / `SUPPORT_BONUS` | 2 / 2 | CS per unit | 1 to 3 | Civ VI |
| `MELEE_VS_ANTICAV_BONUS` / `ANTICAV_VS_CAVALRY_BONUS` | 5 / 10 | CS | 3 to 5 / 7 to 10 | Civ VI |
| `RANGED_VS_STRUCTURE_PENALTY` / `BOMBARD_VS_UNIT_PENALTY` | 17 / 17 | CS | 10 to 17 | Civ VI |
| `SIEGE_VS_STRIKE_BONUS` | 10 | CS | 5 to 15 | package F3 |
| `SHORTAGE_PENALTY` | 10 | CS | 5 to 20 | late-units-naval.md 3.7 |
| `EMBARKED_DEFENCE_ANCIENT` to `_MEDIEVAL` / `_RENAISSANCE` / `_INDUSTRIAL` / `_MODERN` | 15 / 40 / 50 / 60 | CS | ±10 | late-units-naval.md 3.8 |
| `EMBARKED_SIGHT` | 2 | tiles | fixed | mapgen.md 3.12 |
| `EMBARKED_MOVES_BASE` (then 3, 4 by ability) | 2 | MP | fixed | late-units-naval.md 3.8 |
| `EMBARK_PORT_COST` | 1 | MP | fixed | Civ VI |
| `RIVER_CROSSING_COST` | 2 | MP | 1 to 3 | tech-arch.md 3.6 |
| `ATTACK_COST_MOVE_AFTER` | 1 | MP | fixed | Civ V |
| `HEAVY_CHARIOT_FLAT_BONUS` | 1 | MP | fixed | Civ VI |
| `CITY_MAX_HP` / `ENCAMPMENT_MAX_HP` / `CITY_CAPTURE_HP` | 200 / 100 / 100 | HP | fixed / fixed / 50 to 100 | Civ VI; combat.md 3.7 |
| `CITY_UNIT_OFFSET` / `WALL_CS_PER_TIER` | 10 / 3 | CS | 5 to 15 / 2 to 4 | Civ VI |
| `DISTRICT_CS` / `HILLS_CITY_CS` / `CAPITAL_CS` | 2 / 3 / 3 | CS | 1 to 3 / 2 to 4 / 2 to 5 | Civ VI |
| `WALL_HP_ANCIENT` / `_MEDIEVAL` / `_RENAISSANCE` / `_URBAN` | 75 / 150 / 225 / 300 | HP | ±25 | combat.md 3.7 (BBG); ruling B9 |
| `WALL_RATE_SIEGE` / `_MELEE_ANCIENT` / `_MELEE_LATER` / `_RANGED` / `_OTHER` | 100 / 50 / 15 / 50 / 15 | % | melee Ancient 33 to 50; others ±10 | combat.md 3.7; ruling B9 |
| `CITY_STRIKE_MIN_RS` / `CITY_STRIKE_RANGE` | 15 / 2 | RS / tiles | fixed | combat.md 3.7 |
| `GARRISON_STRIKE_BONUS` | 5 | RS | 3 to 7 | design |
| `CITY_HEAL` / `ENCAMPMENT_HEAL` | 20 / 20 | HP | 10 to 25 | Civ VI |
| `WALL_REGEN_DELAY` / `WALL_REGEN_DIVISOR` | 3 / 3 | turns / fraction | 2 to 5 / 2 to 4 | combat.md 3.7 |
| `HEAL_OWN_DISTRICT` / `HEAL_FRIENDLY` / `HEAL_OTHER` | 20 / 15 / 10 | HP | ±5 | Civ VI; Civ V (enemy land) |
| `HEAL_SHIP_PORT` / `HEAL_SHIP_OWN` / `HEAL_SHIP_AUXILIARY` | 30 / 20 / 10 | HP | ±10 | late-units-naval.md 3.9 |
| `PROMOTION_HEAL` / `PILLAGE_HEAL` | 50 / 25 | HP | 25 to 50 / 0 to 50 | Civ VI; combat.md 3.4 |
| `PILLAGE_COST` | 3 | MP | 2 to 3 | Civ VI |
| `XP_MELEE_BONUS` / `XP_RANGED_BONUS` / `XP_ATTACKER_BONUS` / `XP_KILL_MULT` | 2 / 1 / 1 / 2 | XP | fixed | Civ VI |
| `XP_PER_COMBAT_MAX` | 8 | XP | 8 to 10 | Civ VI (BBG 10) |
| `XP_ATTACK_CITY` / `XP_DEFEND_CITY` / `XP_CITY_ZERO` | 3 / 2 / 10 | XP | fixed | Civ VI |
| `XP_BARBARIAN_AFTER_LEVEL_2` | 1 | XP | 0 to 2 | Civ VI |
| `XP_RECON_VILLAGE` / `XP_RECON_WONDER` | 5 / 10 | XP | fixed | combat.md 3.5 |
| `XP_THRESHOLDS` / `XP_LEVEL_2` / `XP_MAX` | 10, 30, 60, 100 / 10 / 100 | XP | ±25% | Civ V |
| `MAX_PROMOTIONS` | 4 | promotions | fixed | combat.md 3.5 |
| `UPGRADE_BASE_GOLD` / `UPGRADE_DIFF_MULT` / `UPGRADE_MIN_GOLD` | 10 / 2 / 15 | gold / factor / gold | fixed | Civ VI |
| `UPGRADE_GOLD_SCALE` | 100 | % | 75 to 150 | late-units-naval.md 3.6 |
| `UNIT_UPKEEP_SCALE` | 100 | % (100 = 1.0) | 50 to 100 | ruling A6 (fallback 50) |
| `SLOTS_PER_SOURCE` / `SLOTS_PER_SOURCE_LOW_SUPPLY` | 3 / 4 | slots | 2 to 5 | late-units-naval.md 3.7; ruling B10 |
| `STRATEGIC_SUPPLY_THRESHOLD` | 2 | sources per type per major | 1.5 to 2.5 | ruling B10 |

Read from elsewhere: terrain costs and defence modifiers (tiles-improvements.md), road tiers (trade.md), barbarian difficulty bonus (victory-flow.md), building XP bonuses (districts-buildings-wonders.md), General and Admiral auras (great-people.md), `COMBAT_BASE_X100` and `AI_POWER_X100` (ARCH-590).

## 5. Edge cases

- **d = +28 at roll 110 gives 101:** capped at 100; "certain kill" only when roll 90 kills.
- **Strength below 1** (badly wounded Scout in a Marsh): clamped to 1. **|d| above 100:** clamped to the table.
- **Melee hit on walls with 3 HP left:** walls to 0, excess lost, `WallsDestroyed`, city HP untouched.
- **City at 0 HP, not besieged:** heals 20 in the next `cityDefense` step and cannot be captured until zeroed again.
- **Attackers withdraw for 3 turns after a breach:** walls regenerate a third per turn from 0; the strike returns with `wallHp > 0`. A besieged city neither heals nor regenerates.
- **Steel with Renaissance Walls at 100/225:** maximum 300, walls 175, wall bonus +9 becomes 0.
- **City captured from a Steel civilization by one without Steel:** maximum becomes its built tier's (or 0); walls 0.
- **Last Iron source pillaged with 4 Swordsmen:** all four unsupplied; repairing the Mine restores them at once (derived).
- **Upgrade target lacks a slot:** the next older available type is chosen (Iron but no Niter: Warrior to Man-at-Arms).
- **Every Niter slot used by Musketmen:** Musketman is unavailable, so Man-at-Arms is trainable again (UNIT-060). Intended.
- **Musketman to Line Infantry** needs no free slot (same resource); Man-at-Arms to Musketman frees Iron and needs Niter.
- **Spotter dies before a ranged attack:** the target is no longer visible; refused.
- **Siege unit swapped:** it moved; it cannot fire this turn.
- **Two units enter a 0-HP city:** the first captures; the second makes an ordinary move.
- **Melee across a river between two road tiles:** a bridged road removes the movement penalty, not the defender's river +5.
- **Ship in the naval slot of a captured city:** removed with the other military units (UNIT-750).
- **Unsupplied units** still pay upkeep and still hold their slots.
- **Heavy Chariot starting on Floodplains:** gets +1 (not Woods, Rainforest or Marsh).

## 6. Interactions

- **technology.md:** unlocks (TECH-500), movement abilities (TECH-530), Urban Defenses, strategic reveal (TECH-510), obsolescence (TECH-540), kill counters, "own N units" and `walled_cities` predicates (TECH-430; UNIT-610, UNIT-910, UNIT-650).
- **tiles-improvements.md:** `moveCost` and defence modifiers; Builder actions (Fort, repair); improvement pillage loot and repair; strategic improvements (UNIT-920).
- **map.md:** visibility and line of sight from UNIT-040; Coast, Ocean, Lake, river edges.
- **trade.md:** road tiers (UNIT-170); Trader movement, ZOC and border exemptions, plunder (UNIT-760).
- **cities.md:** production and purchase call `canTrain` and UNIT-080; the gold step deducts upkeep; deficit disbanding; capture consequences after `transferCity`; calls `relocateIllegalUnits` when tiles change owner.
- **districts-buildings-wonders.md:** Encampment placement and repair; Barracks, Armory, Lighthouse `xp.pct`; Military Academy cost; district pillage targets, loot and heal; Harbor; Terracotta Army (`grantPromotionLevel`); Venetian Arsenal's second ship placed by UNIT-080.
- **great-people.md:** auras as `combat.strength` and `moves.flat` effects by unit era (UNIT-020); great-person actions; `grantPromotionLevel`.
- **civilizations.md:** Eagle Warrior and Legion; Aztec, English and Roman abilities as effects.
- **culture-policies.md, religion.md, eras-ages.md:** `combat.strength`, `xp.pct`, `cost.pct` (`upgrade`, `unitUpkeep`) effects; eras-ages.md reads combat and capture events and supplies the era for embarked defence.
- **diplomacy.md:** war status, open borders, alliances, expulsion triggers, traded sources, war score from combat events.
- **city-states.md, loyalty.md, world.md:** city-state units and suzerain sources; Free City units; barbarians, villages, natural-wonder discovery (UNIT-820), sacking.
- **victory-flow.md:** barbarian difficulty bonus; Emperor AI promotion; domination checks after `CityTransferred`.
- **ai.md** (section 8), **ui-ux.md** (section 7), **art-audio.md** (unit sprites; sounds for `CombatResolved`, `WallsDestroyed`, `UnitPromoted`).
- **architecture.md:** systems `movement` (60), `units` (70), `combat` (80); Tables 3.9 and 3.10; round steps 17 and 18; stream `combat`. The contract work package for this document adds `Unit.xpBonusPct: Pct`, `District.strikeTurn: Turn | null`, `'upgraded'` to `UnitCreated.cause`, `unit: UnitId | null` on `NaturalWonderDiscovered`, the City Center naval slot to the stacking invariant, and `PromotionAvailable` as a reaction instead of a step-17 emission.

## 7. Player-facing information

- **Unit panel:** HP, movement in quarters ("1¼ / 2"), CS, RS or bombard and range, XP bar to the next threshold, promotions, upkeep, resource held, "Unsupplied (-10)"; a button per table 3.13 action with hotkey and disabled reason; the upgrade button shows the target and cost `Breakdown`.
- **Combat preview:** both strength `Breakdown`s, one line per UNIT-470 part ("Base strength 35", "Versus anti-cavalry +5", "Hills +3", "River crossing +5", "Amphibious attack -10", "Fortified +4", "Fort +4", "Flanking (2 units) +4", "Support (1 unit) +2", "Ranged against structures and ships -17", "Bombard against units -17", "Siege against city strike +10", promotions, "Great General +5", abilities and policies, "Difficulty against barbarians +5", "No supply -10", "Wounded -7"); expected damage with the band ("41 (37-45)"); wall damage ("Walls -8 (50%)"); "No retaliation"; tags "Kills", "May kill", "Captures city", "Breaches walls"; XP.
- **City banner:** strength with its UNIT-630 parts, HP and wall bars, besieged and strike-ready icons.
- **Map overlays for a selected unit:** reachable tiles, path with turn numbers, enemy ZOC shading, targets with outcome icons, ranged and strike ranges.
- **Top bar:** "Iron 5 / 8" per strategic resource, red when short; tooltip with sources and slots per source. **Gold tooltip:** upkeep by unit type.
- **Military report:** unit list, needs-orders filter, "Upgrade all" with total cost.
- **Notifications:** `ResourceShortage`, walls destroyed, city attacked, unit killed or captured (alerts); `PromotionAvailable`, blocked `goto`, expulsion (info).

## 8. AI hooks

Decisions are ai.md's. Selectors supplied: `predict` and `expectedDamage`, `cityStrength`, `cityStrikeStrength`, `isBesieged`, `reachable`, `findPath`, ZOC map, `canTrain`, `upgradeTarget`, `upgradeCost`, `strategicSlots`, `unitUpkeep`, `healAmount`, `pendingPromotions`; strength metric `power = sum of AI_POWER_X100[CS] x HP / 100` (ruling B11).

- Army template and siege launch (ruling B11: 2 siege units, 3 in the Modern era or against an Encampment; capture predicted within 8 turns).
- Garrisons: melee or anti-cavalry (G term); two capital defenders once a hostile civilization is met.
- City and Encampment strike targeting; promotion pick order; upgrades; resource-slot checks before queuing; avoiding shortage-causing trades.
- Retreat and heal using UNIT-790; pillage to heal only at war; ZOC-aware movement with pass-through and swaps.
- Naval tiers 1 and 2: blockades (UNIT-700), convoys (UNIT-370), no embarking where enemy ships can reach.

## 9. Test scenarios

Unless stated: flat grassland without features, rivers or roads; the `combat` stream returns the listed rolls (100 if none); A and B are major civilizations at war. Axial `(q, r)`; neighbours of `(q, r)` are `(q+1, r)`, `(q+1, r-1)`, `(q, r-1)`, `(q-1, r)`, `(q-1, r+1)`, `(q, r+1)`.

1. **Damage anchors.** Given `COMBAT_BASE_X100`, when damage is computed at roll 100 for d = 0, +10, -10, +30, then it is 30, 45, 20, 100; at d = 0 with rolls 90 and 110 it is 27 and 33; at d = -100 with roll 90 it is 1.
2. **Fortified defender on Hills.** Given A's full Swordsman (35) at (0,0) and B's full Warrior (20) on Hills at (1,0) with `fortifyTurns = 1`, when the Swordsman attacks, then the Warrior's strength is 27, d = +8, the Warrior takes 41 (59 left), the Swordsman takes 22 (78 left), stays at (0,0) with `moves = 0`, and `rolls` is [100, 100].
3. **Draw order.** Given A's Musketman (55) and B's Man-at-Arms (45) and a stream returning 93 then 107, when the Musketman attacks, then the Man-at-Arms takes 42 and the Musketman 22.
4. **Wounds and death.** Given A's Warrior at 30 HP and B's full Warrior, when A attacks, then A's strength is 13, B takes 23 (77 left), A takes 40 and is destroyed, B gains 4 XP, and B's `combat.kills_total` and `combat.kills_by_melee` rise by 1.
5. **Winner survives.** Given A's Warrior at 10 HP (strength 11) and B's Warrior at 12 HP (strength 11), when A attacks, then both take 30, B is destroyed and A ends at 1 HP on B's tile.
6. **Flanking and pairing.** Given the map below, with no B unit adjacent to (1,0) and B's Spearman (25) not fortified, when A's Swordsman attacks it, then A's strength is 44 (35 + 5 + 4), d = +19, the Spearman takes 64 and the Swordsman 14.

   ```text
   r=0:  (0,0) Sw-A   (1,0) Sp-B   (2,0) Wa-A
   r=1:        (0,1)        (1,1) Wa-A
   ```

7. **ZOC.** Given the map below with A's Scout (12 Q4) at (0,0) and B's Spearman at (3,0), when A sends `MoveUnit` [(1,0), (2,0), (2,-1), (1,-1)], then the Scout stops at (2,0) with 4 Q4, `movementLocked` and a `goto` to (1,-1); when A's Horseman (16 Q4) takes the same path, then it ends at (1,-1) with 0. Given a river on the edge (2,0)-(3,0), when the Scout repeats the move, then it is not locked at (2,0), reaches (2,-1) (not adjacent to (3,0)) with 0 Q4 and keeps the `goto`.

   ```text
   r=-1:       (1,-1)       (2,-1)       (3,-1)
   r= 0: (0,0) Sc-A   (1,0)        (2,0)        (3,0) Sp-B
   ```

8. **River and full movement.** Given A's Warrior (8 Q4) at (0,0) and a river on the edge to (1,0), when it moves to (1,0), then the step costs 12 Q4, is allowed because movement is full, and leaves 0; given the Warrior has only 4 Q4 left, then the step is refused (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`).
9. **Embarking.** Given A knows Shipbuilding, A's full Swordsman on land at (0,0) and Coast at (1,0) and (2,0), when it moves along [(1,0), (2,0)], then it stops at (1,0) embarked with 0; given (0,0) is A's City Center, then the first step costs 4 Q4 and it reaches (2,0) embarked with 0. Given A does not know Navigation, when a Galley steps onto Ocean, then it is refused (`ERR_MOVEMENT_OCEAN`).
10. **Embarked defence.** Given A is in the Classical era with a full embarked Warrior, when B's Galley attacks it, then the Warrior's strength is 15, it takes 55 and the Galley takes 16.
11. **City strength.** Given A's capital on flat land, A knowing Bronze Working, a Warrior garrison, standing Ancient Walls and no districts, when `cityStrength` is read, then it is 26 (max(15, 20) + 3 + 3); with only an Archer inside, 21; with the Warrior inside and walls at 0, 23.
12. **Ranged attack on walls.** Given that city (26, walls 75) and B's full Archer 2 tiles away seeing it, when the Archer attacks, then its strength is 8, d = -18, damage 15, walls fall to 67, city HP stays 200, and the Archer gains 3 XP and has `moves = 0`.
13. **Siege and melee on Ancient Walls.** Given a city of strength 40 with walls 75, when B's Catapult (35) attacks, then the walls fall to 50; when B's full Swordsman then attacks, then it deals 25, the walls fall to 37 and it takes 37.
14. **Strike and siege bonus.** Given A's city with standing Ancient Walls, A knowing Archery (RS 25) and B's full Catapult 2 tiles away, when A sends `CityStrike`, then the Catapult's strength is 35, it takes 20 (80 left) and gains 2 XP; a second `CityStrike` that turn is refused.
15. **Capture.** Given B's city at 0 HP with walls 0, a B Swordsman and a B Builder inside, when A's Archer tries to enter, then it is refused; when A's Warrior enters, then the Swordsman is removed (`cityLost`), the Builder becomes A's with its charges, the city has HP 100 and walls 0, `CityTransferred` (`captured`) is emitted, and the Warrior gains 10 XP.
16. **Barbarian bonus.** Given difficulty Prince, when the human's full Warrior attacks a barbarian Warrior, then its strength is 25 (part "Difficulty against barbarians +5"), it deals 37 and takes 25; on Emperor, 30 and 30.
17. **XP and promotion.** Given A's Warrior with `xpBonusPct = 25` and 6 XP, when it destroys a Warrior, then it gains 6 XP (`floor(5 x 125 / 100)`), reaches 12 XP and level 2, `PromotionAvailable` is emitted, and a `Promote` that turn is refused (0 movement). On A's next turn, when A sends `Promote` with `promo.urban_warfare`, then it is refused (needs Tortoise); with `promo.battlecry`, then it is accepted, HP rises by 50 up to 100 and `moves = 0`.
18. **Upgrade.** Given A knows Iron Working and Apprenticeship but not Gunpowder, has a free Iron slot and 300 gold, and owns a Warrior with 12 XP and Battlecry on its land with movement, when A sends `UpgradeUnit`, then the unit becomes a Man-at-Arms for 210 gold (90 left), keeps XP, Battlecry and HP, has `moves = 0`, holds an Iron slot, and `UnitUpgraded` then `UnitCreated (upgraded)` are emitted; with a -33% upgrade effect the cost is 140.
19. **Obsolescence and slots per source.** Given a Medium map with 32 strategic tiles and 4 majors (threshold 40), A owning one improved Iron Mine and knowing Iron Working, when A opens a production list, then slots per source are 4, Swordsman is offered and Warrior is not; when the Mine is pillaged, then A has no Iron slots, Swordsman is not offered and Warrior is. Given the same map with 2 majors (threshold 20), then slots per source are 3.
20. **Shortage.** Given A has 2 Iron sources (8 slots) and Swordsmen with IDs 21 to 28, when one Mine is pillaged, then units 25 to 28 are unsupplied (unit 25 defends at 25), units 21 to 24 are unaffected, and the next `units` step emits `ResourceShortage {resource: res.iron, missingSlots: 4}`.
21. **Healing.** Given units at 50 HP that did not move, when the `units` step runs, then a land unit in A's territory reaches 65, in B's territory 60, in A's City Center 70; a Frigate outside A's territory stays at 50 and in A's Harbor reaches 80; an embarked unit stays at 50; a unit that moved this turn does not heal.
22. **Pillage.** Given A's Swordsman at 60 HP with 8 Q4 on B's Farm, when it pillages, then `moves = 0`, it has 85 HP and `Pillaged` is emitted; on a tile of a civilization at peace with A, the command is refused.
23. **Urban Defenses.** Given A's city with Renaissance Walls at 100/225, when A learns Steel, then the maximum becomes 300, the walls 175 and the city's strength falls by 9.
24. **Blockade.** Given B's coastal city whose 4 land neighbours hold A's melee units and whose 2 water neighbours (adjacent to each other) are empty with no A ship near, when the `cityDefense` step runs, then the city heals 20; given an A Galley on one water neighbour, then the city is besieged and does not heal.
25. **Convoy.** Given A's Frigate and an embarked A Swordsman on one Coast tile, when B's Caravel attacks the tile, then the combat is against the Frigate; when the Frigate is destroyed, then the Caravel stays on its tile and the Swordsman becomes a valid target.
26. **Encampment.** Given A's city (best unlocked melee or anti-cavalry CS 45, Medieval Walls standing, 2 specialty districts, not the capital) with a flat Encampment at 100 HP holding a Pikeman, when B attacks that tile, then the target is the Encampment at strength 45 (35 + 6 + 4); given the Encampment at 0 HP and empty, when B's Knight enters it, then it and its buildings become pillaged and `DistrictCaptured` is emitted.
27. **Upkeep.** Given A owns a Warrior, 2 Archers and a Knight, when the gold step runs, then unit upkeep is 60 tenths; with `UNIT_UPKEEP_SCALE = 50`, 30.
28. **Visibility.** Given B's Archer at (0,0), A's Warrior at (2,0) and Woods at (1,0), when the Archer attacks (2,0), then it is allowed if (2,0) is visible to B and refused (`ERR_COMBAT_TARGET_NOT_VISIBLE`) otherwise.

## 10. Out of scope

- Corps, fleets, armies; air units, carriers, anti-air; nuclear weapons (decisions.md defaults, ruling B9).
- Support units (Battering Ram, Siege Tower, Medic, Military Engineer, Observation Balloon); Ranger, Slinger, Privateer, Submarine (rulings B9, B10; late-units-naval.md 3.4).
- Stealth, line-of-sight blocking of ranged attacks (ruling B9).
- Strategic stockpiles, accumulation, fuel, Aluminium, Uranium.
- Religious combat and religious units fighting (decisions.md).
- A wall repair project, two-step fortification, deletion refunds, automatic upgrades, a hard unit cap (upkeep and slots limit armies), first strikes, retreat chances, attrition, transport units.
- Unique units' rules (civilizations.md) and AI tactics (ai.md).

## 11. Derivation

- **Damage.** Civ VI's difference-based exponential keeps additive modifiers meaningful across six eras (combat.md 3.1); the committed table replaces `Math.exp` (ARCH-590). The ±10% roll (ruling B9) sits between Civ VI's ±20% and BBG's 0. Table 3.9 matches `_work/checks/combat_out.md` section 1.
- **Modifiers.** Civ VI values (combat.md 1.2) with BBG's single +4 fortification, made automatic to cut micromanagement; flanking from turn 1. Package F3 (`siege_grid5_out.md`) takes the Medieval AI army mix from 0% to 100% capture within 15 turns and the Industrial two-siege army from 0% to 100%, and lets three Artillery take a Modern city in 6 turns, while Ancient hills capitals still resist warrior rushes (62%, median turn 14). Bombard -17 is extended from land units to all units so siege stays anti-structure.
- **Cities.** combat.md 3.7. B from units unlocked answers "strength jumps"; districts toughen developed cities. The G term counts only melee and anti-cavalry garrisons (ruling B9's "garrisons should be melee or anti-cavalry"); Garrison's strike bonus keeps ranged garrisons useful. Encampments have no wall layer ("tedious" complaint). Urban Defenses replace the built tiers, so Steel never adds strength (otherwise the Modern rows of `siege_grid5_out.md` fall back to 0%). "Walls destroyed" on capture is read as wall HP 0 with buildings kept, as in Civ VI, regenerating without a project.
- **Winner survives.** The research does not settle simultaneous death; a 1-HP winner removes an empty-tile case and favours decisive attacks.
- **Healing.** Civ VI amounts; 10 in enemy land (combat.md 3.4: no medics); ships per late-units-naval.md 3.9; embarked units 0 (water is dangerous; the AI escorts poorly).
- **XP and promotions.** Civ VI's formula, cap, city values and barbarian rule; Civ V thresholds because 200 turns give fewer fights (combat.md 3.5). Trees from combat.md 3.5, with Garrison and Marauding redefined (units in cities cannot be attacked) and Thrust working both ways. `xpBonusPct` reproduces Civ VI's "units trained in this city".
- **Upgrades.** Civ VI's `10 + 2 x difference`, minimum 15, on A1 costs, jumping to the newest available type (combat.md 3.6, late-units-naval.md 3.6): about 17% of the purchase price, Civ VI's ratio; Vox Populi's rise was rejected by players.
- **Obsolescence.** Ruling B10 applied to any later type of the line, so no Warriors are trained beside available Musketmen.
- **Strategic slots.** Civ V counting (late-units-naval.md 3.7). Ruling B10's "4 per source when a civ averages fewer than 2 sources per type" is a whole-map test at game start; a per-civilization test would cut total slots when a civilization gains a source. With mapgen.md's 21/32/43 tiles, 3-civilization Small and 4-civilization Medium games get 4. The penalty falls on excess units only (highest IDs), proportional like GS but readable.
- **Movement and embarkation.** Civ VI rules (tech-arch.md 1.2, 3.6) with river +2 MP; stopping on a newly seen enemy is Civ behaviour; ships share City Centers with land units as in Civ V and VI. Embarkation, embarked defence 15/40/50/60 (a same-era melee ship deals 55 to 67 instead of 82 to 100) and strict convoys follow late-units-naval.md 3.8 and ruling B9; embarked attacks are open to every melee-capable class (the report says "melee class"; Civ VI lets cavalry and anti-cavalry attack from the water too), and City Centers also cover adjacent water so ports resist blockade-running.
- **Costs and pacing.** Ruling A1. The economy check found current-era units take 6 to 9 turns in the capital and a 22-unit domination army stays solvent with Civ VI per-unit upkeep; the military check's production model (`roster_out.md`) shows Knight, Bombard, Artillery and Tank at about 10 to 11 turns in a capital with an Encampment (section 12).

## 12. Tuning notes

- **Watch:** share of AI-only games with a city changing hands before turn 100 (target at least half, combat.md 3.10); median siege length per era for the ruling B11 template (8 turns or less); units lost per capture; Modern units per AI (about 25 or fewer); upkeep share of gold income (domination profile solvent at T150); share of gated units unsupplied; build turns of current-era units in the capital (ruling A17: 6 to 9).
- **Move first:** `UNIT_UPKEEP_SCALE` to 50 if AI treasuries go negative (ruling A6); slots per source if over 10% of gated units are unsupplied or gating never binds; `SIEGE_VS_STRIKE_BONUS` and `WALL_HP_*` if sieges miss 8 turns; `WALL_RATE_MELEE_ANCIENT` to 33 if Classical rushes take walled capitals too easily; `EMBARKED_DEFENCE_*` if over 30% of AI embarked units die to ships.
- **Then:** `HEAL_OTHER` if sieges stall from retreats; `XP_THRESHOLDS` if surviving units average under one promotion by T100; `UPGRADE_GOLD_SCALE` if upgrades take over 25% of a warring AI's gold.
- **Do not move:** unit CS, RS and movement (they encode Civ VI's tested gaps) or the roster (REG-300). If siege or heavy units exceed 10 build turns in a capital in simulation, report it against ruling A1 rather than changing costs here.
