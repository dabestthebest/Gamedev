# Barbarians, tribal villages and natural wonders (WORLD)

Barbarian camps, raiders and Unrest rebels; tribal villages and their rewards; natural wonders' yields, effects, movement and discovery. Where wonders, villages and camps may be placed is map.md's (MAP-670 to MAP-690, table 3.9, MAP-860, MAP-870); this document says what they do. Content IDs come from `content-registry.md`; code names (`world` system, `state.world`, round step 16, `villageReward` blocker, `barbarians` and `village` RNG streams) from `architecture.md` (ARCH).

## 1. Purpose and player experience

The world outside the empires rewards exploration, gives early units work and makes settling risky, without becoming a chore or deciding games by luck. Feedback answered (world-systems.md 2, trade-citystates-wonders.md 2, ai.md 2, player-feedback.md):

| Complaint or praise | Answer |
|---|---|
| Civ VI barbarians too aggressive early ("Horsemen swarm my capital on turn 3", "8 barbarians on my screen at turn 15", camps respawning in sight) | First camp turn 10, one camp per 8 turns, only on unseen tiles 5+ from any city, at most 2 raiders near a camp, never cavalry (ruling B6) |
| Barbarians "scale to the most advanced civ" | Units from techs known by half the living majors (WORLD-030) |
| Barbarians off lets the AI "expand like wildfire" | On by default; difficulty acts through the combat bonus (ruling B5) and a Chieftain grace (WORLD-320) |
| No warning before a raid | Alert at 3 tiles from your borders (WORLD-360) |
| Goody huts are loved (90.9% "fun"), their variance is not | Choice of 2 exact rewards; nothing hostile, no Settlers or techs; no repeat; seeded by tile, so reloads cannot re-roll (WORLD-500 to WORLD-560) |
| Opaque numbers | Exact amounts in offers and tooltips; labelled `Breakdown` parts (section 7) |
| A wonder next to a start "decides games"; desert and foodless wonders are "useless" | Distance and fairness: MAP-680; Uluru needs non-desert neighbours (map.md 3.9); passable wonders yield food |
| Visiting bonuses are remembered as highlights | Matterhorn's Alpine Training, open to all (WORLD-650) |
| Slog, micromanagement | Barbarians plan inside the AI budget; cleared camps block new ones 20 turns; a village costs one click |

## 2. Rules

### 2.1 General

- **WORLD-010** The `world` system (ARCH Table 3.1, order 200) owns `state.world` (`WorldSlice`, ARCH 3.6, plus `alpineUnits: UnitId[]` sorted ascending, added by the contract package) and drives the barbarian civilization (`kind = 'barbarian'`, `faction.barbarian`, last `CivId`, ARCH-230): always alive, no cities, tiles, gold, techs or diplomacy, at war with everyone (UNIT-460). Camps (`imp.barbarian_camp`) and villages (`imp.tribal_village`) are map objects held in `world.camps` and `world.villages`, never in `Tile.improvement`.
- **WORLD-020** `setup.barbarians`: `off` creates no camps or camp units (rebels still spawn, WORLD-280); `normal` applies this document; `raging` adds WORLD-270. `setup.villages = false` means no villages (MAP-860).
- **WORLD-030** A tech is **barbarian-known** when `2 x k >= n` (`n` living majors, `k` of them know it). A table 3.1 type is **barbarian-available** when its tech is barbarian-known or it is `start`. Resources, obsolescence and uniques are ignored; `unit.legion` and `unit.eagle_warrior` are never chosen. Naval barbarians may enter Ocean only when `tech.navigation` is barbarian-known.
- **WORLD-040** `init`: `camps = {}`, `campBlocks = {}`, `nextCampTurn = BARB_FIRST_CAMP_TURN`, `spawnCount = 0`, `villages` and `naturalWonders` from `MapGenResult` (MAP-130) with `discoveredBy = []`, `firstTurn = null`; every `villageOffers[civ]` and `lastVillageReward[civ]` null; `alpineUnits = []`.
- **WORLD-050** Round step 16 runs: (1) block expiry (WORLD-140); (2) camp creation attempt (WORLD-110); (3) camp spawns, camps by ascending `TileIndex` (WORLD-200); (4) rebels, cities by ascending `CityId` (WORLD-280). Draws come from the stored `barbarians` stream in this order.

### 2.2 Camps

- **WORLD-100** **Cap** = `clamp(roundHalfUp(landTiles, CAMP_CAP_LAND_PER_CAMP), CAMP_CAP_MIN, CAMP_CAP_MAX)` (ruling B6); `landTiles` = tiles with `landmass > 0`. Selector `campCap(state)`; values in table 3.6.
- **WORLD-110** When `setup.barbarians` is not `off` and `turn >= nextCampTurn`: one attempt, then `nextCampTurn = turn + CAMP_ATTEMPT_INTERVAL` whatever the outcome. The attempt creates a camp if camps < cap and a candidate exists.
- **WORLD-120** **Site**: candidates are the tiles with `isLegalCampSite` true (MAP-870) at distance at most `CAMP_NEAR_CITY_MAX` from a major's City Center; if none, every legal tile. Sorted by `TileIndex`, the camp takes candidate `rng.int(0, count - 1)`.
- **WORLD-130** **Creation**: `camps[tile] = { tile, created: turn, nextSpawnTurn: turn + BARB_FIRST_SPAWN_DELAY, spawns: 0, guard }`, the guard a new WORLD-240 melee unit on the tile (`UnitCreated` cause `spawned`, order `fortify`); `TileChanged {fields: ['camp']}`, `CampCreated {tile}`; then POL-560: each civilization with `pol.honor_opener` that explored the tile gets its `Civ.seen` snapshot refreshed (visibility's exported refresh) and an alert.
- **WORLD-140** **Expiry**: `campBlocks` entries whose value is below the current turn are deleted.

### 2.3 Spawns

- **WORLD-200** A camp is **due** when `nextSpawnTurn <= turn`. If its `guard` is null, WORLD-210; otherwise, unless WORLD-220 forbids it, one raider spawns (WORLD-230 to WORLD-250), `spawns += 1`, `nextSpawnTurn = turn + interval` (WORLD-260). A blocked camp (WORLD-220, or no spawn tile) stays due and retries next step 16.
- **WORLD-210** **Guard replacement**: when the guard is removed (`UnitRemoved`), `guard = null`. At the next due spawn, a barbarian military unit on the camp tile becomes the guard; otherwise a WORLD-240 melee unit is created there. `nextSpawnTurn = turn + interval`; `spawns` and `spawnCount` are unchanged.
- **WORLD-220** **Local cap**: no raider spawns while `BARB_LOCAL_CAP` or more non-guard barbarian units (raiders of any camp, rebels, land or naval) are within `BARB_LOCAL_RADIUS` of the camp.
- **WORLD-230** **Kind**, first match: (1) **naval** if `turn >= BARB_NAVAL_START_TURN`, the camp neighbours a `ter.coast` tile, `spawns` is odd, a naval type is barbarian-available and a naval spawn tile exists; (2) **land**: `spawnCount += 1`; **ranged** if the new `spawnCount` is a multiple of `BARB_RANGED_EVERY` and a ranged type is barbarian-available, else **melee**. Naval raiders leave `spawnCount` unchanged. Barbarians are never cavalry, siege, recon or naval ranged (ruling B6).
- **WORLD-240** **Type**: melee = highest CS of table 3.1 role melee, ties melee class before anti-cavalry; ranged = highest RS; naval = highest CS. New units: 100 HP, no XP, no promotions.
- **WORLD-250** **Spawn tile**: the camp's lowest-`TileIndex` neighbour the unit may enter (UNIT-180) with no unit, not a City Center or Encampment, not closed by WORLD-320: land for land raiders, `ter.coast` for naval. `UnitCreated` cause `spawned`; it moves from the barbarians' next turn (UNIT-090).
- **WORLD-260** **Interval** = `BARB_SPAWN_INTERVAL + rng.int(0, BARB_SPAWN_JITTER)` (10 to 12), one draw per raider spawn or guard replacement. The first raider is due `BARB_FIRST_SPAWN_DELAY` turns after creation, without a draw.
- **WORLD-270** **Raging**: attempt interval `RAGING_ATTEMPT_INTERVAL`; cap `floor(cap x RAGING_CAP_PCT / 100)` after the clamp; interval `floor((BARB_SPAWN_INTERVAL + r) x RAGING_SPAWN_PCT / 100)` with the same draw `r`; local cap `RAGING_LOCAL_CAP`.
- **WORLD-280** **Unrest rebels** (CITY-480), each major's city: not in Unrest (cities.md table 3.6) → `rebelTurn = null`. Unrest, `rebelTurn` null → `rebelTurn = turn`. Unrest, `turn - rebelTurn >= REBEL_INTERVAL` → one WORLD-240 melee unit on the first free passable land tile (no unit, City Center or Encampment) at distance 1, then 2, by ascending `TileIndex` (`UnitCreated` cause `rebel`; `spawnCount` unchanged) and `rebelTurn = turn`, even if no tile was free. Rebels act as raiders, unbound by WORLD-320.

### 2.4 Barbarian units

- **WORLD-300** Barbarian units pay no upkeep, need no resources, gain no XP, never upgrade, embark or capture cities, and remove captured civilians (UNIT-960, UNIT-760); they plunder Traders and pillage for no gain (TRADE-720, TILE-920, DIST-650) on any civilization's tiles (UNIT-970). They never trigger villages and enter camp tiles only as guards.
- **WORLD-310** **Healing** (step 17, replacing UNIT-780 for barbarians): a land unit that did not move, attack or pillage this turn heals `BARB_CAMP_HEAL` on a camp tile, nothing elsewhere. Pillaging heals as UNIT-800. Naval barbarians never heal.
- **WORLD-320** **Border grace**: while `turn < BARB_BORDER_GRACE_TURN[d]` (`d` = the human's difficulty), barbarian units may not enter human-owned tiles or attack the human's units, cities or Encampments on them.
- **WORLD-330** **Sack**: when a barbarian unit meets UNIT-740's capture condition, the city is not captured; instead, in order: its owner loses `min(Civ.gold, SACK_GOLD_BASE + SACK_GOLD_PER_ERA x e)` gold (`e` the owner's eraIndex); population falls by `SACK_POP_LOSS` if above 1 (food capped per CITY-370); city HP becomes `floor(CITY_MAX_HP x SACK_HP_PCT / 100)` (100); walls, buildings and units in the city are untouched; the barbarian unit is removed (`UnitRemoved` cause `consumed`, `by` null); `CitySacked {city, by, goldLost, populationLost}` is emitted.
- **WORLD-340** **Behaviour** (planner `ai/barbarians` on ai.md's shared tactics: `predict`, kill planner, attack score, pathfinding, danger map), seeing only the barbarian visible set (MAP-940), units by ascending `UnitId`. Each raider or rebel takes the first applicable action, then continues down the list with movement left:
  1. **Heal**: HP below `BARB_HEAL_HP` and a pillageable target reachable this turn → pillage it.
  2. **Attack**: an attack accepted by ai.md's attack score that kills, or whose predicted damage dealt is at least the damage taken; a melee attack on a City Center only when predicted to zero it (WORLD-330).
  3. **Seize**: a reachable tile holding only civilians or Traders of a civilization.
  4. **Pillage**: a pillageable target reachable this turn.
  5. **Retreat**: HP below `BARB_HEAL_HP` → toward the nearest camp within `BARB_TARGET_RANGE`, then stay.
  6. **Advance**: toward the nearest target within `BARB_TARGET_RANGE` of the unit (non-barbarian unit, pillageable target, City Center); ties: civilian or Trader, pillageable target, military unit, City Center, lower `TileIndex`.
  7. **Wander**: toward the nearest tile owned by a non-barbarian civilization within `BARB_WANDER_RANGE`.
  8. **Fortify**.

  **Pillageable**: an unpillaged improvement (TILE-900) or district except City Center and Encampment (DIST-630, DIST-660) on a non-barbarian civilization's tile. Naval raiders stay on water; their targets are ships, embarked units, Traders on water, coastal raids (UNIT-970) and coastal City Centers. **Guards** never move or attack.
- **WORLD-360** **Approach alert**: `BarbarianApproaching {civ, unit, tile}` for major `civ` when a barbarian unit visible to `civ` spawns, or ends a step, at distance at most `BARB_APPROACH_DISTANCE` from a tile `civ` owns, having been farther before that step (or just spawned).

### 2.5 Clearing camps

- **WORLD-400** A camp is **destroyed** when a military land unit of a non-barbarian civilization enters its tile by `MoveUnit` or by the advance after killing the guard (UNIT-580). Civilian, religious and great-person units of non-barbarian civilizations may not enter camp tiles (`ERR_WORLD_CAMP_CIVILIAN`; pathfinding treats them as impassable); city-state units never do (CS-160).
- **WORLD-410** **Effects**, in order: `camps[tile]` deleted; `campBlocks[tile] = turn + CAMP_BLOCK_TURNS`; a major destroyer gains `CAMP_GOLD_BASE + CAMP_GOLD_PER_ERA x e` gold (`e` its eraIndex; `grant` `gold`, ARCH-450) and `world.camps_cleared` +1 (ARCH-330), any other destroyer nothing; `TileChanged {fields: ['camp']}`, `CampDestroyed {tile, by, gold}` (era score: eras-ages.md row 2; `quest.clear_camp`: city-states.md). Its raiders keep acting.

### 2.6 Tribal villages

- **WORLD-500** **Entry**: a village tile `t` is entered when any unit of a living major steps onto it by `MoveUnit` (disembarking counts) or a melee advance (Traders cannot, TRADE-140); other civilizations' units stand on it without effect. Then `t` leaves `villages`; `TileChanged {fields: ['village']}`, `VillageEntered {tile, civ, unit}`, `world.villages_entered` +1; then WORLD-520 and WORLD-530.
- **WORLD-510** `MoveUnit` stops after a step that enters a village (UNIT-210; the rest becomes a `goto`). While `villageOffers[civ]` is not null, that civilization's steps onto village tiles are illegal (`ERR_WORLD_VILLAGE_PENDING`).
- **WORLD-520** **Eligible**: table 3.2 rows whose Condition holds at entry, minus `lastVillageReward[civ]` unless that leaves fewer than `VILLAGE_OPTIONS`.
- **WORLD-530** **Offer**: from the keyed stream `rngFor(seed, 'village', t)` draw `VILLAGE_OPTIONS` distinct rewards by weight: list eligible rows in table order, `r = rng.int(0, W - 1)` (`W` = their total weight), take the first row whose running weight total exceeds `r`, remove it, repeat. Then `villageOffers[civ] = { tile: t, unit, options }` (draw order), `VillageOfferMade {civ, tile, options}`; the hard blocker `villageReward` applies. With exactly one eligible row it is granted at once without an offer.
- **WORLD-540** `ChooseVillageReward {reward}` is valid in the civilization's turn when it has an offer (`ERR_WORLD_NO_OFFER`) listing `reward` (`ERR_WORLD_NOT_OFFERED`); it grants it (WORLD-550), sets `lastVillageReward[civ] = reward` and clears the offer.
- **WORLD-550** **Grant**: "era-scaled" amounts are `floor(base10 x (100 + VILLAGE_ERA_STEP_PCT x e) / 100)` tenths, `e` the civilization's eraIndex now. Yields are `grant` effects (`gold`, `faith`, `culture` in tenths; `population`) applied by their owners; units use `createUnit` (cause `reward`); XP `gainXp` (UNIT-830, opponent null); the map `revealTiles` (MAP-980); the eureka is TECH-450's village source, its pool index the third draw of the same keyed stream, TECH-470's fallback (cause `village`) if the pool is empty. If the target is gone (no city, entering unit dead) or a unit cannot be placed, `reward.gold` is granted instead. Then `VillageRewardGranted {civ, tile, reward}` (era score: eras-ages.md row 1). "Nearest city": smallest distance to `t`, ties lower `CityId`.
- **WORLD-560** **Restrictions**: until entered, a village tile takes no city (CITY-020), district or wonder site (DIST-200 item 2 must list villages) or improvement; it may be owned and worked. Villages never respawn; only majors are rewarded; an eliminated civilization's offer is deleted. No reward is a Settler, free tech, upgrade, hostile unit or tile.

### 2.7 Natural wonders

- **WORLD-600** A wonder occupies `world.naturalWonders[id].tiles` (`Tile.naturalWonder`). A tile is **adjacent** to it when at distance 1 from one of its tiles and not one of them; a tile touching both tiles of a two-tile wonder counts once.
- **WORLD-610** Table 3.3 gives passability, workability and relief (applied by map.md 3.9). Impassable wonders are impassable (TILE-040, UNIT-180), unworkable (TILE-050) and block sight at height 2 (map.md 3.11). Relief `mountain` makes a wonder a Mountain for every rule reading relief; natural-wonder adjacency is DIST rows C1 and H1. Passable wonders move and stack as their water terrain. Wonder tiles hold no city, district, improvement, road, camp or village (TILE-060, CITY-020, MAP-860, MAP-870).
- **WORLD-620** **Own tile**: a passable wonder adds its "Tile yield" as `yield.flat` parts (source kind `naturalWonder`) to each of its tiles (TILE-200).
- **WORLD-630** **Adjacent**: "Adjacent tiles" yields are `yield.flat` parts on every adjacent tile, land or water, any owner, labelled with the wonder's name; a tile adjacent to two wonders gets both.
- **WORLD-640** **Torres del Paine** gives each adjacent tile one `yield.terrainCopy` part (table 3.5): per yield type, TILE-200 part (1) terrain plus part (2) hills. Features, resources, improvements and effects are not copied.
- **WORLD-650** **Alpine Training**: a land military unit of a non-barbarian civilization entering a tile adjacent to `nw.matterhorn` (any movement) is added to `alpineUnits` once. For life (upgrades keep the `UnitId`) it has `moves.ignoreTerrain {what: 'hills'}` (TILE-350) and `combat.strength +MATTERHORN_HILLS_CS` when `combat.ownTile in [hills]` (UNIT-530), source `nw.matterhorn`. A removed unit leaves the list.
- **WORLD-660** **Cerro de Potosi**: every city owning a tile adjacent to it gets `tradeRoute.yield` +`CERRO_ROUTE_GOLD` gold per international route it sends (trade.md table 3.5).
- **WORLD-670** **Discovery**: on `TilesRevealed {civ, tiles, unit}`, for each placed wonder in registry order with a tile in `tiles` and `civ` not in `discoveredBy`: `first = (firstTurn = null or firstTurn = turn)`; append `civ`; set `firstTurn = turn` if null; emit `NaturalWonderDiscovered {civ, wonder, first, unit}` (`unit` if recon class, else null). Only majors discover (MAP-950); same-turn discoverers are all first (ERA-230).
- **WORLD-680** **Rewards**: era score (eras-ages.md rows 5, 6); if first, `NW_FIRST_GOLD` era-scaled as WORLD-550 (`grant`); recon XP (UNIT-820); the Astrology eureka (`discover_natural_wonder`).

## 3. Data tables

### 3.1 Barbarian unit types (WORLD-240; strengths from units-combat.md table 3.4)

| Role | Types, best first (tech; CS or RS) |
|---|---|
| melee | `unit.infantry` (`tech.replaceable_parts`; 75), `unit.at_crew` (`tech.chemistry`; 75), `unit.line_infantry` (`tech.rifling`; 65), `unit.musketman` (`tech.gunpowder`; 55), `unit.pike_and_shot` (`tech.metallurgy`; 55), `unit.man_at_arms` (`tech.apprenticeship`; 45), `unit.pikeman` (`tech.castles`; 45), `unit.swordsman` (`tech.iron_working`; 35), `unit.spearman` (`tech.bronze_working`; 25), `unit.warrior` (start; 20) |
| ranged | `unit.machine_gun` (`tech.replaceable_parts`; RS 75), `unit.field_cannon` (`tech.ballistics`; RS 60), `unit.crossbowman` (`tech.machinery`; RS 40), `unit.archer` (`tech.archery`; RS 25) |
| naval | `unit.destroyer` (`tech.combustion`; 80), `unit.ironclad` (`tech.steam_power`; 70), `unit.caravel` (`tech.navigation`; 55), `unit.galley` (`tech.sailing`; 30) |

### 3.2 Village rewards (`village-rewards.json`; IDs created here, REG-070)

Era-scaled amounts are x1.0, 1.5, 2.0, 2.5, 3.0, 3.5 for eraIndex 0 to 5.

| ID | Name | Weight | Effect | Condition at entry |
|---|---|---|---|---|
| `reward.gold` | Gold cache | 20 | +`VILLAGE_GOLD` (50) gold, era-scaled | none |
| `reward.faith` | Sacred site | 10 | +`VILLAGE_FAITH` (15) faith, era-scaled | none |
| `reward.culture` | Ancient carvings | 10 | +`VILLAGE_CULTURE` (15) culture and lifetime culture (POL-060), era-scaled | none |
| `reward.eureka` | Old knowledge | 15 | One random eureka (TECH-450, TECH-460) | TECH-460 pool not empty |
| `reward.map` | Tribal maps | 10 | `revealTiles` within `VILLAGE_MAP_RADIUS` of the centre: the tile at distance `VILLAGE_MAP_CENTER_DIST` from the village with most unexplored tiles in that radius (ties lower `TileIndex`) | at least `VILLAGE_MAP_MIN_UNEXPLORED` of them |
| `reward.population` | Survivors join | 8 | +1 population in the nearest city (`grant population: 1`; CITY-180 claims a tile) | owns a city |
| `reward.builder` | Survivors build | 7 | `unit.builder` at the nearest city (UNIT-080), normal charges, `buildersTrained` unchanged (TILE-600) | owns a city |
| `reward.trader` | Survivors trade | 5 | `unit.trader` at the nearest city (TRADE-120) | owns a city; knows `tech.the_wheel` |
| `reward.scout` | Tribal guide | 5 | `unit.scout` on the village tile if its military slot is free, else the first free passable land tile at distance 1 to 3 (ascending `TileIndex`), else UNIT-080 at the nearest city | era Ancient or Classical |
| `reward.experience` | Warrior training | 10 | +`VILLAGE_XP` (10) XP to the entering unit | entering unit military (UNIT-020), XP below `XP_MAX` |

Chance of appearing among the 2 options (scratch `village_probs.py`; columns sum to 200%): with all 10 eligible, gold 37.8%, eureka 29.4%, faith, culture, map and experience 20.3% each, population 16.4%, builder 14.4%, trader and scout 10.4% each. Before The Wheel (no trader): gold 39.7%, eureka 31.0%, the 10-weight rows 21.4%, population 17.3%, builder 15.3%, scout 11.0%.

### 3.3 Natural wonders (`natural-wonders.json`)

`NaturalWonderDef = { id, tiles, passable, workable, relief, tileYields, adjacentYields, effects: Effect[], site }`; `site` holds the map.md table 3.9 row.

| ID | Tiles | Passable / workable | Relief | Tile yield (added to terrain) | Adjacent tiles | Other |
|---|---|---|---|---|---|---|
| `nw.mount_kilimanjaro` | 1 | no / no | mountain | - | +2 food | Mountain for adjacency |
| `nw.torres_del_paine` | 2 | no / no | flat | - | terrain and hills yields copied (WORLD-640) | - |
| `nw.great_barrier_reef` | 2 `ter.coast` | yes / yes | flat (water) | +2 food, +1 production, +2 science (total 3 F, 1 P, 2 S, 1 G) | - | Campus +2 per tile (C1) |
| `nw.matterhorn` | 1 | no / no | mountain | - | +1 culture | Alpine Training (WORLD-650) |
| `nw.crater_lake` | 1 `ter.lake` | yes / yes | flat (water) | +1 food, +1 science, +5 faith (total 2 F, 1 S, 5 faith, 1 G) | - | Fresh water (TILE-100) |
| `nw.cerro_de_potosi` | 1 | no / no | mountain | - | +2 gold | Routes +3 gold (WORLD-660) |
| `nw.uluru` | 1 | no / no | flat (desert) | - | +2 culture, +2 faith | - |

Every wonder tile gives Holy Site adjacency +2 (DIST row H1).

### 3.4 Interfaces

| Item | Detail |
|---|---|
| Command | `ChooseVillageReward {reward}` |
| Emits | `CampCreated`, `CampDestroyed`, `BarbarianApproaching`, `CitySacked`, `VillageEntered`, `VillageOfferMade`, `VillageRewardGranted`, `NaturalWonderDiscovered {civ, wonder, first, unit}`; `UnitCreated` causes `spawned`, `rebel`, `reward` |
| Reads | `UnitMoved`, `TilesRevealed {civ, tiles, unit}` (`unit`: the unit whose move or creation caused it, else null), `UnitRemoved` |
| Refusals | `ERR_WORLD_NO_OFFER`, `ERR_WORLD_NOT_OFFERED`, `ERR_WORLD_VILLAGE_PENDING`, `ERR_WORLD_CAMP_CIVILIAN` |
| Counters | `world.camps_cleared`, `world.villages_entered` |
| Selectors | `campCap`, `isBarbarianKnown`, `barbarianUnitChoice(role)`, `villageOfferPreview(civ, reward)`, `adjacentNaturalWonders(tile)` |
| Effect provider | `naturalWonderEffects`: tiles on or adjacent to wonders, `alpineUnits`, cities by Cerro de Potosi |

### 3.5 Effect kind defined here

| Kind | Parameters | Meaning |
|---|---|---|
| `yield.terrainCopy` | none | Tile target: per yield type, adds the tile's TILE-200 parts (1) and (2), in the flat-addition step (ARCH-470) |

### 3.6 Counts per map (land at `LAND_SHARE` 400 Continents / 420 Pangaea)

| Size | Land tiles | Camp cap Normal / Raging | Villages | Natural wonders |
|---|---|---|---|---|
| Small | 458 / 480 | 5 / 7 | 9 / 10 | majors + 1 |
| Medium | 691 / 726 | 7 / 10 | 14 / 15 | majors + 1 |
| Large | 912 / 958 | 9 / 13 (Pangaea 10 / 15) | 18 / 19 | majors + 1 |

## 4. Constants

| Name | Value | Unit | Range | Source |
|---|---|---|---|---|
| `BARB_FIRST_CAMP_TURN` | 10 | turn | fixed | ruling B6 |
| `CAMP_CAP_LAND_PER_CAMP` / `CAMP_CAP_MIN` / `CAMP_CAP_MAX` | 100 / 2 / 12 | tiles / camps / camps | fixed | ruling B6 |
| `CAMP_ATTEMPT_INTERVAL` | 8 | turns | fixed | ruling B6 |
| `CAMP_NEAR_CITY_MAX` | 10 | tiles | 8 to 14 | design |
| `CAMP_BLOCK_TURNS` | 20 | turns | fixed | ruling B6 |
| `CAMP_GOLD_BASE` / `CAMP_GOLD_PER_ERA` | 25 / 10 | gold | fixed | ruling B6 |
| `BARB_FIRST_SPAWN_DELAY` / `BARB_SPAWN_INTERVAL` / `BARB_SPAWN_JITTER` | 4 / 10 / 2 | turns | fixed | ruling B6 |
| `BARB_LOCAL_CAP` / `BARB_LOCAL_RADIUS` | 2 / 4 | units / tiles | fixed | ruling B6 |
| `BARB_RANGED_EVERY` / `BARB_NAVAL_START_TURN` / `BARB_TARGET_RANGE` | 3 / 30 / 6 | spawns / turn / tiles | fixed | ruling B6 |
| `BARB_WANDER_RANGE` | 10 | tiles | 6 to 12 | design |
| `BARB_HEAL_HP` | 50 | HP | 40 to 60 | Unciv (ai.md 1.7) |
| `BARB_CAMP_HEAL` | 15 | HP per turn | 10 to 20 | UNIT-790 friendly value |
| `BARB_BORDER_GRACE_TURN` | Chieftain 20; others 0 | turn | 0 to 40 | `_check-completeness.md` G5; ai.md 3.8 |
| `BARB_APPROACH_DISTANCE` | 3 | tiles | 2 to 4 | world-systems.md 3.4 |
| `RAGING_ATTEMPT_INTERVAL` / `RAGING_CAP_PCT` / `RAGING_SPAWN_PCT` / `RAGING_LOCAL_CAP` | 4 / 150 / 50 / 3 | turns / % / % / units | 3-6 / 125-200 / 40-75 / 3-4 | Unciv Raging |
| `SACK_GOLD_BASE` / `SACK_GOLD_PER_ERA` | 25 / 10 | gold | 15-40 / 5-15 | world-systems.md 3.4 |
| `SACK_POP_LOSS` / `SACK_HP_PCT` | 1 / 50 | pop / % of `CITY_MAX_HP` | 1-2 / 25-75 | world-systems.md 3.4 |
| `REBEL_INTERVAL` | 5 | turns | 3 to 8 | districts.md 3.7 |
| `VILLAGE_OPTIONS` | 2 | rewards | 1 to 3 | world-systems.md 3.5 |
| `VILLAGE_ERA_STEP_PCT` | 50 | % per eraIndex | 25 to 75 | design |
| `VILLAGE_GOLD` / `VILLAGE_FAITH` / `VILLAGE_CULTURE` | 50 / 15 / 15 | yield | 40-70 / 10-20 / 10-20 | Civ VI x 0.8 |
| `VILLAGE_XP` | 10 | XP | 5 to 15 | Civ V; `XP_LEVEL_2` |
| `VILLAGE_MAP_RADIUS` / `VILLAGE_MAP_CENTER_DIST` / `VILLAGE_MAP_MIN_UNEXPLORED` | 4 / 4 / 10 | tiles | 3-5 / 3-5 / 5-20 | world-systems.md 3.5 |
| `NW_FIRST_GOLD` | 50 | gold, era-scaled | 30 to 80 | trade-citystates-wonders.md 3.4 |
| `MATTERHORN_HILLS_CS` | 3 | strength | 0 to 5 | Civ VI |
| `CERRO_ROUTE_GOLD` | 3 | gold per route | 2 to 4 | trade-citystates-wonders.md 3.4 |

Read from elsewhere: `CAMP_MIN_DIST_CITY`, `CAMP_MIN_DIST_CAMP`, `CAMP_BLOCK_RADIUS`, `CAMP_SIGHT`, `VILLAGE_SHARE` (map.md), `RANDOM_EUREKA_ERA_SPAN` (technology.md), `CITY_MAX_HP` and XP values (units-combat.md), the barbarian combat bonus (victory-flow.md). Reward weights and wonder yields are content data.

## 5. Edge cases

- **Guard killed by a ranged attack.** The empty camp falls to the next military land unit entering; the next due spawn is a guard, not a raider.
- **No legal site, or cap reached.** The attempt is spent; the next comes 8 turns later.
- **City founded within 5 tiles of a camp.** Allowed (CITY-020 checks only the tile); the camp stays. Camp tiles are never claimed or bought (CITY-160, CITY-190).
- **Camp destroyed by a Free City unit.** No gold or counter; quests on it end `otherCompleted`.
- **Naval or ranged spawn impossible.** Falls through to land melee; `spawnCount` still rises.
- **Two majors, one knows a tech.** `2 x 1 >= 2`: barbarian-known.
- **Sack with little gold.** The owner loses what it has; a population-1 city loses none.
- **Barbarian ranged unit zeroes a city.** No sack; the city stays at 0 HP until a barbarian melee unit enters or it heals.
- **Rebels with barbarians off.** They still spawn (an amenity consequence).
- **Borders grow under a raider during the Chieftain grace.** It may only leave and may not attack.
- **Entering unit dies before the choice.** `reward.experience` becomes `reward.gold`.
- **Wonder revealed by a village map or vision grant.** Discovery with `unit` null (no XP).
- **Alpine unit with `promo.alpine`.** Hills already cost 1; it still gets +3 on hills.

## 6. Interactions

- **architecture.md:** system, slice, steps 16 and 17, blocker, streams, `createUnit`, `grant` (ARCH-450), effect providers (ARCH-460), counters (ARCH-330). Contract additions: `alpineUnits`; `unit` on `TilesRevealed` and `NaturalWonderDiscovered`; `yield.terrainCopy`; `ERR_WORLD_*`.
- **map.md:** MAP-130, MAP-670 to MAP-690, tables 3.9 and 3.11, MAP-860, MAP-870, MAP-940, MAP-950, MAP-980.
- **technology.md:** TECH-450 to TECH-470 (the village draw of TECH-460 uses the keyed `village` stream, WORLD-550); Astrology, Bronze Working and Archery eurekas.
- **units-combat.md:** table 3.4; UNIT-080, UNIT-180 (camp tiles closed to civilians), UNIT-190, UNIT-210 (village stop), UNIT-530, UNIT-580, UNIT-690, UNIT-740 (sack replaces capture), UNIT-760, UNIT-780 to UNIT-830, UNIT-960, UNIT-970.
- **tiles-improvements.md:** TILE-040 to TILE-060, TILE-100, TILE-200, TILE-350, TILE-600, TILE-900, TILE-920.
- **cities.md:** CITY-020, CITY-160, CITY-190, CITY-370, CITY-480, CITY-790, CITY-820; CITY-200's `claimTiles` is unused.
- **districts-buildings-wonders.md:** rows C1, H1; DIST-200 item 2 must exclude village tiles; DIST-630 to DIST-660.
- **eras-ages.md:** rows 1, 2, 5, 6; ERA-040; ERA-230. **culture-policies.md:** POL-060, POL-560. **religion.md:** faith grants.
- **trade.md:** TRADE-120, TRADE-140, TRADE-710, TRADE-720, table 3.5. **city-states.md:** CS-160, `quest.clear_camp`.
- **victory-flow.md:** setup options, barbarian combat bonus. **ai.md:** WORLD-340, section 8. **ui-ux.md, art-audio.md:** section 7.

## 7. Player-facing information

- **Markers:** camp flag, village hut, wonder medallion; fogged camps and villages as last seen (map.md 3.12).
- **Camp tooltip:** "Barbarian camp. Clear with a land military unit: +{gold} gold, +2 era score until the Medieval era. No new camp within 4 tiles for 20 turns." Guard type and strength when visible.
- **Village tooltip:** "Enter with any unit to choose one of two rewards." The Civilopedia shows table 3.2 with weights and offer chances.
- **Offer dialog** (on entry; hard blocker): two cards with the exact amount now ("+75 gold", "+1 population in Antium"); keys 1 and 2; a line naming the excluded last reward.
- **Wonder reveal:** the human's first discovery of each wonder shows a dismissable full-screen card (effects, "First in the world: +50 gold", era score). Tooltip: yields, passability, discovery turn, first finder if met.
- **`Breakdown` parts:** "Mount Kilimanjaro +2", "Torres del Paine (terrain x2) +2", "Alpine Training (Matterhorn) +3", "Cerro de Potosi +3", "Barbarian camp cleared +35", "Sacked by barbarians -25", "Tribal village +50".
- **Notifications:** alerts for `BarbarianApproaching`, `CitySacked` and rebels by an own city; info for `CampDestroyed`, `VillageRewardGranted`, `NaturalWonderDiscovered`; camp creation only when visible or by POL-560.

## 8. AI hooks

- **Barbarian planner** (`ai/barbarians`): WORLD-340, inside ARCH's "barbarians plus Free Cities p95 <= 40 ms".
- **Camp clearing:** attack a known camp when its value (gold, era score while it counts, removing a raider source within 8 tiles of an own city, a held `quest.clear_camp`) exceeds the expected losses from `predict`; ranged kill the guard, a melee unit enters.
- **Defence:** barbarians enter danger and influence maps; settlers and builders avoid danger or move escorted.
- **Exploration:** scouts detour to villages within 4 tiles and value revealing wonders.
- **Village choice** (before `EndTurn`): population, builder, eureka, trader, gold, culture, faith, experience, map, scout, with the focus reward first (eureka for science, culture for culture, experience for domination).
- **Settling and districts:** wonder yields enter tile values; Holy Site and Campus adjacency enter the districts planner. **Amenities:** avoid Unrest.

## 9. Test scenarios

1. **Cap (WORLD-100).** 691 land tiles give 7; 458 give 5; 958 give 10; 150 give 2; 1,300 give 12. Raging with 691: 10.
2. **First camp (WORLD-110, WORLD-130).** 3 majors, none knowing Bronze Working, 40 candidates: nothing on turn 9; on turn 10, `rng.int(0, 39)` = 17 puts a camp on candidate 17 with a fortified `unit.warrior`, `nextSpawnTurn = 14`, `nextCampTurn = 18`.
3. **Candidates (WORLD-120).** Legal tiles at distances 6, 9 and 13 from the nearest major City Center: the first two. Only 13 or more: all.
4. **First raider (WORLD-200, WORLD-260).** That camp, nothing within 4 tiles: on turn 14 a melee raider spawns on its lowest-index free land neighbour, `spawns = 1`, `spawnCount = 1`; `rng.int(0, 2)` = 1 gives `nextSpawnTurn = 25`.
5. **Local cap (WORLD-220).** One map row (distance = column difference), camp C due, raiders R:

   ```
   col  0  1  2  3  4  5  6
        R  C  .  .  .  R  .
   ```
   Raiders at distances 1 and 4: no spawn, C stays due. After the column-5 raider moves to column 6 (distance 5), the next step 16 spawns one.
6. **Unit choice (WORLD-030, WORLD-240).** 3 majors, 2 know Bronze Working, 1 Iron Working: `unit.spearman`. 4 majors, 2 know Castles and 2 Apprenticeship: `unit.man_at_arms`. `spawnCount` reaching 3 with Archery known by 2 of 4: `unit.archer`; by 1 of 4: the melee choice, `spawnCount` 3.
7. **Naval (WORLD-230).** Camp next to a free coast tile, `spawns = 1`, turn 31, Sailing known by 2 of 3: a `unit.galley` there, `spawnCount` unchanged; on turn 29 a land raider.
8. **Clearing (WORLD-400, WORLD-410).** A (Classical) melee-kills a guard on turn 40 and advances: camp gone, +35 gold (350 tenths), `campBlocks[tile] = 60`, `CampDestroyed {gold: 350}`, +2 era score. An otherwise legal tile 3 tiles away is illegal on turn 60, legal on turn 61. A Builder stepping onto an empty camp: `ERR_WORLD_CAMP_CIVILIAN`.
9. **Sack (WORLD-330).** B (Ancient, 100 gold), population-5 city at 10 HP: a barbarian Swordsman zeroes it and survives: B has 75 gold, the city population 4 and 100 HP and stays B's, the Swordsman is removed, `CitySacked {goldLost: 250, populationLost: 1}`. With 10 gold: `goldLost` 100.
10. **Grace (WORLD-320).** Chieftain: on turn 19 a barbarian may not enter a human tile or attack the unit on it; on turn 20 it may.
11. **Rebels (WORLD-280).** A's city in Unrest from turn 50: turn 50 sets `rebelTurn = 50`; turn 55 spawns a barbarian `unit.warrior` on the lowest-index free land tile at distance 1 (`cause: 'rebel'`), `rebelTurn = 55`; Unhappy on turn 56: `rebelTurn = null`.
12. **Offer (WORLD-520, WORLD-530).** A's Scout enters a village (A Ancient, one city, no Wheel, 10+ unexplored tiles for the map: 9 rows, W = 95); keyed draws 32 then 47: `reward.culture` (gold 0-19, faith 20-29, culture 30-39), then with W = 85 `reward.map` (gold 0-19, faith 20-29, eureka 30-44, map 45-54). `EndTurn` refused with `villageReward`; a step onto a second village: `ERR_WORLD_VILLAGE_PENDING`.
13. **Grant (WORLD-540, WORLD-550).** A (Classical) chooses `reward.gold`: +75 gold, `lastVillageReward[A] = 'reward.gold'`, offer null; A's next offer excludes gold.
14. **Eureka (WORLD-550).** technology.md test 11's pool (12 techs), third keyed draw 2: `tech.masonry` boosted, `EurekaTriggered {cause: 'village'}`.
15. **Discovery (WORLD-670).** A's Scout reveals Uluru on turn 12: `first: true`, +50 gold, +3 era score, Scout +10 XP, Astrology eureka. B on turn 12: also first. C on turn 13: `first: false`, +1 era score, no gold.
16. **Yields (WORLD-630, WORLD-640).** Flat grassland next to Kilimanjaro: 4 food. Plains hills woods next to both Torres tiles: terrain 1 F 1 P, hills +1 P, woods +1 P, "Torres del Paine" +1 F +2 P once: 2 food, 5 production. A Great Barrier Reef tile: 3 F, 1 P, 2 S, 1 G.
17. **Alpine (WORLD-650).** A's Warrior steps next to the Matterhorn: in `alpineUnits`; flat to hills then costs 1 MP; on hills it shows "Alpine Training (Matterhorn) +3"; dead, it leaves the list.
18. **Alert (WORLD-360).** A visible barbarian steps from distance 4 to 3 of A's territory: one `BarbarianApproaching`; on to 2: none; unseen: none.

## 10. Out of scope

- Civ VI's scout-then-raid loop, barbarian clans (hiring, bribing, camps becoming city-states), barbarians capturing or razing cities, barbarian cavalry, siege, recon, naval ranged, embarkation, XP and upgrades; camps at map generation (ruling B6); slower spawns on easy levels.
- Hostile village results, free Settlers, techs, upgrades or tiles; Civ VII narrative discoveries.
- Natural wonders beyond the registry's seven; Civ V wonder happiness and El Dorado; ownership bonuses; disasters.
- Placement of wonders, villages and camp legality (map.md).

## 11. Derivation

- **Camps and spawns:** ruling B6 throughout (completeness check: world-systems.md 3.4 for spawns, ai.md for behaviour; ai.md 3.9's `land/120` cap rejected). Large Pangaea (958 land) gives a cap of 10, one above the ruling's "9 on Large"; the formula is applied. Guard replacement and blocked-spawn retry: Civ V, Unciv. `CAMP_NEAR_CITY_MAX` is ours: uniform choice would put many camps on the empty second continent. Healing: Civ VI pillage-to-heal. Grace, alert, sack: world-systems.md 3.3 to 3.4, completeness G5. Rebels: districts.md 3.7.
- **Behaviour:** ai.md 1.7 and 3.9 (Civ V roamers "won't attack stronger units", hit the weakest, pillage, capture civilians; Unciv's order). "Dealt at least taken" makes that testable; melee hits cities only to sack, because suicidal attacks top the AI complaints.
- **Villages:** world-systems.md 3.5 (choice of two from Civ VII, no repeat from Civ V, Civ VI's 0% Settler); research is a random eureka (ruling B7, civ6-extras.md 3). Civ VI faith and its survivor split (population 40%, Builder 35%, Trader 25%: weights 8, 7, 5) are added; trade.md and TILE-600 expect the Trader and Builder. Gold: Civ VI's expected `0.55 x 40 + 0.30 x 75 + 0.15 x 120 = 62.5`, x 0.8 (ruling A1) = 50. Faith and culture 15 are 75% of the first pantheon and policy (20), as Civ V's 20 culture was of a 25 policy. Era scaling is ours: second-continent villages are entered after Navigation. With 3 to 5 villages per player, no reward decides a game.
- **Natural wonders:** trade-citystates-wonders.md 3.4: Civ VI effects, BBG's reef production and Crater Lake food (foodless-wonder complaint), Cerro de Potosi reshaped from Paititi, Matterhorn's +3 kept (anyone can visit). Own-tile yields add to the coast or lake base. Torres del Paine copies hills because Civ VI hill tiles are their own terrains. Discovery: Rise and Fall era score, recon XP (combat.md 3.5), first-finder gold after El Dorado.

## 12. Tuning notes

- **Watch (nightly AI-only, Prince):** camps alive against the cap; raiders per major per 50 turns; each major's first barbarian combat (target turn 15 to 30); Settlers and Builders lost to barbarians (at most 1 per AI per game); sacks (under 2 per game, none before turn 30); camps cleared by majors before turn 80; pick rate of each reward when offered (at least 5%); share of eurekas from villages (about 5%); first-finder share by start slot (no slot over 40%).
- **First levers:** `CAMP_NEAR_CITY_MAX` and the AI camp-clearing value (B6 numbers move only by planner ruling); reward weights, then `VILLAGE_ERA_STEP_PCT`; wonder yields in `natural-wonders.json` (Uluru and Torres del Paine first if their neighbours win over 35% of games).
- **Time:** if barbarian planning breaks 40 ms p95, cap path searches at `BARB_WANDER_RANGE` and skip units with no target within 10 tiles.
