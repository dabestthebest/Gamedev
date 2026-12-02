# Barbarians, tribal villages and natural wonders (WORLD)

Barbarian camps, raiders and Unrest rebels; tribal villages and their rewards; natural wonders' yields, effects, movement and discovery. Where wonders, villages and camps may be placed is map.md's (MAP-670 to MAP-690, table 3.9, MAP-860, MAP-870); this document says what they do. How barbarian units decide what to do is ai.md's (AI-890 to AI-910); this document gives the rules they act under. Content IDs come from `content-registry.md`; code names (`world` system, `state.world`, round step 16, `villageReward` blocker, `barbarians` and `village` RNG streams) from `architecture.md` (ARCH).

## 1. Purpose and player experience

The world outside the empires rewards exploration, gives early units work and makes settling risky, without becoming a chore or deciding games by luck. Feedback answered (world-systems.md 2, trade-citystates-wonders.md 2, ai.md 2, player-feedback.md):

| Complaint or praise | Answer |
|---|---|
| Civ VI barbarians too aggressive early ("Horsemen swarm my capital on turn 3", "8 barbarians on my screen at turn 15", camps respawning in sight) | First camp turn 10, one camp per 8 turns, only on unseen tiles 5+ from any city, at most 2 raiders near a camp, raiders leashed to their camp, never cavalry (ruling B6) |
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

- **WORLD-010** The `world` system (ARCH Table 3.1b, order 200) owns `state.world` (`WorldSlice`, ARCH 3.6, including `alpineUnits: UnitId[]`, sorted ascending, and `homes: Record<UnitId, BarbarianHome>` with `BarbarianHome = { kind: 'camp'; tile: TileIndex } | { kind: 'city'; city: CityId }`) and drives the barbarian civilization (`kind = 'barbarian'`, `faction.barbarian`, last `CivId`, ARCH-230): always alive, no cities, tiles, gold, techs or diplomacy, at war with everyone (UNIT-460). Camps (`imp.barbarian_camp`) and villages (`imp.tribal_village`) are map objects held in `world.camps` and `world.villages`, never in `Tile.improvement`.
- **WORLD-020** `setup.barbarians`: `off` creates no camps or camp units (rebels still spawn, WORLD-280); `normal` applies this document; `raging` adds WORLD-270. `setup.villages = false` means no villages (MAP-860).
- **WORLD-030** A tech is **barbarian-known** when `2 x k >= n` (`n` living majors, `k` of them know it). This is the tech system's selector `isHalfKnown(state, tech)` (exported from `rules/tech/selectors.ts`, order 40; technology.md lists it), the same test as city-states.md CS-020 (`k >= ceil(n / 2)`), so that world, loyalty.md LOY-520 and city-states.md share one implementation (ARCH-100 forbids them importing each other). A table 3.1 type is **barbarian-available** when its tech is barbarian-known or it is `start`. Resources, obsolescence and uniques are ignored; `unit.legion` and `unit.eagle_warrior` are never chosen. Naval barbarians may enter Ocean only when `tech.navigation` is barbarian-known.
- **WORLD-040** `init`: `camps = {}`, `campBlocks = {}`, `nextCampTurn = BARB_FIRST_CAMP_TURN`, `spawnCount = 0`, `villages` and `naturalWonders` from `MapGenResult` (MAP-130) with `discoveredBy = []`, `firstTurn = null`; `villageOffers` and `lastVillageReward` have one key per major `CivId`, each null (city-states, Free Cities and barbarians have no key); `alpineUnits = []`; `homes = {}`.
- **WORLD-050** Round step 16 runs: (1) block expiry (WORLD-140); (2) camp creation attempt (WORLD-110); (3) camp spawns, camps by ascending `TileIndex` (WORLD-200); (4) rebels, cities by ascending `CityId` (WORLD-280). Draws come from the stored `barbarians` stream in this order; only WORLD-120's site draw and WORLD-260's interval draws use it.

### 2.2 Camps

- **WORLD-100** **Cap** = `clamp(roundHalfUp(landTiles, CAMP_CAP_LAND_PER_CAMP), CAMP_CAP_MIN, CAMP_CAP_MAX)` (ruling B6); `landTiles` = tiles with `landmass > 0`. Selector `campCap(state)`; values in table 3.6.
- **WORLD-110** When `setup.barbarians` is not `off` and `turn >= nextCampTurn`: one attempt, then `nextCampTurn = turn + CAMP_ATTEMPT_INTERVAL` whatever the outcome. The attempt creates a camp if camps < cap and a candidate exists (WORLD-120); otherwise it changes nothing else and makes no draw.
- **WORLD-120** **Site**: candidates are the tiles with `isLegalCampSite` true (MAP-870) at distance at most `CAMP_NEAR_CITY_MAX` from a major's City Center; if none, every legal tile. Sorted by `TileIndex`, the camp takes candidate `rng.int(0, count - 1)`.
- **WORLD-130** **Creation**: `camps[tile] = { tile, created: turn, nextSpawnTurn: turn + BARB_FIRST_SPAWN_DELAY, spawns: 0, guard }`, the guard a new WORLD-240 melee unit on the tile (`UnitCreated` cause `spawned`, order `fortify`; no `homes` entry); then `TileChanged {fields: ['camp']}` and `CampCreated {tile}`. (culture-policies.md POL-560's `honorCampAlert` is a `special` handler of the abilities system reacting to `CampCreated`, ARCH-470; world does nothing more.)
- **WORLD-140** **Expiry**: `campBlocks` entries whose value is below the current turn are deleted.

### 2.3 Spawns

- **WORLD-200** A camp is **due** when `nextSpawnTurn <= turn`. If its `guard` is null, WORLD-210 applies instead. Otherwise, unless WORLD-220 forbids a raider, WORLD-230 decides the kind and WORLD-250 the tile, without changing state. If no spawn tile exists for that kind, nothing changes and the camp stays due, retrying at the next step 16. Otherwise one raider of that kind is created (WORLD-240, WORLD-250), `homes[unit] = { kind: 'camp', tile: camp tile }`, `spawns += 1`, `spawnCount += 1` if it is a land raider (naval raiders leave it unchanged), and `nextSpawnTurn = turn + interval` (WORLD-260). A camp held back by WORLD-220 also stays due.
- **WORLD-210** **Guard replacement**: when the guard is removed (`UnitRemoved`), `guard = null`. At the next due spawn with `guard` still null, a WORLD-240 melee unit is created on the camp tile as its guard (`UnitCreated` cause `spawned`, order `fortify`; no `homes` entry); `nextSpawnTurn = turn + interval` (WORLD-260); `spawns` and `spawnCount` are unchanged. WORLD-220 does not apply to a guard. (A barbarian unit can also fill the empty camp before then: WORLD-300.)
- **WORLD-220** **Local cap**: no raider spawns while `BARB_LOCAL_CAP` or more non-guard barbarian units (raiders of any camp, rebels, land or naval) are within `BARB_LOCAL_RADIUS` of the camp.
- **WORLD-230** **Kind**, decided without changing state, first match: (1) **naval** if `turn >= BARB_NAVAL_START_TURN`, the camp neighbours a `ter.coast` tile, `spawns` is odd, a naval type is barbarian-available and a naval spawn tile exists (WORLD-250); (2) **land**: **ranged** if `spawnCount + 1` is a multiple of `BARB_RANGED_EVERY` and a ranged type is barbarian-available, else **melee**. Barbarians are never cavalry, siege, recon or naval ranged (ruling B6).
- **WORLD-240** **Type**: the tech system's selector `bestUnitKnownByHalf(state, role)` (exported beside `isHalfKnown`, WORLD-030) over the barbarian-available types of table 3.1's row for the role: melee = highest CS, ties `uclass.melee` before `uclass.anti_cavalry`, then registry order; ranged = highest RS, ties registry order; naval = highest CS, ties registry order. Table 3.1 lists each row in this order. New units: 100 HP, no XP, no promotions.
- **WORLD-250** **Spawn tile**: the camp's lowest-`TileIndex` neighbour the unit may enter (UNIT-180) with no unit, not a City Center or Encampment, not closed by WORLD-320: land for land raiders, `ter.coast` for naval. `UnitCreated` cause `spawned`; it moves from the barbarians' next turn (UNIT-090).
- **WORLD-260** **Interval** = `BARB_SPAWN_INTERVAL + rng.int(0, BARB_SPAWN_JITTER)` (10 to 12), one draw each time a raider or a replacement guard is created, and no draw when nothing is created. The first raider is due `BARB_FIRST_SPAWN_DELAY` turns after creation, without a draw.
- **WORLD-270** **Raging**: attempt interval `RAGING_ATTEMPT_INTERVAL`; cap `floor(cap x RAGING_CAP_PCT / 100)` after the clamp; interval `floor((BARB_SPAWN_INTERVAL + r) x RAGING_SPAWN_PCT / 100)` with the same draw `r`; local cap `RAGING_LOCAL_CAP`.
- **WORLD-280** **Unrest rebels** (CITY-480), each major's city: not in Unrest (cities.md table 3.6) → `rebelTurn = null`. Unrest, `rebelTurn` null → `rebelTurn = turn`. Unrest, `turn - rebelTurn >= REBEL_INTERVAL` → one WORLD-240 melee unit on the first free passable land tile (no unit, City Center or Encampment) at distance 1, then 2, by ascending `TileIndex` within each distance (`UnitCreated` cause `rebel`; `spawnCount` unchanged; `homes[unit] = { kind: 'city', city }`) and `rebelTurn = turn`, even if no tile was free. Rebels are not bound by WORLD-320.
- **WORLD-290** **Homes**: `world.homes` gives ai.md (AI-890 to AI-910) each raider's home camp and each rebel's home city. Entries are written by WORLD-200 and WORLD-280 and change only as follows: (1) a unit that becomes a guard (WORLD-300) loses its entry; (2) on the unit's `UnitRemoved`, its entry is deleted; (3) when a camp is destroyed (WORLD-410), each unit homed there is re-homed to the remaining camp nearest the unit (hex distance; ties lower `TileIndex`; a naval raider only to a camp that neighbours a `ter.coast` tile), and its entry is deleted when no such camp remains; (4) on `CityRemoved` of a home city, the entries homed there are deleted. A barbarian unit without an entry is **homeless**; what that means for its decisions is ai.md's (AI-910). Guards never have an entry.

### 2.4 Barbarian units

- **WORLD-300** Barbarian units pay no upkeep, need no resources, gain no XP, never upgrade, embark or capture cities (a sack instead, WORLD-330), and remove captured civilians (UNIT-960, UNIT-760); they plunder Traders and pillage for no gain (TRADE-720, TILE-920, DIST-650) on any civilization's tiles (UNIT-970). They never trigger villages. A barbarian unit may enter a camp tile only while that camp's `guard` is null (movement applies this, UNIT-180); a barbarian land military unit whose `UnitMoved` path ends on a guardless camp tile becomes its guard at once (`guard` = its `UnitId`; its `homes` entry deleted), so that camp's next due spawn is a raider again (WORLD-200).
- **WORLD-310** **Healing**: implemented by the units system in its round step (UNIT-990 item 1, replacing UNIT-780 for barbarians), reading `world.camps`: a barbarian land unit below 100 HP that did not move, attack or pillage this turn heals `BARB_CAMP_HEAL` (up to 100) on a camp tile and nothing elsewhere. Only guards stand on camp tiles, so raiders and rebels heal only by pillaging (UNIT-800). Naval barbarians never heal.
- **WORLD-320** **Border grace**: while `meta.turn < difficultyRow(state, ctx).barbarianBorderTurn` (the engine helper, ARCH-450; victory-flow.md table 3.4, VIC-190: Chieftain 20, others 0), barbarian units other than rebels (units whose `homes` entry is a city) may not enter tiles the human owns or attack the human's units, cities or Encampments on them. Movement and combat validation apply it (UNIT-190).
- **WORLD-330** **Sack**: when a barbarian unit meets UNIT-740's capture condition, `SackTriggered {city, unit}` is emitted (owned by units-combat.md's combat system, emitted by the handler of the command that meets the condition: movement for `MoveUnit`, combat for `MeleeAttack` and the advance; architecture.md Table 3.10); the barbarian does not enter the City Center, and UNIT-750 and CITY-820 do not run. World (order 200) owns none of the fields a sack changes, so its reaction to `SackTriggered` makes every change through their owners (ARCH-450) and writes no `Civ`, `City` or `Unit` field itself. In order: (1) **gold**: `g = min(Civ.gold, 10 x (SACK_GOLD_BASE + SACK_GOLD_PER_ERA x e))` tenths (`e` the owner's eraIndex), taken with the engine helper `addGold(state, ctx, owner, -g, 'sack')`, which is called only when `g > 0`; (2) **population**: `to = max(1, population - SACK_POP_LOSS)` and `populationLost = population - to`; when `populationLost > 0`, world calls cities' export `setPopulation(state, ctx, city, to, 'sack')` (architecture.md Table 3.1b), which caps `food` by CITY-370's drop rule (`food = min(food, 10 x foodToGrow(to) - 1)`) and emits `PopulationChanged {city, from, to, cause: 'sack'}` (religion recomputes followers and majority on it, REL-550; the citizen manager reassigns citizens in the settle pass at the end of the command, CITY-240, ARCH-445); when `populationLost = 0` nothing is called and no `PopulationChanged` is emitted; (3) **hit points**: combat's export `setCityHp(state, ctx, city, floor(CITY_MAX_HP x SACK_HP_PCT / 100))` (100; units-combat.md UNIT-735, ARCH Table 3.1b); (4) **the barbarian unit** is removed with the engine helper `removeUnit(state, ctx, unit, 'consumed', null)` (`UnitRemoved` cause `consumed`, `by` null; WORLD-290 deletes its `homes` entry); (5) `CitySacked {city, by: the barbarian CivId, goldLost: g, populationLost}` is emitted. Walls (`wallHp`), buildings, districts, ownership and every unit in or around the city are untouched.
- **WORLD-340** (withdrawn: see WORLD-350 and ai.md AI-890 to AI-910)
- **WORLD-350** **Behaviour limits**: what raiders, rebels and guards do each turn is ai.md's (AI-890 to AI-910: planner `ai/barbarians` on ai.md's shared tactics, seeing only the barbarian visible set, MAP-940, leashed to `world.homes`). Every barbarian command is validated like any other civilization's, and these rules bind them: guards never move or attack (a melee kill would advance the guard off its camp, UNIT-580); barbarian units enter camp tiles only under WORLD-300; WORLD-320 binds all but rebels; they never capture a city (WORLD-330).
- **WORLD-360** **Approach alert**: `BarbarianApproaching {civ, unit, tile}` for major `civ` when a barbarian unit visible to `civ` spawns, or ends a step, at distance at most `BARB_APPROACH_DISTANCE` from a tile `civ` owns, having been farther before that step (or just spawned).

### 2.5 Clearing camps

- **WORLD-400** A camp is **destroyed** when a military land unit of a non-barbarian civilization enters its tile: in world's reaction to `UnitMoved` (any cause) whose `path` contains the camp tile, which covers `MoveUnit`, `goto` and automation steps and the advance after killing the guard (UNIT-580). Civilian, religious and great-person units of non-barbarian civilizations may not enter camp tiles (`ERR_WORLD_CAMP_CIVILIAN`, applied by movement, UNIT-180; pathfinding treats them as impassable); city-state units never do (CS-150).
- **WORLD-410** **Effects**, in order: `camps[tile]` deleted; `campBlocks[tile] = turn + CAMP_BLOCK_TURNS`; a major destroyer gains `CAMP_GOLD_BASE + CAMP_GOLD_PER_ERA x e` gold (`e` its eraIndex; `grant` `gold`, ARCH-450) and `world.camps_cleared` +1 (ARCH-330), any other destroyer nothing; `TileChanged {fields: ['camp']}`, `CampDestroyed {tile, by, gold}` (era score: eras-ages.md row 2; `quest.clear_camp`: city-states.md); then WORLD-290 (3) re-homes the camp's raiders, which keep acting.

### 2.6 Tribal villages

- **WORLD-500** **Entry**: a village tile `t` is entered by a unit of a living major other than a Trader, in world's reaction to `UnitMoved` of any cause except `expelled` (and `route`, which moves only Traders, TRADE-140) whose `path` contains `t`, or to `UnitsSwapped` that moves the unit onto `t`. This covers `MoveUnit`, `goto`, automation, disembarking and melee advances (UNIT-580, which emit `UnitMoved`, TRADE-710). On entry, `t` leaves `villages`; `TileChanged {fields: ['village']}`, `VillageEntered {tile, civ, unit}`, `world.villages_entered` +1; then WORLD-520 and WORLD-530. A recon unit entering also gains `XP_RECON_VILLAGE` (UNIT-820, on `VillageEntered`), in addition to any `reward.experience`. A unit created on `t` or expelled onto it stands there without effect until it leaves and re-enters. Units of city-states, Free Cities and barbarians never enter a village in this sense; they may stand on its tile without effect.
- **WORLD-510** `MoveUnit` stops after a step onto a tile in `world.villages` by a living major's unit (UNIT-210; the rest becomes a `goto`). While `villageOffers[civ]` is not null, that civilization's steps and swaps onto village tiles are illegal (`ERR_WORLD_VILLAGE_PENDING`, applied by movement, UNIT-180).
- **WORLD-520** **Eligible**: table 3.2 rows whose conditions all hold at entry, minus `lastVillageReward[civ]` unless that leaves fewer than `VILLAGE_OPTIONS`.
- **WORLD-530** **Offer**: `n = min(VILLAGE_OPTIONS, number of eligible rows)`. From the keyed stream `rngFor(seed, 'village', t)` draw `n` distinct rewards by weight: list the eligible rows in table order (the file order of `village-rewards.json`, ruleset `order`, ARCH-770), `r = rng.int(0, W - 1)` (`W` = their total weight), take the first row whose running weight total exceeds `r`, remove it, repeat. If `n = 1` (for example `VILLAGE_OPTIONS = 1`), that row is granted at once (WORLD-550) and `lastVillageReward[civ]` set to it, without an offer and without the blocker. Otherwise `villageOffers[civ] = { tile: t, unit, options }` (draw order), `VillageOfferMade {civ, tile, options}`, and the hard blocker `villageReward` applies.
- **WORLD-540** `ChooseVillageReward {reward}` is valid in the civilization's turn when it has an offer (`ERR_WORLD_NO_OFFER`) listing `reward` (`ERR_WORLD_NOT_OFFERED`); it grants it (WORLD-550), sets `lastVillageReward[civ] = reward` (the chosen reward, even when WORLD-550 grants gold instead) and sets `villageOffers[civ] = null`.
- **WORLD-550** **Grant**, by the row's `kind` (table 3.2): "era-scaled" amounts are `floor(base10 x (100 + VILLAGE_ERA_STEP_PCT x e) / 100)` tenths, `base10` the whole-unit constant x 10 and `e` the civilization's eraIndex now. Yields are `grant` effects (`gold`, `faith`, `culture` in tenths; `population: 1`) applied by their owners; units use `createUnit` (cause `reward`) at the row's placement; XP is `gainXp` (UNIT-830; opponent null, default context) on the entering unit; the map is `revealTiles` (MAP-980); the eureka is TECH-450's village source with TECH-460's pool, its index drawn as `rng.int(0, poolSize - 1)` from a fresh keyed stream `rngFor(seed, 'village', t, 'eureka')` (one draw, independent of the offer draws), and TECH-470's fallback (cause `village`) if the pool is empty at the choice. **Gold instead**: when the target is gone (no city for `population`, `nearestCity` units; entering unit dead for `xp`) or a unit cannot be placed (its placement steps below all fail, ending with UNIT-080's search to `GRANT_PLACE_RADIUS`), `reward.gold` is granted instead. Then `VillageRewardGranted {civ, tile, reward}` with `reward` = the reward actually granted (era score: eras-ages.md row 1). **Placements**: `nearestCity` = UNIT-080 at the civilization's city nearest `t` (smallest distance, ties lower `CityId`); Traders appear there per TRADE-120. `village` (`reward.scout`): the first tile, taking `t` itself, then distance 1, then 2, then 3, by ascending `TileIndex` within each distance, that is passable land the Scout may stand on (UNIT-180, UNIT-190) with no military unit and no unit of another civilization; if none, `nearestCity`.
- **WORLD-560** **Restrictions**: until entered, a village tile takes no city (CITY-020), district or wonder site (DIST-200 item 2) or improvement (TILE-510); it may be owned and worked. Villages never respawn; only majors are rewarded; when a civilization is eliminated (`CivEliminated`), `villageOffers[civ]` becomes null. No reward is a Settler, free tech, upgrade, hostile unit or tile.

### 2.7 Natural wonders

- **WORLD-600** A wonder occupies `world.naturalWonders[id].tiles` (`Tile.naturalWonder`). A tile is **adjacent** to it when at distance 1 from one of its tiles and not one of them; for WORLD-630 and WORLD-640, a tile touching both tiles of a two-tile wonder counts once. District adjacency counts each wonder tile separately (DIST rows C1, H1; a Holy Site touching both Torres del Paine tiles gets +2 twice).
- **WORLD-610** Table 3.3 gives passability, workability and relief (applied by map.md 3.9). Impassable wonders are impassable (TILE-040, UNIT-180), unworkable (TILE-050) and block sight at height 2 (map.md 3.11). Relief `mountain` makes a wonder a Mountain for every rule reading relief; natural-wonder adjacency is DIST rows C1 and H1. Passable wonders move and stack as their water terrain. Wonder tiles hold no city, district, improvement, road, camp or village (TILE-060, CITY-020, MAP-860, MAP-870).
- **WORLD-620** **Own tile**: a passable wonder adds its `tileYields` as `yield.flat` parts (source kind `naturalWonder`) to each of its tiles (TILE-200).
- **WORLD-630** **Adjacent**: `adjacentYields` are `yield.flat` parts on every adjacent tile, land or water, any owner, labelled with the wonder's name; a tile adjacent to two wonders gets both. City Center tiles receive them like any other tile (TILE-200's effect parts, from which cities.md builds the City Center yield, TILE-270).
- **WORLD-640** **Torres del Paine** gives each adjacent tile one `yield.terrainCopy` part (table 3.5): per yield type, TILE-200 part (1) terrain plus part (2) hills. Features, resources, improvements and effects are not copied.
- **WORLD-650** **Alpine Training**: a land military unit of a non-barbarian civilization is added to `alpineUnits` once, in world's reaction to `UnitMoved` (any cause except `expelled`) for each tile of its `path` adjacent to `nw.matterhorn`, or to `UnitsSwapped` that moves it onto such a tile. Passing through counts; a unit created on an adjacent tile does not. For life (upgrades keep the `UnitId`) it has the Matterhorn's table 3.3 effects: `moves.ignoreTerrain {what: 'hills'}` (TILE-350) and `combat.strength {amount: 3}` with `combat.ownTile {in: hills}` (UNIT-530), source `nw.matterhorn`. A removed unit leaves the list.
- **WORLD-660** **Cerro de Potosi**: every city owning a tile adjacent to it gets the wonder's table 3.3 effect, `tradeRoute.yield` (scope `thisCity`, `routeKind: 'international'`, gold +3) on each international route it sends (trade.md TRADE-560, table 3.5). Domestic routes get nothing.
- **WORLD-670** **Discovery**: on `TilesRevealed {civ, tiles, unit}`, for each placed wonder in registry order with a tile in `tiles` and `civ` not in `discoveredBy`: `first = (firstTurn = null or firstTurn = turn)`; append `civ`; set `firstTurn = turn` if null; emit `NaturalWonderDiscovered {civ, wonder, first, unit}` (`unit` if recon class, else null). Only majors discover (MAP-950); same-turn discoverers are all first (ERA-230).
- **WORLD-680** **Rewards**: era score (eras-ages.md rows 5, 6); if first, `NW_FIRST_GOLD` era-scaled as WORLD-550 (`grant`); recon XP (UNIT-820); the Astrology eureka (`discover_natural_wonder`).

## 3. Data tables

### 3.1 Barbarian unit types (WORLD-240; strengths from units-combat.md table 3.1)

Each row is every non-unique type of its classes (`uclass.melee` and `uclass.anti_cavalry`; `uclass.ranged`; `uclass.naval_melee`), in `bestUnitKnownByHalf` order.

| Role | Types, best first (tech; CS or RS) |
|---|---|
| melee | `unit.infantry` (`tech.replaceable_parts`; 75), `unit.at_crew` (`tech.chemistry`; 75), `unit.line_infantry` (`tech.rifling`; 65), `unit.musketman` (`tech.gunpowder`; 55), `unit.pike_and_shot` (`tech.metallurgy`; 55), `unit.man_at_arms` (`tech.apprenticeship`; 45), `unit.pikeman` (`tech.castles`; 45), `unit.swordsman` (`tech.iron_working`; 35), `unit.spearman` (`tech.bronze_working`; 25), `unit.warrior` (start; 20) |
| ranged | `unit.machine_gun` (`tech.replaceable_parts`; RS 75), `unit.field_cannon` (`tech.ballistics`; RS 60), `unit.crossbowman` (`tech.machinery`; RS 40), `unit.archer` (`tech.archery`; RS 25) |
| naval | `unit.destroyer` (`tech.combustion`; 80), `unit.ironclad` (`tech.steam_power`; 70), `unit.caravel` (`tech.navigation`; 55), `unit.galley` (`tech.sailing`; 30) |

### 3.2 Village rewards (`village-rewards.json`; IDs created here, REG-070)

Schema (validated per ARCH-740; amounts are not in the file, they are this document's constants):

```ts
VillageRewardDef = {
  id: VillageRewardId;
  weight: number;                                   // int > 0; WORLD-530
  kind: 'gold' | 'faith' | 'culture' | 'eureka' | 'map' | 'population' | 'unit' | 'xp';
  unitType: UnitTypeId | null;                      // kind 'unit' only, else null
  placement: 'nearestCity' | 'village' | null;      // kind 'unit' only, else null (WORLD-550)
  conditions: VillageCondition[];                   // all must hold at entry; [] = always
}
VillageCondition =
  | { kind: 'ownsCity' }                            // the civilization owns at least one city
  | { kind: 'knowsTech'; tech: TechId }
  | { kind: 'eraAtMost'; eraIndex: number }         // the civilization's eraIndex (ERA-040) <= eraIndex
  | { kind: 'entererMilitary' }                     // entering unit's class is military (UNIT-020, units-combat.md table 3.3)
  | { kind: 'entererXpBelowMax' }                   // entering unit's XP < XP_MAX
  | { kind: 'eurekaPoolNotEmpty' }                  // TECH-460's pool for the village source is not empty
  | { kind: 'mapUnexplored' }                       // the reward.map centre has >= VILLAGE_MAP_MIN_UNEXPLORED unexplored tiles in radius
```

Kind effects: `gold`, `faith`, `culture`: `VILLAGE_GOLD`, `VILLAGE_FAITH`, `VILLAGE_CULTURE`, era-scaled (x1.0, 1.5, 2.0, 2.5, 3.0, 3.5 for eraIndex 0 to 5); `xp`: `VILLAGE_XP`; `population`: 1; `map`, `eureka`, `unit`: as the Effect column.

| ID | Name | Weight | Kind | Effect | Condition at entry |
|---|---|---|---|---|---|
| `reward.gold` | Gold cache | 20 | gold | +`VILLAGE_GOLD` (50) gold, era-scaled | none |
| `reward.faith` | Sacred site | 10 | faith | +`VILLAGE_FAITH` (15) faith, era-scaled | none |
| `reward.culture` | Ancient carvings | 10 | culture | +`VILLAGE_CULTURE` (15) culture and lifetime culture (POL-060), era-scaled | none |
| `reward.eureka` | Old knowledge | 15 | eureka | One random eureka (TECH-450, TECH-460) | `eurekaPoolNotEmpty` |
| `reward.map` | Tribal maps | 10 | map | `revealTiles` within `VILLAGE_MAP_RADIUS` of the centre: the tile at distance `VILLAGE_MAP_CENTER_DIST` from the village with most tiles unexplored by the civilization within `VILLAGE_MAP_RADIUS` of it (ties lower `TileIndex`), computed when granted | `mapUnexplored` |
| `reward.population` | Survivors join | 8 | population | +1 population in the nearest city (`grant population: 1`, CITY-375; CITY-180 claims a tile) | `ownsCity` |
| `reward.builder` | Survivors build | 7 | unit | `unit.builder`, placement `nearestCity` (UNIT-080), normal charges, `buildersTrained` unchanged (TILE-600) | `ownsCity` |
| `reward.trader` | Survivors trade | 5 | unit | `unit.trader`, placement `nearestCity` (TRADE-120) | `ownsCity`; `knowsTech tech.the_wheel` |
| `reward.scout` | Tribal guide | 5 | unit | `unit.scout`, placement `village` (WORLD-550) | `eraAtMost 1` (Ancient or Classical) |
| `reward.experience` | Warrior training | 10 | xp | +`VILLAGE_XP` (10) XP to the entering unit | `entererMilitary`; `entererXpBelowMax` |

`village-rewards.json` (initial content, in this order):

```json
{
  "reward.gold":       { "id": "reward.gold",       "weight": 20, "kind": "gold",       "unitType": null,           "placement": null,          "conditions": [] },
  "reward.faith":      { "id": "reward.faith",      "weight": 10, "kind": "faith",      "unitType": null,           "placement": null,          "conditions": [] },
  "reward.culture":    { "id": "reward.culture",    "weight": 10, "kind": "culture",    "unitType": null,           "placement": null,          "conditions": [] },
  "reward.eureka":     { "id": "reward.eureka",     "weight": 15, "kind": "eureka",     "unitType": null,           "placement": null,          "conditions": [{ "kind": "eurekaPoolNotEmpty" }] },
  "reward.map":        { "id": "reward.map",        "weight": 10, "kind": "map",        "unitType": null,           "placement": null,          "conditions": [{ "kind": "mapUnexplored" }] },
  "reward.population": { "id": "reward.population", "weight": 8,  "kind": "population", "unitType": null,           "placement": null,          "conditions": [{ "kind": "ownsCity" }] },
  "reward.builder":    { "id": "reward.builder",    "weight": 7,  "kind": "unit",       "unitType": "unit.builder", "placement": "nearestCity", "conditions": [{ "kind": "ownsCity" }] },
  "reward.trader":     { "id": "reward.trader",     "weight": 5,  "kind": "unit",       "unitType": "unit.trader",  "placement": "nearestCity", "conditions": [{ "kind": "ownsCity" }, { "kind": "knowsTech", "tech": "tech.the_wheel" }] },
  "reward.scout":      { "id": "reward.scout",      "weight": 5,  "kind": "unit",       "unitType": "unit.scout",   "placement": "village",     "conditions": [{ "kind": "eraAtMost", "eraIndex": 1 }] },
  "reward.experience": { "id": "reward.experience", "weight": 10, "kind": "xp",         "unitType": null,           "placement": null,          "conditions": [{ "kind": "entererMilitary" }, { "kind": "entererXpBelowMax" }] }
}
```

Chance of appearing among the 2 options (scratch `village_probs.py`; columns sum to 200%): with all 10 eligible, gold 37.8%, eureka 29.4%, faith, culture, map and experience 20.3% each, population 16.4%, builder 14.4%, trader and scout 10.4% each. Before The Wheel (no trader): gold 39.7%, eureka 31.0%, the 10-weight rows 21.4%, population 17.3%, builder 15.3%, scout 11.0%.

### 3.3 Natural wonders (`natural-wonders.json`)

```ts
NaturalWonderDef = {
  id: NaturalWonderId;
  tiles: 1 | 2;                      // tile count; the placed tiles are world.naturalWonders[id].tiles
  passable: boolean;
  workable: boolean;
  relief: 'flat' | 'mountain';
  tileYields: YieldAmounts;          // whole units in JSON, tenths at run time (ARCH-730); yield.flat parts on each own tile (WORLD-620); all 0 for impassable wonders
  adjacentYields: YieldAmounts;      // same units; yield.flat parts on each adjacent tile (WORLD-630)
  effects: Effect[];                 // non-yield effects only; naturalWonderEffects applies them to the targets WORLD-640 to WORLD-660 name
  site: string;                      // key of the map.md table 3.9 row whose placement predicate (mapgen code) applies; equals id in version 1
}
```

| ID | Tiles | Passable / workable | Relief | `tileYields` (added to terrain) | `adjacentYields` | `effects` |
|---|---|---|---|---|---|---|
| `nw.mount_kilimanjaro` | 1 | no / no | mountain | - | +2 food | none (Mountain for adjacency through its relief) |
| `nw.torres_del_paine` | 2 | no / no | flat | - | - | `{kind: 'yield.terrainCopy', scope: 'adjacentTiles', params: {}, when: []}` (WORLD-640) |
| `nw.great_barrier_reef` | 2 `ter.coast` | yes / yes | flat (water) | +2 food, +1 production, +2 science (total 3 F, 1 P, 2 S, 1 G) | - | none (Campus +2 per tile is DIST row C1) |
| `nw.matterhorn` | 1 | no / no | mountain | - | +1 culture | `{kind: 'moves.ignoreTerrain', scope: 'units', params: {what: 'hills'}, when: []}`, `{kind: 'combat.strength', scope: 'units', params: {amount: 3}, when: [{kind: 'combat.ownTile', params: {in: 'hills'}}]}`, applied only to `alpineUnits` (WORLD-650) |
| `nw.crater_lake` | 1 `ter.lake` | yes / yes | flat (water) | +1 food, +1 science, +5 faith (total 2 F, 1 S, 5 faith, 1 G) | - | none (fresh water, TILE-100) |
| `nw.cerro_de_potosi` | 1 | no / no | mountain | - | +2 gold | `{kind: 'tradeRoute.yield', scope: 'thisCity', params: {routeKind: 'international', yield: 'gold', amount: 3}, when: []}` (other parameters at trade.md table 3.6 defaults), applied to each city owning an adjacent tile (WORLD-660) |
| `nw.uluru` | 1 | no / no | flat (desert) | - | +2 culture, +2 faith | none |

Every wonder tile gives Holy Site adjacency +2 (DIST row H1).

### 3.4 Interfaces

| Item | Detail |
|---|---|
| Command | `ChooseVillageReward {reward}` |
| Emits | `CampCreated`, `CampDestroyed`, `BarbarianApproaching`, `CitySacked`, `VillageEntered`, `VillageOfferMade`, `VillageRewardGranted`, `NaturalWonderDiscovered {civ, wonder, first, unit}`; `UnitCreated` causes `spawned`, `rebel`, `reward` |
| Reads | `UnitMoved`, `UnitsSwapped`, `UnitRemoved`, `CityRemoved`, `CivEliminated`, `SackTriggered {city, unit}` (owner combat), `TilesRevealed {civ, tiles, unit}` (`unit` as map.md MAP-970 sets it: the moving unit for the refresh after a `MoveUnit` step, the unit named by a `UnitCreated` for the refresh that event triggers, and null for every other refresh (vision grants, the end-of-command and round-step refresh) and for `revealTiles`, MAP-980) |
| Refusals | `ERR_WORLD_NO_OFFER`, `ERR_WORLD_NOT_OFFERED` (this command); `ERR_WORLD_VILLAGE_PENDING`, `ERR_WORLD_CAMP_CIVILIAN` (raised by movement validation, UNIT-180) |
| Counters | `world.camps_cleared`, `world.villages_entered` |
| Selectors | `campCap`, `villageOfferPreview(civ, reward)`, `adjacentNaturalWonders(tile)`; uses the tech system's `isHalfKnown` and `bestUnitKnownByHalf` (WORLD-030, WORLD-240) |
| Effect provider | `naturalWonderEffects`: `tileYields` on wonder tiles, `adjacentYields` and Torres del Paine's `effects` on adjacent tiles, the Matterhorn's `effects` on `alpineUnits`, Cerro de Potosi's `effects` on cities owning an adjacent tile |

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
| `BARB_RANGED_EVERY` / `BARB_NAVAL_START_TURN` | 3 / 30 | spawns / turn | fixed | ruling B6 |
| `BARB_CAMP_HEAL` | 15 | HP per turn | 10 to 20 | UNIT-790 friendly value |
| `BARB_APPROACH_DISTANCE` | 3 | tiles | 2 to 4 | world-systems.md 3.4 |
| `RAGING_ATTEMPT_INTERVAL` / `RAGING_CAP_PCT` / `RAGING_SPAWN_PCT` / `RAGING_LOCAL_CAP` | 4 / 150 / 50 / 3 | turns / % / % / units | 3-6 / 125-200 / 40-75 / 3-4 | Unciv Raging |
| `SACK_GOLD_BASE` / `SACK_GOLD_PER_ERA` | 25 / 10 | gold | 15-40 / 5-15 | base world-systems.md 3.4; per era: design (era-scaled like camp gold, section 11) |
| `SACK_POP_LOSS` / `SACK_HP_PCT` | 1 / 50 | pop / % of `CITY_MAX_HP` | 1-2 / 25-75 | world-systems.md 3.4 |
| `REBEL_INTERVAL` | 5 | turns | 3 to 8 | districts.md 3.7 |
| `VILLAGE_OPTIONS` | 2 | rewards | 1 to 3 | world-systems.md 3.5 |
| `VILLAGE_ERA_STEP_PCT` | 50 | % per eraIndex | 25 to 75 | design |
| `VILLAGE_GOLD` / `VILLAGE_FAITH` / `VILLAGE_CULTURE` | 50 / 15 / 15 | yield | 40-70 / 10-20 / 10-20 | Civ VI x 0.8 |
| `VILLAGE_XP` | 10 | XP | 5 to 15 | Civ V; `XP_LEVEL_2` |
| `VILLAGE_MAP_RADIUS` / `VILLAGE_MAP_CENTER_DIST` / `VILLAGE_MAP_MIN_UNEXPLORED` | 4 / 4 / 10 | tiles | 3-5 / 3-5 / 5-20 | world-systems.md 3.5 |
| `NW_FIRST_GOLD` | 50 | gold, era-scaled | 30 to 80 | trade-citystates-wonders.md 3.4 (flat 50); era scaling: design (section 11) |

Read from elsewhere: `CAMP_MIN_DIST_CITY`, `CAMP_MIN_DIST_CAMP`, `CAMP_BLOCK_RADIUS`, `CAMP_SIGHT`, `VILLAGE_SHARE` (map.md); `RANDOM_EUREKA_ERA_SPAN` (technology.md); `CITY_MAX_HP`, `GRANT_PLACE_RADIUS`, `XP_RECON_VILLAGE`, `XP_RECON_WONDER`, `XP_MAX` (units-combat.md); `BARB_PILLAGE_HP` (50) and `RAIDER_RANGE` (6) (ai.md, barbarian behaviour); `DifficultyDef.barbarianBorderTurn` and `humanBarbarianCs` (victory-flow.md table 3.4). Reward weights, wonder yields and wonder effect amounts are content data (tables 3.2 and 3.3).

## 5. Edge cases

- **Guard killed by a ranged attack.** The empty camp falls to the next non-barbarian military land unit entering. A barbarian land military unit ending a move there first becomes the guard (WORLD-300); otherwise the next due spawn is a guard, not a raider.
- **No legal site, or cap reached.** The attempt is spent; the next comes 8 turns later.
- **City founded within 5 tiles of a camp.** Allowed (CITY-020 checks only the tile); the camp stays. Camp tiles are never claimed or bought (CITY-160, CITY-190).
- **Camp destroyed by a Free City unit.** No gold or counter; quests on it end `otherCompleted`; its raiders are re-homed (WORLD-290).
- **Last camp destroyed.** Its raiders become homeless (WORLD-290) and keep acting under ai.md AI-910.
- **Rebel's home city razed.** Its `homes` entry is deleted; it is homeless and, no longer homed at a city, bound by WORLD-320.
- **Naval spawn impossible.** The land rule applies (ranged if the new `spawnCount` is a multiple of 3).
- **Ranged type unavailable.** Melee; `spawnCount` still rises.
- **No spawn tile.** Nothing changes (no unit, no draw, `spawns` and `spawnCount` unchanged); the camp stays due.
- **Two majors, one knows a tech.** `2 x 1 >= 2`: barbarian-known.
- **Sack with little gold.** The owner loses what it has (at 0 gold, `goldLost` is 0 and `addGold` is not called); a population-1 city loses none (`max(1, ...)`; `setPopulation` is not called, no `PopulationChanged`, `populationLost` 0).
- **Sack with a garrison, civilians or idle Traders in the city.** All untouched; the barbarian never enters, so there is no plunder or capture.
- **Barbarian ranged unit zeroes a city.** No sack; the city stays at 0 HP until a barbarian melee-capable unit meets UNIT-740's condition or the city heals.
- **Rebels with barbarians off.** They still spawn (an amenity consequence).
- **Borders grow under a raider during the Chieftain grace.** It may only leave and may not attack.
- **Entering unit dies before the choice.** Choosing `reward.experience` grants `reward.gold`: `lastVillageReward` is `reward.experience`, `VillageRewardGranted.reward` is `reward.gold`.
- **Unit expelled onto a village.** No entry (WORLD-500); the village is entered when that unit leaves and steps back on, or another unit of a living major steps on.
- **Eureka pool emptied between entry and choice.** TECH-470's fallback (cause `village`).
- **Wonder revealed by a village map or vision grant.** Discovery with `unit` null (no XP).
- **Wonder revealed by a new unit's sight** (trained, bought or granted within sight of it). MAP-970 names that unit in `TilesRevealed`, so it is the discoverer; a recon unit gains `XP_RECON_WONDER`, any other class nothing.
- **Alpine unit with `promo.alpine`.** Hills already cost 1; it still gets +3 on hills.
- **City Center next to a natural wonder.** It receives `adjacentYields` and Torres del Paine's terrain copy (WORLD-630).

## 6. Interactions

- **architecture.md:** system, slice, steps 16 and 17, blocker, streams, engine helpers `createUnit`, `removeUnit` and `addGold` (WORLD-330), `grant` (ARCH-450), cities' export `setPopulation` (Table 3.1b; WORLD-330, cause `sack`, `PopulationChanged` in Table 3.10), effect providers (ARCH-460), counters (ARCH-330), ruleset `order` (ARCH-770). **Contract items world relies on (all in architecture.md):** `WorldSlice.alpineUnits` and `WorldSlice.homes` (`BarbarianHome`, WORLD-010); `unit` on `TilesRevealed` and `NaturalWonderDiscovered` (Table 3.10); event `SackTriggered {city: CityId, unit: UnitId}` (owner combat, not logged; world reacts, WORLD-330) in Table 3.10; combat's export `setCityHp(state, ctx, city, hp)` in Table 3.1b's combat row (WORLD-330, UNIT-735); keyed stream `rngFor(seed, 'village', tile, 'eureka')` in Table 3.12's `village` row. Not architecture.md items: the effect kind `yield.terrainCopy` (table 3.5) and the `ERR_WORLD_*` refusal keys (table 3.4) are added by this document's rules work package as add-only files (ARCH-180, ARCH-470, ARCH-350).
- **map.md:** MAP-130, MAP-670 to MAP-690, tables 3.9 and 3.11, MAP-860, MAP-870, MAP-940, MAP-950, MAP-970 (`TilesRevealed.unit`), MAP-980.
- **technology.md:** TECH-450 to TECH-470 (the village draw of TECH-460 uses the keyed stream of WORLD-550); the tech system exports `isHalfKnown(state, tech)` and `bestUnitKnownByHalf(state, role)` (WORLD-030, WORLD-240; roles melee = `uclass.melee` + `uclass.anti_cavalry`, ranged = `uclass.ranged`, naval = `uclass.naval_melee`, uniques excluded), shared with LOY-520 and CS-020; Astrology, Bronze Working and Archery eurekas.
- **units-combat.md:** table 3.1 (roster) and 3.3 (classes); UNIT-080 (`GRANT_PLACE_RADIUS`), UNIT-090; UNIT-180 closes camp tiles to non-barbarian civilian, religious and great-person units (`ERR_WORLD_CAMP_CIVILIAN`, WORLD-400) and to barbarian units while the camp has a guard (WORLD-300), and village tiles to a civilization with a pending offer (`ERR_WORLD_VILLAGE_PENDING`, WORLD-510); UNIT-190 (grace, WORLD-320); UNIT-210 (village stop); UNIT-530, UNIT-580; UNIT-740 emits `SackTriggered` for a barbarian unit instead of capturing (WORLD-330); combat's export `setCityHp(state, ctx, city, hp)` (UNIT-735; the combat system, order 80, owns `City.hp`) sets `City.hp` only, to an integer from 0 to `CITY_MAX_HP`, changes no other field (`wallHp`, `strikeTurn` and `lastDamagedTurn` included) and emits no event (WORLD-330 (3); `CitySacked` reports the change); UNIT-760, UNIT-780 to UNIT-830 (healing step implements WORLD-310); UNIT-960, UNIT-970, UNIT-990.
- **tiles-improvements.md:** TILE-040 to TILE-060, TILE-100, TILE-200, TILE-270, TILE-350, TILE-510 (item 1 excludes unentered village tiles, those in `world.villages`, WORLD-560; table 3.11 check 6 refuses `BuildImprovement` there with `ERR_TILES_TILE_UNAVAILABLE`), TILE-600, TILE-900, TILE-920.
- **cities.md:** CITY-020, CITY-160, CITY-190, CITY-240, CITY-370, CITY-375, CITY-480, CITY-790; CITY-820 does not run for barbarians (WORLD-330). The sack's population loss goes through cities' export `setPopulation(state, ctx, city, to, cause)` with cause `sack` (cities.md CITY-385). World claims no tiles (`claimTiles` unused).
- **districts-buildings-wonders.md:** rows C1, H1; DIST-200 item 2 excludes village tiles; DIST-630 to DIST-660.
- **eras-ages.md:** rows 1, 2, 5, 6; ERA-040; ERA-230. **culture-policies.md:** POL-060 (`reward.culture`), POL-560 (`honorCampAlert`: the abilities system's reaction to `CampCreated`, ARCH-470; world does nothing for it). **religion.md:** faith grants; REL-550 recomputes followers on the sack's `PopulationChanged` (WORLD-330).
- **trade.md:** TRADE-120, TRADE-140, TRADE-560, TRADE-710, TRADE-720, table 3.5. **city-states.md:** CS-020, CS-150, `quest.clear_camp`. **loyalty.md:** LOY-520 (same unit selector).
- **victory-flow.md:** setup options; `DifficultyDef.barbarianBorderTurn` (VIC-190, WORLD-320); barbarian combat bonus. **ai.md:** AI-060 (village choice), AI-890 to AI-910 (barbarian behaviour; reads `world.camps[t].guard` and `world.homes`), section 8. **ui-ux.md, art-audio.md:** section 7.

## 7. Player-facing information

- **Markers:** camp flag, village hut, wonder medallion; fogged camps and villages as last seen (map.md 3.12).
- **Camp tooltip:** "Barbarian camp. Clear with a land military unit: +{gold} gold, +2 era score through the Medieval world era. No new camp within {CAMP_BLOCK_RADIUS} tiles for {CAMP_BLOCK_TURNS} turns." Guard type and strength when visible.
- **Village tooltip:** "Enter with any unit to choose one of {VILLAGE_OPTIONS} rewards." The Civilopedia shows table 3.2 with weights and offer chances.
- **Offer dialog** (on entry; hard blocker): one card per option with the exact amount now ("+75 gold", "+1 population in Antium"); keys 1, 2 (3); a line naming the excluded last reward.
- **Wonder reveal:** the human's first discovery of each wonder shows a dismissable full-screen card (effects, "First in the world: +{gold} gold" with the era-scaled `NW_FIRST_GOLD`, era score). Tooltip: yields, passability, discovery turn, first finder if met.
- **`Breakdown` parts** (per-turn numbers): "Mount Kilimanjaro +2", "Torres del Paine (terrain x2) +2", "Alpine Training (Matterhorn) +3", "Cerro de Potosi +3".
- **One-shot amounts** ("Barbarian camp cleared +35", "Sacked by barbarians -25", "Tribal village +50", "First to find Uluru +50") belong to no per-turn `Breakdown`: they appear in the notification and turn-summary (UI-710) rows of their ui-ux.md table 3.7 kinds (`discovery` for `CampDestroyed`, `VillageRewardGranted` and `NaturalWonderDiscovered`; `citySacked` for `CitySacked`), with the amount taken from the events: `CampDestroyed.gold`, `CitySacked.goldLost`, and for a village reward or a first discovery the amount of the gold, faith or culture `grant` (`EffectGranted`) that WORLD-550 or WORLD-680 emits in the same command (as UI-985 reads the wonder's gold).
- **Notifications:** alerts for `BarbarianApproaching`, `CitySacked` and rebels by an own city; info for `CampDestroyed`, `VillageRewardGranted`, `NaturalWonderDiscovered`; camp creation only when visible or by POL-560.

## 8. AI hooks

- **Barbarian planner** (`ai/barbarians`): ai.md AI-890 to AI-910, inside WORLD-300, WORLD-320 and WORLD-350, reading `world.camps` (guards) and `world.homes` (home camp or city), inside ARCH's "barbarians plus Free Cities p95 <= 40 ms".
- **Camp clearing** (decision logic in ai.md): attack a known camp when its value (camp gold, era score while eras-ages.md row 2 counts, removing a raider source within 8 tiles of an own city, a held `quest.clear_camp`) exceeds the expected losses from `predict`; ranged units kill the guard, a melee unit enters.
- **Defence:** barbarians enter danger and influence maps; settlers and builders avoid danger or move escorted.
- **Exploration:** scouts detour to villages within 4 tiles and value revealing wonders.
- **Village choice** (before `EndTurn`): ai.md AI-060 (the option with the highest gold-equivalent, ai.md table 3.4), evaluated with `villageOfferPreview`.
- **Settling and districts:** wonder yields enter tile values; Holy Site and Campus adjacency enter the districts planner. **Amenities:** avoid Unrest.

## 9. Test scenarios

1. **Cap (WORLD-100).** 691 land tiles give 7; 458 give 5; 958 give 10; 120 give 2 (rounds to 1, raised by `CAMP_CAP_MIN`); 1,300 give 12. Raging with 691: 10.
2. **First camp (WORLD-110, WORLD-130).** 3 majors, none knowing Bronze Working, 40 candidates: nothing on turn 9; on turn 10, `rng.int(0, 39)` = 17 puts a camp on candidate 17 with a fortified `unit.warrior` guard (no `homes` entry), `nextSpawnTurn = 14`, `nextCampTurn = 18`.
3. **Candidates (WORLD-120).** Legal tiles at distances 6, 9 and 13 from the nearest major City Center: the first two. Only 13 or more: all.
4. **First raider (WORLD-200, WORLD-260).** That camp, nothing within 4 tiles: on turn 14 a melee raider spawns on its lowest-index free land neighbour, `homes[raider] = {kind: 'camp', tile: camp}`, `spawns = 1`, `spawnCount = 1`; `rng.int(0, 2)` = 1 gives `nextSpawnTurn = 25`.
5. **Local cap (WORLD-220).** One map row (distance = column difference), camp C due, raiders R:

   ```
   col  0  1  2  3  4  5  6
        R  C  .  .  .  R  .
   ```
   Raiders at distances 1 and 4: no spawn, C stays due, no draw. After the column-5 raider moves to column 6 (distance 5), the next step 16 spawns one.
6. **Unit choice (WORLD-030, WORLD-240).** 3 majors, 2 know Bronze Working, 1 Iron Working: `unit.spearman`. 4 majors, 2 know Castles and 2 Apprenticeship: `unit.man_at_arms` (CS tie, melee class first). `spawnCount` 2 with Archery known by 2 of 4: `unit.archer`, `spawnCount` 3; by 1 of 4: the melee choice, `spawnCount` 3.
7. **Naval (WORLD-230).** Camp next to a free coast tile, `spawns = 1`, turn 31, Sailing known by 2 of 3: a `unit.galley` there, `spawnCount` unchanged; on turn 29 a land raider.
8. **Clearing (WORLD-400, WORLD-410).** A (Classical) melee-kills a guard on turn 40 and advances: camp gone, +35 gold (350 tenths), `campBlocks[tile] = 60`, `CampDestroyed {gold: 350}`, +2 era score. An otherwise legal tile 3 tiles away is illegal on turn 60, legal on turn 61. A Builder stepping onto an empty camp: `ERR_WORLD_CAMP_CIVILIAN`.
9. **Sack (WORLD-330).** B (Ancient, 100 gold), population-5 city with food 40.0, at 10 HP, with a Warrior garrison and an idle Trader and a Builder on its City Center: a barbarian Swordsman's melee attack zeroes it and the Swordsman survives: combat emits `SackTriggered {city, unit}`; world's reaction calls `addGold(B, -250, 'sack')`, `setPopulation(city, 4, 'sack')` and `setCityHp(city, 100)` and emits, in this order, `PopulationChanged {city, from: 5, to: 4, cause: 'sack'}` (from `setPopulation`), `UnitRemoved {unit: the Swordsman, cause: 'consumed', by: null}` and `CitySacked {goldLost: 250, populationLost: 1}`; B has 75 gold, the city has population 4, food 34.9 (cap `10 x 35 - 1`, CITY-370), 100 HP and unchanged `wallHp`, and stays B's; the Swordsman never entered; the Warrior, Trader and Builder are untouched (no `TraderPlundered`, no `UnitCaptured`). With 10 gold: `goldLost` 100, B at 0. With 0 gold: `goldLost` 0 and `addGold` not called. With population 1: population 1, `populationLost` 0, no `setPopulation` call and no `PopulationChanged`. By a `MoveUnit` of a barbarian Swordsman onto the 0-HP City Center instead: movement emits `SackTriggered {city, unit}`, the Swordsman stays on its tile, pays no step cost and is left no `goto` (UNIT-740, UNIT-210), and the sack's result is the same. With `SACK_POP_LOSS = 2` and population 2: population 1, `populationLost` 1, `PopulationChanged {from: 2, to: 1, cause: 'sack'}`.
10. **Grace (WORLD-320).** Chieftain (`barbarianBorderTurn` 20): on turn 19 a raider may not enter a human tile or attack the unit on it; on turn 20 it may. Prince (0): it may on turn 1. A rebel of a human city may attack on turn 19.
11. **Rebels (WORLD-280).** A's city in Unrest from turn 50: turn 50 sets `rebelTurn = 50`; turn 55 spawns a barbarian `unit.warrior` on the lowest-index free land tile at distance 1 (`cause: 'rebel'`, `homes = {kind: 'city', city}`), `rebelTurn = 55`; Unhappy on turn 56: `rebelTurn = null`.
12. **Offer (WORLD-520, WORLD-530).** A's Scout enters a village (A Ancient, one city, no Wheel, 10+ unexplored tiles for the map: 9 rows, W = 95, n = 2); keyed draws 32 then 47: `reward.culture` (gold 0-19, faith 20-29, culture 30-39), then with W = 85 `reward.map` (gold 0-19, faith 20-29, eureka 30-44, map 45-54). The Scout also gains 5 XP (`XP_RECON_VILLAGE`). `EndTurn` refused with `villageReward`; a step onto a second village: `ERR_WORLD_VILLAGE_PENDING`.
13. **Grant (WORLD-540, WORLD-550).** A (Classical) chooses `reward.gold`: +75 gold, `lastVillageReward[A] = 'reward.gold'`, offer null; A's next offer excludes gold.
14. **Eureka (WORLD-550).** technology.md test 11's pool (12 techs); the draw `rng.int(0, 11)` from `rngFor(seed, 'village', t, 'eureka')` gives 2: `tech.masonry` boosted, `EurekaTriggered {cause: 'village'}`.
15. **Discovery (WORLD-670).** A's Scout reveals Uluru on turn 12: `first: true`, +50 gold, +3 era score, Scout +10 XP, Astrology eureka. B on turn 12: also first. C on turn 13: `first: false`, +1 era score, no gold.
16. **Yields (WORLD-630, WORLD-640).** Flat grassland next to Kilimanjaro: 4 food. Plains hills woods next to both Torres tiles: terrain 1 F 1 P, hills +1 P, woods +1 P, "Torres del Paine" +1 F +2 P once: 2 food, 5 production. A Great Barrier Reef tile: 3 F, 1 P, 2 S, 1 G.
17. **Alpine (WORLD-650).** A's Warrior moves along a path whose middle tile is adjacent to the Matterhorn and ends 2 tiles away: in `alpineUnits`; flat to hills then costs 1 MP; on hills it shows "Alpine Training (Matterhorn) +3"; dead, it leaves the list. A Warrior trained in a city whose placement tile is adjacent: not added by its creation.
18. **Alert (WORLD-360).** A visible barbarian steps from distance 4 to 3 of A's territory: one `BarbarianApproaching`; on to 2: none; unseen: none.
19. **Guard replacement (WORLD-210).** Guard killed by an Archer on turn 20, camp due turn 25, no barbarian enters the camp: on turn 25 a new `unit.warrior` guard spawns on the camp; `rng.int(0, 2)` = 0 gives `nextSpawnTurn = 35`; `spawns` and `spawnCount` unchanged.
20. **Raider fills the camp (WORLD-300, WORLD-310).** Same camp, but on turn 22 a raider at 30 HP homed there ends its move on the camp tile: `guard` = that raider, its `homes` entry deleted; step 17 of turn 22: no heal (it moved); turn 23, unmoved: 45 HP. On turn 25 the due spawn is a raider (local cap permitting). A raider adjacent to the camp that did not move heals nothing.
21. **Raging (WORLD-270).** 691 land: cap 10; attempts on turns 10, 14, 18; with `r = 2` the interval is `floor(12 x 50 / 100) = 6`; no raider spawns with 3 non-guard barbarians within 4 tiles, one spawns with 2.
22. **Cerro de Potosi (WORLD-660).** A city owning a tile adjacent to Cerro de Potosi sends 2 international routes and 1 domestic route: +3 gold on each international route ("Cerro de Potosi +3"), +0 on the domestic one. A city 2 tiles from the wonder with no adjacent tile: +0.
23. **Choice refusals (WORLD-530, WORLD-540).** A has an offer of `reward.gold` and `reward.map`: `ChooseVillageReward {reward.trader}` → `ERR_WORLD_NOT_OFFERED`; B, without an offer, `ChooseVillageReward {reward.gold}` → `ERR_WORLD_NO_OFFER`. With `VILLAGE_OPTIONS = 1`, A's entry draws one row and grants it at once: no `VillageOfferMade`, no blocker, `lastVillageReward` set.
24. **Homes (WORLD-290).** Raider R homed at camp C1 stands 2 tiles from camp C2 (tile 340) and 7 from camp C3 (tile 80): C1 destroyed → `homes[R] = {kind: 'camp', tile: 340}`; C2 destroyed → `{kind: 'camp', tile: 80}`; C3 destroyed → no entry. R killed → no entry either way.
25. **Scout placement (WORLD-550).** A's Warrior entered village `t` and still stands on it when A (Ancient) picks `reward.scout`: the Scout appears on the lowest-`TileIndex` neighbour of `t` that is passable land A may enter with no military unit and no foreign unit. Had a Builder entered instead, the Scout appears on `t`. With every tile within 3 blocked: UNIT-080 at A's nearest city.
26. **Eliminated civilization (WORLD-560).** C holds an offer and loses its last city to A: on `CivEliminated {civ: C}`, `villageOffers[C] = null`.
27. **No spawn tile (WORLD-200, WORLD-230).** Inland camp due on turn 40, `spawnCount = 2`, Archery barbarian-known, every land neighbour occupied by A's units: no unit, no draw, `spawnCount` 2, `spawns` unchanged, still due; on turn 41 a neighbour is free: a `unit.archer` spawns, `spawnCount` 3.
28. **Map reward (table 3.2 `reward.map`).** A's Scout enters village `t`. Of the 24 tiles at distance 4 from `t`, tiles 1210 and 1290 each have 41 tiles unexplored by A within distance 4, and every other has fewer: `mapUnexplored` holds (41 >= 10). A chooses `reward.map`: the centre is tile 1210 (lower `TileIndex`); `revealTiles` explores those 41 tiles and emits `TilesRevealed {civ: A, tiles: the 41, unit: null}`; a natural wonder among them is discovered with `unit` null and gives no XP. Had every distance-4 tile had at most 9 unexplored tiles within distance 4, `reward.map` would not have been eligible at entry.

## 10. Out of scope

- Civ VI's scout-then-raid loop, barbarian clans (hiring, bribing, camps becoming city-states), barbarians capturing or razing cities, barbarian cavalry, siege, recon, naval ranged, embarkation, XP and upgrades; camps at map generation (ruling B6); slower spawns on easy levels.
- Hostile village results, free Settlers, techs, upgrades or tiles; Civ VII narrative discoveries.
- Natural wonders beyond the registry's seven; Civ V wonder happiness and El Dorado; ownership bonuses; disasters.
- Placement of wonders, villages and camp legality (map.md); barbarian decision logic (ai.md).

## 11. Derivation

- **Camps and spawns:** ruling B6 throughout (completeness check: world-systems.md 3.4 for spawns, ai.md for behaviour; ai.md 3.9's `land/120` cap rejected). Large Pangaea (958 land) gives a cap of 10, one above the ruling's "9 on Large"; the formula is applied. Guard replacement and blocked-spawn retry: Civ V, Unciv. Deciding the kind before checking the tile, and changing nothing when no tile exists, keeps `spawnCount` (shared by every camp) identical across implementations and replays. `CAMP_NEAR_CITY_MAX` is ours: uniform choice would put many camps on the empty second continent. Healing: Civ VI pillage-to-heal; a wounded raider that returns to a guardless camp takes the guard's place (Civ V keeps a camp alive while a barbarian stands on it), so ai.md's "head home" has a purpose. Grace, alert, sack: world-systems.md 3.3 to 3.4, completeness G5; the grace turn is victory-flow.md's `barbarianBorderTurn`, one source. Sack gold: world-systems.md gives a flat 25; `SACK_GOLD_PER_ERA` scales it like camp gold so late sacks still hurt. Rebels: districts.md 3.7.
- **Sack trigger:** the handler of the command that meets UNIT-740's capture condition (movement for `MoveUnit`, combat for `MeleeAttack` and the advance) cannot call world (ARCH-100), so it emits `SackTriggered`, an event owned by combat; the barbarian never enters, so TRADE-710 plunder and UNIT-760 captures cannot fire on a sack. World (order 200) may not write `Civ.gold`, `City.population`, `City.food` or `City.hp` (ARCH-450), so the sack uses the engine helper `addGold`, cities' `setPopulation` (which also gives religion the `PopulationChanged` it recomputes on, REL-550) and a combat export `setCityHp`; both exports belong to earlier systems, which world may import (ARCH-100).
- **Behaviour:** ruling B6 ("Behaviour follows ai.md") and the README put decisions in ai.md; this document keeps only rule-level limits. ai.md leashes raiders to their home camp (`RAIDER_RANGE` 6 from home, world-systems.md 3.4 "within 6 tiles of the camp"), which keeps them near the camp's local-cap radius; `world.homes` gives it that home. Guards never attack because a melee kill advances them off the camp (UNIT-580).
- **Villages:** world-systems.md 3.5 (choice of two from Civ VII, no repeat from Civ V, Civ VI's 0% Settler); research is a random eureka (ruling B7, civ6-extras.md 3). Civ VI faith and its survivor split (population 40%, Builder 35%, Trader 25%: weights 8, 7, 5) are added; trade.md and TILE-600 expect the Trader and Builder. Weights are reduced from world-systems.md 3.5 (gold 25 to 20, map 15 to 10, scout 10 to 5) to make room for faith and the survivor split while keeping a total of 100. Training has no turn gate (the research's "after 0.05T"): villages near starts are entered before turn 10 mostly by the starting Scout, which needs the XP most. Gold: Civ VI's expected `0.55 x 40 + 0.30 x 75 + 0.15 x 120 = 62.5`, x 0.8 (ruling A1) = 50. Faith and culture 15 are 75% of the first pantheon and policy (20), as Civ V's 20 culture was of a 25 policy. Era scaling is ours: second-continent villages are entered after Navigation. With 3 to 5 villages per player, no reward decides a game. The eureka index has its own keyed stream so that it does not depend on how many options were drawn. The AI's choice is ai.md's gold-equivalent rule (research suggested a fixed priority; one algorithm, in ai.md, is kept).
- **Natural wonders:** trade-citystates-wonders.md 3.4: Civ VI effects, BBG's reef production and Crater Lake food (foodless-wonder complaint), Cerro de Potosi reshaped from Paititi, Matterhorn's +3 kept (anyone can visit). Alpine Training triggers on passing adjacent, as Civ VI's "units that move next to it" (trade-citystates-wonders.md 3.4 table of franchise values); the research's "ending a move adjacent" would make units stop beside a mountain for no other reason. Own-tile yields add to the coast or lake base. Torres del Paine copies hills because Civ VI hill tiles are their own terrains. Discovery: Rise and Fall era score, recon XP (combat.md 3.5), first-finder gold after El Dorado; `NW_FIRST_GOLD` is era-scaled like the other one-shot gold so that late discoveries on the second continent still matter.

## 12. Tuning notes

- **Watch (nightly AI-only, Prince):** camps alive against the cap; raiders alive per camp (target at most 3; more means raiders loiter between `BARB_LOCAL_RADIUS` and `RAIDER_RANGE`); raiders per major per 50 turns; each major's first barbarian combat (target turn 15 to 30); Settlers and Builders lost to barbarians (at most 1 per AI per game); sacks (under 2 per game, none before turn 30); camps cleared by majors before turn 80; pick rate of each reward when offered (at least 5%); share of eurekas from villages (about 5%); first-finder share by start slot (no slot over 40%).
- **First levers:** `CAMP_NEAR_CITY_MAX` and the AI camp-clearing value (B6 numbers, including `BARB_LOCAL_RADIUS`, move only by planner ruling); reward weights, then `VILLAGE_ERA_STEP_PCT`; wonder yields and effect amounts in `natural-wonders.json` (Uluru and Torres del Paine first if their neighbours win over 35% of games).
- **Time:** barbarian planning time is ai.md's (AI-070); the home leash (AI-910) bounds its path searches.
