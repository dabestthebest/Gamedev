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
- **UNIT-030** **Maximum movement** is the stored field `Unit.maxMoves` (Q4). It is set, and only set, at creation, at every movement reset (UNIT-250), on every embark or disembark (UNIT-330) or relocation that changes `embarked` (UNIT-200), and on an upgrade (UNIT-910), to `maxMoves = baseQ4 + sum of the Q4 amounts of the applicable moves.flat effects` (all values already in Q4, ARCH-210, ARCH-740):
  - not embarked: `baseQ4 = UnitDef.moves + 4 x Unit.movesBonus`, plus `4 x HEAVY_CHARIOT_FLAT_BONUS` (1 MP = 4 Q4) for a Heavy Chariot whose tile at that moment is land without Hills, Woods, Rainforest or Marsh; every applicable `moves.flat` effect counts;
  - embarked: `baseQ4` = UNIT-340's embarked movement (`EMBARKED_MOVES_BASE` 2 MP = 8 Q4, or 3 MP = 12 Q4 or 4 MP = 16 Q4 by ability); `Unit.movesBonus` is ignored, and only `moves.flat` effects that carry a `self.embarked` condition and the Great General aura (great-people.md GP-850, GP-860) count.

  `Unit.movesBonus` (whole MP, default 0; the field `Unit.movesBonus: number` that architecture.md carries for civilizations.md) is set by civilizations.md CIV-530 for ships trained in a Royal Navy Dockyard city, kept through upgrades and shown in the movement `Breakdown` as the part `BD_UNIT_TRAINED_BONUS` (CIV-530); CIV-530's `4 x (base + Unit.movesBonus + moves.flat)` is this formula written in MP (an English Dockyard Galley: `12 + 4 x 1 + 4 = 20` Q4, 5 MP). Effects, auras and the Heavy Chariot's tile are read only at those moments; promotions taken, a Great General moving away or the unit moving never change `maxMoves` until the next of them. UNIT-160, the selectors and the UI read the stored field.
- **UNIT-040** **Sight** is the Sight column plus `sight.flat` effects; embarked units have `EMBARKED_SIGHT` (2). map.md computes visibility and line of sight from it.

### 2.2 Availability, placement, upkeep, disbanding

- **UNIT-050** A unit type is **available** to a civilization when its tech is known (or it is `start`), REG-110 allows it, and it needs no strategic resource or the civilization has a free slot of it (UNIT-940).
- **UNIT-060** `canTrain(civ, type, city)` for a military type is true when the type is available, no later type of its upgrade line (table 3.4) is available (**obsolescence**, ruling B10), and, for a ship, the City Center is adjacent to Coast, Ocean or Lake or the city has a completed Harbor. `SetQueue` and `PurchaseItem` (cities.md) accept a military unit only then; the `Validation` reason names the failed condition. Civilian, religious and great-person units follow their owning documents (table 3.2).
- **UNIT-070** When a military unit completes in the production step, or is bought, only the resource condition is checked again. If it fails, the unit is not created and its production waits at full cost until a production step with a free slot; a purchase is refused. A queued unit whose type has become obsolete (UNIT-060, ruling B10) never completes as that type: at the start of the next production step cities.md CITY-670 replaces it with its **successor**, the last type after it in its line (table 3.4) that `canTrain` accepts in that city, moving its progress as CITY-670 says (never to more than the successor's cost minus 1), or removes it when no type qualifies; a purchase of an obsolete type is refused (UNIT-060).
- **UNIT-080** **Placement:** a new unit goes to the first tile below on which it may stand (UNIT-120 to UNIT-140, UNIT-180, UNIT-360). Land military: the city's completed Encampment if its HP is above 0, then the City Center. Ship: the city's Harbor, then the City Center's naval slot. Civilian: the City Center. Otherwise tiles at distance 1 to `UNIT_PLACE_RADIUS` (3) from the City Center, in ring order (ARCH-260) then ascending tile index, owned by the civilization or unowned. If none is free, produced units wait as in UNIT-070, purchases are refused (`ERR_UNITS_NO_SPACE`), and granted units (villages, great people, wonders) are searched to distance `GRANT_PLACE_RADIUS` (6), then lost. Traders need no slot and appear on the City Center (trade.md TRADE-120).
- **UNIT-090** **New units' movement:** units created in the production step or at turn start move on the next turn; units bought, granted or spawned during their owner's turn get `moves = maxMoves` at once; captured civilians and upgraded units have `moves = 0` for the rest of the turn. Units created by `createGame` (cause `start`: victory-flow.md VIC-110's starting units and difficulty extras, its table 3.3, and city-states.md CS-080's units) get `moves = maxMoves`, so they move on turn 1; the units reaction to their `UnitCreated` runs after `createGame` step 7 (architecture.md ARCH-490, ruling E15). New units have `fortifyTurns = 0`, no order, and `xpBonusPct` per UNIT-830.
- **UNIT-100** **Upkeep:** in the gold round step (cities.md) each major civilization pays `floor(sum of upkeep10 of its living units x UNIT_UPKEEP_SCALE / 100)` tenths, `upkeep10` being ten times the Upkeep column, then `cost.pct` effects of item class `unitUpkeep` (one percentage step, floored). City-state, Free City and barbarian units cost nothing, and so do units under an active levy (city-states.md CS-730). The `Breakdown` has one part per unit type. Deficit disbanding is cities.md's.
- **UNIT-110** **Disband** (`DisbandUnit`): removes an own unit not under an active levy (`ERR_CS_LEVIED_UNIT`, city-states.md CS-730) on its owner's turn, whatever its movement, with no refund; frees its slot; `UnitRemoved` (cause `disbanded`).

### 2.3 Stacking

- **UNIT-120** A land tile holds at most one land military unit and one civilian, religious or great-person unit, all of one civilization. A Trader never uses a stacking slot, never blocks a step and neither exerts nor suffers ZOC (trade.md TRADE-130); every stacking and blocking rule of this document ignores Traders.
- **UNIT-130** A water tile holds at most one ship, one embarked military unit and one embarked civilian, and at most two units in all, all of one civilization (a ship with one embarked unit is a **convoy**); Traders are not counted (UNIT-120). A Harbor tile is a water tile for movement and stacking. A City Center adjacent to water has an extra naval slot for one of its owner's ships (Civ V and Civ VI ports). `checkInvariants` (ARCH-310) enforces UNIT-120 and UNIT-130 and ignores Traders.
- **UNIT-140** **Pass-through:** a step onto a tile whose matching slot holds an own unit is legal only if the unit can make the next step of the path in the same command (enough movement, not locked on this tile, next step legal). A move cannot end there, so the unit stops before it; a command whose first step would end there is refused (`ERR_MOVEMENT_STACKING`).
- **UNIT-150** **Swap** (`SwapUnits`): two own units of one slot on adjacent tiles exchange tiles when each could legally enter the other's tile with its current movement, ignoring the other unit. Each pays its step cost; ZOC applies to each.

### 2.4 Movement

- **UNIT-160** A step's cost is paid before entering. It is allowed when `cost <= moves`, or when `moves == maxMoves > 0` (full movement, `maxMoves` being the stored field of UNIT-030), in which case `moves` becomes 0. A unit with `moves == 0` or `movementLocked` cannot step (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`, `ERR_MOVEMENT_LOCKED`).
- **UNIT-170** **Land step cost:** a step between two land tiles costs `stepCost(state, ctx, unit, from, to)` (tiles-improvements.md TILE-300 to TILE-370: terrain, features, river crossing, road tiers, `min(off-road, road)` and `moves.ignoreTerrain`). Embarking, disembarking and water steps: UNIT-330, UNIT-340, UNIT-380.
- **UNIT-180** **Impassable** to all units: Mountains, impassable natural wonders, Ice. To land units not embarked: water, except by embarking (UNIT-310). To ships: land, except own City Centers (UNIT-360). Barbarian camp tiles are closed to civilian, religious and great-person units (world.md WORLD-400, `ERR_WORLD_CAMP_CIVILIAN`). A barbarian unit may not enter (or pass through, UNIT-140) a camp tile whose `world.camps` entry has a `guard` that is not null (world.md WORLD-300); it may enter a guardless one, where world.md makes a land military unit the guard. A major's unit may not step or swap (UNIT-150) onto a `world.villages` tile while `villageOffers[civ]` of its civilization is not null (`ERR_WORLD_VILLAGE_PENDING`, world.md WORLD-510). A City Center or Encampment can be entered only by its owner's units, except by capture (UNIT-740) or occupation (UNIT-690). No unit enters a tile holding another civilization's units (Traders excepted, UNIT-120), except to capture lone enemy civilians (UNIT-760) or a 0-HP City Center (UNIT-740), whose units UNIT-750 removes. Refusals (order in UNIT-995): the terrain and domain closures and a guarded camp `ERR_MOVEMENT_IMPASSABLE`; another civilization's units, City Center or Encampment `ERR_MOVEMENT_OCCUPIED`.
- **UNIT-190** **Borders:** no unit of a major or city-state enters a tile owned by a major its civilization has not met (diplomacy.md DIP-040). Units of `faction.barbarian` and `faction.free_city` have no pairs (DIP-010); they are exempt and enter any major's tile as if at war (UNIT-460), subject to the barbarian border grace below. Otherwise a unit enters a tile owned by another major civilization only if they are at war, the owner grants its civilization open borders or they are allied (diplomacy.md), or it is a religious unit (religion.md REL-640). City-state tiles are open. **Barbarian border grace** (world.md WORLD-320): while `meta.turn < rules.difficulties[meta.setup.difficulty].barbarianBorderTurn` (victory-flow.md table 3.4: Chieftain 20, others 0), a barbarian unit whose `world.homes` entry is not a city (a camp entry, or none: raiders, guards and homeless units; rebels are exempt) may not enter a tile owned by the human major (`isHuman = true`; nobody in a spectator game, VIC-105); UNIT-390 applies the same grace to its attacks. Every closure of this rule, the grace included, is refused with `ERR_MOVEMENT_BORDERS`. Traders move only by trade.md (TRADE-140).
- **UNIT-200** **Expulsion:** a unit other than a Trader on a tile it may no longer occupy under UNIT-180 or UNIT-190 (borders or alliance ended, peace signed, tile changed owner) is moved by movement's exported `relocateIllegalUnits(state, ctx, civs)`, at the end of the causing command or round step, to the nearest tile by hex distance where it may stand (ties: lowest index), emitting `UnitMoved` (cause `expelled`). If the new tile changes `embarked`, `maxMoves` is recomputed (UNIT-030) and `moves = min(moves, maxMoves)`. diplomacy.md and cities.md call it. Traders are re-validated by trade.md (TRADE-350).
- **UNIT-210** **`MoveUnit`** walks the path step by step, each step obeying UNIT-120 to UNIT-190, UNIT-290 and UNIT-310 to UNIT-380. It stops when movement runs out, when the next step is illegal, after a step that sets `movementLocked`, after an embark or disembark that costs all movement, after a step onto a tribal village tile (world.md WORLD-510), at a barbarian sack (UNIT-740; no `goto` is left), and after a step that makes a previously unseen enemy military unit visible to the mover's civilization. The unwalked remainder becomes a `goto` order to the path's last tile. A command whose first step is illegal is refused (reason per UNIT-995). `MoveUnit` and `SwapUnits` naming a Trader are refused (`ERR_UNITS_TRADER_NO_MOVE`, trade.md TRADE-140).
- **UNIT-220** **Entering a tile** subtracts the cost, sets `movedTurn` to the current turn and `fortifyTurns = 0`, applies ZOC (UNIT-290) and captures lone enemy civilians (UNIT-760); then other systems react (villages and camps: world.md; trader plunder: trade.md TRADE-710).
- **UNIT-230** **Selectors.** `reachable(unit)` gives every tile the unit can end on this turn with its remaining Q4, under all movement rules (a tile whose matching slot holds an own unit is passable but never an end tile, UNIT-140). `findPath(unit, target)` returns the path and per-step turn numbers (1 = this turn) from an A* search over states `(tile, embarked)`:
  - **Steps** apply UNIT-160 to UNIT-380 as the civilization knows the map: a step's cost is UNIT-170, UNIT-330 or UNIT-380; full movement (UNIT-160) applies; a port embark or disembark leaves what UNIT-330 leaves; a non-port embark or disembark, and entering a tile covered (UNIT-280) by a visible ZOC source of a civilization at war with it, unless the unit is exempt (UNIT-300), set that turn's remaining movement to 0. Camp tiles are impassable to non-military units, guarded camp tiles to barbarian units, and village tiles to a major's units while its civilization has a pending village offer (UNIT-180); tiles closed by the barbarian border grace (UNIT-190) are impassable to the units it binds; visible units of other civilizations (except Traders, and except lone enemy civilians for a military mover), remembered foreign City Centers and Encampments, and tiles closed by UNIT-190 as far as the civilization knows the owner, block. Unexplored tiles cost 1 MP and are assumed passable land (Coast for ships).
  - **Turns:** when the next step is not allowed with the remaining movement, the turn rolls over: the next turn starts with the maximum of the current state (the stored `maxMoves` for the unit's present state; for the other state, UNIT-030 evaluated now with the unit's present effects and tile). A turn may not end on a tile whose matching slot holds an own unit (other than the unit), so neither a rollover from it nor a step onto it that leaves 0 movement is allowed; the target must be a tile the unit may end on.
  - **Order:** cost `g = turns x 1000 + used`, where `turns` counts rollovers and `used` is the Q4 spent in the current turn (a turn ended by ZOC or a non-port embark counts as fully used); heuristic `h = hex distance to the target x the cheapest step` (4 Q4, or the civilization's road tier cost if lower). The open set pops the lowest `(g + h, h, TileIndex)`, `embarked = false` first; neighbours are generated in direction order 0 to 5 (ARCH-260); a state's `g` and parent change only on a strictly lower `g`. The search ends when the target is popped, or returns null when the open set empties. Equal inputs therefore give the same path in every run (replays, ARCH-510).
- **UNIT-240** **`goto` orders** keep the stored path while its next step is legal, otherwise call `findPath` again; with no path, the order is cleared and `UnitOrderChanged` (`none`) is emitted. The controller dispatches them (ARCH-510).
- **UNIT-250** **Movement reset** (`units` round step, UNIT-990): `maxMoves` is recomputed (UNIT-030), then `moves = maxMoves`, `attacksThisTurn = 0`, `movementLocked = false`.

### 2.5 Zone of control

- **UNIT-270** **ZOC sources**, acting only on units of civilizations at war with the source's owner: non-embarked land military units of a ZOC-exerting class (table 3.3) or with `exertZoc`; ships; every City Center; Encampments with HP above 0, not pillaged.
- **UNIT-280** **Covered tiles:** land units cover adjacent land tiles; ships adjacent water tiles; City Centers all adjacent tiles; Encampments adjacent land tiles. No land tile is covered across a river edge. Hidden sources still cover.
- **UNIT-290** **Effect:** a unit entering a covered tile gets `movementLocked = true` if military (remaining movement stays usable for attacks, pillage and orders, not for steps) or `moves = 0` if civilian. A unit starting its turn on a covered tile may leave; entering another covered tile locks it again.
- **UNIT-300** **Exempt:** units with `ignoreZoc` (light and heavy cavalry) and Traders. ZOC never prevents the advance after a melee kill (UNIT-580, which lists the cases where the attacker stays); the advance locks as in UNIT-290.

### 2.6 Embarkation and naval movement

- **UNIT-310** **Embarking:** Builders may embark once the civilization knows `abl.embark_civilian` (`tech.sailing`); every land unit except Traders once it knows `abl.embark_land` (`tech.shipbuilding`). A land unit embarks by stepping onto water and disembarks by stepping onto land; `Unit.embarked` records it. Traders move only by trade.md (TRADE-140), which sets their `embarked` flag.
- **UNIT-320** **Ocean:** ships and embarked units enter Coast and Lake; they enter Ocean only once their civilization knows `abl.ocean` (`tech.navigation`). This includes Galleys and Quadriremes. Barbarian ships (barbarians know no techs and never embark, world.md WORLD-010, WORLD-300) enter Ocean while the tech system's `isHalfKnown(state, tech.navigation)` is true (world.md WORLD-030); otherwise `ERR_MOVEMENT_OCEAN`.
- **UNIT-330** **Embark or disembark cost:** all remaining movement, allowed whenever `moves > 0`; afterwards `maxMoves` is recomputed for the new state (UNIT-030) and `moves = 0`. **Port exception:** if the step's land tile is an own City Center or its water tile an own Harbor, the step costs `EMBARK_PORT_COST` (1 MP = 4 Q4), or all remaining movement if less, and movement continues: `maxMoves` is recomputed for the new state and `moves = min(moves - cost, maxMoves)`. Example: a Cavalry unit with 20 Q4 embarking at its own City Center without Navigation keeps `min(16, 8) = 8` Q4.
- **UNIT-340** **Embarked movement:** `EMBARKED_MOVES_BASE` (2 MP); 3 MP with `abl.embark_move_3` (`tech.navigation`); 4 MP with `abl.embark_move_4` (`tech.steam_power`); plus only the `moves.flat` effects that UNIT-030 admits while embarked (England's `self.embarked` effect, civilizations.md CIV-500; Leif Erikson, great-people.md; the Great General aura). Water steps cost `MOVE_COST_WATER` (1 MP, tiles-improvements.md TILE-310).
- **UNIT-350** **Embarked units** defend with their owner's era value (table 3.8) instead of CS (city-states, Free Cities and barbarians, which have no civ era, use the world era: eras-ages.md ERA-040, ERA-050); get no terrain, fortification or support; do not heal or exert ZOC; cannot fortify, pillage, upgrade or make ranged attacks. Melee-capable ones may attack an adjacent land tile with the amphibious penalty (UNIT-400, UNIT-480).
- **UNIT-360** **Ships** enter their owner's City Center when it is adjacent to water and leave it onto any adjacent water tile (a City Center joins water bodies). There they occupy the naval slot and cannot be attacked (UNIT-440). Ships enter no other land.
- **UNIT-370** **Convoy:** attacks on a tile with a ship and an embarked unit target the ship; the embarked unit is a target only with no ship of its civilization on the tile. A melee attacker that destroys the ship advances only if the remaining unit is a civilian, which it captures or destroys (UNIT-760).
- **UNIT-380** Ships pay `MOVE_COST_WATER` (1 MP) per water tile and 1 MP to enter an own City Center (or, by UNIT-740, an enemy one being captured); rivers do not affect them.

### 2.7 Attacks

- **UNIT-390** **Every attack** requires the owner's turn, a military attacker with `moves > 0` and `attacksThisTurn` below its limit (`ATTACKS_PER_TURN`, 1; `ATTACKS_WITH_EXTRA`, 2, with `extraAttack`; otherwise `ERR_COMBAT_NO_ATTACKS`), and a target owned by a civilization at war with the attacker's (UNIT-460, `ERR_COMBAT_NOT_AT_WAR`). Civilian, religious and great-person units are never targets. **Barbarian border grace** (world.md WORLD-320): while `meta.turn < rules.difficulties[meta.setup.difficulty].barbarianBorderTurn`, an attack by a barbarian unit whose `world.homes` entry is not a city (UNIT-190) on a unit, city or Encampment of the human major standing on a tile the human owns is refused (`ERR_COMBAT_BORDER_GRACE`). An attack sets `attackedTurn`, `fortifyTurns = 0` and `attacksThisTurn += 1`.
- **UNIT-400** **Melee targets** (adjacent tile):

| Attacker | Targets |
|---|---|
| Melee-capable land unit on land | land tile with an enemy military unit, an enemy City Center, or an enemy Encampment with HP above 0 |
| Embarked melee-capable unit | the same, with the amphibious penalty |
| Naval melee | water tile with an enemy ship or embarked unit; land tile with an enemy land military unit, an enemy City Center, or an enemy Encampment with HP above 0 |
| Ranged, siege, naval ranged, civilians | none |

A `MeleeAttack` on an enemy City Center at 0 HP is a capture without combat, costed as a move (UNIT-740), if the attacker may capture, or a sack without combat if the attacker is a barbarian unit that meets UNIT-740's capture condition, otherwise refused (`ERR_MOVEMENT_CANNOT_CAPTURE`; a city-state's unit `ERR_CS_UNIT_FORBIDDEN`, UNIT-995).

- **UNIT-410** **Ranged targets:** a non-embarked ranged, siege or naval ranged unit may attack a tile within `range + range.flat` (hex distance), **visible to its civilization** (line of sight never blocks, ruling B9; otherwise `ERR_COMBAT_TARGET_NOT_VISIBLE`), holding an enemy military unit, an enemy City Center with HP above 0, or an enemy Encampment with HP above 0. Ranged classes use RS; siege makes bombard attacks with bombard strength.
- **UNIT-420** **Attack cost:** `moves = 0`, except with `moveAfterAttack` (light cavalry; Guerrilla, Elite Guard, Breakthrough): `ATTACK_COST_MOVE_AFTER` (1 MP, or all if less), and the unit may act on.
- **UNIT-430** A siege unit cannot attack in a turn in which it moved (`movedTurn` = current turn) unless it has `attackAfterMove` (Expert Crew) (`ERR_COMBAT_SIEGE_MOVED`).
- **UNIT-440** Units in a City Center, or in an Encampment with HP above 0, cannot be targeted; attacks on the tile target the city or Encampment. They may attack out.
- **UNIT-450** On a land tile with a military unit and a civilian, the military unit is the target; the civilian is affected only by capture (UNIT-760).
- **UNIT-460** War status is diplomacy.md's. `faction.barbarian` and `faction.free_city` are at war with every other owner. Attacks on others are refused (`ERR_COMBAT_NOT_AT_WAR`).

### 2.8 Strength and damage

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

- **UNIT-570** **Melee:** compute both strengths, draw the damage to the defender, then the retaliation (`d = S_defender - S_attacker`), apply both at once. A combatant at 0 HP is defeated. If the defender is defeated the attacker keeps at least 1 HP; if only the attacker reaches 0 it is destroyed. Against standing walls UNIT-660 applies to the damage to the city.
- **UNIT-580** **Advance:** when a melee attack destroys the defending unit and no enemy military unit remains there, a land attacker (embarked or not) moves in at no cost, capturing civilians (UNIT-760); a naval melee attacker advances only onto water. The attacker stays where it is instead when the tile is a `world.villages` tile and its civilization's `villageOffers` entry is not null, or when it is a barbarian unit bound by the border grace and the tile is owned by the human (UNIT-180, UNIT-190). The advance goes through movement's export `moveUnitTo(state, ctx, unit, tile, 0, 'advance')` (ARCH Table 3.1b), which sets `movedTurn` and emits `UnitMoved` (cause `advance`, `path` the one tile). An embarked attacker advancing onto land disembarks (`maxMoves` recomputed, UNIT-030, then `moves = min(moves, maxMoves)`). City and Encampment captures: UNIT-740, UNIT-690.
- **UNIT-590** **Ranged, bombard and strikes:** one damage draw, no retaliation, the attacker stays.
- **UNIT-600** **Events:** each attack emits one `CombatResolved` (ARCH 3.10: `kind` `melee`, `ranged`, `bombard`, `cityStrike` or `encampmentStrike`; both `Combatant`s; rolls in draw order; `wallsDamage`, the wall HP lost, 0 when no walls stand); each destroyed unit emits `UnitRemoved` (cause `killed`, `by` the other side's owner). A MeleeAttack capture (UNIT-740) is not an attack and emits no `CombatResolved`.
- **UNIT-610** **Kill counters** (ARCH-330, read by TECH-430): when a unit is destroyed in melee, ranged or bombard combat by another unit (as attacker, or as defender through retaliation), the killer's owner adds 1 to `combat.kills_total`, and to each other key of table 3.11 whose condition holds. Strikes, city retaliation, captured civilians and other removals add nothing.
- **UNIT-620** XP is applied after damage (UNIT-810 to UNIT-830); destroyed units gain none.

### 2.10 Cities and Encampments

- **UNIT-630** **City strength:** every city has `CITY_MAX_HP` (200) HP and defends with

  `cityCS = max(B - CITY_UNIT_OFFSET, G) + wallBonus + DISTRICT_CS x n + (hills ? HILLS_CITY_CS : 0) + (capital ? CAPITAL_CS : 0) + effects - woundPenalty(hp, 200)`

  B: UNIT-640. G: base CS of the land military unit in the City Center if it is melee or anti-cavalry class, else 0. `wallBonus`: UNIT-650. n: completed specialty districts of the city (all types except City Center and Aqueduct; uniques count), whether pillaged or inactive (districts-buildings-wonders.md DIST-680); sites do not count. `hills`: City Center on Hills. `capital`: holds the Palace. `effects`: the city's `combat.strength` effects (UNIT-530). Offset 10, district 2, hills 3, capital 3.
- **UNIT-640** **B** is the highest CS among melee and anti-cavalry types the owner has unlocked by tech (REG-110 applied, resources ignored, obsolete types included): 20 at the start (Aztecs 28). City-states and Free Cities, which research nothing, use B = the base CS of the tech system's `bestUnitKnownByHalf(state, melee)` (technology.md TECH-910: melee and anti-cavalry types whose tech `isHalfKnown`, TECH-900, plus `start` types, uniques excluded, never null; ruling B6's barbarian rule, city-states.md CS-020), the same call as loyalty.md LOY-520's Free City defender.
- **UNIT-650** **Walls:** tier = highest of `bld.ancient_walls` (1), `bld.medieval_walls` (2), `bld.renaissance_walls` (3) in the City Center. Maximum wall HP 0/75/150/225 by tier; 300 for every city whose owner knows `tech.steel` (`abl.urban_defenses`). A city-state or Free City owner knows Steel while the tech system's `isHalfKnown(state, tech.steel)` is true (TECH-900; city-states.md CS-020), recomputed when read. `wallBonus = WALL_CS_PER_TIER (3) x tier` while walls stand and the owner does not know Steel, otherwise 0. **Standing walls:** `wallHp > 0` while the city's HP is above 0; a city at 0 HP has no standing walls whatever its `wallHp` (no wall layer, wall bonus or strike until its HP is above 0 again).
- **UNIT-660** **Wall layer:** while walls stand, an attack on the city computes damage against `cityCS`; the city's HP is unchanged and the walls lose `max(1, roundHalfUp(damage x rate, 100))`, floored at 0, `rate` from table 3.7 (Urban Defenses use the later column). Excess is lost. Melee attackers take full retaliation. In `CombatResolved` the city `Combatant` then has `damage` 0 and `hpAfter = hpBefore`, and `wallsDamage` holds the wall HP actually lost. Walls reaching 0 emit `WallsDestroyed`. Any damage to walls or HP sets `lastDamagedTurn`.
- **UNIT-670** **City strike** (`CityStrike`): on its owner's turn, once per turn (`strikeTurn`; a second strike `ERR_COMBAT_STRIKE_USED`), a city with standing walls (otherwise `ERR_COMBAT_CANNOT_STRIKE`) attacks a tile within `CITY_STRIKE_RANGE` (2), visible to its owner, holding an enemy military unit (ships and embarked units included, never cities or Encampments). Strength: `max(CITY_STRIKE_MIN_RS (15), R)`, where R is the best RS among ranged-class types the owner has unlocked or, for city-states and Free Cities, the RS of the tech system's `bestUnitKnownByHalf(state, ranged)` (technology.md TECH-910; `CITY_STRIKE_MIN_RS` alone while it is null), `+ GARRISON_STRIKE_BONUS` (5) if the land military unit on the striking tile has `strikeSupport`, plus applicable `combat.strength` effects. Resolution: UNIT-590.
- **UNIT-680** **Encampment:** a completed Encampment has `ENCAMPMENT_MAX_HP` (100) HP (`District.hp`, written only by the combat system). The combat system's reactions set `hp = ENCAMPMENT_MAX_HP` on `DistrictCompleted` for an Encampment and on `DistrictRepaired` with `building` null for an Encampment (the restoration DIST-670 names); an Encampment site, like every other district, has `hp` 0. Its CS is UNIT-630's formula with `B - CITY_UNIT_OFFSET` in place of `max(B - CITY_UNIT_OFFSET, G)`, hills read on its tile and the wound penalty from its HP; it has no wall layer. While its HP is above 0 and it is not pillaged it exerts ZOC, cannot be entered by enemies, shields units on it (UNIT-440) and may strike (`EncampmentStrike`) as UNIT-670, once per turn (`District.strikeTurn`), only while its city's walls stand.
- **UNIT-690** **Encampment at 0 HP:** no strike, no ZOC, units on it are targetable. An enemy melee-capable land unit may enter it (move or advance) when no military unit of its owner is on it: the Encampment and its buildings become pillaged, civilians there are captured (UNIT-760), `DistrictCaptured {tile, by}` is emitted. It stays the city's; its repair (districts-buildings-wonders.md DIST-670) restores 100 HP through UNIT-680's reaction.
- **UNIT-700** **Besieged:** a city or Encampment whose every adjacent non-impassable tile (water included) is occupied by a military unit at war with its owner or covered (UNIT-280) by such a civilization's ZOC-exerting land unit or ship. Enemy City Centers and Encampments do not count. A coastal city is therefore besieged only with its water neighbours covered.
- **UNIT-710** **Healing** (round step `cityDefense`): a city not besieged gains `CITY_HEAL` (20) HP up to 200; a completed, unpillaged Encampment not besieged gains `ENCAMPMENT_HEAL` (20) up to 100.
- **UNIT-720** **Wall regeneration** (same step, after healing): a city with maximum wall HP above 0 and `wallHp` below it, not besieged, with `lastDamagedTurn` null or at most current turn - `WALL_REGEN_DELAY` (3), gains `floor(maximum / WALL_REGEN_DIVISOR)` (one third), up to the maximum. There is no wall repair project.
- **UNIT-730** **Wall HP changes:** a completed or bought walls building adds its 75 HP up to the new maximum (also at 0 HP; such walls stand only once HP is above 0, UNIT-650); a major civilization learning Steel adds `300 - previous maximum` to each of its cities (reaction to its `TechResearched`); a city-state or Free City city gains `300 - previous maximum` when `isHalfKnown(state, tech.steel)` (TECH-900) first becomes true, checked in the reaction to each `TechResearched` of `tech.steel` (value before the event against value after). When the elimination of a major changes that value, the maximum follows (recomputed when read) and the reaction to `CivEliminated` sets `wallHp = min(wallHp, maximum)`, with no HP added. On an ownership change the maximum is recomputed for the new owner and `wallHp` becomes 0 on capture, `min(wallHp, maximum)` otherwise.
- **UNIT-735** **Exports for other systems** (ARCH Table 3.1b, combat row; ruling E21). `City.hp` and `City.wallHp` are combat fields (ARCH 3.6, ARCH-450): after the city record is created (cities.md table 3.1: `hp` 200, `wallHp` 0), other systems change them only through these exports:
  - `setCityHp(state, ctx, city, hp)`: sets `City.hp` to `hp`, an integer from 0 to `CITY_MAX_HP`; changes no other field (`wallHp`, `strikeTurn` and `lastDamagedTurn` stay as they are) and emits no event. Callers: world.md WORLD-330 (3) (the sack, 100 HP) and the debug op `setCityHp` (ARCH 3.9).
  - `initCityDefense(state, ctx, city, wallHp)`: sets `hp = CITY_MAX_HP` and `wallHp` to `min(wallHp, the city's UNIT-650 maximum)`; changes no other field and emits no event. Callers: city-states.md CS-080 item 3 (a city-state city at game start, `wallHp` 75 after its Ancient Walls are appended in item 2) and the debug op `setCityHp`, which calls it and then `setCityHp`.

### 2.11 Capture

- **UNIT-740** **City capture:** a city at 0 HP, whatever its `wallHp`, is captured by a unit of a civilization at war with its owner that enters its City Center: a melee-capable land unit (embarked or not) or an adjacent naval melee unit, by `MoveUnit` (normal step cost), by `MeleeAttack` on the 0-HP city, or by the advance after the melee attack that zeroed it (free). A `MeleeAttack` capture costs exactly what a `MoveUnit` step onto the City Center would (UNIT-160 to UNIT-380, full-movement rule included; an embarked unit pays the disembark cost), is refused whenever that step would be (a `movementLocked` unit included), and is not an attack: no `attacksThisTurn`, `attackedTurn` or attack XP, only the capture XP of UNIT-750; it emits `UnitMoved` (cause `order`), through movement's export `moveUnitTo` with the `MoveUnit` step cost (ARCH Table 3.1b; UNIT-750's move-in). A `MoveUnit` capture moves in by its own step, and the advance capture through `moveUnitTo` with cost 0 and cause `advance` (UNIT-580). Ranged, siege and naval ranged attacks can zero a city but never capture; any other unit trying to enter is refused (`ERR_MOVEMENT_CANNOT_CAPTURE`). **Sack:** when the unit that would capture belongs to `faction.barbarian` (by `MoveUnit`, by `MeleeAttack` on the 0-HP city, or by the advance after the melee attack that zeroed it), the command is not refused (every condition above still applies, the step's legality included, so the border grace of UNIT-190 also binds it): the unit does not move and pays no step cost, `MoveUnit` stops there, UNIT-750 does not run, no capture XP is given (barbarians gain none, UNIT-960), a `MeleeAttack` sack is not an attack (no `CombatResolved`, `attacksThisTurn` or `attackedTurn`), and `SackTriggered {city, unit}` is emitted (world.md WORLD-330; event owned by combat, emitted by the handler of the command: movement for `MoveUnit`, combat for `MeleeAttack` and the advance). world.md's reaction then applies the sack and removes the unit. City-state units never capture (city-states.md CS-150, `ERR_CS_UNIT_FORBIDDEN`); a Free City captor keeps the city with no dialog (cities.md CITY-850).
- **UNIT-750** **Capture execution**, in order: military units in the City Center are removed (`UnitRemoved`, `cityLost`); civilians there are captured (UNIT-760); the captor moves in; HP becomes `CITY_CAPTURE_HP` (100), `wallHp` 0, `lastDamagedTurn` the current turn, `strikeTurn` null; then the engine's `transferCity(city, captor, how)` runs, with `how = 'returned'` when `city.founder` is the captor's civilization, else `'captured'` (cities.md CITY-820), and cities.md applies population loss, the keep/raze/liberate choice and the rest (`_check-completeness.md` G2). Wall buildings stay. The captor gains `XP_CITY_ZERO` unless the same attack already gave it.
- **UNIT-760** **Civilian capture:** a military unit (land, embarked or ship) entering a tile whose only units are enemy civilians takes them: Settlers and Builders become the captor's (engine `transferUnit`, `UnitCaptured`; Builders keep charges; `moves = 0`, order cleared); Missionaries and great-person units are removed (cause `killed`). Traders are never captured: a hostile military unit entering a Trader's tile plunders it (trade.md TRADE-710 to TRADE-730), and a Trader does not stop the capture of other civilians on that tile. Barbarian captors remove every civilian. Capturing does not end the captor's movement.
- **UNIT-770** Civilians whose military defender dies stay until an enemy unit enters (the advance of UNIT-580 counts).

### 2.12 Healing

- **UNIT-780** In the `units` round step every unit below 100 HP whose `movedTurn`, `attackedTurn` and `pillagedTurn` all differ from the current turn heals by UNIT-790 for its tile, up to 100, and emits `UnitHealed {unit, amount}` with the HP actually gained (none when 0). Embarked units do not heal; barbarians follow world.md (WORLD-310), with the same event.
- **UNIT-790** **Amounts** (plus applicable `heal.flat`):

| Unit and tile | HP per turn |
|---|---|
| Land unit in an own City Center or Encampment | `HEAL_OWN_DISTRICT` 20 |
| Land unit elsewhere in own or allied territory | `HEAL_FRIENDLY` 15 |
| Land unit anywhere else | `HEAL_OTHER` 10 |
| Ship in an own City Center or Harbor | `HEAL_SHIP_PORT` 30 |
| Ship elsewhere in own territory | `HEAL_SHIP_OWN` 20 |
| Ship anywhere else | 0 (`HEAL_SHIP_AUXILIARY` 10 with `healAnywhere`) |

- **UNIT-800** **Other healing:** promotion +`PROMOTION_HEAL` (50) at once (UNIT-850). Pillaging any improvement, district or building heals the pillaging land unit `PILLAGE_HEAL` (25), except pillaging `dist.entertainment_complex` or one of its buildings, which heals `PILLAGE_HEAL_ENTERTAINMENT` (50; districts-buildings-wonders.md's constant, DIST-650); coastal raids heal nothing. All healing stops at 100 HP. The units system exports `healUnit(state, ctx, unit, amount): number` (ARCH Table 3.1b), which adds up to `amount` HP up to 100 and returns the HP gained; the `Pillage` handler (districts system) calls it and records the result in `Pillaged.healed`. Unsupplied units heal only in an own City Center or Encampment (ships: City Center or Harbor).

### 2.13 Experience and promotions

- **UNIT-810** **XP from a unit-against-unit combat:** each survivor gains `min(XP_PER_COMBAT_MAX, ratio + kindBonus + attackerBonus)`, with `ratio = roundHalfUp(opponentBase x (opponent destroyed ? XP_KILL_MULT : 1), ownBase)` using each side's step-1 base strength, `kindBonus` `XP_MELEE_BONUS` (2) in melee or `XP_RANGED_BONUS` (1) otherwise, and `attackerBonus` `XP_ATTACKER_BONUS` (1) for the attacker. A Warrior destroying a Warrior gains 5; attacking without destroying, 4; an Archer shooting a Warrior, 3; a Warrior surviving a Warrior's attack, 3.
- **UNIT-820** **Other XP:** attacking a city or Encampment `XP_ATTACK_CITY` (3), or `XP_CITY_ZERO` (10) if the attack zeroed it; capturing a city `XP_CITY_ZERO` (UNIT-750); surviving a strike `XP_DEFEND_CITY` (2); a recon unit entering a tribal village `XP_RECON_VILLAGE` (5), or named as discoverer by world.md's `NaturalWonderDiscovered` `XP_RECON_WONDER` (10). Against barbarians, a unit that has at least `XP_LEVEL_2` XP before the gain (`XP_LEVEL_2` means `XP_THRESHOLDS[0]`, 10; it is not a separate constant) gains at most `XP_BARBARIAN_AFTER_LEVEL_2` (1) per combat, after the multiplier (UNIT-830).
- **UNIT-830** **Multiplier:** `gained = floor(base x (100 + xpBonusPct + applicable xp.pct) / 100)`, then `gained = min(XP_BARBARIAN_AFTER_LEVEL_2, gained)` when UNIT-820's barbarian cap applies; XP becomes `min(XP_MAX, xp + gained)` (`XP_MAX` 100). `Unit.xpBonusPct` is fixed when the unit is trained or bought: the sum of the city's `xp.pct` effects (scope `thisCity`) whose unit filters (table 3.14) match the new unit (Barracks +25 and Armory +25 for land, Lighthouse +25 for ships; districts-buildings-wonders.md), else 0; the "applicable `xp.pct`" are the unit's other `xp.pct` effects whose filters and conditions hold. All XP goes through the units system's exported `gainXp(state, ctx, unit, base, opponent, context)`, where `context = {role: 'attack' | 'defend' | null, attackKind: 'melee' | 'ranged' | 'bombard' | 'strike' | null}` is the combat the XP comes from (default `{role: null, attackKind: null}` for villages, wonders, captures and other grants); the conditions `combat.role` and `combat.attackKind` read it and are false when it is null (so city-states.md's Kabul `xp.pct` with `combat.role {is: attack}` doubles only XP from attacks). `gainXp` returns without change for a unit owned by a city-state (city-states.md CS-150) or by `faction.barbarian` (UNIT-960).
- **UNIT-840** **Levels:** 1 plus the number of `XP_THRESHOLDS` (10, 30, 60, 100) reached; XP is never spent. **Pending promotions** = level - 1 - promotions taken (at most `MAX_PROMOTIONS`, 4). When `gainXp` raises the level, `PromotionAvailable {unit}` is emitted at once (a reaction).
- **UNIT-850** **`Promote`:** an own military unit with a pending promotion and `moves > 0` takes a promotion of its class (table 3.5) it lacks whose `requires` is empty or contains one it has. The promotion is appended; `hp = min(100, hp + PROMOTION_HEAL)`; `moves = 0`; the order is cleared; `UnitPromoted` is emitted. Movement effects reach `maxMoves` at the next reset (UNIT-030); sight and range effects apply from the next reset. Refusals: no pending promotion `ERR_UNITS_NO_PROMOTION`; `moves` 0 `ERR_UNITS_NO_MOVES`; a promotion of another class, one it has, or one whose `requires` it lacks `ERR_UNITS_PROMOTION_INVALID`.
- **UNIT-860** **Granted levels:** exported `grantPromotionLevel(state, ctx, unit)` raises XP to the next threshold above it (none at 100) and emits `PromotionAvailable`; used by Terracotta Army (districts-buildings-wonders.md), great generals and admirals (great-people.md GP-780, through UNIT-865) and the Emperor AI start (victory-flow.md). The units system also exports `setUnitXp(state, ctx, unit, xp)` for the debug op `setXp` only (ruling E10; ARCH Table 3.1b): it sets `xp = clamp(xp, 0, XP_MAX)` and emits `PromotionAvailable` when the level rises (UNIT-840).
- **UNIT-865** **Great-person range grants:** the units system's reaction to an `EffectGranted` whose effect is a `promote` or `heal` grant (great-people.md table 3.6, GP-780) reads `target = {kind: 'tile', tile, civ}` (GP-720) and applies the grant to each living military unit (UNIT-020) of `target.civ` of the grant's domain (land: every military unit that is not a ship, embarked included; naval: ships) whose distance to `target.tile` is at most `GP_EFFECT_RANGE` (2; `target.tile` itself included), in ascending `UnitId`: `promote` calls `grantPromotionLevel` (UNIT-860) `levels` times on it; `heal` sets its HP to 100, whatever its tile, supply or movement this turn (UNIT-780 and UNIT-800's limits do not apply), and emits `UnitHealed {unit, amount}` with the HP actually gained (none when 0, as UNIT-780), so the HP bar follows (art-audio.md ART-745). No other field changes (`moves` and order included).
- **UNIT-870** Upgrades keep XP and promotions (lines keep their class). Civilians have no XP or promotions. Uniques use their class's tree.

### 2.14 Upgrades

- **UNIT-880** **Target:** the last type after the unit in its line (table 3.4) that the owner has unlocked, that REG-110 allows, and that needs no resource, the same resource as the unit, or has a free slot. None: no upgrade. The unit jumps straight there.
- **UNIT-890** **`UpgradeUnit` conditions:** own military unit of a major civilization, not under a levy (CS-730, `ERR_CS_LEVIED_UNIT`), on a tile its civilization owns (land units: a land tile; ships: any owned water tile, which includes its own Harbor, or its own City Center; otherwise `ERR_UNITS_UPGRADE_TILE`), not embarked (also `ERR_UNITS_UPGRADE_TILE`), `moves > 0` (`ERR_UNITS_NO_MOVES`), not unsupplied (`ERR_UNITS_UNSUPPLIED`), with a target (a civilian, a non-major's unit or a unit without one: `ERR_UNITS_NO_UPGRADE`), and treasury at least the cost (`ERR_UNITS_NOT_ENOUGH_GOLD`, params: cost).
- **UNIT-900** **Cost**, computed in whole gold: `max(UPGRADE_MIN_GOLD, floor5(pctOf(UPGRADE_BASE_GOLD + UPGRADE_DIFF_MULT x (c(target) - c(current)), UPGRADE_GOLD_SCALE + p)))`, where `c(type) = UnitDef.cost / 10` (production costs of table 3.1, uniques their own; all are multiples of 5, so the division is exact), `p` the sum of `cost.pct` effects of item class `upgrade`, and `floor5` rounds down to a multiple of 5. Initially `max(15, floor5(10 + 2 x difference))`. The treasury is charged `10 x cost` tenths and `UnitUpgraded.gold` carries those tenths. Shown as a `Breakdown` in whole gold.
- **UNIT-910** **Effects**, applied by the units system's exported `applyUpgrade(state, ctx, unit, to, gold)` (ARCH Table 3.1b; `to` a `UnitTypeId`, `gold` in tenths), which checks nothing: `UpgradeUnit` calls it after UNIT-890 with UNIT-880's target and `10 x` UNIT-900's cost, and city-states.md CS-140's free upgrades call it with `gold` 0. In order: the treasury is charged `gold` through the engine helper `addGold` (not called when `gold` is 0); type becomes `to`; `charges = initialCharges(state, ctx, owner, to, 0)` (tiles-improvements.md TILE-610: `LEGION_CHARGES` for `unit.legion`, 0 for every other military type), so a Warrior upgraded to a Legion gets its charge and a Legion upgraded to a Man-at-Arms loses any left (civilizations.md CIV-730); the unit keeps its `UnitId`, HP, XP, promotions and `movesBonus`; `maxMoves` is recomputed (UNIT-030); `moves = 0`; order cleared; resource slots move to the new resource if it differs; `UnitUpgraded {unit, from, to, gold}` then `UnitCreated` (cause `upgraded`, for TECH-430's "own N units" predicates). No `UnitRemoved` is emitted (ARCH Table 3.10's `UnitRemoved` has no cause `upgraded`). "Upgrade all" (ui-ux.md UI-290) sends `UpgradeUnit` for eligible units, highest XP first (ties: lowest ID), and stops at the first unit whose cost exceeds the treasury.

### 2.15 Strategic resources

- **UNIT-920** **Sources** of Horses, Iron, Niter, Coal or Oil: a civilization's sources of strategic resource R are its available copies, tiles' `availableCopies(state, ctx, civ)[R]` (tiles-improvements.md TILE-450), recomputed when read: its own sources (`resourcesOf`, TILE-430, TILE-440: owned tiles holding R, with R visible to it (TILE-410, TECH-510), that are either its City Centers (CITY-080) or tiles without a district or wonder holding the matching unpillaged improvement: Pasture for Horses, Mine for Iron, Niter and Coal, Oil Well or Offshore Platform for Oil) plus the signed `resource.copy` counts of city-state suzerainty (city-states.md CS-530) and running deals (diplomacy.md DIP-680: +1 to the receiver and -1 to the giver per delivered copy; a copy that misses counts for neither).
- **UNIT-930** **Slots per source**, fixed for the game at map creation: `SLOTS_PER_SOURCE_LOW_SUPPLY` (4) if `10 x tiles < STRATEGIC_SUPPLY_THRESHOLD_X10 x 5 x majors`, where `tiles` is the number of strategic resource tiles on the map (all five types, land and sea), `majors` the number of majors at game start and `STRATEGIC_SUPPLY_THRESHOLD_X10` (20) the threshold in tenths of a source per type per major; else `SLOTS_PER_SOURCE` (3) (ruling B10). Slots = sources x slots per source.
- **UNIT-940** **Use:** each living unit whose type needs a resource holds one slot wherever it is, except units under an active levy (city-states.md CS-730). Free slots = slots - holders. Training, buying and upgrading into a gated type need a free slot (UNIT-050, UNIT-070, UNIT-880). Death, disbanding or an upgrade to a type without that resource frees the slot.
- **UNIT-950** **Shortage:** when holders exceed slots, the `missing = holders - slots` holders with the highest IDs are **unsupplied**: -10 in combat (UNIT-530), restricted healing (UNIT-800), no upgrade. This is derived, never stored. The `units` round step emits one `ResourceShortage {civ, resource, missingSlots}` per civilization and resource with `missing > 0`.
- **UNIT-960** **Non-major owners:** city-state, Free City and barbarian units need no resources and pay no upkeep. City-state and barbarian units gain no XP: `gainXp` returns without change for a unit owned by a city-state (city-states.md CS-150) or by `faction.barbarian`. Barbarian units never upgrade or capture cities (where they would capture, UNIT-740 emits `SackTriggered` instead) and remove captured civilians; their camps, spawns, unit choice (ruling B6), the sack itself (WORLD-330) and behaviour are world.md's and ai.md's. City-state caps and levies are city-states.md's.

### 2.16 Pillage, Forts, orders

- **UNIT-970** **Pillage** (`Pillage`, districts system): a non-embarked land military unit with `moves > 0`, not owned by a city-state (CS-150), pillages the improvement or district on its tile when the tile's owner is at war with it (barbarians and Free Cities: any civilization's tile). A naval melee unit may pillage an adjacent land tile the same way (**coastal raid**). Cost `PILLAGE_COST` (3 MP, or all if less), 1 MP with `cheapPillage`; the turn continues. Sets `pillagedTurn` and `fortifyTurns = 0`; heals per UNIT-800. Roads cannot be pillaged (tiles-improvements.md TILE-800); targets, loot and repair are tiles-improvements.md's and districts-buildings-wonders.md's. Refusals: a unit that may not pillage (not a land military unit, a naval melee unit whose target is not an adjacent land tile, embarked, or `moves` 0) `ERR_UNITS_CANNOT_PILLAGE`; a city-state's unit `ERR_CS_UNIT_FORBIDDEN` (CS-150); a tile whose owner is not at war with it `ERR_DIST_NOT_AT_WAR`, and nothing to pillage `ERR_DIST_NOTHING_TO_PILLAGE` (districts-buildings-wonders.md table 3.11).
- **UNIT-980** **Fort** (`imp.fort`, table 3.12): construction and placement are tiles-improvements.md's (TILE-950: a Builder or Legion charge, `tech.machinery`, an owned land tile of relief flat or hills, any feature, no visible resource; an existing improvement is replaced, TILE-560). Every non-embarked land military unit on an unpillaged Fort (or on a `tile.fort` tile, the Alhambra) gets `FORT_DEFENCE_BONUS` and counts as fortified for every condition (`combat.ownFortified`, `combat.opponentFortified`); only units of a fortifying class (table 3.3) also get `FORTIFY_BONUS` there (UNIT-490). It yields nothing, survives ownership changes and is pillaged and repaired like an improvement.
- **UNIT-990** **The `units` round step** (ARCH Table 3.11 step 17), units in ascending ID order: (1) healing (UNIT-780); (2) `fortifyTurns = 1` for non-embarked land military units of a fortifying class created before this turn that did not move, attack or pillage this turn, else 0; (3) shortages (UNIT-950); (4) order upkeep per table 3.13 (`skip` expires; `alert` clears when an enemy military unit is visible within the unit's sight; `heal` clears at 100 HP or with an enemy military unit adjacent; each clear emits `UnitOrderChanged`); (5) movement reset (UNIT-250). The human's unit-needs-orders blocker counts non-Trader units with `moves > 0`, no order, not automated and not `movementLocked`; a Trader counts only under trade.md TRADE-170.
- **UNIT-995** **Refusal keys** (ARCH-350; the engine's ownership, entity and turn checks come first). A refused command reports the first failing check of its list:
  - `MoveUnit` (its first step), and the step of a `MeleeAttack` capture (UNIT-740): `ERR_UNITS_TRADER_NO_MOVE` (UNIT-210); `ERR_MOVEMENT_INVALID_PATH` (an empty path, or a step to a tile not adjacent to the one before); `ERR_MOVEMENT_LOCKED`; `ERR_MOVEMENT_NOT_ENOUGH_MOVES` (UNIT-160); for a city-state's unit, city-states.md's `ERR_CS_UNIT_FORBIDDEN` (embarking, a camp tile, capturing a city) and `ERR_CS_UNIT_LEASH` (CS-150); `ERR_MOVEMENT_IMPASSABLE` (UNIT-180's terrain and domain closures, water for a land unit whose civilization lacks UNIT-310's embark ability, a guarded camp for a barbarian unit); `ERR_MOVEMENT_OCEAN` (UNIT-320); `ERR_WORLD_CAMP_CIVILIAN`; `ERR_WORLD_VILLAGE_PENDING` (UNIT-180); `ERR_MOVEMENT_BORDERS` (UNIT-190: an unmet major's tile, closed borders, the barbarian border grace); `ERR_MOVEMENT_CANNOT_CAPTURE` (UNIT-740); `ERR_MOVEMENT_OCCUPIED` (a tile holding another civilization's units, Traders excepted, or another owner's City Center or Encampment, unless UNIT-690, UNIT-740 or UNIT-760 lets the unit in); `ERR_MOVEMENT_STACKING` (UNIT-140).
  - `SwapUnits`: `ERR_UNITS_TRADER_NO_MOVE`; `ERR_MOVEMENT_INVALID_SWAP` (not two own units of one slot on adjacent tiles); then the first `MoveUnit` key that either unit's step raises, ignoring the other unit (the first unit's step first).
  - `MeleeAttack`, `RangedAttack`: `ERR_COMBAT_CANNOT_ATTACK` (the unit has no attack of that kind: a civilian, religious or great-person unit, a `MeleeAttack` by a ranged, siege or naval ranged unit, a `RangedAttack` by any other unit or by an embarked unit, UNIT-350); `ERR_COMBAT_NO_ATTACKS` (UNIT-390); `ERR_COMBAT_SIEGE_MOVED` (UNIT-430); `ERR_COMBAT_TARGET_NOT_VISIBLE` (UNIT-410; checked before the target's contents, so a refusal never reveals a hidden unit); `ERR_COMBAT_INVALID_TARGET` (not adjacent for melee, beyond range for a ranged attack, or no unit, City Center or Encampment of another civilization on the tile of a kind UNIT-400 or UNIT-410 lets it attack, war status aside); `ERR_COMBAT_NOT_AT_WAR` (UNIT-460); `ERR_COMBAT_BORDER_GRACE` (UNIT-390). A `MeleeAttack` on a 0-HP enemy City Center uses the capture step's list instead (UNIT-400).
  - `CityStrike`, `EncampmentStrike`: `ERR_COMBAT_CANNOT_STRIKE` (no standing walls; for an Encampment also HP 0 or pillaged, UNIT-680); `ERR_COMBAT_STRIKE_USED` (`strikeTurn` is the current turn); `ERR_COMBAT_TARGET_NOT_VISIBLE`; `ERR_COMBAT_INVALID_TARGET` (beyond `CITY_STRIKE_RANGE` or no military unit of another civilization on the tile); `ERR_COMBAT_NOT_AT_WAR`.
  - `Promote`: `ERR_UNITS_NO_PROMOTION`; `ERR_UNITS_NO_MOVES`; `ERR_UNITS_PROMOTION_INVALID` (UNIT-850).
  - `UpgradeUnit`: `ERR_CS_LEVIED_UNIT`; `ERR_UNITS_NO_UPGRADE`; `ERR_UNITS_UPGRADE_TILE`; `ERR_UNITS_NO_MOVES`; `ERR_UNITS_UNSUPPLIED`; `ERR_UNITS_NOT_ENOUGH_GOLD` (UNIT-890).
  - `DisbandUnit`: `ERR_CS_LEVIED_UNIT` (UNIT-110). `SetUnitOrder`: `ERR_UNITS_ORDER_INVALID` (the unit is not in table 3.13's Who column for that order). `Pillage`: UNIT-970's keys in its order.

## 3. Data tables

### 3.1 Military unit roster

All 100 HP; cost = production at 0.8 x Civ VI (ruling A1); upkeep in gold per turn before `UNIT_UPKEEP_SCALE`; "Upgrade gold" is UNIT-900 to the next type (jumps use the two costs: Warrior to Man-at-Arms 210, to Musketman 330). `units.json` `UnitDef` fields: `id`, `class`, `domain`, `era`, `tech`, `cs`, `rs`, `bombard`, `range`, `moves` (Q4), `sight`, `cost` (T10), `resource`, `upkeep` (T10), `upgradesTo`, `replaces`, `charges`, `effects`. The Class and Resource cells (tables 3.1 and 3.2) are the stored content IDs (`UnitDef.class` an `idOf:uclass` of table 3.3, `UnitDef.resource` an `idOf:res` of content-registry.md); "-" is null.

| ID | Class | Era | Unlocked by | CS | RS | Bomb. | Range | Move | Sight | Cost | Resource | Upkeep | Upgrades to | Upgrade gold |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `unit.warrior` | `uclass.melee` | Ancient | start | 20 | - | - | - | 2 | 2 | 30 | - | 0 | `unit.swordsman` | 90 |
| `unit.scout` | `uclass.recon` | Ancient | start | 10 | - | - | - | 3 | 3 | 25 | - | 0 | - | - |
| `unit.archer` | `uclass.ranged` | Ancient | `tech.archery` | 15 | 25 | - | 2 | 2 | 2 | 50 | - | 1 | `unit.crossbowman` | 200 |
| `unit.spearman` | `uclass.anti_cavalry` | Ancient | `tech.bronze_working` | 25 | - | - | - | 2 | 2 | 50 | - | 1 | `unit.pikeman` | 170 |
| `unit.heavy_chariot` | `uclass.heavy_cavalry` | Ancient | `tech.the_wheel` | 28 | - | - | - | 2 (+1, UNIT-030) | 2 | 50 | - | 1 | `unit.knight` | 260 |
| `unit.galley` | `uclass.naval_melee` | Ancient | `tech.sailing` | 30 | - | - | - | 3 | 2 | 50 | - | 1 | `unit.caravel` | 290 |
| `unit.horseman` | `uclass.light_cavalry` | Classical | `tech.horseback_riding` | 36 | - | - | - | 4 | 2 | 65 | `res.horses` | 2 | `unit.courser` | 200 |
| `unit.swordsman` | `uclass.melee` | Classical | `tech.iron_working` | 35 | - | - | - | 2 | 2 | 70 | `res.iron` | 2 | `unit.man_at_arms` | 130 |
| `unit.catapult` | `uclass.siege` | Classical | `tech.mathematics` | 25 | - | 35 | 2 | 2 | 2 | 95 | - | 2 | `unit.trebuchet` | 140 |
| `unit.quadrireme` | `uclass.naval_ranged` | Classical | `tech.shipbuilding` | 20 | 25 | - | 1 | 3 | 2 | 95 | - | 2 | `unit.frigate` | 270 |
| `unit.crossbowman` | `uclass.ranged` | Medieval | `tech.machinery` | 30 | 40 | - | 2 | 2 | 2 | 145 | - | 3 | `unit.field_cannon` | 250 |
| `unit.trebuchet` | `uclass.siege` | Medieval | `tech.machinery` | 35 | - | 45 | 2 | 2 | 2 | 160 | - | 3 | `unit.bombard` | 140 |
| `unit.pikeman` | `uclass.anti_cavalry` | Medieval | `tech.castles` | 45 | - | - | - | 2 | 2 | 130 | - | 2 | `unit.pike_and_shot` | 150 |
| `unit.man_at_arms` | `uclass.melee` | Medieval | `tech.apprenticeship` | 45 | - | - | - | 2 | 2 | 130 | `res.iron` | 3 | `unit.musketman` | 130 |
| `unit.knight` | `uclass.heavy_cavalry` | Medieval | `tech.chivalry` | 50 | - | - | - | 4 | 2 | 175 | `res.iron` | 4 | `unit.cuirassier` | 190 |
| `unit.courser` | `uclass.light_cavalry` | Medieval | `tech.chivalry` | 46 | - | - | - | 5 | 2 | 160 | `res.horses` | 3 | `unit.cavalry` | 220 |
| `unit.musketman` | `uclass.melee` | Renaissance | `tech.gunpowder` | 55 | - | - | - | 2 | 2 | 190 | `res.niter` | 4 | `unit.line_infantry` | 210 |
| `unit.pike_and_shot` | `uclass.anti_cavalry` | Renaissance | `tech.metallurgy` | 55 | - | - | - | 2 | 2 | 200 | - | 4 | `unit.at_crew` | 250 |
| `unit.bombard` | `uclass.siege` | Renaissance | `tech.metallurgy` | 45 | - | 55 | 2 | 2 | 2 | 225 | `res.niter` | 4 | `unit.artillery` | 250 |
| `unit.caravel` | `uclass.naval_melee` | Renaissance | `tech.navigation` | 55 | - | - | - | 4 | 3 | 190 | - | 4 | `unit.ironclad` | 240 |
| `unit.frigate` | `uclass.naval_ranged` | Renaissance | `tech.navigation` | 45 | 55 | - | 2 | 4 | 2 | 225 | - | 5 | `unit.battleship` | 250 |
| `unit.line_infantry` | `uclass.melee` | Industrial | `tech.rifling` | 65 | - | - | - | 2 | 2 | 290 | `res.niter` | 5 | `unit.infantry` | 120 |
| `unit.cavalry` | `uclass.light_cavalry` | Industrial | `tech.military_science` | 62 | - | - | - | 5 | 2 | 265 | `res.horses` | 5 | - | - |
| `unit.cuirassier` | `uclass.heavy_cavalry` | Industrial | `tech.military_science` | 64 | - | - | - | 4 | 2 | 265 | `res.iron` | 5 | `unit.tank` | 250 |
| `unit.field_cannon` | `uclass.ranged` | Industrial | `tech.ballistics` | 50 | 60 | - | 2 | 2 | 2 | 265 | - | 5 | `unit.machine_gun` | 170 |
| `unit.artillery` | `uclass.siege` | Industrial | `tech.ballistics` | 60 | - | 80 | 2 | 2 | 2 | 345 | - | 6 | - | - |
| `unit.ironclad` | `uclass.naval_melee` | Industrial | `tech.steam_power` | 70 | - | - | - | 5 | 3 | 305 | `res.coal` | 5 | `unit.destroyer` | 170 |
| `unit.infantry` | `uclass.melee` | Modern | `tech.replaceable_parts` | 75 | - | - | - | 2 | 2 | 345 | - | 6 | - | - |
| `unit.machine_gun` | `uclass.ranged` | Modern | `tech.replaceable_parts` | 65 | 75 | - | 2 | 2 | 2 | 345 | - | 6 | - | - |
| `unit.at_crew` | `uclass.anti_cavalry` | Modern | `tech.chemistry` | 75 | - | - | - | 2 | 2 | 320 | - | 4 | - | - |
| `unit.tank` | `uclass.heavy_cavalry` | Modern | `tech.combustion` | 85 | - | - | - | 4 | 2 | 385 | `res.oil` | 6 | - | - |
| `unit.battleship` | `uclass.naval_ranged` | Modern | `tech.steel` | 65 | 75 | - | 3 | 5 | 2 | 345 | `res.coal` | 6 | - | - |
| `unit.destroyer` | `uclass.naval_melee` | Modern | `tech.combustion` | 80 | - | - | - | 6 | 3 | 385 | `res.oil` | 7 | - | - |

Uniques (civilizations.md): `unit.eagle_warrior` and `unit.legion` stand in the melee line in place of the Warrior and the Swordsman with their own costs (50, 90): Eagle Warrior to Swordsman 50 gold, Legion to Man-at-Arms 90, Rome's Warrior to Legion 130.

### 3.2 Civilian units

The owning document specifies actions and may change values marked "initial". There are no support units.

| ID | Class | Unlocked by | Cost | Move | Sight | Upkeep | Embarks with | When captured | Owner |
|---|---|---|---|---|---|---|---|---|---|
| `unit.settler` | `uclass.civilian` | start | 65 + 25 per Settler built (A4) | 2 | 3 | 0 | `abl.embark_land` | becomes the captor's | cities.md |
| `unit.builder` | `uclass.civilian` | start | 40 + 3 per Builder built (A4) | 2 | 2 | 0 | `abl.embark_civilian` | captor's, keeps charges | tiles-improvements.md |
| `unit.trader` | `uclass.civilian` | `tech.the_wheel` | 30 + 10 per Trader owned (A4) | - (shuttle, TRADE-140; `UnitDef.moves` 0) | 2 | 0 | - | plundered (TRADE-710) | trade.md (no slot, ignores ZOC and borders, TRADE-130) |
| `unit.missionary` | `uclass.religious` | faith purchase | religion.md | 4 (initial) | 2 | 0 | `abl.embark_land` | removed | religion.md (ignores borders) |
| `unit.great_general`, `unit.great_admiral`, `unit.great_scientist`, `unit.great_engineer`, `unit.great_merchant`, `unit.great_artist` | `uclass.great_person` | great-person points | earned | 4 (initial) | 2 | 0 | `abl.embark_land` | removed | great-people.md |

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

1a and 1b need nothing; 2a needs 1a; 2b needs 1b; the capstone needs 2a or 2b; at most 4 per unit. Every promotion effect has scope `units` and source kind `promotion`. Strength effects are `combat.strength` with the conditions in brackets (table 3.14: "attack" and "defend" are `combat.role`; "opponent unit" is `combat.opponentKind {in: [unit]}`, which excludes cities and Encampments; "opponent city or Encampment" is `combat.opponentKind {in: [city, encampment]}`); flags are `capability.flag`; `moves.flat`, `sight.flat` and `range.flat` amounts are MP and tiles (table 3.14 schema types); terrain effects are tiles-improvements.md's `moves.ignoreTerrain`. The Class cell is the stored `PromotionDef.class` (an `idOf:uclass` of table 3.3); each Requires name is the `promo.` ID with that suffix.

| ID | Class | Slot | Requires | Effect |
|---|---|---|---|---|
| `promo.battlecry` | `uclass.melee` | 1a | - | +7 CS (attack, opponent unit) |
| `promo.tortoise` | `uclass.melee` | 1b | - | +10 CS (defend, attack kind ranged, bombard or strike) |
| `promo.amphibious` | `uclass.melee` | 2a | battlecry | `ignoreRiverDefence`, `ignoreAmphibious` |
| `promo.urban_warfare` | `uclass.melee` | 2b | tortoise | +10 CS (attack, opponent city or Encampment) |
| `promo.elite_guard` | `uclass.melee` | cap | amphibious or urban_warfare | `extraAttack`, `moveAfterAttack` |
| `promo.echelon` | `uclass.anti_cavalry` | 1a | - | +5 CS (opponent class light or heavy cavalry) |
| `promo.thrust` | `uclass.anti_cavalry` | 1b | - | +5 CS (opponent class melee) |
| `promo.square` | `uclass.anti_cavalry` | 2a | echelon | `doubleSupport` |
| `promo.schiltron` | `uclass.anti_cavalry` | 2b | thrust | +10 CS (defend, attack kind melee) |
| `promo.choke_points` | `uclass.anti_cavalry` | cap | square or schiltron | +7 CS (defend, own tile Hills, Woods or Rainforest) |
| `promo.volley` | `uclass.ranged` | 1a | - | +5 RS (attack, opponent unit, domain land) |
| `promo.garrison` | `uclass.ranged` | 1b | - | +10 CS (defend, own tile a district tile or unpillaged Fort: `combat.ownOnDistrictOrFort`); `strikeSupport` |
| `promo.arrow_storm` | `uclass.ranged` | 2a | volley | +7 RS (attack, opponent unit) |
| `promo.incendiaries` | `uclass.ranged` | 2b | garrison | +7 RS (attack, opponent city or Encampment) |
| `promo.suppression` | `uclass.ranged` | cap | arrow_storm or incendiaries | `exertZoc`; +5 CS (defend) |
| `promo.grape_shot` | `uclass.siege` | 1a | - | +7 bombard (attack, opponent unit) |
| `promo.crew_weapons` | `uclass.siege` | 1b | - | +7 CS (defend) |
| `promo.shells` | `uclass.siege` | 2a | grape_shot | +10 bombard (attack, opponent city or Encampment) |
| `promo.expert_crew` | `uclass.siege` | 2b | crew_weapons | `attackAfterMove` |
| `promo.forward_observers` | `uclass.siege` | cap | shells or expert_crew | `range.flat` +1 |
| `promo.caparison` | `uclass.light_cavalry` | 1a | - | +5 CS (opponent class anti-cavalry) |
| `promo.coursers` | `uclass.light_cavalry` | 1b | - | +5 CS (opponent class ranged or siege) |
| `promo.depredation` | `uclass.light_cavalry` | 2a | caparison | `cheapPillage` |
| `promo.double_envelopment` | `uclass.light_cavalry` | 2b | coursers | `doubleFlanking` |
| `promo.pursuit` | `uclass.light_cavalry` | cap | depredation or double_envelopment | `moves.flat` +1 |
| `promo.charge` | `uclass.heavy_cavalry` | 1a | - | +7 CS (attack, opponent fortified) |
| `promo.barding` | `uclass.heavy_cavalry` | 1b | - | +7 CS (defend, attack kind ranged, bombard or strike) |
| `promo.rout` | `uclass.heavy_cavalry` | 2a | charge | +5 CS (attack, opponent damaged) |
| `promo.marauding` | `uclass.heavy_cavalry` | 2b | barding | two effects: +7 CS (attack, opponent city or Encampment); +7 CS (attack, opponent unit, opponent on a district or Fort) |
| `promo.breakthrough` | `uclass.heavy_cavalry` | cap | rout or marauding | `extraAttack`, `moveAfterAttack` |
| `promo.ranger` | `uclass.recon` | 1a | - | `moves.ignoreTerrain {what: woods}` and `moves.ignoreTerrain {what: rainforest}` (tiles-improvements.md TILE-350) |
| `promo.alpine` | `uclass.recon` | 1b | - | `moves.ignoreTerrain {what: hills}` (TILE-350) |
| `promo.spyglass` | `uclass.recon` | 2a | ranger | `sight.flat` +1 |
| `promo.guerrilla` | `uclass.recon` | 2b | alpine | `moveAfterAttack` |
| `promo.ambush` | `uclass.recon` | cap | spyglass or guerrilla | +20 CS (always) |
| `promo.helmsman` | `uclass.naval_melee` | 1a | - | `moves.flat` +1 |
| `promo.embolon` | `uclass.naval_melee` | 1b | - | +7 CS (opponent domain naval or embarked) |
| `promo.rutter` | `uclass.naval_melee` | 2a | helmsman | `sight.flat` +1 |
| `promo.reinforced_hull` | `uclass.naval_melee` | 2b | embolon | +10 CS (defend, attack kind ranged, bombard or strike) |
| `promo.auxiliary_ships` | `uclass.naval_melee` | cap | rutter or reinforced_hull | `healAnywhere` |
| `promo.line_of_battle` | `uclass.naval_ranged` | 1a | - | +7 RS (attack, opponent domain naval or embarked) |
| `promo.bombardment` | `uclass.naval_ranged` | 1b | - | +7 RS (attack, opponent city or Encampment) |
| `promo.preparatory_fire` | `uclass.naval_ranged` | 2a | line_of_battle | +7 RS (attack, opponent domain land) |
| `promo.rolling_barrage` | `uclass.naval_ranged` | 2b | bombardment | +10 RS (attack, opponent city or Encampment) |
| `promo.coincidence_rangefinding` | `uclass.naval_ranged` | cap | preparatory_fire or rolling_barrage | `range.flat` +1 |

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
| Valid tile | tiles-improvements.md TILE-950: owned by the builder's civilization; land of relief flat or hills; any feature (kept); no visible resource; an existing improvement is replaced (TILE-560) |
| Effect | non-embarked land military unit on it: `FORT_DEFENCE_BONUS` +4 and counts as fortified at once for conditions; fortifying classes also `FORTIFY_BONUS` +4 (UNIT-490, UNIT-980) |
| Yield, housing | none |
| Pillage, repair | as an improvement; a pillaged Fort gives no bonus |

### 3.13 Unit actions and orders

| Action | Command | Who | Behaviour |
|---|---|---|---|
| Move, embark, disembark | `MoveUnit` | any except Traders (`ERR_UNITS_TRADER_NO_MOVE`) | UNIT-160 to UNIT-380 |
| Swap | `SwapUnits` | own units, one slot, except Traders (`ERR_UNITS_TRADER_NO_MOVE`) | UNIT-150 |
| Melee attack | `MeleeAttack` | melee-capable, naval melee | UNIT-390, UNIT-400, UNIT-570 |
| Ranged attack, bombard | `RangedAttack` | ranged, siege, naval ranged | UNIT-410, UNIT-590 |
| Pillage, coastal raid | `Pillage` | land military; naval melee | UNIT-970 |
| Promote | `Promote` | military | UNIT-850 |
| Upgrade | `UpgradeUnit` | military of a major | UNIT-880 to UNIT-910 |
| Delete | `DisbandUnit` | any own, not levied (`ERR_CS_LEVIED_UNIT`) | UNIT-110 |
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

Parameter schema types are architecture.md ARCH-740's. Combat strength, range, sight and HP are plain integers (ARCH-210) and use `int`, loaded unchanged; movement uses `moves`, written in MP (multiples of 0.25) and loaded as Q4 (x4); percentages use `pct`. No kind of this table uses the T10 type `amount`, whatever its parameter is called. Example: `{"kind": "moves.flat", "scope": "units", "params": {"amount": 1, "classes": ["uclass.naval_melee", "uclass.naval_ranged"]}, "when": []}` loads as `amount: 4` (Q4); `{"kind": "combat.strength", "params": {"amount": 7}}` loads as 7.

| Kind | Parameters (schema type) | Meaning |
|---|---|---|
| `combat.strength` | `amount` (`int`, CS); unit filters | Adds to a unit's, city's or Encampment's strength when its conditions hold (UNIT-530); an effect with any unit filter never applies to a city or Encampment |
| `range.flat` | `amount` (`int`, tiles); unit filters | Adds to range (UNIT-410) |
| `moves.flat` | `amount` (`moves`: MP in the file, Q4 after loading); unit filters | Adds to `maxMoves` (UNIT-030; while embarked only the effects UNIT-030 admits) |
| `sight.flat` | `amount` (`int`, tiles); unit filters | Adds to sight (UNIT-040) |
| `heal.flat` | `amount` (`int`, HP); unit filters | Adds to UNIT-790 healing |
| `xp.pct` | `pct` (`pct`); unit filters | Adds to the XP multiplier (UNIT-830); scope `thisCity` effects feed `xpBonusPct` of units trained or bought there |
| `capability.flag` | `flag` (enum): `ignoreZoc`, `exertZoc`, `moveAfterAttack`, `extraAttack`, `attackAfterMove`, `ignoreRiverDefence`, `ignoreAmphibious`, `doubleSupport`, `doubleFlanking`, `cheapPillage`, `healAnywhere`, `strikeSupport`; unit filters | Capability used by the rule that names it |

Terrain costs are lowered only by tiles-improvements.md's `moves.ignoreTerrain {what}` (TILE-350); this document defines no capability flag for them.

**Unit filters** are optional parameters of every kind above. Each filter present must match the unit (like conditions, all must hold); a kind without filters applies to every target of its scope.

| Filter | Schema type | Matches when |
|---|---|---|
| `classes` | list of `idOf:uclass` | the unit's class (table 3.3) is listed |
| `units` | list of `idOf:unit` | the unit's type, or the type a unique unit replaces (REG-110), is listed |
| `domain` | `land` or `naval` | the unit type's domain (an embarked land unit is `land`) |
| `military` | boolean | `true`: the unit is military (UNIT-020); `false`: civilian, religious or great person |

| Condition kind | Parameters | True when |
|---|---|---|
| `combat.role` | `is`: `attack`, `defend` | the combatant's role in the current combat, or the `role` of `gainXp`'s context (UNIT-830); false outside combat |
| `combat.attackKind` | `in`: `melee`, `ranged`, `bombard`, `strike` | kind of the current combat (or of `gainXp`'s context) |
| `combat.opponentKind` | `in`: `unit`, `city`, `encampment` | what the opponent is |
| `combat.opponentClass` | `in`: `uclass.*` | the opponent unit's class |
| `combat.opponentDomain` | `in`: `land`, `naval`, `embarked` | `land`: the opponent is a non-embarked land unit; `naval`: a ship; `embarked`: an embarked unit. An embarked unit matches only `embarked` |
| `combat.opponentOwner` | `is`: `barbarian` | the opponent is owned by `faction.barbarian` |
| `combat.opponentFortified` | - | the opponent gets UNIT-490's fortification or Fort bonus here |
| `combat.opponentDamaged` | - | opponent below maximum HP before the combat |
| `combat.opponentOnDistrictOrFort` | - | the opponent unit stands on a district tile (complete, in any state) or an unpillaged Fort (`tile.fort` included) |
| `combat.ownOnDistrictOrFort` | - | the combatant unit stands on such a tile |
| `combat.ownTile` | `in`: `hills`, `woods`, `rainforest` | own tile has any listed relief or feature |
| `combat.ownFortified` | - | the combatant gets UNIT-490's fortification or Fort bonus |
| `self.class` | `in`: list of `uclass.*` | the unit's class is listed (the `classes` filter's test, for use in `when`) |
| `self.embarked` | - | the unit is embarked |
| `self.territory` | `is`: `own`, `friendly`, `neutral`, `enemy` | owner of the unit's tile relative to the unit's civilization: `own` its own; `friendly` a major allied with it (diplomacy.md alliance); `enemy` a civilization at war with it (Free City tiles always); `neutral` any other tile (unowned, a city-state not at war with it, a major at peace and not allied) |
| `self.adjacentMilitary` | `min` (`int`); optional `classes`, `domain` (as the unit filters) | at least `min` other military units of the unit's civilization, matching the optional filters, stand on adjacent tiles |

These names are canonical, and other documents use them as written: culture-policies.md (Honor's `combat.opponentOwner {is: barbarian}`; Discipline's `self.adjacentMilitary {min: 1}`, which counts any own military unit, ships included; unit-class conditions as `self.class`, which it also lists with this table's meaning; land-only `xp.pct` as the `domain: land` filter), civilizations.md (England's `self.class` and `self.embarked`, CIV-500), great-people.md (Leif Erikson's `self.embarked`, Magellan's `domain` filter) and eras-ages.md (Monumentality's `units` filter). No condition or filter has a second name. Other documents may add condition kinds (for example religion.md's territory of cities following a religion).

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
| `ATTACK_COST_MOVE_AFTER` | 1 | MP | fixed | Civ V |
| `ATTACKS_PER_TURN` / `ATTACKS_WITH_EXTRA` | 1 / 2 | attacks per turn | fixed | Civ VI |
| `UNIT_PLACE_RADIUS` / `GRANT_PLACE_RADIUS` | 3 / 6 | tiles | 2 to 3 / 4 to 8 | design (work radius 3, ruling A9) |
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
| `XP_THRESHOLDS` / `XP_MAX` | 10, 30, 60, 100 / 100 | XP | ±25% | Civ V (`XP_LEVEL_2` in rules and other documents means `XP_THRESHOLDS[0]`; it is not a separate constant) |
| `MAX_PROMOTIONS` | 4 | promotions | fixed | combat.md 3.5 |
| `UPGRADE_BASE_GOLD` / `UPGRADE_DIFF_MULT` / `UPGRADE_MIN_GOLD` | 10 / 2 / 15 | gold / factor / gold | fixed | Civ VI |
| `UPGRADE_GOLD_SCALE` | 100 | % | 75 to 150 | late-units-naval.md 3.6 |
| `UNIT_UPKEEP_SCALE` | 100 | % (100 = 1.0) | 50 to 100 | ruling A6 (fallback 50) |
| `SLOTS_PER_SOURCE` / `SLOTS_PER_SOURCE_LOW_SUPPLY` | 3 / 4 | slots | 2 to 5 | late-units-naval.md 3.7; ruling B10 |
| `STRATEGIC_SUPPLY_THRESHOLD_X10` | 20 | tenths of a source per type per major | 15 to 25 | ruling B10 ("fewer than 2 sources per type") |

Read from elsewhere: `stepCost`, `MOVE_COST_RIVER`, `MOVE_COST_WATER`, road tiers and defence modifiers (tiles-improvements.md TILE-300 to TILE-370, tables 3.1, 3.2, 3.8), `PILLAGE_HEAL_ENTERTAINMENT` (districts-buildings-wonders.md, DIST-650), barbarian difficulty bonus and `DifficultyDef.barbarianBorderTurn` (victory-flow.md table 3.4), `isHalfKnown` and `bestUnitKnownByHalf` (technology.md TECH-900, TECH-910, the tech system's selectors; world.md WORLD-030), `availableCopies` and `initialCharges` (tiles-improvements.md TILE-450, TILE-610), `LEGION_CHARGES` (civilizations.md), building XP bonuses (districts-buildings-wonders.md), General and Admiral auras (great-people.md), `GP_EFFECT_RANGE` (great-people.md section 4; UNIT-865), `COMBAT_BASE_X100` and `AI_POWER_X100` (ARCH-590).

## 5. Edge cases

- **d = +28 at roll 110 gives 101:** capped at 100; "certain kill" only when roll 90 kills.
- **Strength below 1** (badly wounded Scout in a Marsh): clamped to 1. **|d| above 100:** clamped to the table.
- **Melee hit on walls with 3 HP left:** walls to 0, excess lost, `WallsDestroyed`, city HP untouched.
- **City at 0 HP, not besieged:** heals 20 in the next `cityDefense` step and cannot be captured until zeroed again.
- **Attackers withdraw for 3 turns after a breach:** walls regenerate a third per turn from 0; the strike returns with `wallHp > 0`. A besieged city neither heals nor regenerates.
- **Steel with Renaissance Walls at 100/225:** maximum 300, walls 175, wall bonus +9 becomes 0.
- **City captured from a Steel civilization by one without Steel:** maximum becomes its built tier's (or 0); walls 0.
- **Last Iron source pillaged with 4 Swordsmen:** all four unsupplied; repairing the Mine restores them at once (derived).
- **"Upgrade all" with too little gold:** it stops at the first unit in UNIT-910 order whose cost exceeds the treasury, even if a cheaper unit later in the order would be affordable (as UI-290).
- **Upgrade target lacks a slot:** the next older available type is chosen (Iron but no Niter: Warrior to Man-at-Arms).
- **Every Niter slot used by Musketmen:** Musketman is unavailable, so Man-at-Arms is trainable again (UNIT-060). Intended.
- **Queued Warrior when Iron Working and Apprenticeship arrive together** (free Iron slot): the Swordsman is obsolete too, so the successor is the Man-at-Arms, the last type `canTrain` accepts (UNIT-070), and the item is replaced rather than removed (CITY-670).
- **Musketman to Line Infantry** needs no free slot (same resource); Man-at-Arms to Musketman frees Iron and needs Niter.
- **Spotter dies before a ranged attack:** the target is no longer visible; refused.
- **Siege unit swapped:** it moved; it cannot fire this turn.
- **Two units enter a 0-HP city:** the first captures; the second makes an ordinary move.
- **Melee across a river between two road tiles:** a bridged road removes the movement penalty, not the defender's river +5.
- **Ship in the naval slot of a captured city:** removed with the other military units (UNIT-750).
- **Unsupplied units** still pay upkeep and still hold their slots.
- **Heavy Chariot starting on Floodplains:** gets +1 (not Woods, Rainforest or Marsh). It keeps the stored 12 Q4 maximum after moving onto Hills; the next reset on Hills stores 8 Q4 (UNIT-030).
- **City at 0 HP gains walls** (a walls building completes in production step 6 or is bought): `wallHp` rises (UNIT-730), but walls stand only once HP is above 0 (UNIT-650). Until then the city is captured whatever its `wallHp` (UNIT-740), cannot strike, and has no wall layer or wall bonus.
- **Fast unit embarking at a port:** a Cavalry unit (20 Q4) embarking at its own City Center keeps `min(16, 8) = 8` Q4 without Navigation, so a port never turns land speed into sea speed (UNIT-330); disembarking at a port likewise keeps at most the land maximum.
- **Enemy unit next to an own Trader:** Traders block nothing and occupy no slot; an enemy military unit may enter the Trader's tile and plunders it unless it is immune (TRADE-710, TRADE-730). An idle Trader never counts for the needs-orders blocker unless TRADE-170 says so.
- **Great General leaves after the reset:** units keep the +1 movement stored at the reset until the next one (UNIT-030); the +5 strength aura is read at each combat (GP-850).
- **Barbarian meets the capture condition:** whether by the advance after its melee attack zeroed the city, a `MeleeAttack` on a 0-HP city or a `MoveUnit` onto one, the barbarian never enters; `SackTriggered` is emitted and world.md sacks the city (UNIT-740, WORLD-330). A city zeroed by a barbarian ranged unit stays at 0 HP until a melee-capable unit arrives or it heals.
- **Melee kill on a village tile with an offer pending:** the attacker stays on its tile (UNIT-580), so the village is not entered and no second offer can replace the first (WORLD-510).
- **A civilization retakes a city it founded:** `transferCity` runs with `how = 'returned'` (UNIT-750, CITY-820), so cities.md keeps it with no dialog (CITY-850) and loyalty.md and diplomacy.md apply their returned-city rules.
- **City-state units and XP:** a city-state's unit gains no XP from any combat (`gainXp` returns at once, UNIT-830, CS-150), so it never promotes; its free upgrades go through `applyUpgrade` with `gold` 0 (CS-140, UNIT-910).
- **Ship upgrade at sea:** a ship on any water tile its civilization owns, its own Harbor included, may upgrade; one on unowned or foreign water may not (UNIT-890).

## 6. Interactions

- **technology.md:** unlocks (TECH-500), movement abilities (TECH-530), Urban Defenses, strategic reveal (TECH-510), obsolescence (TECH-540), kill counters (melee, ranged and bombard kills; not strikes), "own N units" and `walled_cities` predicates (TECH-430; UNIT-610, UNIT-910, UNIT-650).
- **tiles-improvements.md:** `stepCost` (TILE-300 to TILE-370: terrain, river crossing with `MOVE_COST_RIVER`, road tiers of TILE-320 to TILE-340, `moves.ignoreTerrain` used by Ranger and Alpine) is the land step cost of UNIT-170; `MOVE_COST_WATER` (TILE-310); defence modifiers; Builder actions (Fort construction and placement, TILE-950, TILE-560; repair); improvement pillage loot and repair (TILE-900 to TILE-920); strategic sources read through `availableCopies` (TILE-450, UNIT-920); `initialCharges` for an upgrade (TILE-610, UNIT-910).
- **map.md:** visibility and line of sight from UNIT-040; Coast, Ocean, Lake, river edges; strategic resource totals (table 3.8) for UNIT-930.
- **trade.md:** Traders occupy no slot, block nothing, ignore ZOC and borders and cannot be moved with `MoveUnit` or `SwapUnits` (TRADE-130, TRADE-140; UNIT-120, UNIT-180, UNIT-210, UNIT-310); plunder (TRADE-710, UNIT-760); the needs-orders rule for Traders (TRADE-170, UNIT-990); Trader re-validation instead of expulsion (TRADE-350, UNIT-200).
- **cities.md:** production and purchase call `canTrain` and UNIT-080; an obsolete queued unit is replaced by its UNIT-070 successor (CITY-670); the gold step deducts upkeep; deficit disbanding; capture consequences after `transferCity` (`how` `returned` when the captor founded the city, else `captured`, CITY-820, UNIT-750; a Free City or other non-major captor keeps the city, CITY-850); calls `relocateIllegalUnits` when tiles change owner.
- **districts-buildings-wonders.md:** Encampment placement and repair (DIST-670's HP restoration is UNIT-680's reaction to `DistrictRepaired`); Barracks, Armory, Lighthouse `xp.pct` with a `domain` filter; Military Academy cost; district pillage targets and loot, the Entertainment Complex heal constant `PILLAGE_HEAL_ENTERTAINMENT` (DIST-650; applied by UNIT-800 through `healUnit`); districts count for city strength while pillaged (DIST-680, UNIT-630); the Alhambra's `tile.fort` (UNIT-490); Harbor; Terracotta Army (`grantPromotionLevel`, capped at `XP_MAX`); Venetian Arsenal's second ship placed by UNIT-080.
- **great-people.md:** auras as `combat.strength` and `moves.flat` effects by unit era (UNIT-020), the General's movement aura counting while embarked (UNIT-030); great-person actions; `grantPromotionLevel`; the units system applies the `promote` and `heal` grants (great-people.md table 3.6, GP-780) to the granting civilization's military units of the grant's domain within `GP_EFFECT_RANGE` of `target.tile` (`target.kind = 'tile'`, GP-720), through `grantPromotionLevel` (UNIT-860) and by setting HP to 100 (UNIT-865). It uses this document's `self.embarked` condition (Leif Erikson) and `domain` filter (Magellan) by these names (table 3.14).
- **civilizations.md:** Eagle Warrior and Legion; Aztec, English and Roman abilities as effects; `Unit.movesBonus` (whole MP) set by CIV-530 and added to `baseQ4` as `4 x Unit.movesBonus` by UNIT-030 (CIV-530's MP formula is the same value; its `Breakdown` part `BD_UNIT_TRAINED_BONUS`); England's two `moves.flat` effects use `self.class` and `self.embarked` (table 3.14, UNIT-340); every Legion starts with `LEGION_CHARGES`, upgrades included, and an upgrade to Man-at-Arms removes them (CIV-730, UNIT-910).
- **culture-policies.md, religion.md, eras-ages.md:** `combat.strength`, `xp.pct`, `moves.flat`, `cost.pct` (`upgrade`, `unitUpkeep`) effects with table 3.14's filters and conditions (culture-policies.md uses `combat.opponentOwner`, `self.adjacentMilitary` and `self.class` by these names; eras-ages.md uses the `units` filter); eras-ages.md reads combat and capture events and supplies the civ era for embarked defence (world era for non-majors, ERA-040); POL-540 relies on at most one death per combat (UNIT-570, UNIT-590).
- **diplomacy.md:** war status, open borders, alliances, first contact (DIP-040 closes unmet majors' territory to majors and city-states; barbarians and Free Cities have no pairs, DIP-010, UNIT-190), expulsion triggers, traded sources, war score from combat events; demands, yields and pacts compare `militaryPower` (DIP-850, DIP-860, DIP-960; section 8).
- **city-states.md, loyalty.md, world.md, technology.md:** city-state units and suzerain sources (CS-530, UNIT-920); city-states and Free Cities read the tech system's `isHalfKnown` (TECH-900; CS-020) for Steel and `bestUnitKnownByHalf` (TECH-910) for city strength and strike, the same call as LOY-520's Free City defender (UNIT-640, UNIT-650, UNIT-670, UNIT-730); a city-state's starting HP and walls through `initCityDefense` (CS-080 item 3, UNIT-735) and its free upgrades through `applyUpgrade` with `gold` 0 (CS-140, UNIT-910); city-state units never capture, pillage or embark and gain no XP (CS-150; UNIT-740, UNIT-830, UNIT-960, UNIT-970); levied units pay no upkeep, hold no slot and cannot upgrade or be disbanded (CS-730; UNIT-100, UNIT-110, UNIT-890, UNIT-940); Kabul's attack-only `xp.pct` (UNIT-830); Free City units; barbarians, camps closed to civilians (WORLD-400, UNIT-180) and to barbarian units while guarded (WORLD-300, UNIT-180), village stops and pending-offer closure (WORLD-510, UNIT-180, UNIT-210, UNIT-580), barbarian Ocean entry by `isHalfKnown(tech.navigation)` (WORLD-030, UNIT-320), border grace on entry and attacks (WORLD-320, `barbarianBorderTurn` of victory-flow.md table 3.4; UNIT-190, UNIT-390, UNIT-580), natural-wonder discovery (UNIT-820), sacking (`SackTriggered`, UNIT-740, WORLD-330; the sack's 100 HP through `setCityHp`, UNIT-735).
- **victory-flow.md:** barbarian difficulty bonus; `barbarianBorderTurn` (table 3.4, UNIT-190, UNIT-390); Emperor AI promotion; domination checks after `CityTransferred`; table 3.12 stat 5 is this document's `militaryPower` (section 8).
- **ai.md** (section 8), **ui-ux.md** (section 7; "Upgrade all", UI-290, stops at the first unaffordable unit as UNIT-910), **art-audio.md** (unit sprites; sounds for `CombatResolved`, `WallsDestroyed`, `UnitPromoted`).
- **architecture.md:** systems `movement` (60), `units` (70), `combat` (80); Tables 3.9 and 3.10; round steps 17 and 18; stream `combat`; effect schema types (ARCH-740). The contract additions this document requested are all in architecture.md (merged 2026-12-02, ARCH-120); none is outstanding:
  - `Unit.xpBonusPct: Pct` and `Unit.maxMoves: Q4` (UNIT-030; set at creation, reset, embark or disembark, embarked-state relocation and upgrade); it reads `Unit.movesBonus: number` (whole MP, default 0, kept through upgrades), which architecture.md carries (civilizations.md CIV-530);
  - `District.strikeTurn: Turn | null`;
  - `'upgraded'` to `UnitCreated.cause`, and `'upgraded'` removed from `UnitRemoved.cause` (an upgrade keeps the `UnitId` and removes nothing, UNIT-910);
  - `'advance'` to `UnitMoved.cause` (UNIT-580);
  - `UnitHealed {unit, amount}` emitted by the `units` round step (UNIT-780) and by the great-person `heal` grant (UNIT-865);
  - event `SackTriggered {city: CityId, unit: UnitId}` (owner combat; Table 3.10; emitted by UNIT-740's sack, read by world.md WORLD-330);
  - `unit: UnitId | null` on `NaturalWonderDiscovered`;
  - the City Center naval slot to the stacking invariant, which ignores Traders (UNIT-120, UNIT-130);
  - `PromotionAvailable` as a reaction instead of a step-17 emission;
  - exported functions (ARCH Table 3.1b): movement's `relocateIllegalUnits` (UNIT-200) and `moveUnitTo` (the advance of UNIT-580 and the capture move-in of UNIT-740 and UNIT-750); units' `gainXp(state, ctx, unit, base, opponent, context?)` (UNIT-830), `healUnit(state, ctx, unit, amount)` (UNIT-800), `grantPromotionLevel` (UNIT-860), `setUnitXp(state, ctx, unit, xp)` (debug op `setXp`, UNIT-860) and `applyUpgrade(state, ctx, unit, to, gold)` (UNIT-910); combat's `setCityHp(state, ctx, city, hp)` and `initCityDefense(state, ctx, city, wallHp)` (UNIT-735); and the units system's selector `militaryPower(state, civ): number` (section 8).

  Not architecture.md items: table 3.14's effect kinds, unit filters and the condition kinds `self.class` and `combat.ownOnDistrictOrFort` are added by this document's rules work package as add-only kind files (ARCH-470); culture-policies.md and civilizations.md use `self.class` and there is no second name, so whichever work package lands first adds its evaluator and the other reuses it. The refusal keys are used as written (ARCH-350): UNIT-995's `ERR_MOVEMENT_INVALID_PATH`, `ERR_MOVEMENT_INVALID_SWAP`, `ERR_MOVEMENT_LOCKED`, `ERR_MOVEMENT_NOT_ENOUGH_MOVES`, `ERR_MOVEMENT_IMPASSABLE`, `ERR_MOVEMENT_OCEAN`, `ERR_MOVEMENT_BORDERS`, `ERR_MOVEMENT_CANNOT_CAPTURE`, `ERR_MOVEMENT_OCCUPIED`, `ERR_MOVEMENT_STACKING`, `ERR_COMBAT_CANNOT_ATTACK`, `ERR_COMBAT_NO_ATTACKS`, `ERR_COMBAT_SIEGE_MOVED`, `ERR_COMBAT_INVALID_TARGET`, `ERR_COMBAT_TARGET_NOT_VISIBLE`, `ERR_COMBAT_NOT_AT_WAR`, `ERR_COMBAT_BORDER_GRACE`, `ERR_COMBAT_CANNOT_STRIKE`, `ERR_COMBAT_STRIKE_USED`, `ERR_UNITS_NO_SPACE`, `ERR_UNITS_NO_PROMOTION`, `ERR_UNITS_NO_MOVES`, `ERR_UNITS_PROMOTION_INVALID`, `ERR_UNITS_NO_UPGRADE`, `ERR_UNITS_UPGRADE_TILE`, `ERR_UNITS_UNSUPPLIED`, `ERR_UNITS_NOT_ENOUGH_GOLD`, `ERR_UNITS_ORDER_INVALID`, `ERR_UNITS_CANNOT_PILLAGE`, with trade.md's `ERR_UNITS_TRADER_NO_MOVE`, world.md's `ERR_WORLD_VILLAGE_PENDING` and `ERR_WORLD_CAMP_CIVILIAN`, city-states.md's `ERR_CS_LEVIED_UNIT`, `ERR_CS_UNIT_FORBIDDEN` and `ERR_CS_UNIT_LEASH`, and districts-buildings-wonders.md's `ERR_DIST_NOT_AT_WAR` and `ERR_DIST_NOTHING_TO_PILLAGE`, which the validators of these commands raise.

## 7. Player-facing information

- **Unit panel:** HP, movement in quarters ("1¼ / 2", `moves` over the stored `maxMoves`, with a `Breakdown` of `maxMoves`: "Base 3", "Royal Navy Dockyard +1" (part `BD_UNIT_TRAINED_BONUS`, CIV-530), "Heavy Chariot (flat start) +1", "Embarked 2", promotions, abilities, "Great General +1"), CS, RS or bombard and range, XP bar to the next threshold, promotions, upkeep, resource held, "Unsupplied (-10)"; a button per table 3.13 action with hotkey and disabled reason; the upgrade button shows the target and cost `Breakdown`.
- **Combat preview:** both strength `Breakdown`s, one line per UNIT-470 part ("Base strength 35", "Versus anti-cavalry +5", "Hills +3", "River crossing +5", "Amphibious attack -10", "Fortified +4", "Fort +4", "Flanking (2 units) +4", "Support (1 unit) +2", "Ranged against structures and ships -17", "Bombard against units -17", "Siege against city strike +10", promotions, "Great General +5", abilities and policies, "Difficulty against barbarians +5", "No supply -10", "Wounded -7"); expected damage with the band ("41 (37-45)"); wall damage ("Walls -8 (50%)"); "No retaliation"; tags "Kills", "May kill", "Captures city", "Breaches walls"; XP.
- **City banner:** strength with its UNIT-630 parts, HP and wall bars, besieged and strike-ready icons.
- **Map overlays for a selected unit:** reachable tiles, path with turn numbers, enemy ZOC shading, targets with outcome icons, ranged and strike ranges.
- **Top bar:** "Iron 5 / 8" per strategic resource, red when short; tooltip with sources and slots per source. **Gold tooltip:** upkeep by unit type.
- **Military report:** unit list, needs-orders filter, "Upgrade all" with total cost.
- **Notifications:** `ResourceShortage`, walls destroyed, city attacked, unit killed or captured (alerts); `PromotionAvailable`, blocked `goto`, expulsion (info).

## 8. AI hooks

Decisions are ai.md's. Selectors supplied: `predict` and `expectedDamage`, `cityStrength`, `cityStrikeStrength`, `isBesieged`, `reachable`, `findPath`, ZOC map, `canTrain`, `upgradeTarget`, `upgradeCost`, `strategicSlots`, `unitUpkeep`, `healAmount`, `pendingPromotions`, `militaryPower`.

**Strength metric** (ruling B11): `power = sum over the civilization's living military units (UNIT-020; levied units count for the levier, city-states.md CS-730) of floor(AI_POWER_X100[c] x hp / 100)`, where `c` is the base CS of the unit's type (table 3.1, or the unique unit's row in civilizations.md) for every class, embarked or not (never RS, bombard strength or table 3.8's embarked value), `hp` the unit's current HP, and `AI_POWER_X100` architecture.md's committed table (ARCH-590; `c` above 150 reads the value at 150). Each unit's term is floored before summing; the result is an integer in hundredths. The units system exports it from `rules/units/selectors.ts` as `militaryPower(state, civ): number`, and it is the one selector for this number: diplomacy.md's demand, yield and pact checks (DIP-850, DIP-860, DIP-960; diplomacy, order 190, may import it under ARCH-100 but could not import a `victory` selector), victory-flow.md table 3.12 stat 5 and ai.md's public total power (AI-040, AI-170) all read it.

- Army template and siege launch (ruling B11: 2 siege units, 3 in the Modern era or against an Encampment; capture predicted within 8 turns).
- Garrisons: melee or anti-cavalry (G term); two capital defenders once a hostile civilization is met.
- City and Encampment strike targeting; promotion pick order; upgrades; resource-slot checks before queuing; avoiding shortage-causing trades.
- Retreat and heal using UNIT-790; pillage to heal only at war; ZOC-aware movement with pass-through and swaps.
- Naval tiers 1 and 2: blockades (UNIT-700), convoys (UNIT-370), no embarking where enemy ships can reach.

## 9. Test scenarios

Unless stated: flat grassland without features, rivers or roads; the `combat` stream returns the listed rolls (100 if none); A and B are major civilizations at war that have met; every unit has full HP, `fortifyTurns = 0`, no promotions and stands on no Fort; cities have 200 HP and no garrison. Axial `(q, r)`; neighbours of `(q, r)` are `(q+1, r)`, `(q+1, r-1)`, `(q, r-1)`, `(q-1, r)`, `(q-1, r+1)`, `(q, r+1)`.

1. **Damage anchors.** Given `COMBAT_BASE_X100`, when damage is computed at roll 100 for d = 0, +10, -10, +30, then it is 30, 45, 20, 100; at d = 0 with rolls 90 and 110 it is 27 and 33; at d = -100 with roll 90 it is 1.
2. **Fortified defender on Hills.** Given A's full Swordsman (35) at (0,0) and B's full Warrior (20) on Hills at (1,0) with `fortifyTurns = 1`, when the Swordsman attacks, then the Warrior's strength is 27, d = +8, the Warrior takes 41 (59 left), the Swordsman takes 22 (78 left), stays at (0,0) with `moves = 0`, and `rolls` is [100, 100].
3. **Draw order.** Given A's Musketman (55) and B's Man-at-Arms (45) and a stream returning 93 then 107, when the Musketman attacks, then the Man-at-Arms takes 42 and the Musketman 22.
4. **Wounds and death.** Given A's Warrior at 30 HP and B's full Warrior, when A attacks, then A's strength is 13, B takes 23 (77 left), A takes 30 (roll-100 value 40, capped at its 30 HP by UNIT-550) and is destroyed (its `Combatant` has `damage` 30, `hpAfter` 0), B gains 4 XP, and B's `combat.kills_total` and `combat.kills_by_melee` rise by 1.
5. **Winner survives.** Given A's Warrior at 10 HP (strength 11) and B's Warrior at 12 HP (strength 11), when A attacks, then d = 0 and both roll-100 values are 30: B takes 12 (capped at its HP) and is destroyed, A's 10 HP would also be lost but A keeps 1 HP (UNIT-570; its `Combatant` has `damage` 9, `hpAfter` 1) and advances to B's tile (`UnitMoved`, cause `advance`).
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
12. **Ranged attack on walls.** Given that city (26, walls 75) and B's full Archer 2 tiles away seeing it, when the Archer attacks, then its strength is 8, d = -18, damage 15, walls fall to 67, city HP stays 200 (`CombatResolved` has the city `Combatant` with `damage` 0, `hpBefore` and `hpAfter` 200, and `wallsDamage` 8), and the Archer gains 3 XP and has `moves = 0`.
13. **Siege and melee on Ancient Walls.** Given a city of strength 40 with walls 75, when B's Catapult (35) attacks, then the walls fall to 50; when B's full Swordsman then attacks, then it deals 25, the walls fall to 37 and it takes 37.
14. **Strike and siege bonus.** Given A's city with standing Ancient Walls, A knowing Archery (RS 25) and B's full Catapult 2 tiles away, when A sends `CityStrike`, then the Catapult's strength is 35, it takes 20 (80 left) and gains 2 XP; a second `CityStrike` that turn is refused (`ERR_COMBAT_STRIKE_USED`).
15. **Capture.** Given B's city at 0 HP with walls 0, a B Swordsman and a B Builder inside, when A's Archer tries to enter, then it is refused (`ERR_MOVEMENT_CANNOT_CAPTURE`); when A's Warrior enters, then the Swordsman is removed (`cityLost`), the Builder becomes A's with its charges, the city has HP 100 and walls 0, `CityTransferred` (`captured`) is emitted, and the Warrior gains 10 XP. Given instead that A founded the city (`city.founder` = A), the same capture emits `CityTransferred` with `how` `returned` (CITY-820).
16. **Barbarian bonus.** Given difficulty Prince, when the human's full Warrior attacks a barbarian Warrior, then its strength is 25 (part "Difficulty against barbarians +5"), it deals 37 and takes 25; on Emperor, 30 and 30.
17. **XP and promotion.** Given A's Warrior with `xpBonusPct = 25` and 6 XP, when it destroys a Warrior, then it gains 6 XP (`floor(5 x 125 / 100)`), reaches 12 XP and level 2, `PromotionAvailable` is emitted, and a `Promote` that turn is refused (0 movement, `ERR_UNITS_NO_MOVES`). On A's next turn, when A sends `Promote` with `promo.urban_warfare`, then it is refused (needs Tortoise, `ERR_UNITS_PROMOTION_INVALID`); with `promo.battlecry`, then it is accepted, HP rises by 50 up to 100 and `moves = 0`.
18. **Upgrade.** Given A knows Iron Working and Apprenticeship but not Gunpowder, has a free Iron slot and 300 gold, and owns a Warrior with 12 XP and Battlecry on its land with movement, when A sends `UpgradeUnit`, then the unit becomes a Man-at-Arms for 210 gold (the treasury falls from 3000 to 900 tenths), keeps its `UnitId`, XP, Battlecry and HP, has `moves = 0` and `maxMoves` 8, holds an Iron slot, and `UnitUpgraded {gold: 2100}` then `UnitCreated (upgraded)` are emitted, with no `UnitRemoved`; with a -33% upgrade effect the cost is 140 (`floor5(pctOf(210, 67))`); with 200 gold the command is refused (`ERR_UNITS_NOT_ENOUGH_GOLD`). Given instead A is Rome without Apprenticeship, when its Warrior (0 charges) upgrades, then it becomes a Legion for 130 gold with `charges` 1 (`LEGION_CHARGES`, TILE-610); when that Legion later upgrades to a Man-at-Arms (90 gold), its `charges` become 0 (CIV-730).
19. **Obsolescence and slots per source.** Given a Medium map with 35 strategic tiles and 4 majors (`10 x 35 = 350 < 20 x 5 x 4 = 400`), A owning one improved Iron Mine and knowing Iron Working, when A opens a production list, then slots per source are 4, Swordsman is offered and Warrior is not; when the Mine is pillaged, then A has no Iron slots, Swordsman is not offered and Warrior is. Given the same map with 2 majors (`350 < 200` is false), then slots per source are 3.
20. **Shortage.** Given A has 2 Iron sources (8 slots) and Swordsmen with IDs 21 to 28, when one Mine is pillaged, then units 25 to 28 are unsupplied (unit 25 defends at 25), units 21 to 24 are unaffected, and the next `units` step emits `ResourceShortage {resource: res.iron, missingSlots: 4}`.
21. **Healing.** Given units at 50 HP that did not move, when the `units` step runs, then a land unit in A's territory reaches 65 (`UnitHealed {amount: 15}`), in B's territory 60, in A's City Center 70; a Frigate outside A's territory stays at 50 and in A's Harbor reaches 80; an embarked unit stays at 50; a unit that moved this turn does not heal.
22. **Pillage.** Given A's Swordsman at 60 HP with 8 Q4 on B's Farm, when it pillages, then `moves = 0`, it has 85 HP and `Pillaged` is emitted; on a tile of a civilization at peace with A, the command is refused (`ERR_DIST_NOT_AT_WAR`).
23. **Urban Defenses.** Given A's city with Renaissance Walls at 100/225, when A learns Steel, then the maximum becomes 300, the walls 175 and the city's strength falls by 9.
24. **Blockade.** Given B's coastal city at 150 HP whose 4 land neighbours hold A's melee units and whose 2 water neighbours (adjacent to each other) are empty with no A ship near, when the `cityDefense` step runs, then the city heals to 170; given an A Galley on one water neighbour, then the city is besieged and does not heal.
25. **Convoy.** Given A's Frigate and an embarked A Swordsman on one Coast tile, when B's Caravel attacks the tile, then the combat is against the Frigate; when the Frigate is destroyed, then the Caravel stays on its tile and the Swordsman becomes a valid target.
26. **Encampment.** Given A's city (best unlocked melee or anti-cavalry CS 45, Medieval Walls standing, 2 specialty districts, not the capital) with a flat Encampment at 100 HP holding a Pikeman, when B attacks that tile, then the target is the Encampment at strength 45 (35 + 6 + 4); given the Encampment at 0 HP and empty, when B's Knight enters it, then it and its buildings become pillaged and `DistrictCaptured` is emitted.
27. **Upkeep.** Given A owns a Warrior, 2 Archers and a Knight, when the gold step runs, then unit upkeep is 60 tenths; with `UNIT_UPKEEP_SCALE = 50`, 30. A city-state Spearman levied by A adds nothing (CS-730).
28. **Visibility.** Given B's Archer at (0,0), A's Warrior at (2,0) and Woods at (1,0), when the Archer attacks (2,0), then it is allowed if (2,0) is visible to B and refused (`ERR_COMBAT_TARGET_NOT_VISIBLE`) otherwise.
29. **Port embark and disembark (UNIT-330).** Given A knows Shipbuilding but not Navigation, A's full Horseman (16 Q4) on A's City Center at (0,0) and Coast at (1,0), (2,0) and (3,0), when it moves along [(1,0), (2,0), (3,0)], then the first step costs 4 Q4 and leaves `min(12, 8) = 8` Q4 with `maxMoves` 8, and it reaches (3,0) embarked with 0. Given instead the Horseman on a land tile that is not a City Center, when it steps onto Coast, then it is embarked with `moves = 0` and `maxMoves` 8 and the rest becomes a `goto`. Given an embarked A Swordsman with 8 Q4 at (1,0), when it moves to A's City Center (0,0), then it pays 4 Q4, `maxMoves` becomes 8 (land) and `moves = min(4, 8) = 4`.
30. **Stored maximum movement (UNIT-030, UNIT-160).** Given A's Heavy Chariot on flat grassland at the movement reset, then `maxMoves = 12` and `moves = 12`; when it steps onto Hills (8 Q4), then it has 4 Q4 and `maxMoves` stays 12, and a further step onto Hills with Woods (12 Q4) is refused (`ERR_MOVEMENT_NOT_ENOUGH_MOVES`). At the next reset on the Hills, `maxMoves = 8`; the step onto Hills with Woods is then allowed by full movement and leaves 0.
31. **Pathfinding with ZOC (UNIT-230).** Given the map of scenario 7 extended east (all flat grassland, explored, no other units), A's full Scout (12 Q4) at (0,0) and B's Spearman at (3,0), when `findPath(Scout, (5,-1))` runs, then it returns a 6-step path with turns [1, 1, 1, 2, 2, 2] that ends at (5,-1); every 5-step path to (5,-1) either crosses (3,0) or enters tiles adjacent to it mid-turn and would need at least 3 turns (a search ignoring ZOC would return one of them with turns [1, 1, 1, 2, 2]). For A's full Horseman (16 Q4, `ignoreZoc`) at (0,0), it returns a 5-step path with turns [1, 1, 1, 1, 2]. Running either search twice returns the identical path.
32. **Ship upgrade in a Harbor (UNIT-890).** Given A knows Steel, has a free Coal slot and 300 gold, and A's Frigate with movement on A's Harbor tile, when A sends `UpgradeUnit`, then it becomes a Battleship for 250 gold (`max(15, floor5(10 + 2 x (345 - 225)))`), holds a Coal slot and has `moves = 0`. The same Frigate on an unowned Coast tile is refused (`ERR_UNITS_UPGRADE_TILE`).
33. **Garrison (table 3.5).** Given B's Archer with `promo.garrison` and `fortifyTurns = 1`, when A's Swordsman attacks it, then its strength is 19 (15 + 4) on flat grassland, 29 (15 + 4 + 10) on a tile holding B's Campus, and 33 (15 + 4 + 4 + 10) on an unpillaged Fort.
34. **Capture by `MeleeAttack` (UNIT-740).** Given B's city at 0 HP with walls 0 and no units, its City Center flat with no river, and A's full Swordsman (8 Q4) on an adjacent flat tile without a road, when A sends `MeleeAttack` on the City Center, then the city is captured, the Swordsman stands there with 4 Q4, `attacksThisTurn` 0 and 10 XP, `UnitMoved {cause: 'order'}` and `CityTransferred (captured)` are emitted and no `CombatResolved`. Given a city-state's Swordsman in its place, the command is refused (`ERR_CS_UNIT_FORBIDDEN`, CS-150, checked before `ERR_MOVEMENT_CANNOT_CAPTURE` by UNIT-995).
35. **Walls bought at 0 HP (UNIT-650, UNIT-730).** Given B's city at 0 HP with no walls, when B buys `bld.ancient_walls`, then `wallHp` is 75, `cityStrength` has no wall part and B's `CityStrike` is refused (`ERR_COMBAT_CANNOT_STRIKE`); when A's Warrior then enters the City Center, the city is captured and `wallHp` becomes 0.
36. **XP context and barbarian cap (UNIT-820, UNIT-830).** Given A is suzerain of `cs.kabul` (`xp.pct` +100 with `combat.role {is: attack}`) and A's Warrior has 0 XP and `xpBonusPct` 0, when it attacks B's Warrior without destroying it, then it gains 8 (`floor(4 x 200 / 100)`); in a separate fight in which B's full Warrior attacks it and it survives, it gains 3 (Kabul's condition is false when defending). Given A suzerain of no city-state and A's Warrior with `xpBonusPct = 25` and 12 XP, when it destroys a barbarian Warrior, then it gains 1 (`min(1, floor(5 x 125 / 100))`), reaching 13; with 6 XP instead it gains 6.
37. **Traders (UNIT-120, UNIT-210).** Given A's route Trader on an unowned tile T, when A moves its Warrior and then its Builder onto T, then both moves are legal and `checkInvariants` passes; when A sends `MoveUnit` or `SwapUnits` naming the Trader, then it is refused (`ERR_UNITS_TRADER_NO_MOVE`); when B (at war, not immune) moves a Swordsman onto T after A's units have left, then the Trader is plundered (TRADE-710).
38. **Barbarian sack (UNIT-740, UNIT-400).** Given AI-controlled B's city (not the capital, flat, no walls, no districts, B's best unlocked melee or anti-cavalry CS 20) at 10 HP with B's Warrior in the City Center, and a full barbarian Swordsman (35) on an adjacent flat tile with no river between, when the Swordsman sends `MeleeAttack` on the City Center, then the city's strength is 10 (`max(20 - 10, 20) - 10`, wound penalty 10 at 5%), d = +25, the city takes 10 (0 HP) and the Swordsman 11 (89 left, `moves = 0`) in one `CombatResolved`; the capture condition is met by the advance, so combat emits `SackTriggered {city, unit: the Swordsman}` and the Swordsman does not enter (no `UnitMoved`), gains no XP, and no `UnitRemoved` for the Warrior and no `CityTransferred` are emitted; world.md's reaction then applies WORLD-330 (the city stays B's at 100 HP, the Warrior stays, the Swordsman is removed with cause `consumed`). Given instead the city already at 0 HP with no units inside and a full barbarian Warrior adjacent, when the Warrior sends `MoveUnit` onto the City Center, then the command is accepted, `SackTriggered` is emitted and the Warrior neither enters nor pays the step; a barbarian Archer's `MoveUnit` there is refused (`ERR_MOVEMENT_CANNOT_CAPTURE`).
39. **Barbarian movement limits (UNIT-180, UNIT-190, UNIT-320, UNIT-390, UNIT-580).** Given difficulty Chieftain (`barbarianBorderTurn` 20) and turn 19, a raider whose `world.homes` entry is a camp stands on an unowned tile next to the human's Warrior, which stands on a tile the human owns: its `MeleeAttack` on the Warrior (`ERR_COMBAT_BORDER_GRACE`) and its `MoveUnit` onto any human-owned tile (`ERR_MOVEMENT_BORDERS`) are refused, while a rebel (home entry a city) may attack the Warrior; if the raider destroys AI-controlled C's unit standing on a human-owned tile, it stays on its own tile (no advance); on turn 20 the raider may enter and attack. On Prince, a raider enters a tile of major B, which has met no one, while A's Scout (A has not met B) is refused (`ERR_MOVEMENT_BORDERS`). A barbarian Warrior next to a camp whose `guard` is set cannot step onto it (`ERR_MOVEMENT_IMPASSABLE`) or pass through it, and `findPath` to a tile beyond the camp returns a path that avoids the camp tile; once the guard is killed (`guard` null) the step is legal. With 4 living majors of which 1 knows Navigation, a barbarian Galley's step onto Ocean is refused (`ERR_MOVEMENT_OCEAN`); with 2, it is legal. While `villageOffers[A]` is not null, A's Scout stepping onto a second village tile, or a `SwapUnits` that would put an A unit on one, is refused (`ERR_WORLD_VILLAGE_PENDING`); after `ChooseVillageReward` the step is legal.
40. **Strength metric (section 8).** Given A in the Classical era owning a Swordsman at 50 HP on land, an embarked Swordsman at 100 HP, a full Archer and a Builder, when `militaryPower(state, A)` is read, then it is 2798: `floor(1644 x 50 / 100) = 822`, plus 1644 for the embarked Swordsman (its base CS 35, not `AI_POWER_X100[15]` from its embarked defence), plus 332 for the Archer (CS 15, not RS 25, which would give 739), plus nothing for the Builder.
41. **Great-person range grants (UNIT-865, UNIT-860).** Given A activates Timur (`promote 1 (land)`, then `heal (land)`, great-people.md table 3.4) on tile G, with A's Warrior at distance 2 from G (5 XP, 40 HP), A's embarked Swordsman at distance 1 (35 XP, 60 HP), A's Galley at distance 1 (50 HP), A's Archer at distance 3 (0 XP, 50 HP) and B's Warrior at distance 1 (0 XP, 50 HP), when the two `EffectGranted` events (`target = {kind: 'tile', tile: G, civ: A}`) are applied, then A's Warrior has 10 XP and 100 HP and A's Swordsman 60 XP and 100 HP, `PromotionAvailable` is emitted for each, `UnitHealed` with `amount` 60 for the Warrior and 40 for the Swordsman, and their `moves` and orders are unchanged; the Galley (naval), the Archer (distance 3) and B's Warrior keep their XP and HP.
42. **Setup units move on turn 1 (UNIT-090).** Given an Emperor setup in which AI-controlled B (a civilization with no `moves.flat` effect) and one city-state are created, when `createGame` returns, then B's Settler, both Warriors and Builder have `moves = maxMoves = 8` and its Scout 12, and the city-state's Warrior and Archer 8 each, all with `fortifyTurns = 0` and no order (VIC-110, CS-080; architecture.md T20 checks the same in a spectator game).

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
- **Modifiers.** Civ VI values (combat.md 1.2) with BBG's single +4 fortification, made automatic to cut micromanagement; flanking from turn 1. Package F3 (`siege_grid5_out.md`) takes the Medieval AI army mix from 0% to 100% capture within 15 turns and the Industrial two-siege army from 0% to 100%, and lets three Artillery take a Modern city in 6 turns; an Ancient walled hills capital held by a Spearman falls to 4 Warriors and 2 Archers in 62% of runs within 15 turns (median turn 14), against 20% under combat.md's rules as written (column B0), so an early rush is a gamble rather than a certainty. Bombard -17 is extended from land units to all units so siege stays anti-structure.
- **Cities.** combat.md 3.7. B from units unlocked answers "strength jumps"; districts toughen developed cities. The G term counts only melee and anti-cavalry garrisons (ruling B9's "garrisons should be melee or anti-cavalry"); Garrison's strike bonus keeps ranged garrisons useful. Encampments have no wall layer ("tedious" complaint). Urban Defenses replace the built tiers, so Steel never adds strength (otherwise the Modern rows of `siege_grid5_out.md` fall back to 0%). "Walls destroyed" on capture is read as wall HP 0 with buildings kept, as in Civ VI, regenerating without a project.
- **Winner survives.** The research does not settle simultaneous death; a 1-HP winner removes an empty-tile case and favours decisive attacks.
- **Healing.** Civ VI amounts; 10 in enemy land (combat.md 3.4: no medics); ships per late-units-naval.md 3.9; embarked units 0 (water is dangerous; the AI escorts poorly).
- **XP and promotions.** Civ VI's formula, cap, city values and barbarian rule; Civ V thresholds because 200 turns give fewer fights (combat.md 3.5). Trees from combat.md 3.5 and Thrust working both ways. Garrison keeps Civ VI's "+10 in a district" (combat.md 1.4) with Forts added; combat.md 3.5's "city, Encampment or fort" adds nothing inside a City Center or a standing Encampment, whose units cannot be attacked (UNIT-440), so the bonus acts on other district tiles, 0-HP Encampments, Forts and the Alhambra, and is never tied to automatic fortification (which would give every idle ranged unit +14 anywhere, against the ranged-dominance feedback). Marauding is Civ VI's "+7 against units in a district" plus cities and Encampments, written as two effects because `when` lists are AND-only (ARCH 3.8). `xpBonusPct` reproduces Civ VI's "units trained in this city".
- **Upgrades.** Civ VI's `10 + 2 x difference`, minimum 15, on A1 costs, jumping to the newest available type (combat.md 3.6, late-units-naval.md 3.6): about 17% of the purchase price, Civ VI's ratio; Vox Populi's rise was rejected by players.
- **Obsolescence.** Ruling B10 applied to any later type of the line, so no Warriors are trained beside available Musketmen.
- **Strategic slots.** Civ V counting (late-units-naval.md 3.7). Ruling B10's "4 per source when a civ averages fewer than 2 sources per type" is a whole-map test at game start; a per-civilization test would cut total slots when a civilization gains a source. With map.md table 3.8's totals (Small 23 to 24, Medium 35 to 37, Large 46 to 48 strategic tiles), 3-civilization Small games (`10 x 24 = 240 < 300`) and 4-civilization Medium games (`370 < 400`) get 4 slots per source and every other setup gets 3. The threshold is stored in tenths (`_X10`) so that its 1.5 to 2.5 tuning range stays integer. The penalty falls on excess units only (highest IDs), proportional like GS but readable.
- **Movement and embarkation.** Civ VI rules (tech-arch.md 1.2, 3.6) with river +2 MP (`MOVE_COST_RIVER`, owned by tiles-improvements.md); `maxMoves` is stored because position-dependent bonuses (Heavy Chariot, Great General aura) would otherwise change the full-movement test after the unit or the General moves; a port keeps the remaining movement but caps it at the new state's maximum, so ports speed up landings without turning a fast land unit into a fast boat (Civ VI's port rule leaves this unspecified); stopping on a newly seen enemy is Civ behaviour; ships share City Centers with land units as in Civ V and VI. Embarkation, embarked defence 15/40/50/60 (a same-era melee ship deals 55 to 67 instead of 82 to 100) and strict convoys follow late-units-naval.md 3.8 and ruling B9; embarked attacks are open to every melee-capable class (the report says "melee class"; Civ VI lets cavalry and anti-cavalry attack from the water too), and City Centers also cover adjacent water so ports resist blockade-running.
- **Costs and pacing.** Ruling A1. The economy check found current-era units take 6 to 9 turns in the capital and a 22-unit domination army stays solvent with Civ VI per-unit upkeep; the military check's production model (`roster_out.md`) shows Knight, Bombard, Artillery and Tank at about 10 to 11 turns in a capital with an Encampment (section 12).

## 12. Tuning notes

- **Watch:** share of AI-only games with a city changing hands before turn 100 (target at least half, combat.md 3.10); median siege length per era for the ruling B11 template (8 turns or less); units lost per capture; Modern units per AI (about 25 or fewer); upkeep share of gold income (domination profile solvent at T150); share of gated units unsupplied; build turns of current-era units in the capital (ruling A17: 6 to 9).
- **Move first:** `UNIT_UPKEEP_SCALE` to 50 if AI treasuries go negative (ruling A6); slots per source if over 10% of gated units are unsupplied or gating never binds; `SIEGE_VS_STRIKE_BONUS` and `WALL_HP_*` if sieges miss 8 turns; `WALL_RATE_MELEE_ANCIENT` to 33 if Classical rushes take walled capitals too easily; `EMBARKED_DEFENCE_*` if over 30% of AI embarked units die to ships.
- **Then:** `HEAL_OTHER` if sieges stall from retreats; `XP_THRESHOLDS` if surviving units average under one promotion by T100; `UPGRADE_GOLD_SCALE` if upgrades take over 25% of a warring AI's gold.
- **Do not move:** unit CS, RS and movement (they encode Civ VI's tested gaps) or the roster (REG-300). If siege or heavy units exceed 10 build turns in a capital in simulation, report it against ruling A1 rather than changing costs here.
