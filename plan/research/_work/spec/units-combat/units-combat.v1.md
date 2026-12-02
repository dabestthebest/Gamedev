# Units, movement, combat, promotions and strategic resources (UNIT)

The military and civilian units of version 1 and every rule that moves them, makes them fight, heals, promotes and upgrades them, and limits them through upkeep and strategic resources. Also city and Encampment combat (city strength, walls, ranged strikes, capture), Forts, pillaging by units and the unit orders. Content IDs come from `content-registry.md`; tech homes from `technology.md`. Unique units are specified in `civilizations.md` but follow every rule here; AI tactics are in `ai.md`.

## 1. Purpose and player experience

Units are how a civilization explores, settles, defends and conquers, and war is the domination victory's only road (decisions.md 3; canonical ruling A14). The system should feel like Civ VI's tactical layer, one military unit per tile on a hex map (decision 2), with fewer clicks, fewer hidden numbers and an AI that can still fight.

| Player complaint (research) | Answer in this document |
|---|---|
| "The AI cannot fight under 1UPT"; traffic jams and the carpet of doom (combat.md 2; player-feedback.md) | No support units, no corps, no air units; pass-through movement and swaps (UNIT-140, UNIT-150); automatic fortification (UNIT-490); self-repairing walls instead of a repair project (UNIT-720); enemy-land healing of 10 (UNIT-790); one Breakdown-based `predict` shared by the AI and the preview (UNIT-560) |
| Opaque combat numbers (player-feedback.md "DO explain every number") | One integer damage table, a narrow ±10% roll and a preview that shows the 90%/110% band and every modifier line (UNIT-550, UNIT-560, section 7) |
| Walled Civ VI cities are "a get out of jail free card" and conquest is tedious (combat.md 2) | Wall HP 75 per tier (BBG), the wall strength bonus only while walls stand, Urban Defenses with no strength bonus, siege units +10 against city strikes, melee at 50% against Ancient Walls, Artillery in the Industrial era (canonical rulings B9, F3; UNIT-650 to UNIT-670) |
| City strength "magically jumps" with the strongest unit ever built (combat.md 2) | City strength from units *unlocked* by tech, garrison, walls, districts, hills and capital (UNIT-630, UNIT-640) |
| Early siege is weak; rams do the work (combat.md 2) | Siege deals full damage to walls; the ram effect is built into melee against Ancient Walls (UNIT-660) |
| Anti-cavalry overpriced, heavy cavalry underpriced (combat.md 2) | Pikeman 130, Knight 175 (table 3.1) |
| Units "obsolete before use" (tech-pacing.md poll, 56%) | Cheap upgrades straight to the newest unit of the line, "Upgrade all" (UNIT-880 to UNIT-910) |
| Pillage has no downside (combat.md 2) | Pillage heals 25, not 50, and only at war (UNIT-970) |
| Navies feel optional; the AI ignores the sea (late-units-naval.md 2) | Blockade needed to besiege a coastal city (UNIT-700), naval coastal raids (UNIT-970), convoys, embarked defence by era (UNIT-350, UNIT-370) |
| GS strategic stockpiles "underwhelming" and easy to game (late-units-naval.md 2) | Civ V-style supply slots: no stockpiles, no fuel (UNIT-920 to UNIT-960) |
| Late-game war is "a unit-moving chore" (late-units-naval.md 2) | Upkeep that limits army size, "Upgrade all", optional scout automation, no air layer, wars resolved by siege within about 8 turns (ruling B11) |

## 2. Rules

### 2.1 Units and classes

- **UNIT-010** Every unit has a type from table 3.1 (military) or table 3.2 (civilian), a class from table 3.3 and a domain (`land` or `naval`). Military classes are the nine of table 3.3 whose Military column is "yes"; `uclass.civilian`, `uclass.religious` and `uclass.great_person` are civilian classes. Every unit has `UNIT_MAX_HP` (100) maximum hit points. A unit type's statistics (CS, RS, bombard, range, movement, sight, cost, resource, upkeep, upgrade target) are those of its row; a unique unit's row is in `civilizations.md` and obeys REG-110 (it takes the replaced unit's place in its upgrade line, class and obsolescence).
- **UNIT-020** The era of a unit type is the Era column of its registry row (REG-130). "Melee-capable land classes" means `uclass.melee`, `uclass.anti_cavalry`, `uclass.light_cavalry`, `uclass.heavy_cavalry` and `uclass.recon`. "Cavalry" means light or heavy cavalry. "Ships" means units of `uclass.naval_melee` or `uclass.naval_ranged`.
- **UNIT-030** A unit's maximum movement in quarter points (Q4) is computed whenever movement is reset (UNIT-250) and when the unit is created: `maxMoves = 4 x (base + sum of moves.flat effects that apply)`, where `base` is the type's Move column, or the embarked movement of UNIT-340 while the unit is embarked. A Heavy Chariot (`unit.heavy_chariot`) adds `HEAVY_CHARIOT_FLAT_BONUS` (1) to `base` when its tile at that moment is land without Hills, Woods, Rainforest or Marsh.
- **UNIT-040** A unit's sight is its type's Sight column plus `sight.flat` effects; an embarked unit has sight `EMBARKED_SIGHT` (2). Visibility and line of sight are computed by `map.md` from these values.

### 2.2 Availability, placement, upkeep and disbanding

- **UNIT-050** A unit type is **available** to a civilization when all hold: its tech is known (or its "Unlocked by" is `start`); REG-110 allows it for the civilization; and either it needs no strategic resource or the civilization has at least one free slot of that resource (UNIT-940).
- **UNIT-060** `canTrain(civ, type, city)`, for military types, is true when: the type is available (UNIT-050); no later unit in the type's upgrade line (table 3.4) is available (**obsolescence**, canonical ruling B10); and, for a ship, the city's City Center is adjacent to a Coast, Ocean or Lake tile or the city has a completed Harbor. The production list, `SetQueue` and `PurchaseItem` (cities.md) accept a military unit only when `canTrain` is true. `canTrain` returns a `Validation` whose reason names the failed condition. Civilian, religious and great-person units are produced under their owning documents' rules (table 3.2).
- **UNIT-070** When a queued military unit completes in the production step, or one is bought, its resource condition (UNIT-050) is checked again. If it fails, the unit is not created, its production stays stored at its full cost and it completes in the first later production step in which a slot is free; a purchase is refused. A unit queued before its type became obsolete still completes; obsolescence only stops new queue entries and purchases.
- **UNIT-080** A new unit of a city is placed on the first tile of this list on which it may stand (stacking UNIT-120 to UNIT-140, domain and passability UNIT-180, UNIT-360): land military unit: the city's completed Encampment tile if its HP is above 0, then the City Center; ship: the city's Harbor tile, then the City Center (UNIT-130); civilian: the City Center. If none is free, the tiles at distance 1, 2 and 3 from the City Center are tried in ring order (architecture.md ARCH-260), then by ascending tile index within a ring; only tiles owned by the civilization or unowned qualify. If still none, a produced unit waits as in UNIT-070, a purchase is refused, and a unit granted by another document (village, great person, wonder) is searched for out to distance 6 and is lost if no tile is found.
- **UNIT-090** Movement of new and changed units: a unit created in the production step or at turn start has full movement on the next turn; a unit bought, granted or spawned during its owner's turn has `moves = maxMoves` at once; a captured civilian and an upgraded unit have `moves = 0` for the rest of the turn. A new unit has `fortifyTurns = 0`, no order and `xpBonusPct` set by UNIT-830.
- **UNIT-100** **Upkeep.** In the gold round step (cities.md) each major civilization pays `unitUpkeep = floor(sum over its living units of upkeep10 x UNIT_UPKEEP_SCALE / 100)` tenths of gold, where `upkeep10` is ten times the type's Upkeep column, then applies `cost.pct` effects of item class `unitUpkeep` (one percentage step, floored, ARCH-470). Units of city-states, Free Cities and barbarians pay none. The result is a `Breakdown` with one part per unit type ("Archer x2: 2"). Deficit disbanding is cities.md's.
- **UNIT-110** **Disband** (`DisbandUnit`): an own unit is removed at once on its owner's turn, whatever its movement; no gold or production is refunded; its resource slot is freed. Event `UnitRemoved` (cause `disbanded`).

### 2.3 Stacking

- **UNIT-120** Every tile has a military slot and a civilian slot. On a land tile the military slot holds at most one land military unit and the civilian slot at most one civilian, religious or great-person unit. All units on one tile belong to one civilization. A Trader running a route is outside both slots and may share any tile (trade.md moves it).
- **UNIT-130** On a water tile: at most one ship, at most one embarked military unit, at most one embarked civilian unit, and at most two units in all (so a ship may carry one embarked unit of either kind: the **convoy**). A Harbor district tile is a water tile for movement and stacking (land units on it are embarked). A City Center adjacent to water also has a naval slot that holds at most one ship of its owner, besides its land military and civilian slots (Civ V and Civ VI ports). `checkInvariants` (ARCH-310) enforces UNIT-120 and UNIT-130.
- **UNIT-140** **Pass-through.** A unit may step onto a tile whose matching slot holds an own unit only if, in the same command, it can also make the next step of its path (enough movement after this step, not locked by zone of control on this tile, next tile legal). A step that would end a move on such a tile is illegal, so the unit stops before it.
- **UNIT-150** **Swap** (`SwapUnits`): two own units of the same slot on adjacent tiles exchange tiles when each can legally enter the other's tile with its current movement (UNIT-160 to UNIT-190, ignoring the other unit). Each pays its own step cost and the zone-of-control rule applies to each.

### 2.4 Movement

- **UNIT-160** Movement is stored in Q4 (1 MP = 4). A step's cost is paid before entering. A step is allowed when `cost <= moves`, or when the unit has full movement (`moves == maxMoves`) and `moves > 0`, in which case `moves` becomes 0. A unit with `moves == 0` or `movementLocked == true` cannot step.
- **UNIT-170** **Step cost** for a land unit between two land tiles: if both tiles have a road, the road cost of the mover's civilization from trade.md's road tiers (tier 1 and 2: 1 MP; tier 3: 0.5 MP; tier 4: 0.25 MP), plus `RIVER_CROSSING_COST` (2 MP) if a river edge is crossed and the civilization's road tier is 1; otherwise `moveCost(destination)` from tiles-improvements.md (flat 1, +1 for Hills, +1 for Woods, Rainforest or Marsh) plus `RIVER_CROSSING_COST` if a river edge is crossed. `woodsCost1` makes Woods and Rainforest add 0, `hillsCost1` makes Hills add 0 (recon promotions, table 3.5). Water steps cost 1 MP (UNIT-330, UNIT-380).
- **UNIT-180** **Impassable** for every unit: Mountains, impassable natural wonders and Ice (tiles-improvements.md, world.md). For land units not embarked: water, except by embarking (UNIT-310). For ships: land, except own City Centers (UNIT-360). A City Center may be entered only by its owner's units, except by capture (UNIT-740). An Encampment may be entered only by its owner's units, except by occupation (UNIT-690).
- **UNIT-190** **Borders.** A unit may enter a tile owned by another major civilization only if the two are at war, the owner grants open borders to the unit's civilization or the two are allied (diplomacy.md), or the unit is a Trader or a religious unit. Tiles of city-states may be entered freely. Free Cities and barbarians are at war with everyone (UNIT-460).
- **UNIT-200** **Expulsion.** When a unit stands on a tile it may no longer occupy under UNIT-180 or UNIT-190 (open borders or alliance ended, peace signed, tile changed owner), the movement system's exported `relocateIllegalUnits(state, ctx, civs)` moves it, at the end of the command or round step that caused it, to the nearest tile by hex distance on which it may stand (ties: lowest tile index), with `UnitMoved` (cause `expelled`). Diplomacy.md and cities.md call it when they change those rights.
- **UNIT-210** **`MoveUnit` execution.** The path is walked step by step; each step must satisfy UNIT-120 to UNIT-190, UNIT-290 and UNIT-310 to UNIT-380. The move stops when movement runs out, when the next step is illegal, after a step that sets `movementLocked`, after an embark or disembark that costs all movement, and after a step that makes an enemy military unit visible to the mover's civilization that was not visible before. Any unwalked remainder becomes a `goto` order with the path's last tile as target. A command whose first step is illegal is refused.
- **UNIT-220** **Entering a tile:** subtract the cost; set `movedTurn` to the current turn and `fortifyTurns = 0`; apply zone of control (UNIT-290); capture a lone enemy civilian there (UNIT-760); then the reactions of other systems run (villages and camps: world.md; trader plunder: trade.md).
- **UNIT-230** **Pathfinding selectors** (`rules/movement/selectors.ts`): `reachable(unit)` returns every tile the unit can end on this turn with its remaining Q4, obeying UNIT-140 to UNIT-190 and UNIT-290 to UNIT-380; `findPath(unit, target)` returns the cheapest multi-turn path as A* with priority `turns x 1000 + Q4 spent`, rolling to the next turn when a step costs more than the remaining movement and the unit does not have full movement, and returns per-step turn numbers. Tiles the civilization has never explored cost 1 MP and are assumed passable land (for land units) or Coast (for ships); visible enemy units and remembered foreign cities block. The heuristic is hex distance times the cheapest step the civilization can have (4 Q4 without roads, the road tier cost with roads), so it never overestimates.
- **UNIT-240** **`goto` orders** store the target and path. When the controller dispatches them (ARCH-510) the stored path is used while its next step is legal; otherwise `findPath` is run again; if no path exists, the order is cleared and `UnitOrderChanged` (order `none`) is emitted, which ui-ux.md notifies.
- **UNIT-250** **Movement reset** happens in the `units` round step (UNIT-990 ordering): `moves = maxMoves` (UNIT-030), `attacksThisTurn = 0`, `movementLocked = false`.
- **UNIT-260** Units may not end a step on a tile with units of another civilization, except to capture a lone enemy civilian (UNIT-760), and may not pass through such tiles.

### 2.5 Zone of control

- **UNIT-270** **Sources** of zone of control (ZOC), exerted only against units of civilizations at war with the source's owner: a land military unit of a class whose "Exerts ZOC" column is "yes" (table 3.3), or with the `exertZoc` flag (Suppression), that is not embarked; a ship; every City Center; an Encampment with HP above 0 that is not pillaged.
- **UNIT-280** **Covered tiles:** a land unit source covers the adjacent land tiles; a ship covers the adjacent water tiles; a City Center covers all adjacent tiles; an Encampment covers the adjacent land tiles. A land tile is not covered across a river edge between it and the source. Visibility does not matter: a hidden enemy still exerts ZOC.
- **UNIT-290** **Effect:** a unit that enters a covered tile, unless it ignores ZOC, gets `movementLocked = true` if it is a military unit (it keeps its remaining movement for attacks, pillaging and orders but cannot step again this turn) or `moves = 0` if it is civilian. A unit that starts its turn on a covered tile may leave it; entering another covered tile locks it again.
- **UNIT-300** **Exemptions:** units with the `ignoreZoc` flag (light and heavy cavalry, table 3.3) and Traders ignore ZOC. The advance after a melee kill (UNIT-580) is always allowed, and then locks as in UNIT-290.

### 2.6 Embarkation and naval movement

- **UNIT-310** **Who may embark:** Builders and Traders once their civilization knows `abl.embark_civilian` (`tech.sailing`); every land unit once it knows `abl.embark_land` (`tech.shipbuilding`). A land unit embarks by stepping onto a water tile and disembarks by stepping onto a land tile; `Unit.embarked` records the state.
- **UNIT-320** **Coast and Ocean:** ships and embarked units may enter Coast and Lake tiles; they may enter Ocean only once their civilization knows `abl.ocean` (`tech.navigation`). This applies to every ship, including Galleys and Quadriremes.
- **UNIT-330** **Embark and disembark cost:** the step costs all remaining movement (`moves = 0`), whatever the terrain, and is allowed whenever `moves > 0`. **Port exception:** if the land tile of the step is an own City Center or the water tile is an own Harbor district tile, the step costs `EMBARK_PORT_COST` (1 MP) and the unit keeps its remaining movement.
- **UNIT-340** **Embarked movement** (the `base` of UNIT-030 while embarked): `EMBARKED_MOVES_BASE` (2); 3 once the civilization knows `abl.embark_move_3` (`tech.navigation`); 4 once it knows `abl.embark_move_4` (`tech.steam_power`); plus `moves.flat` effects whose condition is `embarked` (for example England, civilizations.md). Each water step costs 1 MP.
- **UNIT-350** **Embarked units** defend with the embarked defence of their owner's era (table 3.8, `EMBARKED_DEFENCE_*`) in place of CS; get no terrain, fortification or support modifiers; do not heal; do not exert ZOC; cannot fortify, pillage, upgrade or make ranged attacks. An embarked unit of a melee-capable land class may melee-attack an adjacent land tile (UNIT-400) with the amphibious penalty (UNIT-480).
- **UNIT-360** **Ships** are built in cities as UNIT-060 says. A ship may enter its owner's City Center when that City Center is adjacent to water, and may leave it onto any adjacent water tile, so a City Center joins two water bodies. A ship in a City Center occupies its naval slot (UNIT-130) and cannot be attacked (UNIT-440). Ships never enter other land tiles.
- **UNIT-370** **Convoy defence:** an attack on a water tile holding a ship and an embarked unit targets the ship; the embarked unit can be targeted only when no ship of its civilization is on the tile. When a melee attack destroys the ship, the attacker advances only if what remains is an embarked civilian, which it then captures or destroys (UNIT-760).
- **UNIT-380** Ships pay 1 MP per water tile and 1 MP to enter an own City Center; rivers do not affect them.

### 2.7 Attacks

- **UNIT-390** **Common requirements** for `MeleeAttack` and `RangedAttack`: it is the attacker's owner's turn; the attacker is a military unit with `moves > 0` and `attacksThisTurn` below its limit (1, or 2 with `extraAttack`); the target belongs to a civilization at war with the attacker's owner (UNIT-460). Civilian, religious and great-person units are never attack targets; they are captured by entry (UNIT-760). An attack sets `attackedTurn` to the current turn, `fortifyTurns = 0`, and adds 1 to `attacksThisTurn`.
- **UNIT-400** **Melee targets** (an adjacent tile):

| Attacker | May melee-attack |
|---|---|
| Melee-capable land unit on land | an adjacent land tile holding an enemy military unit, an enemy City Center, or an enemy Encampment with HP above 0 |
| Embarked melee-capable land unit | the same targets on an adjacent land tile, with the amphibious penalty |
| Naval melee unit | an adjacent water tile holding an enemy ship or embarked unit; an adjacent land tile holding an enemy land military unit, an enemy City Center or an enemy Encampment |
| Ranged, siege, naval ranged units; civilians | no melee attacks |

A `MeleeAttack` on an enemy City Center whose HP is 0 is resolved as a capture without combat (UNIT-740) when the attacker may capture; otherwise it is refused.

- **UNIT-410** **Ranged targets:** a unit of class ranged, siege or naval ranged, not embarked, may attack a tile within its range (hex distance `<= range + sum of range.flat effects`) that is visible to its civilization (canonical ruling B9: line of sight does not block in version 1) and holds an enemy military unit, an enemy City Center whose HP is above 0, or an enemy Encampment whose HP is above 0. Ranged classes make ranged attacks (RS); siege makes bombard attacks (bombard strength).
- **UNIT-420** **Movement cost of attacks:** an attack sets `moves = 0`, except for a unit with `moveAfterAttack` (light cavalry; Guerrilla, Elite Guard, Breakthrough), whose attack costs `ATTACK_COST_MOVE_AFTER` (1 MP; all remaining if less) and which may move and act afterwards.
- **UNIT-430** A siege unit cannot attack in a turn in which it has moved (`movedTurn` equals the current turn) unless it has `attackAfterMove` (Expert Crew). Every other class may move and then attack.
- **UNIT-440** Units standing in a City Center, and in an Encampment whose HP is above 0, cannot be targeted; an attack on that tile targets the city or the Encampment. Such units may attack out normally.
- **UNIT-450** On a land tile holding a military unit and a civilian, the military unit is the target; the civilian is affected only by capture (UNIT-760, UNIT-770). Convoys follow UNIT-370.
- **UNIT-460** War status comes from diplomacy.md. Barbarian (`faction.barbarian`) and Free City (`faction.free_city`) units and cities are at war with every other owner. Attacking any other owner's units or cities is refused.

### 2.8 Combat strength and damage

- **UNIT-470** Each combatant's strength in a combat is a `Breakdown` (ARCH-250) whose parts are added in this order: (1) **base**: CS when defending or melee-attacking; RS for a ranged attack; bombard strength for a bombard attack; the embarked defence (UNIT-350) for an embarked defender; the city or Encampment value of UNIT-630, UNIT-670 or UNIT-680; (2) class pairing (UNIT-510); (3) terrain, river and amphibious (UNIT-480); (4) fortification and Fort (UNIT-490); (5) flanking or support (UNIT-500); (6) attack-type modifiers (UNIT-520); (7) content effects (UNIT-530); (8) wound penalty (UNIT-540); (9) a `clamp` part raising a total below 1 to 1. A city or Encampment defending uses the parts of its own formula (UNIT-630, UNIT-680) instead of steps 2 to 8; a striking city or Encampment uses its strike strength (UNIT-670) and step 7. Melee uses the same two strengths for the damage in both directions.
- **UNIT-480** **Terrain, river, amphibious:** a defender on a land tile (not embarked, not in a City Center) adds the defence modifiers of its tile from tiles-improvements.md (Hills +3, Woods +3, Rainforest +3, Marsh -2, Floodplains -2, summed), in every kind of attack. A defender attacked in melee across a river edge adds `RIVER_DEFENCE_BONUS` (+5) unless the attacker has `ignoreRiverDefence`. An embarked unit attacking a land tile subtracts `AMPHIBIOUS_PENALTY` (-10) unless it has `ignoreAmphibious`.
- **UNIT-490** **Fortification:** a land military unit whose class fortifies (table 3.3), not embarked, adds `FORTIFY_BONUS` (+4) when defending if `fortifyTurns >= 1` or it stands on a Fort that is not pillaged. A land military unit on such a Fort also adds `FORT_DEFENCE_BONUS` (+4), whatever its class. `fortifyTurns` is set by UNIT-990; no order is needed.
- **UNIT-500** **Flanking and support** (unit against unit only, never against cities or Encampments): in a melee attack by a unit that is not embarked and does not cross a river edge, the attacker adds `FLANKING_BONUS` (+2) per other military unit of its civilization, of its domain and not embarked, adjacent to the defender (x2 with `doubleFlanking`). A defender that is not embarked, attacked in melee, adds `SUPPORT_BONUS` (+2) per other military unit of its civilization, of its domain and not embarked, adjacent to it (x2 with `doubleSupport`).
- **UNIT-510** **Class pairing** (melee combat only, attacking or defending): a `uclass.melee` unit against a `uclass.anti_cavalry` unit adds `MELEE_VS_ANTICAV_BONUS` (+5); a `uclass.anti_cavalry` unit against a light or heavy cavalry unit adds `ANTICAV_VS_CAVALRY_BONUS` (+10).
- **UNIT-520** **Attack-type modifiers:** a land ranged attacker (class `uclass.ranged`) subtracts `RANGED_VS_STRUCTURE_PENALTY` (-17) when the target is a city, an Encampment or a ship; a bombard attacker subtracts `BOMBARD_VS_UNIT_PENALTY` (-17) when the target is a unit (land, naval or embarked); a siege-class defender adds `SIEGE_VS_STRIKE_BONUS` (+10) against city and Encampment strikes (package F3). Naval ranged attackers have no modifier against cities.
- **UNIT-530** **Content effects:** every `combat.strength` effect (table 3.14) that `collectEffects` returns for the combatant and whose conditions hold in this combat adds its amount, as a part labelled with its source: promotions (table 3.5), the Great General and Great Admiral auras (great-people.md), civilization and leader abilities (civilizations.md), policies (culture-policies.md), beliefs (religion.md), dedications and ages (eras-ages.md), alliances (diplomacy.md). The **difficulty bonus against barbarians** (canonical ruling B5: Chieftain +7, Prince +5, King +2, Emperor 0; victory-flow.md owns the values) is a `combat.strength` effect of source `difficulty` for every combatant of the human civilization (unit, city, Encampment) whose opponent belongs to `faction.barbarian`. An unsupplied unit (UNIT-950) gets `SHORTAGE_PENALTY` (-10).
- **UNIT-540** **Wound penalty:** `woundPenalty = min(WOUND_PENALTY_MAX, floor((105 - pctHp) / 10))`, where `pctHp = floor(100 x hp / maxHp)` and `maxHp` is 100 for units, 200 for cities and 100 for Encampments. It is 0 at 96 to 100%, 1 at 86 to 95%, 7 at 30%, 10 at 1%. City and Encampment strikes have no wound penalty.
- **UNIT-550** **Damage:** with `d = clamp(S_attacker - S_target, -100, 100)` and `roll` an integer drawn by `int(rng.combat, COMBAT_ROLL_MIN, COMBAT_ROLL_MAX)` (90 to 110, inclusive), `damage = min(targetHp, max(COMBAT_MIN_DAMAGE, roundHalfUp(COMBAT_BASE_X100[d + 100] x roll, 10000)))`, where `COMBAT_BASE_X100` is the committed integer table `round(3000 x e^(d / 25))` (architecture.md ARCH-590; excerpt in table 3.10) and `roundHalfUp(a, b) = floor((2a + b) / 2b)`. `targetHp` is the target's current HP, or for a wall hit the uncapped value before UNIT-660 applies the rate. One roll is drawn per damage application, from the stored `combat` stream only (architecture.md Table 3.12), in this order: the damage to the target, then the retaliation.
- **UNIT-560** **Prediction:** `predict(state, ctx, attack)` returns both strength `Breakdown`s and, for each damage application, the damage at roll 90, 100 and 110 (each capped as in UNIT-550), the resulting HP or wall HP, whether a kill or capture is certain (roll 90 suffices), possible (roll 110 suffices) or impossible, and the XP each side would gain. It never draws from the RNG. The AI's `expectedDamage` is the roll-100 value.

### 2.9 Resolving attacks

- **UNIT-570** **Melee resolution:** compute both strengths, draw the damage to the defender, then the retaliation damage to the attacker (UNIT-550; retaliation uses `d = S_defender - S_attacker`), and apply both at once. A unit, city or Encampment at 0 HP is defeated. If the defender is defeated, the attacker keeps at least 1 HP (the winner survives). If the attacker reaches 0 HP and the defender was not defeated, the attacker is destroyed. Against a city with standing walls, UNIT-660 applies to the damage to the city.
- **UNIT-580** **Advance after a kill:** when a melee attack destroys the defending unit and no enemy military unit remains on the tile, a land attacker (embarked or not) moves into the tile at no movement cost, capturing or destroying any civilian there (UNIT-770); a naval melee attacker advances only onto a water tile. The step obeys UNIT-120 and sets `movedTurn`. Captures of cities and Encampments follow UNIT-740 and UNIT-690.
- **UNIT-590** **Ranged resolution** (ranged, bombard, city strike, Encampment strike): one damage draw to the target; no retaliation; the attacker does not move.
- **UNIT-600** **Events:** every attack emits one `CombatResolved` (architecture.md 3.10) with `kind` (`melee`, `ranged`, `bombard`, `cityStrike`, `encampmentStrike`), both `Combatant`s (strength totals, HP before and after, damage, XP gained, killed), the rolls in draw order and `wallsDamage`. Each destroyed unit emits `UnitRemoved` (cause `killed`, `by` = the other combatant's owner).
- **UNIT-610** **Kill counters** (ARCH-330, read by technology.md TECH-430): when a unit is destroyed in a melee or ranged combat, the owner of the other combatant, if that combatant was a unit, adds 1 to `combat.kills_total`; also to `combat.kills_barbarian` if the destroyed unit belongs to `faction.barbarian`; to `combat.kills_by_melee` if the killer's class is `uclass.melee`; to `combat.kills_by_heavy_cavalry` if it is `uclass.heavy_cavalry`; to `combat.kills_of_cavalry_by_anti_cavalry` if the killer is `uclass.anti_cavalry` and the destroyed unit is cavalry. Strikes, city retaliation, captured civilians, disbanding and other removals add nothing.
- **UNIT-620** XP from the combat is applied after damage (UNIT-810 to UNIT-830); destroyed units gain none.

### 2.10 City and Encampment combat

- **UNIT-630** **City HP and strength.** Every city has `CITY_MAX_HP` (200) HP. Its defensive combat strength is

  `cityCS = max(B - CITY_UNIT_OFFSET, G) + wallBonus + DISTRICT_CS x n + (hills ? HILLS_CITY_CS : 0) + (capital ? CAPITAL_CS : 0) + effects - woundPenalty(hp, 200)`

  with B from UNIT-640; G the base CS of the land military unit in the City Center if its class is `uclass.melee` or `uclass.anti_cavalry`, else 0; `wallBonus` from UNIT-650; n the city's completed specialty districts (every district type except `dist.city_center` and `dist.aqueduct`; uniques count); `hills` when the City Center is on Hills; `capital` when the city holds the Palace; `effects` the `combat.strength` effects for the city (UNIT-530). `CITY_UNIT_OFFSET` is 10, `DISTRICT_CS` 2, `HILLS_CITY_CS` 3, `CAPITAL_CS` 3.
- **UNIT-640** **B** is the highest CS among `uclass.melee` and `uclass.anti_cavalry` unit types the owner has unlocked by tech (REG-110 applied, resources ignored, obsolete types included): 20 at the start (Eagle Warrior 28 for the Aztecs). For a city-state or Free City, B uses the types unlocked by the techs that at least half of the living major civilizations know (the barbarian unit rule of canonical ruling B6).
- **UNIT-650** **Walls.** The wall tier of a city is the highest of `bld.ancient_walls` (1), `bld.medieval_walls` (2) and `bld.renaissance_walls` (3) built in its City Center (table 3.6). Maximum wall HP: 0, 75, 150 or 225 by tier; if the owner knows `tech.steel` (`abl.urban_defenses`), 300 for every city, walls built or not. `wallBonus = WALL_CS_PER_TIER (3) x tier` while `wallHp > 0` and the owner does not know Steel; otherwise 0 (canonical ruling B9, check packages C1 and U0). A city whose `wallHp > 0` has **standing walls**.
- **UNIT-660** **Wall layer:** while a city has standing walls, an attack on it computes damage against `cityCS` as usual, the city's HP is not reduced, and the walls lose `max(1, roundHalfUp(damage x rate, 100))`, floored at 0, with `rate` from table 3.7 by the attacker's class and the wall tier (Urban Defenses use the "Medieval and later" column). Damage beyond the remaining wall HP is lost. A melee attacker still takes full retaliation. When `wallHp` reaches 0, `WallsDestroyed` is emitted. Any damage to walls or HP sets `lastDamagedTurn` to the current turn.
- **UNIT-670** **City ranged strike** (`CityStrike`): on its owner's turn, a city with standing walls whose `strikeTurn` is not the current turn may attack one tile within `CITY_STRIKE_RANGE` (2) of its City Center, visible to its owner and holding an enemy military unit (ships and embarked units included; never cities or Encampments). Strike strength: `max(CITY_STRIKE_MIN_RS, best RS among uclass.ranged types the owner has unlocked)` (UNIT-640's rule for city-states and Free Cities), plus `GARRISON_STRIKE_BONUS` (+5) if the land military unit in the City Center has `strikeSupport` (Garrison), plus city `combat.strength` effects that apply to strikes. Resolution is UNIT-590; `strikeTurn` is set to the current turn.
- **UNIT-680** **Encampment combat.** A completed Encampment has `ENCAMPMENT_MAX_HP` (100) HP (`District.hp`). Its CS is UNIT-630's formula with `max(B - CITY_UNIT_OFFSET, G)` replaced by `B - CITY_UNIT_OFFSET`, `hills` read on its own tile and the wound penalty from its own HP; it has no wall layer, so damage reduces its HP. While its HP is above 0 and it is not pillaged it exerts ZOC, cannot be entered by enemies, protects units on it (UNIT-440) and may strike (`EncampmentStrike`) as UNIT-670, once per turn (`District.strikeTurn`), only while its city has standing walls; its strike strength is UNIT-670's with the `strikeSupport` bonus read from the unit on the Encampment tile.
- **UNIT-690** **Encampment at 0 HP:** it neither strikes nor exerts ZOC, and units on it can be attacked. An enemy unit of a melee-capable land class may enter it (by `MoveUnit` or by advancing, UNIT-580) when no military unit of its owner stands on it: the Encampment and its buildings become pillaged, its owner's civilians there are captured or destroyed (UNIT-760), and `DistrictCaptured {tile, by}` is emitted. It stays the city's district and is repaired through districts-buildings-wonders.md; repair restores its HP to 100.
- **UNIT-700** **Besieged:** a city (or Encampment) is besieged when every adjacent tile that is not impassable (UNIT-180) is either occupied by a military unit of a civilization at war with its owner or covered (UNIT-280) by a unit ZOC source (UNIT-270: a ZOC-exerting land unit or a ship) of such a civilization. Enemy City Centers and Encampments do not count. Water tiles count, so a coastal city is besieged only if enemy ships or units also cover its water neighbours.
- **UNIT-710** **Healing of cities and Encampments** (round step `cityDefense`): a city that is not besieged gains `CITY_HEAL` (20) HP up to 200; a completed, unpillaged Encampment that is not besieged gains `ENCAMPMENT_HEAL` (20) HP up to 100.
- **UNIT-720** **Wall regeneration** (same step, after healing): a city whose maximum wall HP is above 0, whose `wallHp` is below it, that is not besieged and whose `lastDamagedTurn` is null or at most the current turn minus `WALL_REGEN_DELAY` (3), gains `floor(maxWallHp / WALL_REGEN_DIVISOR)` (one third) wall HP, up to the maximum. There is no repair project for walls.
- **UNIT-730** **Wall HP changes:** when a walls building completes, `wallHp` rises by the HP that tier adds (75), up to the new maximum; when the owner learns Steel, every city's `wallHp` rises by `300 - previous maximum`; when a city changes owner, its maximum is recomputed for the new owner and `wallHp` becomes 0 on capture (UNIT-750) or `min(wallHp, new maximum)` otherwise.

### 2.11 Capture

- **UNIT-740** **City capture:** a city whose HP is 0 is captured by a unit of a civilization at war with its owner that enters its City Center: a land unit of a melee-capable class (embarked or not) or a naval melee unit adjacent to it, by `MoveUnit`, by `MeleeAttack` on the 0-HP city (UNIT-400), or by the advance after the melee attack that reduced its HP to 0. Entering costs the normal step cost (none for an advance). Ranged, siege and naval ranged attacks may reduce a city to 0 HP but never capture. Barbarian units never capture: world.md's sack rule applies.
- **UNIT-750** **Capture execution**, in this order: every military unit in the City Center is removed (`UnitRemoved`, cause `cityLost`); civilians there are captured or destroyed (UNIT-760); the capturing unit moves in; the city's HP becomes `CITY_CAPTURE_HP` (100), `wallHp` 0, `lastDamagedTurn` the current turn and `strikeTurn` null; then the engine helper `transferCity(city, captor, 'captured')` runs, and cities.md applies population loss, the keep/raze/liberate choice and the other consequences (`_check-completeness.md` G2). Wall buildings are kept. The capturing unit gains `XP_CITY_ZERO` unless the same attack already gave it that XP.
- **UNIT-760** **Civilian capture by entry:** a military unit (land, embarked or ship) that enters a tile whose only units are enemy civilians (at war) takes them: a Settler or Builder becomes the captor's (engine `transferUnit`, `UnitCaptured`; a Builder keeps its charges; `moves = 0`, order cleared); a Missionary or great-person unit is removed (`UnitRemoved`, cause `killed`); a Trader is plundered by trade.md. A barbarian captor removes every civilian instead. Entering does not end the captor's movement.
- **UNIT-770** Civilians on a tile whose military defender is destroyed are untouched until an enemy unit enters the tile; the advance after a kill (UNIT-580) is such an entry.

### 2.12 Healing

- **UNIT-780** **When:** in the `units` round step, every unit with `hp < 100` whose `movedTurn`, `attackedTurn` and `pillagedTurn` are all different from the current turn heals by the amount of UNIT-790 for the tile it stands on, up to 100. Embarked units do not heal. Barbarian healing follows world.md.
- **UNIT-790** **Amounts** (plus `heal.flat` effects that apply):

| Unit and tile | HP per turn |
|---|---|
| Land unit in an own City Center or own Encampment | `HEAL_OWN_DISTRICT` 20 |
| Land unit elsewhere in own territory or in the territory of an ally (diplomacy.md) | `HEAL_FRIENDLY` 15 |
| Land unit anywhere else (neutral or enemy territory) | `HEAL_OTHER` 10 |
| Ship in an own City Center or own Harbor tile | `HEAL_SHIP_PORT` 30 |
| Ship elsewhere in own territory | `HEAL_SHIP_OWN` 20 |
| Ship anywhere else | 0 (`HEAL_SHIP_AUXILIARY` 10 with `healAnywhere`) |

- **UNIT-800** **Other healing:** a promotion heals `PROMOTION_HEAL` (50) at once (UNIT-850); pillaging heals the pillaging land unit `PILLAGE_HEAL` (25), or the amount districts-buildings-wonders.md gives for the target (Entertainment Complex: 50); a naval coastal raid heals nothing. An unsupplied unit (UNIT-950) heals only in an own City Center or own Encampment (ship: own City Center or Harbor). HP never exceeds 100.

### 2.13 Experience and promotions

- **UNIT-810** **XP from a combat between two units:** each surviving unit gains `min(XP_PER_COMBAT_MAX, ratio + kindBonus + attackerBonus)` base XP, where `ratio = roundHalfUp(opponentBase x (opponent destroyed ? XP_KILL_MULT : 1), ownBase)` with each side's base strength from step (1) of UNIT-470, `kindBonus` is `XP_MELEE_BONUS` (2) in a melee combat and `XP_RANGED_BONUS` (1) in a ranged or bombard one, and `attackerBonus` is `XP_ATTACKER_BONUS` (1) for the attacker. Examples: a Warrior that attacks and destroys a Warrior gains 5; attacks without destroying, 4; an Archer shooting a Warrior, 3; a Warrior surviving a melee attack by a Warrior, 3.
- **UNIT-820** **Other XP:** a unit attacking a city or Encampment gains `XP_ATTACK_CITY` (3), or `XP_CITY_ZERO` (10) if that attack reduced it to 0 HP; capturing a city gives `XP_CITY_ZERO` (UNIT-750); a unit that survives a city or Encampment strike gains `XP_DEFEND_CITY` (2); a recon-class unit gains `XP_RECON_VILLAGE` (5) when it enters a tribal village and `XP_RECON_WONDER` (10) when world.md's `NaturalWonderDiscovered` names it as the discovering unit. Against a barbarian unit, a unit that already has at least `XP_LEVEL_2` (10) XP gains at most `XP_BARBARIAN_AFTER_LEVEL_2` (1) base XP per combat.
- **UNIT-830** **XP multiplier:** gained XP is `floor(base x (100 + xpBonusPct + sum of xp.pct effects that apply) / 100)`. `Unit.xpBonusPct` is fixed when the unit is trained or bought in a city: the sum of that city's `xp.pct` effects for the unit's domain (`bld.barracks` +25 and `bld.armory` +25 for land units, `bld.lighthouse` +25 for ships; districts-buildings-wonders.md); 0 otherwise. XP never exceeds `XP_MAX` (100). The units system exports `gainXp(state, ctx, unit, base, opponent)`, which every XP source uses.
- **UNIT-840** **Levels:** a unit's level is 1 plus the number of thresholds in `XP_THRESHOLDS` (10, 30, 60, 100) that its XP has reached; XP is never spent. **Pending promotions** = `level - 1 - promotions taken`; at most `MAX_PROMOTIONS` (4). When `gainXp` raises a unit's level, the units system emits `PromotionAvailable {unit}` at once (a reaction, not the round step).
- **UNIT-850** **`Promote`:** valid for an own military unit with a pending promotion and `moves > 0`, for a promotion of the unit's class (table 3.5) that it does not have and whose `requires` list is empty or contains a promotion it has. Effects: the promotion is appended to `promotions`; `hp = min(100, hp + PROMOTION_HEAL)`; `moves = 0`; the order is cleared; `UnitPromoted` is emitted. Promotion effects apply from that moment (movement, sight and range ones from the next reset).
- **UNIT-860** **Granted promotion levels:** the exported `grantPromotionLevel(state, ctx, unit)` raises a unit's XP to the lowest threshold above its current XP (no change at 100) and emits `PromotionAvailable`. Documents that grant "a promotion" use it (Terracotta Army in districts-buildings-wonders.md, great generals in great-people.md, the Emperor AI start in victory-flow.md).
- **UNIT-870** Promotions and XP are kept on upgrade (every line keeps its class). Civilian units have no XP and no promotions. Unique units use their class's tree.

### 2.14 Upgrades

- **UNIT-880** **Lines and target:** table 3.4 lists the upgrade lines. A unit's upgrade target is the last type after it in its line that its owner has unlocked by tech, that REG-110 allows, and that either needs no strategic resource, needs the same resource as the current type, or has a free slot (UNIT-940). If there is none, the unit cannot upgrade. The unit jumps straight to that target (no intermediate steps).
- **UNIT-890** **Conditions** for `UpgradeUnit`: an own military unit of a major civilization, on a land tile owned by its civilization, not embarked, with `moves > 0`, not unsupplied (UNIT-950), with an upgrade target, and with treasury gold at least the cost.
- **UNIT-900** **Cost** in gold: `max(UPGRADE_MIN_GOLD, floor5(pctOf(UPGRADE_BASE_GOLD + UPGRADE_DIFF_MULT x (cost(target) - cost(current)), UPGRADE_GOLD_SCALE + p)))`, where costs are the production costs of table 3.1 (uniques: their own costs), `p` is the sum of `cost.pct` effects of item class `upgrade` (for example a policy's -33), and `floor5` rounds down to a multiple of 5. With the initial constants: `max(15, floor5(10 + 2 x (cost difference)))`. The cost is a `Breakdown`.
- **UNIT-910** **Effects:** gold is paid; the unit's type becomes the target; HP, XP and promotions are unchanged; `moves = 0`; the order is cleared; a slot of the target's resource is taken and the old one freed if they differ; `UnitUpgraded {unit, from, to, gold}` is emitted, then `UnitCreated` with cause `upgraded` (so that technology.md's "own N units" predicates see it). "Upgrade all" (ui-ux.md) issues one `UpgradeUnit` per eligible unit, highest XP first (ties: lowest ID), until gold runs out.

### 2.15 Strategic resources

- **UNIT-920** **Sources:** a civilization's sources of a strategic resource (Horses, Iron, Niter, Coal, Oil) are the tiles it owns that hold that resource, revealed to it (TECH-510), with the matching improvement (Pasture, Mine, Mine, Mine, Oil Well or Offshore Platform; tiles-improvements.md) not pillaged; plus whole sources granted by city-state suzerainty (city-states.md) and deals (diplomacy.md), minus whole sources it has traded away.
- **UNIT-930** **Slots per source** for the whole game: `SLOTS_PER_SOURCE_LOW_SUPPLY` (4) if the map holds fewer than `STRATEGIC_SUPPLY_THRESHOLD x 5 x majors` strategic resource tiles (all five types, land and sea; `majors` = major civilizations at game start; threshold 2), otherwise `SLOTS_PER_SOURCE` (3) (canonical ruling B10). A civilization's slots of a resource = its sources of it x slots per source.
- **UNIT-940** **Use:** every living unit of the civilization whose type needs a resource (table 3.1 Resource column) holds one slot of it, wherever it stands. Free slots = slots - units holding. Training, buying and upgrading into a type that needs a resource require a free slot (UNIT-050, UNIT-070, UNIT-880). A slot is freed when the unit dies, is disbanded or upgrades into a type that does not use that resource.
- **UNIT-950** **Shortage:** when a civilization's units holding a resource outnumber its slots of it (source pillaged or lost, deal ended), the `missing = holding - slots` units of that resource with the highest IDs are **unsupplied**: `SHORTAGE_PENALTY` (-10) in every combat (UNIT-530), healing only as UNIT-800 allows, no upgrade. The state is derived, never stored; in the `units` round step one `ResourceShortage {civ, resource, missingSlots}` is emitted per civilization and resource with `missing > 0`.
- **UNIT-960** **Non-major owners:** units of city-states, Free Cities and barbarians need no strategic resource and pay no upkeep. Barbarian units gain no XP, never upgrade, never capture cities and remove civilians they capture (UNIT-740, UNIT-760); their camps, spawns, unit choice (best melee or anti-cavalry unit known by half the living majors, every third spawn ranged, never cavalry or siege; canonical ruling B6), sacking and behaviour are world.md's and ai.md's. City-state unit caps and levies are city-states.md's.

### 2.16 Pillage, Forts and orders

- **UNIT-970** **Pillage** (`Pillage`, owned by the districts system): a land military unit, not embarked, with `moves > 0`, pillages the improvement or district on its own tile when the tile is owned by a civilization at war with the unit's owner (barbarians and Free Cities: any civilization's tile). A naval melee unit with `moves > 0` may pillage an adjacent land tile under the same conditions (**coastal raid**). Cost: `PILLAGE_COST` (3 MP), or all remaining movement if less; 1 MP with `cheapPillage` (Depredation). The unit's turn continues. Healing per UNIT-800; `pillagedTurn` and `fortifyTurns = 0` are set. Roads cannot be pillaged (trade.md). What is pillaged, the loot and the repair are tiles-improvements.md's and districts-buildings-wonders.md's.
- **UNIT-980** **Fort** (`imp.fort`, table 3.12): built by a Builder with 1 charge (tiles-improvements.md applies the build action) on an owned land tile without a district, wonder, improvement or visible resource, once the civilization knows `tech.machinery`. A land military unit of any civilization standing on an unpillaged Fort gets UNIT-490's bonuses. A Fort yields nothing, survives a change of tile owner and is pillaged and repaired like any improvement.
- **UNIT-990** **Orders and the `units` round step.** `SetUnitOrder` values and their meaning are in table 3.13. In the `units` round step (architecture.md Table 3.11 step 17), for each unit in ascending ID order: (1) healing (UNIT-780); (2) `fortifyTurns = 1` if the unit is a land military unit of a fortifying class, not embarked, created before the current turn and did not move, attack or pillage this turn, else 0; (3) after all units, shortage evaluation and `ResourceShortage` (UNIT-950); (4) `skip` orders expire; `alert` orders clear when an enemy military unit is visible to the owner within the unit's sight radius; `heal` orders clear at 100 HP or when an enemy military unit is adjacent; each clear emits `UnitOrderChanged`; (5) movement reset (UNIT-250). The human's unit-needs-orders blocker (architecture.md Table 3.11b) counts units with `moves > 0`, no order, not automated and not `movementLocked`.

## 3. Data tables

### 3.1 Military unit roster

All 100 HP. Costs are production at 0.8 x Civ VI (canonical ruling A1). Move and Sight in MP and tiles. Upkeep is gold per turn before `UNIT_UPKEEP_SCALE`. "Upgrade gold" is UNIT-900 to the next unit of the line with the initial constants; a jump over several steps uses the same formula with the two costs (Warrior to Man-at-Arms 210, Warrior to Musketman 330). In `units.json` each row is a `UnitDef` with `id`, `class`, `domain`, `era`, `tech`, `cs`, `rs`, `bombard`, `range`, `moves` (Q4), `sight`, `cost` (T10), `resource`, `upkeep` (T10), `upgradesTo`, `replaces`, `charges`, `effects`.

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

The unique units `unit.eagle_warrior` (Aztecs) and `unit.legion` (Rome) are specified in civilizations.md; for UNIT-880 and UNIT-900 they sit in the melee line in place of the Warrior and the Swordsman with their own costs (50 and 90): Eagle Warrior to Swordsman 50 gold, Legion to Man-at-Arms 90, Rome's Warrior to Legion 130.

### 3.2 Civilian units

The owning document specifies each unit's actions and may change the values marked "initial".

| ID | Class | Unlocked by | Cost | Move | Sight | Upkeep | Embarks with | Captured by an enemy | Owner of its actions |
|---|---|---|---|---|---|---|---|---|---|
| `unit.settler` | civilian | start | 65 + 25 per Settler built (ruling A4) | 2 | 3 | 0 | `abl.embark_land` | becomes the captor's | cities.md (found city; population 2 needed, 1 lost) |
| `unit.builder` | civilian | start | 40 + 3 per Builder built (ruling A4) | 2 | 2 | 0 | `abl.embark_civilian` | becomes the captor's, keeps charges | tiles-improvements.md (3 charges) |
| `unit.trader` | civilian | `tech.the_wheel` | 30 + 10 per Trader owned (ruling A4) | 2 (initial) | 2 | 0 | `abl.embark_civilian` | plundered (trade.md) | trade.md; ignores ZOC and borders |
| `unit.missionary` | religious | faith purchase | religion.md | 4 (initial) | 2 | 0 | `abl.embark_land` | removed | religion.md; ignores borders |
| `unit.great_general`, `unit.great_admiral`, `unit.great_scientist`, `unit.great_engineer`, `unit.great_merchant`, `unit.great_artist` | great person | great-person points | earned | 4 (initial) | 2 | 0 | `abl.embark_land` | removed | great-people.md (activation, General and Admiral auras) |

There are no support units (Battering Ram, Siege Tower, Medic, Military Engineer, Observation Balloon are cut).

### 3.3 Unit classes (`unit-classes.json`)

| ID | Military | Domain | Attack | Captures cities | Exerts ZOC | Ignores ZOC | Fortifies | Move after attack | Attack after move | Promotions |
|---|---|---|---|---|---|---|---|---|---|---|
| `uclass.melee` | yes | land | melee | yes | yes | no | yes | no | yes | 3.5 Melee |
| `uclass.anti_cavalry` | yes | land | melee | yes | yes | no | yes | no | yes | 3.5 Anti-cavalry |
| `uclass.ranged` | yes | land | ranged | no | no (Suppression: yes) | no | yes | no | yes | 3.5 Ranged |
| `uclass.siege` | yes | land | bombard | no | no | no | yes | no | no (Expert Crew: yes) | 3.5 Siege |
| `uclass.light_cavalry` | yes | land | melee | yes | yes | yes | no | yes | yes | 3.5 Light cavalry |
| `uclass.heavy_cavalry` | yes | land | melee | yes | yes | yes | no | no (Breakthrough: yes) | yes | 3.5 Heavy cavalry |
| `uclass.recon` | yes | land | melee | yes | yes | no | yes | no (Guerrilla: yes) | yes | 3.5 Recon |
| `uclass.naval_melee` | yes | naval | melee | coastal cities only | yes (water) | no | no | no | yes | 3.5 Naval melee |
| `uclass.naval_ranged` | yes | naval | ranged | no | yes (water) | no | no | no | yes | 3.5 Naval ranged |
| `uclass.civilian`, `uclass.religious`, `uclass.great_person` | no | land | none | no | no | Traders only | no | - | - | none |

### 3.4 Upgrade lines and obsolescence

A unit cannot be trained once any later type of its line is available (UNIT-060); it upgrades to the last available type (UNIT-880).

| Line | Types in order |
|---|---|
| Melee | `unit.warrior` (Aztecs: `unit.eagle_warrior`), `unit.swordsman` (Rome: `unit.legion`), `unit.man_at_arms`, `unit.musketman`, `unit.line_infantry`, `unit.infantry` |
| Anti-cavalry | `unit.spearman`, `unit.pikeman`, `unit.pike_and_shot`, `unit.at_crew` |
| Ranged | `unit.archer`, `unit.crossbowman`, `unit.field_cannon`, `unit.machine_gun` |
| Siege | `unit.catapult`, `unit.trebuchet`, `unit.bombard`, `unit.artillery` |
| Light cavalry | `unit.horseman`, `unit.courser`, `unit.cavalry` |
| Heavy cavalry | `unit.heavy_chariot`, `unit.knight`, `unit.cuirassier`, `unit.tank` |
| Recon | `unit.scout` (no successor; the Ranger is cut, ruling B10) |
| Naval melee | `unit.galley`, `unit.caravel`, `unit.ironclad`, `unit.destroyer` |
| Naval ranged | `unit.quadrireme`, `unit.frigate`, `unit.battleship` |

### 3.5 Promotions (`promotions.json`, `promo.*`, created here under REG-070)

Each class has five promotions: 1a and 1b need nothing; 2a needs 1a; 2b needs 1b; the capstone needs 2a or 2b. A unit takes at most 4. "Attacking units" excludes cities and Encampments. Strength effects are `combat.strength` with the conditions in brackets (table 3.14); flags are `unit.flag`.

| ID | Class | Slot | Requires | Effect |
|---|---|---|---|---|
| `promo.battlecry` | melee | 1a | - | +7 CS (role attack, opponent unit) |
| `promo.tortoise` | melee | 1b | - | +10 CS (role defend, attack kind ranged, bombard or strike) |
| `promo.amphibious` | melee | 2a | battlecry | flags `ignoreRiverDefence`, `ignoreAmphibious` |
| `promo.urban_warfare` | melee | 2b | tortoise | +10 CS (role attack, opponent city or Encampment) |
| `promo.elite_guard` | melee | cap | amphibious or urban_warfare | flags `extraAttack`, `moveAfterAttack` |
| `promo.echelon` | anti-cav | 1a | - | +5 CS (opponent class light or heavy cavalry) |
| `promo.thrust` | anti-cav | 1b | - | +5 CS (opponent class melee) |
| `promo.square` | anti-cav | 2a | echelon | flag `doubleSupport` |
| `promo.schiltron` | anti-cav | 2b | thrust | +10 CS (role defend, attack kind melee) |
| `promo.choke_points` | anti-cav | cap | square or schiltron | +7 CS (role defend, own tile Hills, Woods or Rainforest) |
| `promo.volley` | ranged | 1a | - | +5 RS (role attack, opponent unit, opponent domain land) |
| `promo.garrison` | ranged | 1b | - | +10 CS (role defend, own fortification or Fort bonus active); flag `strikeSupport` (+5 to the strike of the City Center or Encampment it stands in) |
| `promo.arrow_storm` | ranged | 2a | volley | +7 RS (role attack, opponent unit) |
| `promo.incendiaries` | ranged | 2b | garrison | +7 RS (role attack, opponent city or Encampment) |
| `promo.suppression` | ranged | cap | arrow_storm or incendiaries | flag `exertZoc`; +5 CS (role defend) |
| `promo.grape_shot` | siege | 1a | - | +7 bombard (role attack, opponent unit) |
| `promo.crew_weapons` | siege | 1b | - | +7 CS (role defend) |
| `promo.shells` | siege | 2a | grape_shot | +10 bombard (role attack, opponent city or Encampment) |
| `promo.expert_crew` | siege | 2b | crew_weapons | flag `attackAfterMove` |
| `promo.forward_observers` | siege | cap | shells or expert_crew | `range.flat` +1 |
| `promo.caparison` | light cav | 1a | - | +5 CS (opponent class anti-cavalry) |
| `promo.coursers` | light cav | 1b | - | +5 CS (opponent class ranged or siege) |
| `promo.depredation` | light cav | 2a | caparison | flag `cheapPillage` |
| `promo.double_envelopment` | light cav | 2b | coursers | flag `doubleFlanking` |
| `promo.pursuit` | light cav | cap | depredation or double_envelopment | `moves.flat` +1 |
| `promo.charge` | heavy cav | 1a | - | +7 CS (role attack, opponent fortified) |
| `promo.barding` | heavy cav | 1b | - | +7 CS (role defend, attack kind ranged, bombard or strike) |
| `promo.rout` | heavy cav | 2a | charge | +5 CS (role attack, opponent damaged) |
| `promo.marauding` | heavy cav | 2b | barding | +7 CS (role attack, opponent city or Encampment, or opponent unit on a district tile or Fort) |
| `promo.breakthrough` | heavy cav | cap | rout or marauding | flags `extraAttack`, `moveAfterAttack` |
| `promo.ranger` | recon | 1a | - | flag `woodsCost1` |
| `promo.alpine` | recon | 1b | - | flag `hillsCost1` |
| `promo.spyglass` | recon | 2a | ranger | `sight.flat` +1 |
| `promo.guerrilla` | recon | 2b | alpine | flag `moveAfterAttack` |
| `promo.ambush` | recon | cap | spyglass or guerrilla | +20 CS (always) |
| `promo.helmsman` | naval melee | 1a | - | `moves.flat` +1 |
| `promo.embolon` | naval melee | 1b | - | +7 CS (opponent domain naval or embarked) |
| `promo.rutter` | naval melee | 2a | helmsman | `sight.flat` +1 |
| `promo.reinforced_hull` | naval melee | 2b | embolon | +10 CS (role defend, attack kind ranged, bombard or strike) |
| `promo.auxiliary_ships` | naval melee | cap | rutter or reinforced_hull | flag `healAnywhere` |
| `promo.line_of_battle` | naval ranged | 1a | - | +7 RS (role attack, opponent domain naval or embarked) |
| `promo.bombardment` | naval ranged | 1b | - | +7 RS (role attack, opponent city or Encampment) |
| `promo.preparatory_fire` | naval ranged | 2a | line_of_battle | +7 RS (role attack, opponent domain land) |
| `promo.rolling_barrage` | naval ranged | 2b | bombardment | +10 RS (role attack, opponent city or Encampment) |
| `promo.coincidence_rangefinding` | naval ranged | cap | preparatory_fire or rolling_barrage | `range.flat` +1 |

### 3.6 Walls (`bld.*`, City Center buildings owned here)

| ID | Unlocked by | Cost | Requires | Wall tier | Max wall HP | City CS while standing | Maintenance |
|---|---|---|---|---|---|---|---|
| `bld.ancient_walls` | `tech.masonry` | 80 | - | 1 | 75 | +3 | 0 |
| `bld.medieval_walls` | `tech.castles` | 160 | `bld.ancient_walls` | 2 | 150 | +6 | 0 |
| `bld.renaissance_walls` | `tech.metallurgy` | 240 | `bld.medieval_walls` | 3 | 225 | +9 | 0 |
| `abl.urban_defenses` (automatic) | `tech.steel` | - | - | replaces tiers | 300 in every city | +0 | - |

Walls cannot be built once the owner knows Steel, cannot be pillaged, are never removed by capture and enable the city strike while standing. They may be bought with gold (cities.md) and with faith where city-states.md or religion.md allow.

### 3.7 Damage to standing walls (`rate`, UNIT-660)

| Attacker class | Ancient Walls (tier 1) | Medieval and later, Urban Defenses |
|---|---|---|
| Siege (bombard) | 100% | 100% |
| Melee, anti-cavalry | 50% (`WALL_RATE_MELEE_ANCIENT`) | 15% |
| Ranged (after -17), naval ranged | 50% | 50% |
| Light and heavy cavalry, recon, naval melee | 15% | 15% |

### 3.8 Embarked defence and movement

| Owner's era (eras-ages.md) | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Embarked defence (CS) | 15 | 15 | 15 | 40 | 50 | 60 |
| Embarked movement (UNIT-340) | 2 | 2 | 2 | 3 with Navigation | 4 with Steam Power | 4 |

### 3.9 Healing summary

UNIT-790's table; promotion +50, pillage +25 (Entertainment Complex 50), coastal raid 0, embarked 0.

### 3.10 Damage table excerpt (`COMBAT_BASE_X100`) and damage at the roll extremes

`d` is attacker strength minus target strength; damage values are before capping at the target's HP.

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

### 3.11 Experience thresholds

| Level | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| XP needed (cumulative) | 0 | 10 | 30 | 60 | 100 |
| Promotions taken at most | 0 | 1 | 2 | 3 | 4 |

### 3.12 Fort (`imp.fort`)

| Field | Value |
|---|---|
| Unlocked by | `tech.machinery` |
| Built by | Builder, 1 charge (tiles-improvements.md); Legion charge (civilizations.md) |
| Valid tile | owned by the builder's civilization; land, passable; no district, wonder, improvement or visible resource; features allowed |
| Effect | a land military unit on it: +4 defence (`FORT_DEFENCE_BONUS`) and counts as fortified at once (UNIT-490) |
| Yield, housing | none |
| Pillage and repair | as an improvement (tiles-improvements.md); a pillaged Fort gives no bonus |

### 3.13 Unit actions and orders

| Action | Command | Who | Rule |
|---|---|---|---|
| Move, embark, disembark | `MoveUnit` | any unit | UNIT-160 to UNIT-380 |
| Swap | `SwapUnits` | two own units of one slot | UNIT-150 |
| Melee attack | `MeleeAttack` | melee-capable and naval melee units | UNIT-390 to UNIT-400, UNIT-570 |
| Ranged attack, bombard | `RangedAttack` | ranged, siege, naval ranged | UNIT-410, UNIT-590 |
| Pillage, coastal raid | `Pillage` | land military; naval melee for raids | UNIT-970 |
| Promote | `Promote` | military with a pending promotion | UNIT-850 |
| Upgrade | `UpgradeUnit` | military, major civilization | UNIT-880 to UNIT-910 |
| Delete | `DisbandUnit` | any own unit | UNIT-110 |
| Skip | `SetUnitOrder skip` | any | no orders needed this turn; expires in the next `units` step |
| Sleep | `SetUnitOrder sleep` | any | stays until the player clears it; never wakes by itself |
| Fortify | `SetUnitOrder fortify` | land military of a fortifying class, not embarked | like sleep; the bonus itself is automatic (UNIT-490) |
| Alert | `SetUnitOrder alert` | military | like sleep; wakes when an enemy military unit is visible within its sight (UNIT-990) |
| Heal | `SetUnitOrder heal` | military with HP below 100 | like sleep; wakes at 100 HP or with an enemy military unit adjacent |
| Explore | `SetUnitOrder explore` | recon and ship classes | automation by `planAutomation` (ai.md; ruling B12) |
| Automate | `SetUnitOrder automate` | Builders, Traders | tiles-improvements.md, trade.md |
| Clear | `SetUnitOrder none` | any | removes the order |

Founding, building, spreading religion, trade routes and great-person activation are commands of the owning documents (table 3.2). Any command that moves the unit or makes it act clears `skip`, `sleep`, `fortify`, `alert` and `heal`.

### 3.14 Effect kinds and conditions defined by this document

| Kind | Parameters | Meaning |
|---|---|---|
| `combat.strength` | `amount` (integer) | Adds to a unit's, city's or Encampment's strength when all `when` conditions hold (UNIT-530) |
| `range.flat` | `amount` | Adds to a ranged unit's range |
| `moves.flat` | `amount` (MP) | Adds to `base` in UNIT-030 |
| `sight.flat` | `amount` | Adds to sight |
| `heal.flat` | `amount` | Adds to UNIT-790's amount |
| `xp.pct` | `pct` | Adds to the XP multiplier (UNIT-830); scope `thisCity` effects feed `xpBonusPct` |
| `unit.flag` | `flag`: `ignoreZoc`, `exertZoc`, `moveAfterAttack`, `extraAttack`, `attackAfterMove`, `ignoreRiverDefence`, `ignoreAmphibious`, `doubleSupport`, `doubleFlanking`, `cheapPillage`, `woodsCost1`, `hillsCost1`, `healAnywhere`, `strikeSupport` | Capability flags used by the rules cited in each |

| Condition kind | Parameters | True when |
|---|---|---|
| `combat.role` | `is`: `attack` or `defend` | the combatant's role |
| `combat.attackKind` | `in`: `melee`, `ranged`, `bombard`, `strike` | kind of the current combat |
| `combat.opponentKind` | `in`: `unit`, `city`, `encampment` | what the opponent is |
| `combat.opponentClass` | `in`: `uclass.*` list | opponent unit's class |
| `combat.opponentDomain` | `in`: `land`, `naval`, `embarked` | opponent unit's domain or embarked state |
| `combat.opponentOwner` | `is`: `barbarian` | opponent belongs to `faction.barbarian` |
| `combat.opponentFortified` | - | opponent receives UNIT-490's fortification or Fort bonus in this combat |
| `combat.opponentDamaged` | - | opponent's HP is below its maximum before the combat |
| `combat.opponentOnDistrictOrFort` | - | opponent unit stands on a district tile or an unpillaged Fort |
| `combat.ownTile` | `in`: `hills`, `woods`, `rainforest` | the combatant's tile has any listed relief or feature |
| `combat.ownFortified` | - | the combatant receives UNIT-490's fortification or Fort bonus |
| `unit.embarked` | - | the unit is embarked |
| `unit.territory` | `is`: `own`, `friendly`, `neutral`, `enemy` | owner of the unit's tile relative to the unit's civilization |
| `unit.adjacentMilitary` | `min` | at least `min` own military units adjacent |

Other documents may add condition kinds (for example religion.md's territory of cities following a religion).

### 3.15 Counters (`state.stats`, ARCH-330)

| Key | Incremented when (UNIT-610) |
|---|---|
| `combat.kills_total` | any enemy unit destroyed in combat by one of the civilization's units |
| `combat.kills_barbarian` | the destroyed unit belongs to `faction.barbarian` |
| `combat.kills_by_melee` | the killer's class is `uclass.melee` |
| `combat.kills_by_heavy_cavalry` | the killer's class is `uclass.heavy_cavalry` |
| `combat.kills_of_cavalry_by_anti_cavalry` | killer `uclass.anti_cavalry`, destroyed unit light or heavy cavalry |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `UNIT_MAX_HP` | 100 | HP | fixed | Civ VI |
| `COMBAT_ROLL_MIN` / `COMBAT_ROLL_MAX` | 90 / 110 | % | 100/100 to 85/115 | ruling B9 |
| `COMBAT_MIN_DAMAGE` | 1 | HP | fixed | Civ VI |
| `WOUND_PENALTY_MAX` | 10 | CS | 5 to 10 | Civ VI |
| `FORTIFY_BONUS` | 4 | CS | 3 to 6 | combat.md 3.2 (BBG) |
| `FORT_DEFENCE_BONUS` | 4 | CS | 3 to 6 | completeness G7 (Civ VI) |
| `RIVER_DEFENCE_BONUS` | 5 | CS | 3 to 5 | Civ VI |
| `AMPHIBIOUS_PENALTY` | 10 | CS | 5 to 10 | Civ VI |
| `FLANKING_BONUS` / `SUPPORT_BONUS` | 2 / 2 | CS per unit | 1 to 3 | Civ VI |
| `MELEE_VS_ANTICAV_BONUS` | 5 | CS | 3 to 5 | Civ VI |
| `ANTICAV_VS_CAVALRY_BONUS` | 10 | CS | 7 to 10 | Civ VI |
| `RANGED_VS_STRUCTURE_PENALTY` | 17 | CS | 10 to 17 | Civ VI |
| `BOMBARD_VS_UNIT_PENALTY` | 17 | CS | 10 to 17 | Civ VI |
| `SIEGE_VS_STRIKE_BONUS` | 10 | CS | 5 to 15 | package F3 |
| `SHORTAGE_PENALTY` | 10 | CS | 5 to 20 | late-units-naval.md 3.7 |
| `EMBARKED_DEFENCE_ANCIENT`..`_MEDIEVAL` / `_RENAISSANCE` / `_INDUSTRIAL` / `_MODERN` | 15 / 40 / 50 / 60 | CS | ±10 each | late-units-naval.md 3.8 |
| `EMBARKED_SIGHT` | 2 | tiles | fixed | mapgen.md 3.12 |
| `EMBARKED_MOVES_BASE` / Navigation / Steam Power | 2 / 3 / 4 | MP | fixed by ability | late-units-naval.md 3.8 |
| `EMBARK_PORT_COST` | 1 | MP | 1 | Civ VI |
| `RIVER_CROSSING_COST` | 2 | MP | 1 to 3 | tech-arch.md 3.6 |
| `ATTACK_COST_MOVE_AFTER` | 1 | MP | 1 | Civ V |
| `HEAVY_CHARIOT_FLAT_BONUS` | 1 | MP | fixed | Civ VI |
| `CITY_MAX_HP` / `ENCAMPMENT_MAX_HP` | 200 / 100 | HP | fixed | Civ VI |
| `CITY_CAPTURE_HP` | 100 | HP | 50 to 100 | combat.md 3.7 |
| `CITY_UNIT_OFFSET` | 10 | CS | 5 to 15 | Civ VI |
| `WALL_CS_PER_TIER` | 3 | CS | 2 to 4 | Civ VI |
| `DISTRICT_CS` / `HILLS_CITY_CS` / `CAPITAL_CS` | 2 / 3 / 3 | CS | 1 to 3 / 2 to 4 / 2 to 5 | Civ VI |
| `WALL_HP_ANCIENT` / `_MEDIEVAL` / `_RENAISSANCE` / `_URBAN` | 75 / 150 / 225 / 300 | HP | ±25 | BBG via combat.md 3.7, ruling B9 |
| `WALL_RATE_SIEGE` / `_MELEE_ANCIENT` / `_MELEE_LATER` / `_RANGED` / `_OTHER` | 100 / 50 / 15 / 50 / 15 | % | 33 to 50 for melee Ancient; others ±10 | combat.md 3.7, ruling B9 |
| `CITY_STRIKE_MIN_RS` / `CITY_STRIKE_RANGE` | 15 / 2 | RS / tiles | fixed | combat.md 3.7 |
| `GARRISON_STRIKE_BONUS` | 5 | RS | 3 to 7 | design |
| `CITY_HEAL` / `ENCAMPMENT_HEAL` | 20 / 20 | HP per turn | 10 to 25 | Civ VI |
| `WALL_REGEN_DELAY` / `WALL_REGEN_DIVISOR` | 3 / 3 | turns / fraction | 2 to 5 / 2 to 4 | combat.md 3.7 |
| `HEAL_OWN_DISTRICT` / `HEAL_FRIENDLY` / `HEAL_OTHER` | 20 / 15 / 10 | HP | ±5 | Civ VI; Civ V for enemy land |
| `HEAL_SHIP_PORT` / `HEAL_SHIP_OWN` / `HEAL_SHIP_AUXILIARY` | 30 / 20 / 10 | HP | ±10 | late-units-naval.md 3.9 |
| `PROMOTION_HEAL` / `PILLAGE_HEAL` | 50 / 25 | HP | 25 to 50 / 0 to 50 | Civ VI / combat.md 3.4 |
| `PILLAGE_COST` | 3 | MP | 2 to 3 | Civ VI |
| `XP_MELEE_BONUS` / `XP_RANGED_BONUS` / `XP_ATTACKER_BONUS` / `XP_KILL_MULT` | 2 / 1 / 1 / 2 | XP | fixed | Civ VI |
| `XP_PER_COMBAT_MAX` | 8 | XP | 8 to 10 | Civ VI (BBG 10) |
| `XP_ATTACK_CITY` / `XP_DEFEND_CITY` / `XP_CITY_ZERO` | 3 / 2 / 10 | XP | fixed | Civ VI |
| `XP_BARBARIAN_AFTER_LEVEL_2` | 1 | XP | 0 to 2 | Civ VI |
| `XP_RECON_VILLAGE` / `XP_RECON_WONDER` | 5 / 10 | XP | fixed | combat.md 3.5 |
| `XP_THRESHOLDS` / `XP_LEVEL_2` / `XP_MAX` | 10, 30, 60, 100 / 10 / 100 | XP | ±25% | Civ V |
| `MAX_PROMOTIONS` | 4 | promotions | fixed | combat.md 3.5 |
| `UPGRADE_BASE_GOLD` / `UPGRADE_DIFF_MULT` / `UPGRADE_MIN_GOLD` | 10 / 2 / 15 | gold, x, gold | fixed | Civ VI |
| `UPGRADE_GOLD_SCALE` | 100 | % | 75 to 150 | late-units-naval.md 3.6 |
| `UNIT_UPKEEP_SCALE` | 100 | % (100 = 1.0) | 50 to 100 | ruling A6 (fallback 50) |
| `SLOTS_PER_SOURCE` / `SLOTS_PER_SOURCE_LOW_SUPPLY` | 3 / 4 | slots | 2 to 5 | late-units-naval.md 3.7, ruling B10 |
| `STRATEGIC_SUPPLY_THRESHOLD` | 2 | sources per type per major | 1.5 to 2.5 | ruling B10 |

Read from other documents: terrain movement costs and defence modifiers (tiles-improvements.md), road tiers (trade.md), difficulty bonus against barbarians (victory-flow.md), Barracks, Armory and Lighthouse XP (districts-buildings-wonders.md), Great General and Admiral aura (great-people.md), `COMBAT_BASE_X100` and `AI_POWER_X100` (architecture.md ARCH-590).

## 5. Edge cases

- **Both melee combatants reach 0.** The defender dies; the attacker survives with 1 HP and advances (UNIT-570, UNIT-580).
- **Damage over 100 at roll 110 (d = +28).** Capped at the target's HP; the preview shows "certain kill" only if roll 90 already kills.
- **Strength below 1** (heavily wounded Scout in a marsh): the clamp part raises it to 1; `d` uses 1.
- **Strength difference beyond ±100:** `d` is clamped to the table range (UNIT-550).
- **Melee attack on a city whose walls have 3 HP left:** walls go to 0, the extra damage is lost, `WallsDestroyed` is emitted, the city's HP is untouched by this attack.
- **City at 0 HP and not besieged:** it heals 20 in the next `cityDefense` step and can no longer be captured until reduced to 0 again.
- **Walls breached, attackers withdraw for 3 turns:** walls regenerate one third per turn from 0, and the strike returns when `wallHp > 0` (UNIT-720).
- **Besieged city at 0 HP left alone:** no healing and no wall regeneration while besieged.
- **Coastal city surrounded on land only:** not besieged; it heals 20 per turn (UNIT-700). This is the blockade rule.
- **Steel learned with damaged Renaissance Walls (100/225):** the maximum becomes 300 and walls become 175; the wall bonus drops from +9 to 0.
- **City captured from a Steel civilization by a civilization without Steel:** wall maximum becomes its built tier's (or 0); walls start at 0 (UNIT-730).
- **Unit trained during a shortage:** refused at queue time; already-queued production waits at full cost (UNIT-070).
- **Last source pillaged with 4 Swordsmen:** all four unsupplied (-10); repairing the Mine restores them at once (derived state).
- **Upgrade target needs a resource with no free slot:** the next older available type is chosen (UNIT-880); with Iron but no Niter, a Warrior upgrades to Man-at-Arms, not Musketman.
- **Resource-slot obsolescence flip:** all Niter slots used by Musketmen makes Musketman unavailable, so Man-at-Arms becomes trainable again (UNIT-060); this is intended.
- **Upgrading Musketman (Niter) to Line Infantry (Niter)** needs no free slot; Man-at-Arms (Iron) to Musketman frees an Iron slot and needs a Niter slot.
- **Unit standing on a tile whose owner closes borders:** expelled to the nearest legal tile (UNIT-200).
- **Melee attacker kills the defender on a tile with an enemy civilian:** it advances and captures the Settler or removes the Missionary (UNIT-580, UNIT-760).
- **Ship destroyed in a convoy with an embarked Swordsman:** the attacker does not advance; the Swordsman is now attackable.
- **Embarked unit disembarks next to an enemy unit:** the step costs all movement anyway; ZOC also applies.
- **Ranged attack target becomes invisible** (the spotting unit died): the attack is refused (UNIT-410).
- **Siege unit swapped** (`SwapUnits`) counts as moved and cannot fire that turn.
- **Garrisoned ranged unit:** gives no G term (UNIT-630) but may shoot out; with Garrison it adds +5 to the city strike.
- **Encampment of a captured city:** transfers with the city, keeping its HP and pillaged state.
- **Promotion with movement 0:** refused; the badge stays until the next turn.
- **XP after level 5:** XP stays at 100; further XP is discarded.
- **Two capture-capable units:** the first to enter captures; a second unit's `MoveUnit` into the now-own city is an ordinary move.
- **Barbarian unit reduces a city to 0 HP:** world.md's sack applies; no capture (UNIT-740).
- **Unit placement with every nearby tile full:** production waits; purchases are refused with reason `ERR_UNIT_NO_SPACE` (UNIT-080).
- **Heavy Chariot starting on Floodplains:** gets the +1 (Floodplains is not Woods, Rainforest or Marsh).

## 6. Interactions

- **technology.md (TECH):** unlocks (TECH-500), embark and ocean abilities (TECH-530), Urban Defenses at Steel, strategic reveal (TECH-510), obsolescence ownership (TECH-540), kill counters and "own N units" and `walled_cities` predicates (TECH-430; served by UNIT-610, UNIT-910, UNIT-650).
- **tiles-improvements.md (TILE):** `moveCost` and defence modifiers of terrains and features; Builder actions (Fort build, repair); improvement pillage loot and repair; strategic improvements for UNIT-920.
- **map.md (MAP):** visibility and line of sight from UNIT-040's sight values; Coast, Ocean, Lake and river edges; landmasses.
- **trade.md (TRADE):** road tiers used by UNIT-170; Traders ignore ZOC and borders and their route movement; plunder on capture (UNIT-760).
- **cities.md (CITY):** production completion and purchase call `canTrain` and UNIT-080; the gold step deducts `unitUpkeep`; deficit disbanding; capture consequences after `transferCity` (UNIT-750); calls `relocateIllegalUnits` when tiles change owner.
- **districts-buildings-wonders.md (DIST):** Encampment placement and repair; Barracks, Armory, Lighthouse `xp.pct`; Military Academy cost reduction; district pillage targets, loot and heal (Entertainment Complex 50); Harbor tile; Terracotta Army uses `grantPromotionLevel`; Venetian Arsenal's second naval unit is placed by UNIT-080.
- **great-people.md (GP):** General and Admiral auras as `combat.strength` and `moves.flat` effects keyed on unit era (UNIT-020); great-person unit actions; promotions granted with `grantPromotionLevel`.
- **civilizations.md (CIV):** Eagle Warrior and Legion rows (positions in table 3.4); Aztec, English and Roman abilities as effects.
- **culture-policies.md (POL), religion.md (REL), eras-ages.md (ERA):** `combat.strength`, `xp.pct` and `cost.pct` (`upgrade`, `unitUpkeep`) effects; ERA reads `CombatResolved` and city captures for era score; ERA supplies the civilization's era for embarked defence.
- **diplomacy.md (DIP):** war status (UNIT-460), open borders and alliances (UNIT-190), expulsion triggers (UNIT-200), traded strategic sources (UNIT-920), war score from `CombatResolved` and `UnitRemoved`.
- **city-states.md (CS), loyalty.md (LOY), world.md (WORLD):** city-state units and suzerain strategic sources; Free City units; barbarians, camps, villages, natural-wonder discovery (UNIT-820), sacking (UNIT-740).
- **victory-flow.md (VIC):** difficulty barbarian bonus values; Emperor AI free promotion through `grantPromotionLevel`; domination checks after `CityTransferred`.
- **ai.md (AI):** section 8. **ui-ux.md (UI):** section 7. **art-audio.md (ART):** sprites per unit ID; sounds for `CombatResolved`, `WallsDestroyed`, `UnitPromoted`.
- **architecture.md (ARCH):** systems `movement` (60), `units` (70), `combat` (80); commands and events of Tables 3.9 and 3.10; round steps 17 (`units`) and 18 (`cityDefense`); stored stream `combat`. The contract work package for this document adds: `Unit.xpBonusPct: Pct` (UNIT-830); `District.strikeTurn: Turn | null` (UNIT-680); `'upgraded'` to `UnitCreated.cause` (UNIT-910); a `unit: UnitId | null` field on `NaturalWonderDiscovered` (UNIT-820); the City Center naval slot to the stacking invariant (UNIT-130); `PromotionAvailable` emitted by reaction rather than in step 17 (UNIT-840).

## 7. Player-facing information

- **Unit panel:** HP bar with number; movement as whole and quarter points ("1¼ / 2"); CS, RS or bombard and range; XP bar with the next threshold and level; promotions with tooltips; upkeep; strategic resource held and "Unsupplied (-10)" when so; buttons for every action of table 3.13 with hotkeys and the disabled reason from `validateCommand`; the upgrade button shows the target and the cost `Breakdown` ("Base 10", "2 x cost difference (40)", policy discounts, "Rounded down to 5").
- **Combat preview** (hover on a target): both strength `Breakdown`s, one line per part of UNIT-470 ("Base strength 35", "Versus anti-cavalry +5", "Hills +3", "Woods +3", "River crossing +5", "Amphibious attack -10", "Fortified +4", "Fort +4", "Flanking (2 units) +4", "Support (1 unit) +2", "Ranged against structures and ships -17", "Bombard against units -17", "Siege against city strike +10", each promotion by name, "Great General +5", ability and policy names, "Difficulty against barbarians +5", "No supply -10", "Wounded -7"); for each damage application the expected value and the 90%/110% band ("41 (37-45)"); for cities the wall damage ("Walls -8 (50%)"); "No retaliation" for ranged; outcome tags "Kills", "May kill", "Captures city", "Breaches walls"; XP each side.
- **City banner:** city strength number with tooltip (UNIT-630 parts: "Best unit unlocked: Spearman 25 - 10", "Garrison: Warrior 20", "Walls (Ancient) +3", "Districts (2) +4", "Hills +3", "Capital +3", "Damaged -2"), HP bar, wall HP bar, a besieged icon, a strike-ready icon.
- **Map overlays when a unit is selected:** reachable tiles, path preview with turn numbers, enemy ZOC tiles shaded, attackable targets with outcome icons, ranged and city-strike ranges.
- **Top bar and strategic panel:** per strategic resource "used / slots" (for example "Iron 5 / 8"), red when short; tooltip lists sources and slots per source.
- **Gold tooltip:** the `unitUpkeep` `Breakdown` by unit type.
- **Military report** (ui-ux.md): sortable unit list, needs-orders filter, "Upgrade all" with total cost confirmation.
- **Notifications** (ui-ux.md G8 classes): `ResourceShortage` (alert), `WallsDestroyed` and city attacked (alert, to the owner), unit killed or captured (alert), `PromotionAvailable` (info), unit blocked on a `goto` (info), unit expelled (info).

## 8. AI hooks

Decision logic is in ai.md; this document supplies the selectors: `predict`/`expectedDamage` (UNIT-560), `cityStrength`, `cityStrikeStrength`, `isBesieged`, `reachable`, `findPath`, ZOC map, `canTrain`, `upgradeTarget`, `upgradeCost`, `strategicSlots`, `unitUpkeep`, `healAmount`, `pendingPromotions`, and the strength metric `power = sum of AI_POWER_X100[CS] x HP / 100` (ruling B11).

- **Army composition and siege:** the ruling B11 template (at least 2 siege units, 3 in the Modern era or against an Encampment city); launch a siege when a forward simulation using `expectedDamage` predicts capture within 8 turns.
- **Garrisons:** melee or anti-cavalry garrisons (they give the G term, UNIT-630); two capital defenders once a hostile civilization is met; ranged units next to cities.
- **City and Encampment strikes:** target choice every turn (kill first, then siege units, then highest damage share).
- **Promotions:** a pick order per class; **upgrades:** upgrade when gold allows, oldest and most experienced first; **resource slots:** check before queuing gated units; avoid shortage-causing trades.
- **Retreat and heal:** use UNIT-790 amounts and the danger map; pillage to heal only at war.
- **Naval tiers 1 and 2:** blockade (UNIT-700), convoys (UNIT-370), never embark where an enemy ship can reach next turn.
- **Movement:** ZOC-aware paths (UNIT-290), pass-through and swaps to avoid jams.
- **Fortify, sleep, alert:** standing orders for idle units.

## 9. Test scenarios

Unless stated, tiles are flat grassland without features, rivers or roads; the `combat` stream is forced to return the listed rolls (100 when none is listed); A and B are major civilizations at war. Axial coordinates `(q, r)`; neighbours of `(q, r)` are `(q+1, r)`, `(q+1, r-1)`, `(q, r-1)`, `(q-1, r)`, `(q-1, r+1)`, `(q, r+1)`.

1. **Damage anchors (UNIT-550).** Given `COMBAT_BASE_X100`, when damage is computed with roll 100 for d = 0, +10, -10, +30, then it is 30, 45, 20, 100; with d = 0 and rolls 90 and 110 it is 27 and 33; with d = -100 and roll 90 it is 1.
2. **Melee against a fortified defender on hills.** Given A's full-HP Swordsman (35) at (0,0) and B's full-HP Warrior (20) at (1,0) on Hills with `fortifyTurns = 1`, when the Swordsman attacks, then the Warrior's strength is 27 (20 + 3 + 4), d = +8, the Warrior takes 41 (HP 59), the Swordsman takes 22 (HP 78), the Swordsman's moves become 0 and it stays at (0,0); `CombatResolved.rolls` is [100, 100].
3. **Rolls and draw order.** Given A's Musketman (55) attacks B's Man-at-Arms (45) and the stream returns 93 then 107, when resolved, then the Man-at-Arms takes 42 and the Musketman takes 22.
4. **Wound penalty and death.** Given A's Warrior at 30 HP attacks B's full-HP Warrior, when resolved, then A's strength is 13 (20 - 7), B takes 23 (HP 77), A takes 40 and is destroyed; B gains `roundHalfUp(20 x 2, 20) + 2 = 4` XP; B's `combat.kills_total` and `combat.kills_by_melee` each rise by 1.
5. **Winner survives.** Given A's Warrior at 10 HP (strength 11) attacks B's Warrior at 12 HP (strength 11), when resolved with rolls 100, 100, then B is destroyed, A ends at 1 HP and moves to B's tile.
6. **Flanking and class pairing.** Given A's Swordsman at (0,0) attacks B's Spearman (25, flat, not fortified) at (1,0) while A's Warriors stand at (2,0) and (1,1), and no B unit is adjacent to (1,0), when resolved, then A's strength is 44 (35 + 5 + 4), d = +19, the Spearman takes 64 and the Swordsman takes 14.
7. **ZOC.** Given A's Scout (3 MP) at (0,0) and B's Spearman at (3,0), when A sends `MoveUnit` with path [(1,0), (2,0), (2,-1), (1,-1)], then the Scout stops at (2,0) with 4 Q4 left and `movementLocked = true`, and holds a `goto` order to (1,-1); a Horseman of A (16 Q4) with the same path ends at (1,-1) with 0 Q4, never locked. If a river runs along the edge between (2,0) and (3,0), the Scout is not locked at (2,0) (no ZOC across the river), reaches (2,-1) with 0 Q4 ((2,-1) is not adjacent to (3,0)) and keeps a `goto` order to (1,-1).
8. **River crossing and the full-movement rule.** Given A's Warrior (8 Q4) at (0,0) with a river on the edge to (1,0), when it moves to (1,0), then the step costs 12 Q4, is allowed because the Warrior has full movement, and leaves `moves = 0`; a Warrior with 4 Q4 left is refused with reason `ERR_UNIT_NOT_ENOUGH_MOVES`.
9. **Embarking.** Given A knows Shipbuilding, A's Swordsman at land tile (0,0) with full movement and Coast at (1,0) and (2,0), when it moves along [(1,0), (2,0)], then it stops at (1,0) embarked with `moves = 0`. Given instead that (0,0) is A's City Center, then the first step costs 4 Q4 and the Swordsman reaches (2,0) embarked with `moves = 0`. Given A does not know Navigation, a Galley's step onto an Ocean tile is refused (`ERR_UNIT_OCEAN`).
10. **Embarked defence.** Given A (Classical era) has a full-HP embarked Warrior and B's Galley attacks it, when resolved, then the Warrior's strength is 15, it takes 55 and the Galley takes 16.
11. **City strength.** Given A's capital on flat land, A knows Bronze Working (Spearman 25), a Warrior garrisons it, Ancient Walls stand and it has no districts, when `cityStrength` is read, then it is 26 (max(15, 20) + 3 + 3); with an Archer as the only garrison it is 21; with walls at 0 HP it is 23.
12. **Ranged attack on walls.** Given that city (26, walls 75) and B's full-HP Archer 2 tiles away with the city visible to B, when the Archer attacks, then its strength is 8 (25 - 17), d = -18, damage 15, walls lose 8 (to 67), city HP stays 200, the Archer gains 3 XP and has 0 moves.
13. **Siege and melee against Ancient Walls.** Given a Classical city with strength 40 and walls 75, when B's Catapult (35) attacks, then walls lose 25 (to 50); when B's full-HP Swordsman then attacks, then the city takes 25, walls lose 13 (to 37) and the Swordsman takes 37 retaliation.
14. **City strike and the siege bonus.** Given A's city with standing Ancient Walls, A knows Archery (best RS 25), and B's full-HP Catapult stands 2 tiles away on flat land, when A sends `CityStrike`, then the Catapult's strength is 35 (25 + 10), it takes 20 (HP 80), gains 2 XP, and a second `CityStrike` that turn is refused.
15. **Capture.** Given B's city at 0 HP with walls 0, a B Swordsman inside and a B Builder inside, when A's Archer tries to enter, then it is refused; when A's Warrior enters, then the Swordsman is removed (`cityLost`), the Builder becomes A's with its charges, the city has HP 100 and walls 0, `CityTransferred` is emitted with `how: captured`, and the Warrior gains 10 XP.
16. **Barbarian bonus (Prince).** Given the human's full-HP Warrior attacks a barbarian Warrior on flat land, when resolved, then the human's strength is 25 (part "Difficulty against barbarians +5"), the barbarian takes 37 and the Warrior takes 25; on Emperor the damage is 30 and 30.
17. **XP and promotion.** Given A's Warrior trained in a city with Barracks (`xpBonusPct = 25`) and 6 XP, when it attacks and destroys a Warrior, then it gains `floor(5 x 125 / 100) = 6` XP (12 in all), reaches level 2 and `PromotionAvailable` is emitted; a `Promote` that turn is refused (its moves are 0 after attacking). On A's next turn, `Promote` with `promo.urban_warfare` is refused (needs `promo.tortoise`); with `promo.battlecry` it is accepted, HP rises by 50 (up to 100) and moves become 0.
18. **Upgrade.** Given A knows Iron Working and Apprenticeship but not Gunpowder, has a free Iron slot, 300 gold, and a Warrior with 12 XP and `promo.battlecry` standing on A's territory with movement left, when A upgrades it, then it becomes a Man-at-Arms for 210 gold (90 left), keeps 12 XP, Battlecry and its HP, has `moves = 0`, holds one Iron slot, and `UnitUpgraded` then `UnitCreated (upgraded)` are emitted; with a -33% upgrade effect the cost is 140.
19. **Obsolescence and slots.** Given a Medium map with 32 strategic resource tiles and 4 majors (threshold 40), A owns one improved Iron Mine and knows Iron Working, when A opens a production list, then slots per source are 4, Swordsman is offered and Warrior is not; when the Mine is pillaged, then Iron slots become 0, Swordsman is not offered and Warrior is. On the same map with 2 majors (threshold 20), slots per source are 3.
20. **Shortage.** Given A has 2 Iron sources (8 slots at 4 per source) and 8 Swordsmen with IDs 21 to 28, when one Iron Mine is pillaged, then units 25 to 28 are unsupplied, unit 25 defending on flat land has strength 25 (35 - 10), units 21 to 24 are unaffected, and the next `units` step emits `ResourceShortage {resource: res.iron, missingSlots: 4}`.
21. **Healing.** Given land units at 50 HP that did not move: in A's territory it reaches 65; in B's territory 60; in A's City Center 70. A Frigate at 50 HP outside A's territory stays at 50; in A's Harbor it reaches 80; an embarked unit stays at 50. A unit that moved this turn does not heal.
22. **Pillage.** Given A's Swordsman at 60 HP with 8 Q4 stands on B's Farm, when it pillages, then its moves become 0 (cost 3 MP exceeds the remaining 2), it heals to 85, and `Pillaged` is emitted; the same on a tile of a civilization at peace with A is refused.
23. **Urban Defenses.** Given A's city with Renaissance Walls at 100/225 and strength 59 with walls standing, when A learns Steel, then the maximum becomes 300, walls become 175 and the city's strength drops by 9.
24. **Besieged and blockade.** Given B's coastal city whose 4 land neighbours are each occupied by A's melee units and whose 2 water neighbours (adjacent to each other) are empty and not adjacent to any A ship, when the `cityDefense` step runs, then the city heals 20; when an A Galley stands on one water neighbour (covering both by ZOC), then it is besieged and does not heal.
25. **Convoy.** Given A's Frigate and an embarked A Swordsman on one Coast tile, when B's Caravel attacks the tile, then the combat is against the Frigate; when the Frigate is destroyed, the Caravel stays on its own tile and the Swordsman can be attacked next.
26. **Encampment.** Given A's city (best unlocked melee or anti-cavalry CS 45, Medieval Walls standing, 2 specialty districts, not the capital, Encampment on flat land) whose Encampment is at 100 HP with a Pikeman on it, when B tries to attack the Pikeman, then the target is the Encampment with strength 45 (35 + 6 + 4); when the Encampment is at 0 HP and empty, B's Knight enters it, the Encampment and its buildings become pillaged and `DistrictCaptured` is emitted.
27. **Upkeep.** Given A owns a Warrior, 2 Archers and a Knight, when the gold step runs, then `unitUpkeep` is 60 tenths (6 gold); with `UNIT_UPKEEP_SCALE = 50` it is 30.
28. **Visibility rule.** Given B's Archer at (0,0) and A's Warrior at (2,0) behind Woods at (1,0), when (2,0) is visible to B, then the ranged attack is allowed; when no B unit or city sees (2,0), then it is refused (`ERR_UNIT_TARGET_NOT_VISIBLE`).

## 10. Out of scope

- Corps, fleets, armies and armadas; air units, carriers, anti-air; nuclear weapons (decisions.md defaults, ruling B9).
- Support units (Battering Ram, Siege Tower, Medic, Military Engineer, Observation Balloon) and the Ranger, Slinger, Privateer and Submarine (rulings B9, B10; late-units-naval.md 3.4).
- Stealth and invisibility, naval raiders, line-of-sight blocking of ranged attacks (ruling B9), Civ VI's "range 3 uses any vision" distinction.
- Strategic stockpiles, per-turn resource accumulation, fuel, power and resource upkeep (late-units-naval.md 3.7); Aluminium and Uranium.
- Religious combat, apostles, inquisitor units and theological combat (decisions.md).
- A wall repair project, Civ VI's two-step fortification, unit gold refunds on deletion, automatic upgrades, a hard military unit cap (upkeep and slots limit armies instead), first strikes, retreat chances, attrition, terrain damage.
- Transport units (embarkation replaces them), Old World-style ship bridges.
- Unique units' rules (civilizations.md) and AI tactics (ai.md).

## 11. Derivation

- **Damage model.** Civ VI's difference-based exponential (`30 x e^(0.04 d)`), so additive modifiers keep their value across six eras (combat.md 3.1); served from `COMBAT_BASE_X100` because transcendental `Math` is banned (ARCH-590). The ±10% roll is ruling B9, halfway between Civ VI's ±20% and BBG's 0, answering the "explain every number" feedback while keeping tension. The cross-check's tables (`_work/checks/combat_out.md` section 1) match table 3.10: d = +30 deals 100 at roll 100 and kills a fresh unit in one hit about half the time.
- **Modifiers.** Civ VI values (combat.md 1.2) with BBG's single +4 fortification, made automatic to cut micromanagement; flanking active from turn 1 (the civic gate is cut). The siege +10 against strikes, wall strength only while standing, Urban Defenses with +0 and Artillery at Ballistics form package F3 (`siege_grid5_out.md`): with it the Medieval "ai.md mix" goes from 0% to 100% capture within 15 turns, the Industrial two-siege army from 0% to 100%, and the Modern three-Artillery army captures in 6 turns; Ancient hills capitals still resist warrior rushes (62%, median turn 14).
- **Bombard -17 against every unit.** Civ VI applies it to land units; extended to ships and embarked units so siege stays an anti-structure tool (design).
- **City strength.** combat.md 3.7: B from units unlocked (not ever built) answers "strength jumps around the empire"; districts make developed cities tougher. The G term counts only melee and anti-cavalry garrisons, the reading of ruling B9's "city garrisons should be melee or anti-cavalry"; ranged garrisons get the Garrison promotion's strike bonus instead, a design choice that keeps them useful. Encampments have no wall layer (combat.md, against the "tedious" complaint).
- **Walls.** BBG's 75 HP per tier and costs 80/160/240 (combat.md 3.7), Urban Defenses 300 with no strength (ruling B9, check U0); Urban Defenses replace the built tiers so Steel never adds strength (otherwise the Modern siege rows of `siege_grid5_out.md` fall back to 0%). "Walls are destroyed" on capture (combat.md, G2) is read as wall HP 0 with the buildings kept, as in Civ VI, which regenerates them by project; here they regenerate by themselves. The 50% melee rate against Ancient Walls is ruling B9 (the built-in ram).
- **Winner survives.** Neither research report settles simultaneous death; giving the winner 1 HP removes an empty-tile case and favours decisive attacks (anti-slog).
- **Healing.** Civ VI amounts, 10 instead of 5 in enemy land (combat.md 3.4: no medics, sieges must finish within eras); ships per late-units-naval.md 3.9; embarked units heal 0 (design: water is dangerous, the AI escorts poorly).
- **XP and promotions.** Civ VI's per-combat formula, cap 8, city values and barbarian rule (combat.md 1.2); Civ V thresholds 10/30/60/100 because units fight fewer battles in 200 turns (combat.md 3.5). Trees from combat.md 3.5 with two fixes: Garrison and Marauding are redefined because units inside cities cannot be attacked; Thrust works in both directions so it cancels the melee pairing. `xpBonusPct` reproduces Civ VI's "units trained in this city" rule for Barracks.
- **Upgrades.** Civ VI's `10 + 2 x production difference`, minimum 15 (combat.md 1.2), on our A1 costs, with a jump to the newest available type (combat.md 3.6, late-units-naval.md 3.6). Prices are about 17% of the purchase price of the new unit (4 gold per production point, ruling A5), Civ VI's ratio; the failed Vox Populi price rise argues against more.
- **Obsolescence.** Ruling B10 exactly ("successor tech known and a resource slot free"); applying it to any later unit of the line, not only the direct successor, avoids training a Warrior when Musketmen are available.
- **Strategic slots.** Civ V counting (late-units-naval.md 3.7). Ruling B10's "4 slots per source when a civ averages fewer than 2 sources per type" is implemented as a whole-map test at game start, because a per-civilization test would lower a civilization's total slots when it gains a source. With mapgen.md's expected 21/32/43 strategic tiles, Small games with 3 civilizations and every Medium game with 4 get 4 slots per source; 2-civilization games get 3. The shortage penalty falls on the excess units only (highest IDs), proportional like GS's scaled penalty but readable.
- **Movement and ZOC.** Civ VI rules (tech-arch.md 1.2, 3.6); river crossing +2 MP simplifies the inconsistent wiki values; units stop when they spot a new enemy (Civ series behaviour, safer goto orders). Ships share a City Center with a land unit as in Civ V and Civ VI.
- **Embarkation.** late-units-naval.md 3.8 and ruling B9: embarking ends movement except at ports, defence 15/40/50/60 so a same-era melee ship deals 55 to 67 instead of 82 to 100, embarked movement below the same era's ships, strict convoys.
- **Costs and pacing.** Ruling A1 costs. The economy check (`_check-economy-pacing.md`) found current-era units take 6 to 9 turns in the capital at these costs and a 22-unit domination army stays solvent with Civ VI per-unit upkeep. The military check's production model (`roster_out.md`) is more pessimistic for the costliest units (Knight, Bombard, Artillery, Tank about 10 to 11 turns in a capital with an Encampment); see section 12.

## 12. Tuning notes

- **Watch (nightly simulation):** share of games in which a city changes hands before turn 100 (combat.md 3.10 target: at least half of AI-only games); median siege length by era for the ruling B11 template (target 8 turns or less); units lost per capture; Modern-era unit count per AI (target about 25 or fewer, late-units-naval.md 3.14); unit upkeep as a share of gold income (domination profile solvent at T150); share of military units unsupplied; upgrade gold per turn; turns to build a current-era unit in the capital (ruling A17: 6 to 9).
- **Move first:** `UNIT_UPKEEP_SCALE` to 50 if AI treasuries go negative (ruling A6 fallback); `SLOTS_PER_SOURCE` and `SLOTS_PER_SOURCE_LOW_SUPPLY` if gated lines feel starved (more than 10% of gated units unsupplied) or irrelevant; `SIEGE_VS_STRIKE_BONUS` and `WALL_HP_*` if sieges miss the 8-turn target; `WALL_RATE_MELEE_ANCIENT` to 33 if Classical rushes take walled capitals too easily (combat.md open question 3); `EMBARKED_DEFENCE_*` if more than 30% of AI embarked units die to ships (late-units-naval.md 3.14).
- **Then:** `HEAL_OTHER` (enemy-land healing) if sieges stall from retreats; `XP_THRESHOLDS` if fewer than 1 promotion per surviving unit by T100; `UPGRADE_GOLD_SCALE` if upgrades consume more than 25% of a warring AI's gold.
- **Do not move during tuning:** unit CS, RS and movement (they encode Civ VI's tested gaps; the formula depends only on differences) and the roster itself (content decisions, REG-300). If siege or heavy units take more than 10 turns in a capital in simulation, report it against ruling A1 instead of changing costs here.
