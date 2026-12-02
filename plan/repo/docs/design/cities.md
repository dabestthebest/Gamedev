# Cities: founding, territory, growth, housing, amenities, production, gold and capture (CITY)

Everything a city is and does outside combat: founding, the City Center and Palace, capitals, territory and tile purchase, citizens and the automatic citizen manager, specialists, growth, housing, amenities and war weariness, production and purchases, the empire's gold economy, and changes of owner. Districts, buildings and wonders are in `districts-buildings-wonders.md` (DIST), loyalty in `loyalty.md` (LOY), city combat in `units-combat.md` (UNIT); this document cites them and does not restate their rules. Content IDs come from `content-registry.md` (REG).

## 1. Purpose and player experience

Cities turn the map into yields. The player's attention should go to **where** to settle, **what** to build and **which** district goes where, not to clerical work. The rules answer these complaints from the research:

| Complaint (source) | Answer |
|---|---|
| Citizen assignment is "the least amount of benefit for the most amount of time spent" (Johnson, `player-feedback.md` 2.1); players manage tiles until the medieval era, then stop (CFC 637022) | An automatic citizen manager assigns every citizen and specialist (CITY-240); focus and locks are optional (CITY-270). |
| Civ VI's automatic citizen assignment "is overly keen on food tiles" (`economy.md` 2) | Food and production weigh the same; food counts half at the housing cap and a sixth (balanced focus) when growth stops (table 3.10). A food floor prevents starvation instead of a food bias (CITY-250). |
| Housing is "counter-intuitive" (Gort, `districts.md` 2); "DO explain every number" (`player-feedback.md` 3.1) | Three growth steps (100%, 25%, 0%), no 50% step below the cap (CITY-410). Every number is a `Breakdown`; banners show turns to grow, finish and claim (section 7). |
| "The amenities in Civ 6 I barely pay any attention to" (CFC 661399) | Amenity levels move non-food yields by -30% to +20% (table 3.6); the luxury allocation is shown per city. |
| "More cities are still always better" (Johnson); Civ V happiness was "an insurmountable wall" (Shafer) | One visible number, city upkeep `N(N-1)/2` gold, makes a new city a net cost first and an asset later (Civ IV structure), with Settler cost escalation (CITY-050, CITY-760). No global happiness. |
| Border growth "disconnected from their choices" (Johnson) | Deterministic claim order, the next tile shown with turns left, and tile purchase (CITY-160 to CITY-190). |
| Slog and stale decisions in a 200-turn game (ruling B12) | Repeating queues, no switching penalty, carried overflow, automatic Keep when nothing else is possible, the Palace returning by itself (CITY-130, CITY-640, CITY-660, CITY-850). |
| "I did all this work to take a city and you punish me?" (CFC 676480) | Clear keep, raze and liberate rules with consequences previewed (CITY-830 to CITY-880); occupation friction is loyalty.md's. |

## 2. Rules

### 2.1 Founding

- **CITY-010** Only major civilizations found cities, with `FoundCity {unit}` on an own `unit.settler` that has movement left and is not embarked (refusal `ERR_CITY_FOUND_UNIT`, parameter `reason`: `noMoves` or `embarked`). City-states' cities are created at game start on map generation's sites through CITY-035 (map.md, city-states.md CS-080); Free Cities and barbarians never found cities.
- **CITY-020** `FoundCity` is valid only when the Settler's tile (a) is land with flat or hills relief, no natural wonder and no `feat.oasis`; (b) is unowned, or owned by the acting civilization without a City Center, district, district site, wonder or wonder site; (c) holds no `imp.barbarian_camp` or `imp.tribal_village`; (d) is at hex distance at least `CITY_MIN_DISTANCE` from every City Center of any owner. Refusals: `ERR_CITY_FOUND_TERRAIN`, `ERR_CITY_FOUND_FOREIGN`, `ERR_CITY_FOUND_OBJECT`, `ERR_CITY_FOUND_TOO_CLOSE` (parameters: nearest city, distance).
- **CITY-030** Founding applies in order: (1) the Settler is removed (`UnitRemoved`, cause `consumed`); (2) the city is created with table 3.1's values; (3) districts' exported `createCityCenter(state, ctx, city, tile)` (districts-buildings-wonders.md DIST-980 (1)) creates the complete `dist.city_center` on the tile; (4) tiles' exported `clearTileForSite(state, ctx, tile, true)` (tiles-improvements.md TILE-780) removes `feat.woods`, `feat.rainforest` and `feat.marsh` without yield and any improvement, keeping the resource, and cities emits `TileChanged {tile, fields}` with the returned fields when the list is not empty; then tiles' `addRoad(state, ctx, tile, 'city')` (TILE-810, TILE-820) lays the City Center road, emitting `RoadBuilt {tile, by: 'city'}` and `TileChanged {tile, fields: ['road']}` unless the tile already has a road; cities writes no `Tile.feature`, `Tile.improvement`, `Tile.pillaged` or `Tile.road` itself (ARCH-450, ruling E21); (5) the tile becomes the new city's (if another own city owned it, that city loses it and any lock on it), and every tile at distance 1 with `owner` null becomes the new city's; tiles at distance 1 owned by any other city stay with it; (6) a civilization's first city applies CITY-110; (7) naming (CITY-910); (8) the citizen manager runs (CITY-240); (9) `CityFounded {city, civ, tile}` is emitted, then one `TileClaimed` (cause `founding`) per tile of step 5 in TileIndex order.
- **CITY-035** **City-state cities.** cities exports `createCityStateCity(state, ctx, civ, tile, extraTiles): CityId` (architecture.md Table 3.1b, ruling E21); its only caller is city-states.md CS-080 item 1, during `createGame`. It applies CITY-030 steps 2 to 8 and returns the new city's ID: no Settler is removed (step 1), CITY-020 is not checked (the site is map.md's `cityStateSites` entry, CS-070), and step 9's `CityFounded` and `TileClaimed` are not emitted. Step 2 uses table 3.1's values with `owner` and `founder` = `civ` (population 1, `hp` = `CITY_MAX_HP`, `wallHp` 0; CS-080 item 3 then sets the walls); steps 3 and 4 are those of every founding; step 5 also gives the city every tile of `extraTiles` (CS-080's unowned luxury tiles at distance 2), so that step 8's citizen manager sees them; step 6 applies CITY-110's city-state clause; step 7 gives the city-state's name key (CITY-910). The events step 4 emits (`TileChanged`, `RoadBuilt`) get their reactions and the settle pass like every event of `createGame` steps 6 and 7, but none is delivered to the client, notifications or the log (architecture.md ARCH-490, ruling E15).
- **CITY-050** `unit.settler` (table 3.2) costs `SETTLER_BASE_COST + SETTLER_COST_STEP x settlersTrained` production (65, 90, 115, ...); `Civ.settlersTrained` counts every Settler completed or bought and never decreases. A Settler can be queued or bought only in a city with population at least `SETTLER_MIN_POP` that is not in Unrest (CITY-480). On completion or purchase the city loses `SETTLER_POP_COST` population (CITY-385, cause `settler`) and `settlersTrained` rises by 1.
- **CITY-060** The selector `foundingPreview(civ, tile)` returns validity and the CITY-020 reason, the City Center yields, the tiles step 5 would claim, water housing and coastal status. The settler lens and ai.md combine it with loyalty.md's LOY-810 `foundingLoyalty(civ, tile)`; `cities` cannot import `loyalty` (ARCH-100), so `foundingPreview` contains no loyalty value.

### 2.2 City Center, Palace and capitals

- **CITY-070** The City Center is always worked and uses no citizen. Its yields are the tile's yields from tiles-improvements.md (terrain, relief, remaining feature such as `feat.floodplains`, base yield of a resource visible to the owner, never improvement yields) plus effects on the tile; then food is raised to at least `CITY_CENTER_MIN_FOOD`, production to at least `CITY_CENTER_MIN_PRODUCTION`, and `CITY_CENTER_GOLD` gold is added.
- **CITY-080** A resource on a City Center that is visible to the owner counts as improved for luxuries (CITY-450) and strategic supply (units-combat.md).
- **CITY-090** A city has **fresh water** when its City Center has a river on any edge or is adjacent to a `ter.lake` or `feat.oasis` tile; it is **coastal** when its City Center is adjacent to `ter.coast` or `ter.ocean` (not a lake). Water housing is `HOUSING_FRESH_WATER`, else `HOUSING_COASTAL`, else `HOUSING_NO_WATER`; a complete, active `dist.aqueduct` (DIST-030, DIST-430) replaces it with DIST's formula.
- **CITY-100** `bld.palace` (table 3.3, ruling A10) gives its city +2 production, +5 gold, +2 science, +1 culture, +1 faith, +1 housing, +1 amenity. It cannot be built, bought, pillaged, captured or destroyed; it moves only under CITY-120 and CITY-130. A major civilization with at least one city has exactly one Palace, in its capital.
- **CITY-110** A major civilization's first city becomes its capital (`Civ.capital`) and original capital (`Civ.originalCapital`, never changed) and gets the Palace. A city-state's capital is its city, without a Palace, and its `originalCapital` stays null (city-states.md CS-070). Free Cities and barbarians have no capital.
- **CITY-120** When a major civilization's capital is transferred away by any transfer (CITY-810) and it still owns a city, the Palace leaves the lost city with the transfer and goes to its remaining city with the highest population, then earliest `foundedTurn`, then lowest ID; `CapitalMoved {civ, from, to}` is emitted. With no city left, `capital` becomes null and victory-flow.md eliminates the civilization.
- **CITY-130** Whenever a major civilization regains its original capital by any transfer, the Palace moves there from its current capital and `CapitalMoved` is emitted (ruling B2). A transferred city never keeps its previous owner's Palace, and gains the new owner's Palace only under this rule.

### 2.3 Territory, border growth and tile purchase

- **CITY-140** Each tile has at most one owning city (`Tile.city`) and civilization (`Tile.owner`); a city's territory is the tiles it owns. Work radius `WORK_RADIUS`, claim radius `CLAIM_RADIUS` (ruling A9). Owned tiles at distance 4 cannot be worked or hold districts, but their improvements count for housing and their resources for luxuries and strategic supply. A tile changes owner only by founding, the claims below, `SwapTile`, the transfer of its city (the whole territory moves, engine `transferCity`) or a raze (CITY-870). Culture never takes owned tiles.
- **CITY-145** **Expulsion after ownership changes**: whenever tiles change `owner` through this document (founding, culture, growth, purchase, wonder and reward claims, transfers of every `how`, raze), cities requests relocation with `ctx.requestRelocation(civs)` (architecture.md ARCH-445), `civs` being every civilization that has a unit on a tile whose owner changed. The settle pass at the end of the command or round step then calls movement's `relocateIllegalUnits(state, ctx, civs)` (UNIT-200) once for every civilization collected, in CivId order (ARCH-445 settle step 1); cities never calls it directly. Units that may no longer stand on such a tile move under UNIT-200 (`UnitMoved`, cause `expelled`).
- **CITY-160** **Claim selection** (every claim): candidates are tiles with `owner` null, within `CLAIM_RADIUS` of the City Center, adjacent to the city's territory, without a barbarian camp. Take the candidate with (1) the smallest distance, then (2) a resource visible to the owner, then (3) the highest claim score (CITY-250 score with balanced weights and the `growing` food weight, table 3.10, on current yields), then (4) the lowest TileIndex. Selector `nextClaimTile(city)`.
- **CITY-170** **Culture claims** (round step 9 `borders`, CivId order, then city ID): the city adds its border culture (CITY-560) to `border.store`; while a candidate exists and the store covers the claim cost, it claims (`TileClaimed`, cause `culture`), pays the cost and adds 1 to `border.claimed` (`t`). Cost in tenths: `(CULTURE_TILE_BASE + CULTURE_TILE_STEP x t) x 10`, times `RING4_COST_PERCENT / 100` for a tile at distance 4 (table 3.11). With no candidate, the store is capped at `(CULTURE_TILE_BASE + CULTURE_TILE_STEP x t) x 10 x RING4_COST_PERCENT / 100`.
- **CITY-180** **Growth claims**: each citizen gained by growth (CITY-370) or by a population grant (CITY-375) claims `GROWTH_CLAIM_TILES` tile by CITY-160 at no cost (cause `growth`); a ring-4 tile is claimed at no cost like any other (`RING4_COST_PERCENT` applies to culture claims only); `t` and the store do not change.
- **CITY-190** **Purchase**: `PurchaseTile {city, tile}` is valid when the city has no pending capture choice, the tile is unowned, within `CLAIM_RADIUS`, adjacent to the territory, without a barbarian camp, and the treasury covers the price. Price in whole gold, all integer arithmetic: `x = (TILE_BUY_DISTANCE_STEP x (d - 1) + TILE_BUY_PER_CLAIM x t) x (100 + TILE_BUY_ERA_PERCENT x eraIndex)` (gold x 100, no earlier rounding); base price `= 5 x floor((x + 250) / 500)` (round5 of `x / 100`, halves up); price `= floor(base x (100 + p) / 100)`; with `d = max(2, distance)`, `t = border.claimed` (ruling A9), `eraIndex` the civilization's era (eras-ages.md), `p` the `cost.pct` sum for class `tile`, currency `gold`. The tile is claimed (cause `purchase`); `t` does not change.
- **CITY-200** **Free claims**: a city claims `WONDER_CLAIM_TILES` tiles when a wonder completes there (cause `wonder`); the `tiles` grant of great-people.md (GP-790), which cities applies in its reaction to `EffectGranted`, claims `n` tiles for the target city through cities' internal `claimTiles(city, n, 'reward')`. Each claim takes the CITY-160 candidate; world.md grants no tiles (WORLD-560). Neither changes `t` or the store.
- **CITY-210** `SwapTile {tile, toCity}` is valid when another city of the civilization owns the tile, it is not a City Center, district, wonder or site tile, it lies within `WORK_RADIUS` of `toCity` and touches `toCity`'s territory. Its lock is removed and `TileSwapped {tile, from, to}` is emitted.

### 2.4 Citizens and the citizen manager

- **CITY-220** Population is the number of citizens; each works a tile (`worked`), is a specialist (`specialists`) or is unemployed. Every citizen eats `FOOD_PER_CITIZEN` food and yields `SCIENCE_PER_CITIZEN` science; an unemployed citizen yields `UNEMPLOYED_PRODUCTION` production. Population is never below 1.
- **CITY-230** A tile is **workable** by a city when the city owns it, it is at distance 1 to `WORK_RADIUS`, holds no district, wonder or site, is not a mountain, `feat.ice` or an impassable natural wonder (only `nw.great_barrier_reef` and `nw.crater_lake` are workable), and no military unit of a civilization at war with the owner, a barbarian or a Free City stands on it.
- **CITY-240** The **citizen manager** makes every non-locked assignment as a pure function of population, territory, tile yields, workability, specialist slots, locks, focus and growth state. It runs for every city whose inputs changed at the end of every command and round step (with their reactions), as cities' settle hook (architecture.md ARCH-445 settle step 2); the settle pass after `EndTurn` and after round step 1 leaves settled assignments for round step 2 (CITY-530). On unchanged inputs it changes nothing.
- **CITY-250** **Citizen manager algorithm**:
  1. Assign locked tiles that are still workable, then locked specialist counts (each at most the slots); first release excess locks by CITY-280.
  2. `R` = population minus the citizens of step 1.
  3. Candidates: workable unlocked tiles; one entry per free slot in each unlocked district; the unemployed option (unlimited).
  4. Score = sum over the six yields of `weight x yield` (tenths, before city-wide percentages; table 3.10 for the focus and growth state, CITY-260).
  5. Assign `R` citizens by: higher score, then higher sum of the six yields, then tiles before specialists before unemployed, then lower TileIndex (a specialist uses its district's tile). Unemployed is taken only when it scores strictly higher than the best remaining candidate or none remains.
  6. **Food floor**: while the food total (CITY-340) for the assignment is negative, among pairs (`a` an assigned, unlocked entry; `b` an unassigned candidate, or the unemployed option when `a` is not unemployed) with `food(b) > food(a)`, swap the pair with the largest `food(b) - food(a)`; ties: smallest `score(a) - score(b)`, then lowest TileIndex of `b`, then of `a`. Stop at a non-negative total or when no pair exists.
  7. Write `worked` (sorted) and `specialists`.
- **CITY-260** The **growth state** is `stopped` when the housing multiplier is 0%, the city is in amenity Unrest or `L` (CITY-350, loyalty.md LOY-330) is 0; otherwise `capped` when the housing multiplier is 25%; otherwise `growing`.
- **CITY-270** `LockTile {city, tile, lock: true}` is valid when the tile is workable and unlocked and the locked citizens (`|locked|` plus the specialists of locked districts) are fewer than the population; the tile is worked and locked. `lock: false` removes an existing lock and is refused with `ERR_CITY_TILE_NOT_LOCKED` when the tile is not locked. `SetCityFocus {city, focus}` is valid when the focus changes; locks are kept.
- **CITY-280** When locked citizens exceed the population, specialist locks drop first, one citizen at a time, from the locked district with the highest TileIndex (it stays locked at the lower count); then tile locks are removed, lowest citizen manager score (CITY-250) first (ties: highest TileIndex). A locked tile that is no longer owned or workable loses its lock.

### 2.5 Specialists

- **CITY-300** A district's slots are the sum of `specialistSlots` (DIST building data: 1 per building of the seven specialty district types, DIST-410) of its active buildings (DIST-470), at most `SPECIALIST_SLOTS_MAX`; a district that is not active (DIST-030: pillaged, or an enemy military unit on its tile) has 0; the City Center, `dist.aqueduct` and `dist.entertainment_complex` have none.
- **CITY-310** A specialist yields its district type's specialist yield (DIST table 3.1, quoted in table 3.9; a unique district uses the type it replaces, REG-110) plus every `specialist.yield` effect for that type (DIST table 3.3).
- **CITY-320** `SetSpecialists {city, district, count}` names a district tile of the city: `count` from 0 to its slots sets and locks that many; `-1` removes the lock. Valid only while locked citizens stay within the population. Locked districts are stored in `City.specialistLocks` (sorted TileIndex list).
- **CITY-330** When slots fall below a district's specialists, the count drops to the slots (locked or not).

### 2.6 Food, growth and starvation

- **CITY-340** The **food total** `S` is the food `Breakdown` under ARCH-470 with one exception: after the percentage step, the part `BD_CITY_EATEN` of `-FOOD_PER_CITIZEN x population x 10` tenths is added. `S` may be negative.
- **CITY-350** **Growth gain** `g`: if `S <= 0`, `g = S`. If `S > 0` and the city is in Unrest, `g = 0`. Otherwise `g1 = max(0, floor(S x (100 + G + A) / 100))` with `G` the `growth.pct` sum (for example `won.hanging_gardens` +15) and `A` the amenity growth modifier (table 3.6); `g2 = floor(g1 x H / 100)` with `H` the housing multiplier; `g = floor(g2 x L / 100)` with `L` the lowest `loyalty.growthPct` effect for the city (loyalty.md LOY-330), 100 when none applies (a Loyal city).
- **CITY-360** **Food to grow** from `n` to `n + 1` is `roundHalfUp(GROWTH_SCALE_PERCENT x (1000 x (GROWTH_BASE + GROWTH_PER_POP x (n - 1)) + POW15_X1000[n - 1]), 100000)` whole food, which is `round(0.8 x (15 + 8(n - 1) + (n - 1)^1.5))` (architecture.md `POW15_X1000`); compared in tenths. Table 3.4.
- **CITY-370** **Growth** (round step 5, CivId then city ID). `food` is in tenths and `foodToGrow` in whole food, so every comparison uses `10 x foodToGrow`. First `food += g`. If the growth state (CITY-260) is `stopped`, population does not rise and `food = min(food, 10 x foodToGrow(pop) - 1)`. Otherwise, if `food >= 10 x foodToGrow(pop)`, `food = min(food - 10 x foodToGrow(oldPop), 10 x foodToGrow(newPop) - 1)`, population rises by 1 through CITY-385 (cause `growth`, `PopulationChanged`), `CityGrew {city, population}` is emitted and CITY-180 claims a tile. This rule grows a city at most once per turn. Whenever population drops for another reason, CITY-385 applies `food = min(food, 10 x foodToGrow(newPop) - 1)`.
- **CITY-375** **Population grants**: a `grant` effect `{population: n}` (`EffectGranted`; target a city, or a civilization, meaning each of its cities in ascending ID: `won.angkor_wat`, world.md `reward.population`) raises the city's population by `n` at once, ignoring housing, Unrest and CITY-370's once-per-turn limit, one citizen at a time, each through CITY-385 (cause `grant`, one `PopulationChanged` per citizen). `food` stays, capped at `10 x foodToGrow(newPop) - 1` (CITY-385). Each citizen's `PopulationChanged` is followed by one `CityGrew {city, population}` and its CITY-180 claim, and the citizen manager reruns (CITY-240).
- **CITY-380** **Starvation**: if `food < 0`, a city above population 1 sets `food` to 0, loses 1 population through CITY-385 (cause `starvation`) and emits `CityStarved {city, population}`; at population 1, `food` becomes 0 only.
- **CITY-385** **Population changes.** cities exports `setPopulation(state, ctx, city, to, cause)` (architecture.md Table 3.1b, ruling E21), and every change of `City.population` after a city's creation goes through it, inside cities as well: (1) `population` becomes `p = max(1, to)`; (2) `food = min(food, 10 x foodToGrow(p) - 1)` (CITY-370's cap, which bites on a drop); (3) `PopulationChanged {city, from, to: p, cause}` is emitted (architecture.md Table 3.10); (4) the city's inputs have changed, so the citizen manager reassigns its citizens, releasing excess locks by CITY-280, in the settle pass at the end of the command or round step (CITY-240). When `p` equals the current population, nothing changes and nothing is emitted. Causes inside cities: `growth` (CITY-370), `grant` (CITY-375, one call per citizen), `starvation` (CITY-380), `settler` (CITY-050), `capture` (CITY-820 (1)); a rule that also sets `food` does so before the call, and the call's `PopulationChanged` comes before that rule's own `CityGrew` or `CityStarved`. Other systems change population only through this export: world.md's sack (WORLD-330, cause `sack`) and the `setPopulation` debug op (cause `debug`, architecture.md). religion.md recomputes followers on `PopulationChanged` (REL-520, REL-550).
- **CITY-390** Lump food (tiles-improvements.md removals and harvests, `grant` effects of food) is added to `food` at once; growth from it happens in the next growth step under CITY-370, and only if the growth state is not `stopped` then.

### 2.7 Housing

- **CITY-400** **Housing** = `floor(housingT10 / 10)`, where `housingT10` sums water housing (CITY-090), every applicable `housing.flat` effect (table 3.7) and the housing value (tiles-improvements.md) of every unpillaged improvement in the territory.
- **CITY-410** **Housing multiplier** `H` (ruling B1, table 3.5), with `h` = housing and `p` = population: 100 when `p < h`; 25 when `h <= p <= h + HOUSING_CAPPED_BAND`; 0 when `p >= h + HOUSING_CAPPED_BAND + 1`. Housing never removes population.

### 2.8 Amenities and war weariness

Amenities apply to cities of major civilizations; city-state and Free City cities are always Content.

- **CITY-440** **Need** = `max(0, ceil(population / 2) - AMENITY_FREE)`.
- **CITY-450** **Available luxury types** of a civilization: the luxury-class resources R (REG 3.3) with `availableCopies(state, ctx, civ)[R] >= 1` (tiles-improvements.md TILE-450: own sources by TILE-430, City Centers included, CITY-080; suzerainty and deals as `resource.copy` effects, with DIP-680's delivery rule). Cities does not recount sources, deals or suzerainty itself. Each type gives `LUXURY_AMENITY` to up to `LUXURY_CITIES + r` cities (`r` = `luxury.reach` effects, the Aztec ability). Allocation: types in ruleset order; each type goes to one city at a time, each time the city without it with the lowest current surplus (`amenity.flat` effects plus luxuries given so far, minus its war-weariness allocation and its need), then higher population, then lower ID, until it reaches its limit or every city. Extra copies add nothing.
- **CITY-460** **Amenities** = applicable `amenity.flat` effects (table 3.8) + luxury allocation - war-weariness allocation (CITY-500). **Surplus** = amenities - need; the level comes from table 3.6.
- **CITY-470** The level's yield modifier is a `yield.pct` part (source kind `amenities`) in the percentage step of production, gold, science, culture and faith, never food; its growth modifier is `A` in CITY-350.
- **CITY-480** A city in **Unrest** does not grow, cannot queue, complete or buy a Settler, and spawns rebels under world.md (`City.rebelTurn`).
- **CITY-490** **War weariness** (`Civ.warWeariness`, integer): after each `CombatResolved` between two civilizations at war, each side that is a major civilization gains `roundHalfUp((base + death) x eraPercent, 100)`: `base` = `WAR_WEARINESS_HOME` if the defending tile is in its territory, else `WAR_WEARINESS_ABROAD` (always `ABROAD` for an attacker whose target is a city or district); `death` = `WAR_WEARINESS_DEATH` if its unit died; `eraPercent` = `WAR_WEARINESS_ERA_PERCENT[eraIndex]` (table 3.13). Combat involving barbarians or a Free City adds nothing. Stats counter `cities.ww_combat_turn` (ARCH-330) records the turn of its last such combat.
- **CITY-500** A civilization loses `L = floor(warWeariness / WAR_WEARINESS_PER_AMENITY)` amenities. A city is **captured** here when `acquired.how` is `captured` (not `returned`, `liberated`, `revolted`, `joined` or `ceded`). A city's cap is its need (CITY-440), or `WAR_WEARINESS_CAPTURED_CAP_MULT x` need if captured. Cities are ordered: captured first, then higher population, then lower ID. Each pass gives at most 1 amenity loss to each city in that order, skipping cities at their cap, and stops as soon as `L` is placed; passes repeat until `L` is placed or every city is at its cap; the remainder is not applied.
- **CITY-510** **Decay** (round step 19): at war with any major or city-state, -`WAR_WEARINESS_DECAY_WAR` unless `cities.ww_combat_turn` is this turn; otherwise -`WAR_WEARINESS_DECAY_PEACE`. Each `PeaceMade` involving it: -`WAR_WEARINESS_PEACE_DROP` at once. Never below 0.

### 2.9 City yields

- **CITY-530** Round step 2 computes each city's `CityYieldSnapshot` (architecture.md 3.5) from the assignments the settle pass left (CITY-240); nothing is stored, and later steps use these values (ARCH-570).
- **CITY-540** Each yield `Breakdown` follows ARCH-470 with base parts in this order: `BD_CITY_CENTER`, `BD_CITY_TILES`, `BD_CITY_SPECIALISTS`, `BD_CITY_UNEMPLOYED` (production), `BD_CITY_POPULATION` (science); then flat additions in ARCH-470 source order (architecture.md 3.8 `EffectSourceKind` order, then content ID), among them `yield.perPopulation` (`floor(population / per) x amount`) and `yield.perWonder` (`amount x` the completed world wonders in the city), both defined by culture-policies.md table 3.6; then district project yield parts (DIST-600, one part labelled with the project, after every effect flat addition), then the percentage step and CITY-340's food exception. Production, gold, science, culture and faith end with a `clamp` to 0. Great-person points are great-people.md's `gpp.*` effects.
- **CITY-550** Civilization totals (`CivYieldSnapshot`) sum the cities' gold, science, culture and faith (one part per city) plus effects with scope `civ`, added after the city totals and never multiplied by a city's percentage step (culture-policies.md POL-020). The empire faith total is completed before the empire culture total; a civ-scope `yield.fromYield {from, to, pct}` (culture-policies.md POL-530, table 3.6) adds the civ part `pctOf(F, pct)` to the `to` total, `F` being the completed `from` total of the same yields step.
- **CITY-560** **Border culture** = culture total + `floor(cultureTotal x b / 100)`, `b` = `border.pct` effects. There is no culture per citizen.
- **CITY-570** UI and AI read these numbers through the cities selectors (`cityYields`, `growth`, `housing`, `amenities`, `nextClaimTile`, `tilePrice`, `itemCost`, `purchasePrice`, `turnsToComplete`, `goldBalance`, `captureOptions`, `foundingPreview`) (ARCH-250). `tilePrice` and `purchasePrice` return `T10` `Breakdown`s: the whole-gold or whole-faith price of CITY-190, CITY-700 and CITY-710 times 10, with each part likewise in tenths (ui-ux.md UI-030 renders them with kind `cost`); the treasury and faith tests and payments of CITY-190 and CITY-720 compare and deduct that same tenths value.

### 2.10 Production

- **CITY-580** `queue[0]` receives production; the queue holds at most `MAX_QUEUE_ITEMS` (architecture.md). `SetQueue {city, items, repeat}` replaces queue and flag; valid when no capture choice is pending, no building, district, wonder or project appears twice, and each item is buildable (CITY-590), or is blocked (CITY-670) and was already in the queue. Applying the command, item by item in queue order, a district item that names no site of the city on its tile calls districts' `placeDistrictSite`, and a wonder item that names no site of the civilization on its tile calls wonders' `placeWonderSite` (DIST-980 (2), DIST-990 (1)); the export creates the site and locks a district's cost (DIST-130; a wonder's cost is fixed, DIST-830). When `placeWonderSite` returns an old site's tile (the wonder's site moved, DIST-770), every item of that wonder pointing at that tile is removed from every queue of the civilization (the old site and its progress are already deleted), and a queue left empty by the removal emits `QueueEmpty {city}`. When `SetQueue` puts a victory project `p` (any `projects.json` row of `kind: 'victory'`, VIC-505: each space component of victory-flow.md table 3.7 and `proj.utopia`, culture-policies.md table 3.8) into this city's queue, `p`'s stored progress in every other city of the same civilization is deleted and this city's own progress on `p` is kept (VIC-515, ruling F7; keyed on the row's kind, with no per-project code), so that each victory project has stored progress in at most one city.
- **CITY-590** **Buildable** = the owning documents' conditions (unlock, TECH-500; uniques, REG-110; obsolescence and strategic slots, units-combat.md; districts, buildings, wonders and placement, DIST; projects, DIST, victory-flow.md, culture-policies.md) plus: Settlers CITY-050; naval units only where units-combat.md's `canTrain` allows them (UNIT-060: City Center adjacent to `ter.coast`, `ter.ocean` or `ter.lake`, or a complete Harbor); Traders only while the civilization owns fewer Traders than its trade capacity (trade.md TRADE-110; `SetQueue` and `PurchaseItem` refuse with `ERR_TRADE_TRADER_LIMIT {owned, max}`); nothing in a city with a pending capture choice. Conditions owned by systems later than cities (trade, religion, city-states) reach this test through their item gates (architecture.md ARCH-465).
- **CITY-600** **Effective cost** (tenths) of a unit, building, project or repair: base cost (owning document) `x (100 + c) / 100` floored, minimum 10, `c` = the sum of the `cost.pct` effects whose class (table 3.16) and currency (`production`) match and whose optional `item` and `district` filters match the item (culture-policies.md table 3.6, "Item and district filters"), recomputed on every read. A district's cost is the one DIST locked on its site (DIST-130); a wonder's is its fixed table 3.5 cost (DIST-830; no `cost.pct` applies, table 3.16).
- **CITY-610** **Production toward the item** `P` = `prod + floor(prod x q / 100)`, `prod` = the city's production total, `q` = the sum of the `production.pct` effects whose class is that of `queue[0]` and whose optional `item` and `district` filters match it (culture-policies.md table 3.6).
- **CITY-620** **Production step** (round step 6, CivId then city ID), per city:
  1. Apply CITY-670 to every queue item.
  2. Empty queue: add `P` (with `q` = 0) to `overflow` by CITY-640 with `C` = 0; stop.
  3. `queue[0]` blocked with progress at its cost: add `P` to `overflow` by CITY-640 with `C` = its cost; stop.
  4. Add `P + overflow` to the item's progress (`City.progress[queueItemKey]`, or, for districts and wonders, the site's progress, written through `setSiteProgress` or `setWonderProgress`, DIST-980 (3), DIST-990 (2)); `overflow` = 0. `ProjectStarted {city, project}` is emitted whenever a project's progress record in the city is created, here or by a CITY-680 lump (that is, the project receives production while the city has no record for it); a DIST-610 restart keeps the record and emits nothing.
  5. If progress reaches the cost and the item is not blocked, it completes (CITY-630) and `progress - cost` goes to `overflow` by CITY-640 with `C` = the cost. A blocked item's progress is capped at its cost (a site's through the same exports), the excess going to `overflow` the same way.
- **CITY-630** **Completion**: a unit is created on its CITY-650 tile through the engine helper `createUnit` (`UnitCreated`, cause `trained`; ARCH-450) with `charges = initialCharges(state, ctx, owner, type, base)` (tiles-improvements.md TILE-610; `base` = `BUILDER_CHARGES` for a Builder, `MISSIONARY_CHARGES` for a Missionary per religion.md REL-630, else 0), `xpBonusPct` per UNIT-830, `movesBonus` per CIV-530 (0 otherwise) and `homeCity` = the city for a Trader (TRADE-120), else null; a bought unit uses the same spec (CITY-720). Other items complete under their owning documents, through districts' `completeDistrict`, `completeBuilding` or `completeRepair` (DIST-980 (4) to (6)) or wonders' `completeWonder` (DIST-990 (3)); a project calls no export (its owners react to `ProjectCompleted`). For a wonder, the `excess` that `completeWonder` returns is the `progress - cost` that CITY-620 step 5 (or, for granted production, CITY-680) adds once to the city's overflow by CITY-640 with `C` = the cost; then each returned loss is applied at once, in the returned order and before any other city is processed or any other event handled: its `refund` is added to the losing city's `overflow` in full, uncapped (CITY-640), and the wonder's item leaves that city's queue (its site and progress are already deleted, DIST-800), a queue so left empty emitting `QueueEmpty {city}`; a losing city later in the production step's order uses its refund in the same step. The progress record is deleted (for a DIST-610 restart it is set to 0 instead); `ItemProduced {city, item, unit}` is emitted, and for a project `ProjectCompleted {city, project, civ}` right after it; the item leaves the queue, except in a DIST-610 restart; CITY-660 applies; a queue left empty emits `QueueEmpty {city}`. One completion per city per production step (a wonder completed by granted production, CITY-680, does not count); order across cities and the wonder race follow architecture.md Table 3.11.
- **CITY-640** **Overflow cap**: adding `x` sets `overflow = min(overflow + x, max(overflow, C, P))`, `P` this turn's production toward the item. Overflow takes no item-class modifier. Three additions bypass the cap and are added in full: DIST-800 wonder refunds, DIST-495 refunds of progress stored toward a granted building (CITY-670; ruling F8) and CITY-680 lumps into an empty queue.
- **CITY-650** **Spawn tile**: a unit's spawn tile is units-combat.md UNIT-080's placement tile, the only definition. If none exists, a trained unit is blocked (CITY-670) and its purchase is refused with UNIT-080's reason `ERR_UNITS_NO_SPACE`.
- **CITY-660** **Repeat**: a district project (DIST-580) that is the only queue item when it completes restarts at progress 0 and stays `queue[0]`, whatever `repeat` is (DIST-610), and no `QueueEmpty` is emitted. Otherwise, with `repeat` true, a completed unit, or a project its owner marks repeatable, is appended to the queue if still buildable.
- **CITY-670** At the start of the step each item is:
  - **removed** if it can never complete here (building or wonder already exists, a wonder anywhere, whose refund CITY-630 already applied when it completed; site removed; once-per-civilization project done (for kind `'victory'`, victory-flow.md table 3.7b row 6: a component currently held in `victory.spaceComponents`, so one lost under VIC-550 is buildable again, or, for `proj.utopia`, `stats[civ]['victory.utopia']` = 1; VIC-505, VIC-515); a worship building whose Holy Site already holds one, REL-450), deleting its progress. A building removed because the city already has it can only have been granted (districts-buildings-wonders.md DIST-495; completion and purchase remove their own queue entry, CITY-630, CITY-720, and a transfer resets the queue, CITY-810), and its stored progress has already gone to `overflow` by the granted-building refund below, so its removal deletes nothing. **Granted-building refund** (owned by DIST-495, ruling F8): cities' reaction to a `BuildingCompleted {city, building, tile}` (ARCH-440) adds the city's whole stored progress on that building (`progress['building:<id>']`, the appended building's own record, so a unique replacement's when DIST-495 granted one; queued or not, CITY-680) to `overflow` in full, uncapped (CITY-640), as a DIST-800 wonder refund is added, and deletes the record. Completion and purchase delete their own record before their `BuildingCompleted` is handled (CITY-630, CITY-720), so only a DIST-495 grant leaves a record to refund; the districts system writes no `City` field (DIST-970), which is why cities applies the refund;
  - **replaced**, if a unit made obsolete (units-combat.md UNIT-060), by its successor (units-combat.md UNIT-070: the last type after it in its upgrade line, units-combat.md table 3.4, that `canTrain` accepts in that city) in the same position (removed if no type qualifies): `progress[successor] = min(existing + moved, successorCost - 1)` in tenths, where `existing` is the successor's stored progress (0 if none), `moved` the old item's progress and `successorCost` its effective cost (CITY-600); the old record is deleted;
  - **blocked**, staying queued, while any "cannot complete now" condition of an owning document holds. The complete list: (a) a Settler while the city is below `SETTLER_MIN_POP` or in Unrest (CITY-050); (b) a unit without a free strategic slot (UNIT-070) or without a spawn tile (CITY-650); (c) a Trader while `n >= capacity` (TRADE-110); (d) a city-state's military unit while it is at its unit cap (CS-130); (e) a building, district project or victory project whose required district or building is not active (DIST-310 (2), DIST-030: pillaged, or a military unit of a civilization at war with the owner, barbarians and Free Cities included, on its tile; a district that is still a site counts as not active; POL-720, VIC-510); (f) a district, wonder or repair item whose tile (the site, or the district being repaired) holds such a military unit (DIST-310 (1)); (g) a repair of a building whose district is still pillaged (DIST-310 (3)); (h) a worship building while the city's majority religion lacks its worship belief (REL-450). A blocked item receives production under CITY-620 steps 3 and 5.
- **CITY-680** **No switching penalty**: progress stays in `City.progress` when an item leaves the queue and counts when it returns; it is deleted on completion, purchase, a building grant (after its refund to `overflow`, CITY-670's granted-building refund, DIST-495), CITY-670 removal, transfer (CITY-810) or VIC-515 (a victory project, a space component or `proj.utopia`, queued in another city of the civilization, CITY-580; ruling F7). Lump production (tiles-improvements.md removals and harvests, grants) goes into `queue[0]`'s progress at once whatever its kind (district and wonder sites through `setSiteProgress` and `setWonderProgress`, projects and repairs included; TILE-730, POL-720, VIC-520), or into `overflow`, uncapped (CITY-640), if the queue is empty. Completion waits for the production step, with one exception: production granted directly to a wonder (the `wonderProduction` grant, great-people.md GP-760), which cities applies in its reaction to `EffectGranted`, goes to the wonder site GP-760 names through the wonders system's `setWonderProgress` (DIST-990 (2)) rather than to `queue[0]`, and when that site's progress reaches its cost and it is not blocked, cities calls `completeWonder` (DIST-990 (3)) at once and applies CITY-630's queue, overflow and refund consequences (districts-buildings-wonders.md DIST-780).

### 2.11 Purchase

- **CITY-690** `PurchaseItem {city, item, currency}` buys a buildable, unblocked unit, building or repair item at once, with CITY-720's effects (a bought building or repair completes through `completeBuilding` or `completeRepair`, DIST-980 (5), (6)); valid when no capture choice is pending, a unit has a spawn tile (UNIT-080's `ERR_UNITS_NO_SPACE`), a building's district is complete and active (DIST-500, DIST-030; queued earlier in the same queue is not enough), the currency is allowed (CITY-700, CITY-710) and the civilization holds the price. Districts, wonders and projects are never bought (ruling A5, DIST-580, POL-720, VIC-520); repair items may be bought with gold only (DIST-670).
- **CITY-700** **Gold** buys units and buildings with `goldPurchase: true` (all but `unit.missionary`) and repair items (DIST-670). Price in whole gold: `floor(GOLD_PER_PRODUCTION x ceil(remaining / 10) x (100 + p) / 100)`, `remaining = max(0, effective cost - progress in this city)` in tenths (CITY-600), `p` = `cost.pct` for the class and currency `gold` (for example Monumentality, eras-ages.md).
- **CITY-710** **Faith** buys an item only under a `purchase.allow` effect for faith in that city (religion.md: Shrine, Temple, worship buildings, Campus and Theater Square buildings with `bel.jesuit_education`; city-states.md: `cs.jerusalem`; eras-ages.md: Monumentality Settlers and Builders), or at a fixed faith price set by its owner (`unit.missionary`, religion.md). Price: the fixed price, else `floor(rate x ceil(remaining / 10) x (100 + p) / 100)` whole faith, `p` for currency `faith`, `rate` = `FAITH_PER_PRODUCTION` for every item, Monumentality's Settlers and Builders included (ERA-550 names no rate of its own).
- **CITY-720** **Effects**: the price is paid (`addGold` or `addFaith`, CITY-740); the unit appears on its spawn tile through `createUnit` with CITY-630's spec (`UnitCreated`, cause `purchased`; starting movement per units-combat.md), the building completes through districts' `completeBuilding` (DIST-980 (5), DIST-490) or the repair through `completeRepair` (DIST-980 (6), DIST-670); the progress record and the first equal queue entry are removed; `ItemPurchased {city, item, currency, cost}` is emitted; a Settler applies CITY-050. No per-turn limit.

### 2.12 Gold economy

- **CITY-740** A major civilization's treasury (`Civ.gold`) starts at `STARTING_GOLD` and is never negative. Cities changes `Civ.gold` only through the engine helper `addGold` and `Civ.faith` (faith purchases) only through `addFaith` (architecture.md ARCH-450). Gold arrives from the round's income (CITY-750), deals (diplomacy.md, round step 3) and one-off grants.
- **CITY-750** **Income** is the civilization's gold total (CITY-550): tiles, City Centers, Palace, buildings, adjacency, specialists, trade routes, policies, beliefs, wonders, city-states and other gold effects.
- **CITY-760** **Expenses**, parts of the `goldBalance` `Breakdown`: `BD_GOLD_BUILDING_MAINT` (DIST `maintenance` of every building, pillaged or not, DIST-420); `BD_GOLD_DISTRICT_MAINT` (DIST `maintenance` of every complete district, pillaged or not; sites cost nothing, DIST-420); `BD_GOLD_UNIT_UPKEEP` (units-combat.md's upkeep `Breakdown`, UNIT-100, ruling A6); `BD_GOLD_CITY_UPKEEP` = `floor(N x (N - 1) x 10 / CITY_UPKEEP_DIVISOR)` tenths for `N` owned cities, captured included (ruling A7, table 3.12).
- **CITY-770** **Gold step** (round step 4, majors in CivId order): with `net = income - expenses`, the treasury changes through `addGold` by `max(net, -gold)`. If `gold + net` is negative, the **shortfall** is `-(gold + net)` and the treasury ends at 0; `RoundScratch.civYields.science` gets the part `BD_SCIENCE_DEFICIT` of `-shortfall x DEFICIT_SCIENCE_PER_GOLD` and a `clamp` to 0 (read by TECH-300), `deficitTurns` rises by 1 and `TreasuryShortfall {civ, shortfall}` is emitted; otherwise `deficitTurns` becomes 0.
- **CITY-780** While `deficitTurns >= DEFICIT_DISBAND_TURNS`, each gold step ends by removing the civilization's unit with the highest upkeep (ties: highest ID; `UnitRemoved`, cause `deficit`). Units without upkeep are never removed for debt.
- **CITY-790** City-states, Free Cities and barbarians pay no maintenance or upkeep, buy nothing and keep 0 gold unless city-states.md says otherwise.

### 2.13 Changing hands

- **CITY-810** **Transfers.** Every change of a city's owner goes through the engine helper `transferCity(city, to, how)` (ARCH-450), which sets `owner = to`, moves the city's territory, districts and wonders, and emits `CityTransferred {city, from, to, how, originalCapital}`; it writes no other `City` field. Cities reacts to every `CityTransferred` (order 110, after combat, districts and wonders, ARCH-440). The **transfer resets**, applied at the point CITY-820, CITY-880 or CITY-890 names: `acquired` becomes `{how, turn: current turn, from}`, and the record it replaces stays readable as `prev` until that reaction ends (CITY-830 reads it); `queue`, `repeat`, `progress`, `overflow`, `locked`, `specialistLocks`, `specialists` and `focus` take their table 3.1 values (`focus` `balanced`). Food and border stores stay unless CITY-820 says otherwise; the name stays. DIST handles districts, buildings, sites and wonders (uniques revert, REG section 5); loyalty.md, trade.md and religion.md apply their transfer rules in their own reactions, after this one. CITY-145 runs at the end of the command or round step. Table 3.14.
- **CITY-820** **Capture**: units-combat.md (City combat) decides that a unit captures a city, applies the combat changes (hit points, walls, units on the tile) and calls `transferCity(city, captor, how)` with `how` = `returned` when `city.founder` is the captor, else `captured` (UNIT-750). Cities' reaction to a `CityTransferred` whose `how` is `captured` or `returned` applies, in order: (1) `food` becomes 0 and population becomes `max(CAPTURE_POP_MIN, floor(population x CAPTURE_POP_KEEP_PERCENT / 100))` through CITY-385 (cause `capture`); (2) the CITY-810 transfer resets; (3) CITY-120 for `from`, CITY-130 for `to`; (4) CITY-850. Barbarians never capture (UNIT-740, UNIT-960); their sack is world.md's (WORLD-330) and involves no transfer.
- **CITY-830** **Raze** is barred if the city (1) is any major's original capital, alive or eliminated; (2) was founded by a city-state; (3) is a Holy City (religion.md); (4) holds a world wonder; (5) was the captor's or a current ally's when the captor's war with `from` began (`_check-completeness.md` G2): `prev.from` (CITY-810) is the captor or a civilization allied with the captor now (diplomacy.md `alliance`), and `prev.turn >= war.since` of the captor's war with `from` (DIP-300). Only the city's last transfer is checked. With no war record between the captor and `from` (a Free City `from`), (5) does not apply.
- **CITY-840** **Liberate** is allowed when the founder is neither the captor nor the civilization the city was taken from, and is either a living major not at war with the captor or a city-state (then conquered).
- **CITY-850** The options are `keep`, plus `raze` and `liberate` where allowed (table 3.15). If `keep` is the only option, the captor founded the city, or the captor is not a major, the city is kept with no dialog. Otherwise `captureChoice = {captor, from, options}` is set and `CaptureChoiceRequired {city, civ, options}` emitted; the hard `captureChoice` blocker holds until `ResolveCapture {city, choice}` picks an offered option. Meanwhile every other cities command on that city is refused (`ERR_CITY_CAPTURE_PENDING`). Before a capture, the selector `captureOptions(city, captor)` returns the options the capture would offer, reading the city's current `acquired` as `prev`.
- **CITY-860** **Keep**: `captureChoice` becomes null; occupation is loyalty.md's.
- **CITY-870** **Raze**, in order: (1) `CityRazed {city, civ, tile}`; (2) for every tile of the city's territory, in TileIndex order: cities calls tiles' exported `removeImprovement(state, ctx, tile)` (TILE-570), which sets `Tile.improvement` to null and `Tile.pillaged` to false, emits nothing and returns the fields it changed (`[]`, `['improvement']` or `['improvement', 'pillaged']`); cities then sets `Tile.owner` and `Tile.city` to null and emits one `TileChanged {tile, fields}` with `fields` = `['owner']` followed by the returned fields (`_check-completeness.md` G2: improvements in the razed territory are removed). Cities never writes `Tile.improvement` or `Tile.pillaged` itself (ARCH-450; tiles-improvements.md section 6 write ownership). (3) engine `removeCity` removes the city, its districts, buildings and sites (`CityRemoved`; DIST-730). Roads, features, resources and units stay.
- **CITY-880** **Liberate**: `captureChoice` becomes null; `transferCity(city, founder, 'liberated')`; cities' reaction applies the CITY-810 transfer resets (population and food kept) and CITY-130 for the founder; at the end of the command CITY-145 moves the liberator's units that may no longer stand anywhere in the liberated territory, City Center included (`UnitMoved`, cause `expelled`). city-states.md revives a city-state; loyalty.md, diplomacy.md and eras-ages.md apply their effects.
- **CITY-890** Revolts and Free City joins (loyalty.md) and cessions (diplomacy.md): cities' reaction applies the CITY-810 transfer resets, CITY-120 for `from` and CITY-130 for `to`, never population loss or a capture choice. CITY-120 and CITY-130 act only when their conditions hold (a capital lost; an original capital regained, which a cession can do only as a return to the founder under DIP-420). A civilization without cities is eliminated by victory-flow.md.
- **CITY-900** City hit points, walls, garrison, strike and healing are units-combat.md's; a new city has its maximum city hit points and `wallHp` 0.

### 2.14 City names

- **CITY-910** A major civilization's new city takes the next name of its list (civilizations.md) from index `Civ.cityNameIndex`, skipping names a living city uses; `cityNameIndex` then points past it. The first entry names the capital. After the list, it takes the first name, in ruleset civilization and list order, of all six lists that no living city uses; then the i18n key `CITY_NAME_GENERIC` ("Colony", duplicates allowed). A city-state's city has the city-state's name key.
- **CITY-920** `RenameCity {city, name}` sets `customName` (trimmed, 1 to `CITY_NAME_MAX` UTF-16 code units, architecture.md) and `nameKey` null; `CityRenamed {city}`. Duplicates are allowed. Names survive transfers.

## 3. Data tables

### 3.1 Initial values of a founded city

| `City` field (architecture.md 3.6) | Value |
|---|---|
| `owner`, `founder` | founding civilization |
| `population`; `food`; `overflow` | 1; 0; 0 |
| `border` | `{ store: 0, claimed: 0 }` |
| `worked`; `locked`; `specialistLocks`; `specialists`; `progress` | by the citizen manager; `[]`; `[]`; `{}`; `{}` |
| `focus`; `queue`; `repeat` | `balanced`; `[]` (`chooseProduction` blocker); false |
| `foundedTurn`; `acquired` | current turn; `{ how: 'founded', turn, from: null }` |
| `hp`; `wallHp`; `lastDamagedTurn`, `strikeTurn`, `rebelTurn`, `captureChoice` | units-combat.md maximum; 0; null |

### 3.2 `unit.settler`

| Field | Value |
|---|---|
| Class | `uclass.civilian` (stacking, capture, movement: units-combat.md) |
| Cost | `65 + 25 x settlersTrained` (65, 90, 115, 140, 165, ...) |
| Purchase | gold (CITY-700); faith only through `purchase.allow` |
| Requirements; on completion or purchase | population >= 2, not in Unrest; city population -1, `settlersTrained` +1 |
| Movement; sight; combat strength; upkeep | 2; 3; 0; 0 |

### 3.3 `dist.city_center` and `bld.palace`

| Field | `dist.city_center` | `bld.palace` |
|---|---|---|
| Created | with the city (CITY-030); never placed or built | in the first city (CITY-110); moves by CITY-120, CITY-130 |
| Cost; maintenance; specialist slots | none; 0; 0 | not buildable; 0; 0 |
| Yields and effects | the tile's yields by CITY-070 | scope `thisCity`: `yield.flat` production +2, gold +5, science +2, culture +1, faith +1; `housing.flat` +1; `amenity.flat` +1 |
| Holds | `bld.palace`, `bld.monument`, `bld.granary`, `bld.sewer`, walls (DIST, units-combat.md) | |
| Adjacency | gives adjacency to neighbouring districts as DIST specifies; yields none itself | |
| Pillage; removal | cannot be pillaged; removed only by a raze (CITY-870) | cannot be pillaged |

### 3.4 Food to grow (CITY-360)

| n | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Food | 12 | 19 | 27 | 35 | 44 | 53 | 62 | 72 | 81 | 91 | 101 | 112 | 122 | 133 | 144 |

| n | 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 | 29 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Food | 154 | 166 | 177 | 188 | 200 | 212 | 223 | 235 | 247 | 260 | 272 | 284 | 297 | 310 | 323 |

### 3.5 Housing multiplier (CITY-410)

| Population against housing `h` (`B` = `HOUSING_CAPPED_BAND`, 3) | `H` | Banner text |
|---|---|---|
| below `h` | 100% | "Housing ok" |
| `h` to `h + B` (`h + 3`) | 25% | "Growth slowed: housing" |
| `h + B + 1` (`h + 4`) or more | 0% | "Growth stopped: housing" |

### 3.6 Amenity levels (CITY-460 to CITY-480)

| Surplus | Level | Production, gold, science, culture, faith | Growth `A` | Other |
|---|---|---|---|---|
| +4 or more | Ecstatic | +20% | +20 | |
| +2 to +3 | Happy | +10% | +10 | |
| 0 to +1 | Content | 0 | 0 | |
| -1 to -2 | Displeased | -10% | -15 | |
| -3 to -4 | Unhappy | -20% | -30 | |
| -5 or less | Unrest | -30% | no growth | no Settlers; rebels (world.md) |

### 3.7 Housing sources (numbers owned by the named document)

| Source | Housing | Owner |
|---|---|---|
| Water: fresh / coastal / none | 5 / 3 / 2 | CITY-090 |
| `dist.aqueduct` | water becomes `max(water + 2, 6)` | DIST |
| `bld.palace` | +1 | CITY-100 |
| `bld.granary`, `bld.sewer` | +2 each | DIST |
| `bld.university`, `bld.madrasa`, `bld.barracks`, `bld.military_academy`, `bld.seaport` | +1 each | DIST |
| `bld.lighthouse` | +1, +1 more if the City Center is coastal | DIST |
| `imp.farm`, `imp.pasture`, `imp.camp`, `imp.plantation`, `imp.fishing_boats` (unpillaged, in territory) | +0.5 each | tiles-improvements.md |
| `won.hanging_gardens`; `won.angkor_wat` | +2 here and +1 in own cities within 6 tiles; +1 in every own city | DIST |
| `bel.river_goddess`; `bel.feed_the_world` | +2 (Holy Site on a river); Shrine +1, Temple +1 | religion.md |
| Policies; civilization abilities | as listed there | culture-policies.md; civilizations.md |

### 3.8 Amenity sources (numbers owned by the named document)

| Source | Amenities | Owner |
|---|---|---|
| `bld.palace` | +1 | CITY-100 |
| Each available luxury type | +1 in up to 4 cities (Aztecs 5) | CITY-450; civilizations.md |
| `dist.entertainment_complex`; `bld.arena` | +1; +2 | DIST |
| `bld.zoo`; `bld.stadium` | +1; +2, own cities within 6 tiles, no stacking | DIST |
| `won.colosseum`; `won.alhambra`; `won.estadio_do_maracana` | +2 within 6 tiles; +2 here; +2 in every own city | DIST |
| `bel.river_goddess`; `bld.stupa` | +2 (Holy Site on a river); +1 | religion.md |
| Policies, great people, city-states | as listed there | culture-policies.md, great-people.md, city-states.md |
| War weariness | minus CITY-500 | CITY-500 |

### 3.9 Specialist yields (CITY-310; quoted from DIST table 3.1 and table 3.3, which own the values)

| District (unique replacements) | Per specialist (DIST table 3.1) | Tier-3 bonus (DIST table 3.3) |
|---|---|---|
| `dist.campus` (`dist.seowon`) | +2 science | `bld.research_lab` +1 science |
| `dist.holy_site` | +2 faith | none |
| `dist.theater_square` (`dist.acropolis`) | +2 culture | `bld.broadcast_center` +1 culture |
| `dist.encampment` | +1 production, +2 gold | none |
| `dist.commercial_hub` | +4 gold | `bld.stock_exchange` +2 gold |
| `dist.harbor` (`dist.royal_navy_dockyard`) | +1 food, +2 gold | none |
| `dist.industrial_zone` | +2 production | none |

### 3.10 Citizen manager weights (per tenth of yield)

| Focus | Food (growing / capped / stopped) | Production | Gold | Science | Culture | Faith |
|---|---|---|---|---|---|---|
| `balanced` (default) | 6 / 3 / 1 | 6 | 3 | 4 | 4 | 3 |
| `food` | 12 / 12 / 12 | 4 | 2 | 2 | 2 | 2 |
| `production` | 4 / 2 / 1 | 12 | 2 | 2 | 2 | 2 |
| `gold` | 4 / 2 / 1 | 4 | 12 | 2 | 2 | 2 |
| `science` | 4 / 2 / 1 | 4 | 2 | 12 | 2 | 2 |
| `culture` | 4 / 2 / 1 | 4 | 2 | 2 | 12 | 2 |
| `faith` | 4 / 2 / 1 | 4 | 2 | 2 | 2 | 12 |

Balanced scores while growing: 3-food tile 180; 1-food 3-production tile 240; Coast (1 food, 1 gold) 90; Campus specialist 80; Commercial Hub specialist 120; unemployed 60.

### 3.11 Border costs and tile prices

Culture claim cost by `t`: 8, 12, 16, ... 52 for `t` = 0 to 11 (12 tiles, 360 culture); 56 to 124 for `t` = 12 to 29 (18 tiles, 1,620); ring 4 double.

Tile price in gold (CITY-190) by distance `d` and `t`:

| eraIndex | d2 t0 | d2 t6 | d2 t12 | d3 t0 | d3 t6 | d3 t12 | d4 t0 | d4 t6 | d4 t12 |
|---|---|---|---|---|---|---|---|---|---|
| 0 | 20 | 50 | 80 | 40 | 70 | 100 | 60 | 90 | 120 |
| 1 | 20 | 55 | 90 | 45 | 75 | 110 | 65 | 100 | 130 |
| 2 | 25 | 60 | 95 | 50 | 85 | 120 | 70 | 110 | 145 |
| 3 | 25 | 65 | 105 | 50 | 90 | 130 | 80 | 115 | 155 |
| 4 | 30 | 70 | 110 | 55 | 100 | 140 | 85 | 125 | 170 |
| 5 | 30 | 75 | 120 | 60 | 105 | 150 | 90 | 135 | 180 |

### 3.12 City upkeep (CITY-760)

| Cities | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Gold per turn | 0 | 1 | 3 | 6 | 10 | 15 | 21 | 28 | 36 | 45 | 55 | 66 |

### 3.13 War weariness per combat (CITY-490)

| Case (base + death) | Ancient 100% | Classical 140% | Medieval 175% | Renaissance 210% | Industrial 250% | Modern 250% |
|---|---|---|---|---|---|---|
| Home, survives (2) | 2 | 3 | 4 | 4 | 5 | 5 |
| Abroad or attacking a city, survives (4) | 4 | 6 | 7 | 8 | 10 | 10 |
| Home, killed (8) | 8 | 11 | 14 | 17 | 20 | 20 |
| Abroad, killed (10) | 10 | 14 | 18 | 21 | 25 | 25 |

### 3.14 Transfer effects by `how` (CITY-810 to CITY-890)

| `how` | Cause | Population | Food store | Capture choice | Palace |
|---|---|---|---|---|---|
| `captured` | capture by a non-founder (CITY-820) | x75% floor, min 1 | 0 | CITY-850 | CITY-120 (`from`) |
| `returned` | capture by the founder (CITY-820) | x75% floor, min 1 | 0 | none (automatic Keep) | CITY-120 (`from`), CITY-130 (`to`) |
| `liberated` | CITY-880 | unchanged | kept | none | CITY-130 (founder) |
| `revolted`, `joined` | loyalty.md (CITY-890) | unchanged | kept | none | CITY-120, CITY-130 |
| `ceded` | diplomacy.md (CITY-890) | unchanged | kept | none | CITY-120, CITY-130, when they apply (DIP-420 allows a capital or original capital only as a return to its founder) |

Every row applies the CITY-810 transfer resets and sets `acquired`; CITY-120 and CITY-130 act only when their conditions hold.

### 3.15 Capture options (CITY-830 to CITY-850)

| City | Raze | Liberate |
|---|---|---|
| Original capital of any major; Holy City; holds a world wonder; the captor's or a current ally's when this war began (CITY-830 (5)) | no | if CITY-840 holds |
| Founded by a city-state | no | only if taken from a third party |
| Founded by the captor | automatic Keep (`returned`) | no |
| Founder is an eliminated major | unless barred above | no |
| Any other | yes | if CITY-840 holds |

Keep is always offered.

### 3.16 Item classes for `production.pct` and `cost.pct`

This table is the complete class list; the `production.pct` and `cost.pct` schemas are generated from it.

| Class | Items | Modifiers that may name it |
|---|---|---|
| `unitLand` | units of `uclass.melee`, `uclass.anti_cavalry`, `uclass.ranged`, `uclass.siege`, `uclass.light_cavalry`, `uclass.heavy_cavalry`, `uclass.recon` | `production.pct`; `cost.pct` production, gold, faith |
| `unitNaval` | units of `uclass.naval_melee`, `uclass.naval_ranged` | same |
| `unitCivilian`; `unitReligious` | `unit.settler`, `unit.builder`, `unit.trader`; `unit.missionary` | same |
| `building` | building queue items | same |
| `district`, `project` | queue items of that kind | `production.pct`; `cost.pct` production (never bought, CITY-690) |
| `repair` | repair queue items (DIST-670) | `production.pct`; `cost.pct` production, gold |
| `wonder` | wonder queue items | `production.pct` only (DIST-830: no `cost.pct` applies to wonders) |
| `tile` | tile purchase (CITY-190) | `cost.pct` gold only |
| `unitUpkeep` | unit upkeep (UNIT-100) | `cost.pct` gold only |
| `upgrade` | unit upgrades (UNIT-900, `pol.honor_professional_army`) | `cost.pct` gold only |
| `inquisition` | the Inquisition action (REL-700) | `cost.pct` faith only |
| `patronage` | great-person patronage (GP-420) | `cost.pct` gold, faith |

Effects narrow a class with the optional `item` and `district` filter parameters of `production.pct` and `cost.pct` (culture-policies.md table 3.6, "Item and district filters"); every `production.pct` and `cost.pct` sum in this document (CITY-190, CITY-600, CITY-610, CITY-700, CITY-710) counts only effects whose class, currency and filters match the item. Other narrowing (for example by era) uses conditions (architecture.md 3.8).

### 3.17 Owned commands, events, steps and state

| Kind | Items |
|---|---|
| Commands | `FoundCity`, `SetQueue`, `PurchaseItem`, `PurchaseTile`, `LockTile`, `SetSpecialists`, `SetCityFocus`, `SwapTile`, `RenameCity`, `ResolveCapture` |
| Events | `CityFounded`, `CityGrew`, `CityStarved`, `QueueEmpty`, `ItemProduced`, `ItemPurchased`, `TileClaimed`, `TileSwapped`, `CityRenamed`, `CaptureChoiceRequired`, `CityRazed`, `CapitalMoved`, `ProjectStarted`, `ProjectCompleted` (on completion of any project), `TreasuryShortfall`, `PopulationChanged` (every population change, CITY-385). Cities also emits the engine-owned `TileChanged` at founding (CITY-030 (4)) and raze (CITY-870 (2)) |
| Exports (architecture.md Table 3.1b) | `setPopulation(state, ctx, city, to, cause)` (CITY-385), `createCityStateCity(state, ctx, civ, tile, extraTiles): CityId` (CITY-035) |
| Round steps; blockers | 2 `yields`, 4 `gold`, 5 `growth`, 6 `production`, 9 `borders`, 19 `warWeariness`; `captureChoice` (hard), `chooseProduction` (soft) |
| State | `City` (not its combat fields), `Tile.owner`, `Tile.city`, `Civ.gold` through the engine helper `addGold` (ARCH-450), `capital`, `originalCapital`, `deficitTurns`, `warWeariness`, `settlersTrained`, `cityNameIndex`; `buildersTrained` +1 when a Builder completes or is bought (cost: tiles-improvements.md); stats counter `cities.ww_combat_turn` |
| Refusals | `ERR_CITY_FOUND_UNIT` (parameter `reason`: `noMoves` or `embarked`, CITY-010), `ERR_CITY_FOUND_TERRAIN`, `_FOREIGN`, `_OBJECT`, `_TOO_CLOSE`; `ERR_CITY_TILE_NOT_LOCKED` (CITY-270); `ERR_CITY_CAPTURE_PENDING`, `ERR_CITY_CAPTURE_OPTION`, `ERR_CITY_QUEUE_INVALID`, `ERR_CITY_NOT_BUILDABLE`, `ERR_CITY_NOT_PURCHASABLE`, `ERR_CITY_NOT_ENOUGH_GOLD`, `ERR_CITY_NOT_ENOUGH_FAITH`, `ERR_CITY_TILE_NOT_PURCHASABLE`, `ERR_CITY_TILE_NOT_WORKABLE`, `ERR_CITY_NO_FREE_CITIZEN`, `ERR_CITY_SPECIALIST_INVALID`, `ERR_CITY_FOCUS_UNCHANGED`, `ERR_CITY_SWAP_INVALID`, `ERR_CITY_NAME_INVALID`. `SetQueue` and `PurchaseItem` also return the owning documents' reasons where their condition fails (UNIT-060 `canTrain`; UNIT-080 `ERR_UNITS_NO_SPACE`; TRADE-110 `ERR_TRADE_TRADER_LIMIT {owned, max}` (CITY-590); DIST, REL, VIC reasons) |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `CITY_MIN_DISTANCE` | 4 | tiles between City Centers | fixed | ruling A9 |
| `WORK_RADIUS` | 3 | tiles | fixed | ruling A9 |
| `CLAIM_RADIUS` | 4 | tiles | fixed | ruling A9 |
| `CITY_CENTER_MIN_FOOD` | 2 | food | fixed | Civ V and VI (`economy.md` 1.3) |
| `CITY_CENTER_MIN_PRODUCTION` | 1 | production | fixed | Civ V and VI |
| `CITY_CENTER_GOLD` | 1 | gold | 0 to 2 | `economy.md` 3.2; `pacesim.py` |
| `HOUSING_FRESH_WATER` | 5 | housing | 4 to 6 | Civ VI; `districts.md` 3.6 |
| `HOUSING_COASTAL` | 3 | housing | 2 to 4 | Civ VI |
| `HOUSING_NO_WATER` | 2 | housing | 2 to 3 | Civ VI |
| `HOUSING_CAPPED_BAND` | 3 | population above housing at 25% growth; growth stops at housing + band + 1 | 2 to 4 | ruling B1 |
| `FOOD_PER_CITIZEN` | 2 | food | fixed | Civ V and VI |
| `SCIENCE_PER_CITIZEN` | 0.5 | science | 0.3 to 0.7 | Civ VI; `_check-economy-pacing.md` |
| `UNEMPLOYED_PRODUCTION` | 1 | production | 0 to 1 | `economy.md` 3.3; `pacesim.py` |
| `GROWTH_BASE` | 15 | food | fixed | Civ VI `CITY_GROWTH_THRESHOLD` |
| `GROWTH_PER_POP` | 8 | food per citizen | fixed | Civ VI `CITY_GROWTH_MULTIPLIER` |
| `GROWTH_SCALE_PERCENT` | 80 | % of Civ VI | 67 to 100 | `_check-economy-pacing.md` |
| `GROWTH_CLAIM_TILES` | 1 | tiles per citizen gained | 0 to 1 | ruling A9 |
| `CULTURE_TILE_BASE` | 8 | culture | 6 to 12 | ruling A9 |
| `CULTURE_TILE_STEP` | 4 | culture per culture claim | 3 to 6 | ruling A9 |
| `RING4_COST_PERCENT` | 200 | % | 150 to 300 | ruling A9 |
| `WONDER_CLAIM_TILES` | 2 | tiles | 0 to 3 | Civ VI (`_check-completeness.md` G6) |
| `TILE_BUY_DISTANCE_STEP` | 20 | gold per ring beyond 1 | 15 to 30 | ruling A9 |
| `TILE_BUY_PER_CLAIM` | 5 | gold per culture claim | 3 to 8 | ruling A9 |
| `TILE_BUY_ERA_PERCENT` | 10 | % per era | 5 to 15 | ruling A9 |
| `SPECIALIST_SLOTS_MAX` | 3 | per district | fixed | Civ VI (`districts.md` 1.1) |
| `CITIZEN_WEIGHTS` | table 3.10 | weight per tenth | each 1 to 16 | `economy.md` 3.8, doubled |
| `AMENITY_FREE` | 1 | amenities | 0 to 1 | Civ VI vanilla (`districts.md` 3.7) |
| `AMENITY_LEVELS` | table 3.6 | thresholds, yield %, growth % | thresholds ±1; % ±10 | `districts.md` 3.7 |
| `LUXURY_AMENITY` | 1 | amenities per city | fixed | Civ VI (owned here; tiles-improvements.md TILE-460 reads it) |
| `LUXURY_CITIES` | 4 | cities per type | 3 to 5 | Civ VI; `districts.md` 3.7 (owned here; TILE-460 reads it) |
| `WAR_WEARINESS_HOME` / `_ABROAD` / `_DEATH` | 2 / 4 / 6 | points | 1-3 / 2-6 / 4-8 | `districts.md` 3.7 (Civ VI / 8) |
| `WAR_WEARINESS_ERA_PERCENT` | 100, 140, 175, 210, 250, 250 | % by eraIndex | each 75 to 300 | `districts.md` 3.7 |
| `WAR_WEARINESS_PER_AMENITY` | 50 | points | 40 to 80 | `districts.md` 3.7 |
| `WAR_WEARINESS_CAPTURED_CAP_MULT` | 2 | x need | 1 to 4 | `districts.md` 3.7 |
| `WAR_WEARINESS_DECAY_WAR` / `_PEACE` | 6 / 25 | points per turn | 4-10 / 15-40 | `districts.md` 3.7 |
| `WAR_WEARINESS_PEACE_DROP` | 250 | points | 150 to 400 | `districts.md` 3.7 |
| `SETTLER_BASE_COST` / `_COST_STEP` | 65 / 25 | production | 55-80 / 15-30 | ruling A4 |
| `SETTLER_MIN_POP` / `_POP_COST` | 2 / 1 | population | fixed | ruling A4 |
| `GOLD_PER_PRODUCTION` | 4 | gold | 3 to 5 | ruling A5 |
| `FAITH_PER_PRODUCTION` | 2 | faith | 2 to 3 | `religion.md` 3.2 |
| `CITY_UPKEEP_DIVISOR` | 2 | divisor of `N(N-1)`, result floored in tenths | 2 to 4 | ruling A7 |
| `STARTING_GOLD` | 30 | gold | 0 to 50 | `pacesim.py` |
| `DEFICIT_SCIENCE_PER_GOLD` | 1 | science per gold | 1 to 2 | Civ V (`economy.md` 3.7) |
| `DEFICIT_DISBAND_TURNS` | 3 | turns | 2 to 5 | `economy.md` 3.7 |
| `CAPTURE_POP_KEEP_PERCENT` | 75 | % | 50 to 100 | Civ VI (`combat.md` 3.7) |
| `CAPTURE_POP_MIN` | 1 | population | fixed | `combat.md` 3.7 |

Read from other documents: `MAX_QUEUE_ITEMS`, `CITY_NAME_MAX` (architecture.md); `UNIT_UPKEEP_SCALE`, city hit points, unit placement (units-combat.md); maintenance, specialist slots, specialist yields (DIST tables 3.1 and 3.3), Aqueduct formula (DIST); improvement housing (tiles-improvements.md); loyalty growth multipliers (loyalty.md).

## 5. Edge cases

- **Founding on a luxury:** it adds its base yield and counts as available at once (CITY-070, CITY-080).
- **Ring 1 partly foreign:** those tiles stay foreign; if their city is razed they become claimable.
- **No candidate tile:** the border store stops at the CITY-170 cap; growth claims do nothing.
- **Enemy unit on a worked tile:** unworkable and unlocked; reassigned in the settle pass at the end of the command or round step that put the unit there (CITY-240).
- **Food floor impossible** (siege, poor land): the citizen manager keeps the best food reached; CITY-380 applies.
- **Settler completes after the city fell to population 1:** blocked; progress fills to cost, the rest to overflow (CITY-640); completes once population is 2.
- **Empty queue for several turns:** overflow grows to at most one turn's production unless already higher.
- **Buying the item in production:** priced with its progress; its queue entry goes; overflow is untouched.
- **Zero treasury and no unit with upkeep:** science absorbs the shortfall; nothing is disbanded.
- **Capital captured as the last city:** no Palace move; elimination (victory-flow.md).
- **Non-original capital captured, then razed:** allowed unless barred; the Palace moved at the capture.
- **Original capital recaptured:** the Palace leaves the interim capital, whose yields drop at the next step 2.
- **Liberating a civilization's original capital to it:** its Palace returns there.
- **City-state's city taken from the city-state:** raze barred, liberation not offered, so automatic Keep.
- **Free City captured by its founder:** automatic Keep with `how` = `returned`.
- **One city and heavy war weariness:** it takes amenities up to its need; the rest is not applied.
- **Harvest in a city whose growth stopped:** the food is stored, but CITY-370 caps it one tenth below the threshold; no citizen is added until the growth state changes.
- **Population grant in Unrest or at housing + 4 or more:** the citizens are added anyway (CITY-375); normal growth stays `stopped` (CITY-370).
- **City taken twice in one war:** CITY-830 (5) checks only the last transfer, so a city that was the captor's at the war's start, lost to one enemy and then taken by a second one, may be razed when the captor retakes it from the second.
- **District project alone in the queue:** it restarts at 0 and stays `queue[0]` even with `repeat` false; no `QueueEmpty` and no new `ProjectStarted` (CITY-630, CITY-660).
- **Library queued after its Campus site:** it may be queued (DIST-480) but not bought until the Campus is complete and active (CITY-690).
- **Chop while a project is in production:** the production enters the project's progress at once (CITY-680); the project still completes only in the production step.
- **Warrior queued when Iron Working and Apprenticeship arrive together:** the Swordsman is obsolete too, so the Warrior is replaced by the Man-at-Arms, the last type `canTrain` accepts (UNIT-070), with its progress moved under CITY-670's cap; it is not replaced by the Swordsman and then removed.
- **Building whose district holds an enemy unit:** blocked; it keeps receiving production up to its cost (CITY-620, CITY-670 (e)).
- **Building granted while half built:** a great person, policy or civilization ability grants a building the city has stored progress on (DIST-495). The whole stored progress goes to `overflow`, uncapped, when the grant is applied, whether or not the building is queued (CITY-670's granted-building refund, CITY-640; ruling F8); a queued item for it leaves the queue at the start of the city's next production step with nothing left to delete (CITY-670). Nothing is lost.
- **Victory project moved to another city:** queuing a space component or `proj.utopia` in a second city deletes the first city's stored progress on it (VIC-515, CITY-580; ruling F7); re-queuing it in the first city while no other city has queued it resumes that progress (CITY-680). Every other project keeps CITY-680's rule.

## 6. Interactions

- **architecture.md:** fields (3.6), commands (3.9), events (3.10, including `PopulationChanged`, CITY-385), round steps and blockers (3.11, 3.11b), engine helpers `transferCity`, `removeCity`, `createUnit`, `removeUnit`, `addGold`, `addFaith`, `addStat` (ARCH-450), the settle pass with cities' settle hook and `ctx.requestRelocation` (ARCH-445; CITY-145, CITY-240), `Breakdown` (ARCH-250), effect order (ARCH-470; CITY-340 is a stated exception), `POW15_X1000` (ARCH-590), integer helpers (ARCH-220). Table 3.1b lists cities' exports `setPopulation` (CITY-385) and `createCityStateCity` (CITY-035) (ruling E21); the `setPopulation` debug op calls the former with cause `debug`. architecture.md already carries `City.specialistLocks` (3.6), `SetSpecialists` with `count = -1` (3.9), the effect kinds `specialist.yield`, `luxury.reach` and `border.pct` (3.8) and the `goldPurchase` flag on unit and building definitions (3.7); this document requests no further contract addition (ruling E22).
- **technology.md:** science feeds TECH-300 after CITY-770; unlocks (TECH-500); the Sailing eureka uses CITY-090's coastal test; predicates after `CityTransferred` (TECH-430).
- **districts-buildings-wonders.md:** the exports cities calls (DIST-980: `createCityCenter` at founding, CITY-030 (3) and CITY-035; `placeDistrictSite`, `setSiteProgress`, `completeDistrict`, `completeBuilding`, `completeRepair`; DIST-990: `placeWonderSite`, `setWonderProgress`, `completeWonder`, including the `wonderProduction` grant completed at once, CITY-680, DIST-780; cities applies their queue and overflow consequences: the wonder's items removed for a moved site, CITY-580 and DIST-770, and every returned loss, CITY-630 and DIST-800), costs (a district's locked, a wonder's fixed, CITY-600), `maintenance` of every complete district and building, pillaged or not (DIST-420, CITY-760), `specialistSlots` and active buildings (DIST-410, DIST-470, CITY-300), active districts (DIST-030), effects, placement, district population limit, Aqueduct housing while active (DIST-430), district project yield parts in step 2 (DIST-600, CITY-540) and restart (DIST-610, CITY-660), blocked items (DIST-310, CITY-670), building grants (DIST-495: cities' reaction to a grant's `BuildingCompleted` refunds the stored progress on that building to overflow, uncapped, and CITY-670 removes its queue item at the next production step; CITY-640; ruling F8), buying buildings and repairs (DIST-500, DIST-670, CITY-690), sites and locked costs, wonder races and the uncapped refund (DIST-800, CITY-640), transfer of districts and wonders, razed district tiles (DIST-730), 6-tile effects; `WonderCompleted` triggers CITY-200; the Venetian Arsenal's second copy uses UNIT-080's placement tile (CITY-650).
- **tiles-improvements.md:** tile yields, improvement housing, lump yields (CITY-390, CITY-680; TILE-730 applies them under CITY-680, projects included; chop amounts table 3.7, DIST-900), Builder cost, Builder charges from `initialCharges` (TILE-610, CITY-630), available luxury copies from `availableCopies` (TILE-450, CITY-450), luxury amenity constants (TILE-460 reads `LUXURY_AMENITY` and `LUXURY_CITIES` from this document), founding through tiles' exports `clearTileForSite` with `keepResource` true and `addRoad` with `by: 'city'`, the City Center road being one of TILE-810's sources (CITY-030 (4); TILE-780, TILE-810, TILE-820; ruling E21), improvements removed on raze through tiles' exported `removeImprovement` (TILE-570, CITY-870 step 2: `tiles` alone writes `Tile.improvement` and `Tile.pillaged`; cities lists the returned fields in its own `TileChanged`).
- **units-combat.md:** capture trigger, city combat and the `how` passed to `transferCity` (UNIT-750, CITY-820, CITY-900), `canTrain` for ships (UNIT-060, CITY-590), unit placement (UNIT-080, the only spawn-tile definition, CITY-650), unit upkeep and class `unitUpkeep` (UNIT-100, CITY-760), upgrades and class `upgrade` (UNIT-900), obsolescence and slots (UNIT-060, UNIT-070, CITY-670), `relocateIllegalUnits` (UNIT-200), which the settle pass calls on cities' `ctx.requestRelocation` (ARCH-445; CITY-145, CITY-880), movement of bought units, Settler capture.
- **loyalty.md:** yield penalty provider, growth multiplier `L` as the lowest `loyalty.growthPct` effect (LOY-330; CITY-260, CITY-350), loyalty per `how` (including `returned`), occupation reads `acquired` (LOY-220), revolts and joins (CITY-890), amenity levels as a loyalty input, `foundingLoyalty` combined with `foundingPreview` by its callers (LOY-810, CITY-060).
- **religion.md:** faith purchases and Missionary price (CITY-710), worship buildings blocked or removed (REL-450, CITY-670), class `inquisition` (REL-700), Holy Cities (CITY-830), pressure on `CityFounded`, `CityGrew` and population grants (CITY-375), followers recomputed on `PopulationChanged` (REL-550, CITY-385), belief housing and amenities.
- **trade.md:** route yields (CITY-540), routes ended on transfer or raze, Trader capacity: buildable only below it, `ERR_TRADE_TRADER_LIMIT` from `SetQueue` and `PurchaseItem`, blocked at it (TRADE-110, CITY-590, CITY-670), a Trader's `homeCity` (TRADE-120, CITY-630). The City Center road is tiles-improvements.md's (TILE-810).
- **city-states.md:** city-state cities created through `createCityStateCity` (CS-080 item 1, CITY-035), Content cities without upkeep, unit cap blocking (CS-130, CITY-670), Jerusalem, Zanzibar luxuries, revival (CITY-880).
- **diplomacy.md:** traded luxuries, deal gold (step 3), cessions and returns (DIP-420, CITY-890), alliances and `war.since` (DIP-300, CITY-830), war state (CITY-490), `PeaceMade` (CITY-510), grievances.
- **world.md:** sack instead of capture, its population loss through `setPopulation` with cause `sack` (WORLD-330; CITY-385, CITY-820), Unrest rebels (CITY-480), unentered village tiles bar founding (CITY-020 (c), WORLD-560), no reward is a tile (WORLD-560, CITY-200), village population (CITY-375), camps (CITY-160).
- **eras-ages.md:** the civilization's era (CITY-190, CITY-490), Monumentality (ERA-550: Settler and Builder only, faith at `FAITH_PER_PRODUCTION`, its `cost.pct` discount in `p`, prices in whole units by CITY-700 and CITY-710), moments for founding, city size (`CityGrew`) and liberation.
- **culture-policies.md:** policy cost uses the city count (ruling A12); policy effects; the effect kinds `yield.perPopulation` and `yield.perWonder` (CITY-540) and `yield.fromYield` with the faith total completed before the culture total (CITY-550, POL-530), defined in its table 3.6; the optional `item` and `district` filters of `production.pct` and `cost.pct` (its table 3.6, "Item and district filters"; CITY-600, CITY-610, the note under table 3.16); Utopia blocked while its Theater Square is not active (POL-720); one Utopia progress record per civilization, deleted from other cities in `SetQueue` (POL-710, VIC-515, CITY-580; ruling F7). **great-people.md:** points, patronage and class `patronage` (GP-420), grants, among them `tiles` (GP-790, CITY-200), `wonderProduction` (GP-760, CITY-680) and `building`, whose stored progress CITY-670 refunds (GP-740, DIST-495). **civilizations.md:** name lists, Aztec reach, Rome's free buildings, `movesBonus` (CIV-530, CITY-630). **victory-flow.md:** elimination, domination by original capitals, difficulty effects, space components (VIC-510, VIC-520), "done" as table 3.7b row 6 (CITY-670, VIC-505, VIC-515), one stored progress record per victory project, each component and `proj.utopia` (ruling F7), applied in `SetQueue` as an exception to CITY-680 (VIC-515, CITY-580). **map.md:** city-state placement, city sight. **ai.md:** section 8. **ui-ux.md:** section 7's displays; it reads `tilePrice` and `purchasePrice` as `T10` (UI-030, CITY-570) and production and border timers per UI-070 and UI-460.
- **Name of the citizen assigner (ruling E19):** the automatic assigner of CITY-240 to CITY-280 is the **citizen manager**, its weights constant `CITIZEN_WEIGHTS` (table 3.10). ai.md, ui-ux.md (including the section 1 table's micromanagement row, whose focus entry reads "citizen manager focus (UI-420)"), districts-buildings-wonders.md DIST-410 (assignment owner), city-states.md CS-100 (focus `balanced`) and architecture.md (ARCH-290, ARCH-445 settle step 2, the `LockTile` and `SetCityFocus` command rows, test T17) use the name "citizen manager" for it. The Civ VI name for appointed city leaders denotes only that cut system (section 10; decisions.md defaults).

## 7. Player-facing information

Screens are specified in ui-ux.md; each number below is a `Breakdown`.

- **Banner:** name, population, growth turns `ceil((10 x foodToGrow - food) / g)` in tenths ("Stagnant" at `g = 0` or while the growth state is `stopped`; "Starving: N turns", `N = floor(food / -S) + 1`, at `S < 0`), production item and turns per ui-ux.md UI-460 (`turnsToComplete`): `max(1, ceil((cost - progress - overflow) / P))`, so production turns never read 0 or "now", and "-" with its reason in the tooltip when `P <= 0` (ui-ux.md UI-070), housing "pop / housing" coloured by table 3.5, amenity level icon, UNIT and LOY fields.
- **Yield tooltips:** CITY-540 parts in order; percentages as "Amenities: Happy +10% (+1.2)".
- **Growth tooltip:** `BD_GROWTH_SURPLUS`, `BD_GROWTH_MODIFIERS`, `BD_GROWTH_HOUSING` (reduction by `H`), `BD_GROWTH_LOYALTY`; food with `BD_CITY_EATEN`.
- **Housing tooltip:** `BD_HOUSING_WATER`, each table 3.7 source, `BD_HOUSING_IMPROVEMENTS` (count x 0.5), the floor, the table 3.5 text; the Aqueduct shows "water housing 3 -> 6".
- **Amenities tooltip:** `BD_AMENITY_NEED`, sources, the luxuries reaching this city, `BD_AMENITY_WAR_WEARINESS`, surplus, level and effects; an empire panel lists each luxury type and its cities.
- **Citizens panel:** worked tiles with yields and lock toggles, district slots with +/- and lock, focus selector, unemployed count.
- **Territory:** next claim tile with "Next tile in N turns" (`N = max(1, ceil((cost - store) / borderCulture))`, because a store that already covers the cost, for example a capped store when a new candidate appears, claims in the next `borders` step (CITY-170); N shows "-" with its reason in the tooltip when `borderCulture <= 0` (ui-ux.md UI-070); no claim shown when there is no candidate); purchase mode with the price on each purchasable tile; ring-4 tiles marked "claim only".
- **Production panel:** queue with turns, repeat toggle, overflow, blocked items with reasons, purchase buttons with gold and faith prices or refusal reasons.
- **Top bar gold:** treasury and net; income by source and the four expense parts; "Treasury empty next turn: science -x" when the projected treasury is negative; "A unit will be disbanded in N turns" once `deficitTurns >= 1`.
- **Settler lens:** `foundingPreview` validity (too-close tiles shaded), centre yields, territory, water housing, and the loyalty forecast from loyalty.md's `foundingLoyalty` (LOY-810), read by the lens alongside `foundingPreview`.
- **Capture dialog:** per option, population after capture, loyalty per turn, upkeep change, amenity effect, grievance; Keep focused; barred options disabled with their CITY-830 or CITY-840 reason.
- **Notifications and advisor warnings** (`_check-completeness.md` G8): grew (grouped), starved, starves next turn, growth stopped by housing, amenities -1 or worse, Unrest, item produced, queue empty, tile claimed, capital moved, shortfall, unit disbanded for debt, capture choice.

## 8. AI hooks

Logic is in ai.md, reading the CITY-570 selectors.

- **Settling:** site score with `foundingPreview` and loyalty.md's `foundingLoyalty` (LOY-810); Settler gating.
- **Production:** queue choice, `repeat`, reaction to blocked items.
- **Purchases:** gold and faith rush-buys with a reserve.
- **Tiles:** buy planned district sites when gold covers the price plus 10 turns of upkeep (G6), and wonder and luxury tiles.
- **Citizens:** focus per city; specialist locks for science or culture focus.
- **Housing and amenities:** respond to `capped`/`stopped` growth and amenity deficits (rulings section C).
- **Gold:** keep projected net gold non-negative before CITY-780 acts.
- **Capture:** G2's order as ai.md AI-690 applies it (liberate to a major it is Friendly or better toward, or to a city-state S with `heldEnvoysBeforeConquest(S, civ) >= 1`, city-states.md CS-900, because the live envoy counts are 0 after a conquest; raze cities of population 2 or less after the loss within 3 tiles of one of its cities, or cities that would lose 5 or more loyalty per turn with a garrison; else keep), via `ResolveCapture` before `EndTurn`.

## 9. Test scenarios

Whole units unless stated.

1. **Minimum distance.** Given a city at axial (0, 0), when another civilization's Settler founds at (3, 0), then `ERR_CITY_FOUND_TOO_CLOSE`; at (4, 0) or (2, 2) it succeeds.

   ```text
   q:   0    1    2    3    4
       [C]   .    .   [x]  [ok]      r = 0
   (2, 2): (|2| + |2 + 2| + |2|) / 2 = 4 -> valid
   ```
2. **Founding.** Given a civilization without cities and a Settler on plains hills with woods and no road (plains 1 food 1 production, hills +1 production), two ring-1 tiles owned by a city-state, when it founds, then `clearTileForSite` returns `['feature']` and the woods are gone (TILE-780), the tile has a road (TILE-820), the City Center yields 2 food, 2 production, 1 gold before the Palace, the city owns the centre and 4 ring-1 tiles, has the Palace and is capital and original capital, and the events are `UnitRemoved` (consumed), `TileChanged {fields: ['feature']}`, `RoadBuilt {by: 'city'}`, `TileChanged {fields: ['road']}`, `CityFounded`, 5 `TileClaimed` (founding).
3. **Food to grow.** For n = 1 to 10, CITY-360 gives 12, 19, 27, 35, 44, 53, 62, 72, 81, 91.
4. **Housing.** Given population 7, housing 7, surplus +6, Content, Loyal, 51.5 food, when growth runs, then `g` = 1.5 (6 x 25%), food 53.0, and the banner shows 6 turns (`ceil((62 - 53) / 1.5)`).
5. **Starvation.** Given population 3, 2.0 food, best surplus -3, when growth runs, then population 2, food 0, `PopulationChanged {from: 3, to: 2, cause: 'starvation'}` followed by `CityStarved {population: 2}` (CITY-385); at population 1, food 0 and no event.
6. **Food floor.** Given a balanced, growing, building-less city of population 3, City Center 2 food 1 production 1 gold, tiles 10 (0 food 4 production), 11 (0/4), 12 (0/3), 13 (3 food), 14 (2 food 1 gold), when the citizen manager runs, then greedy picks 10, 11, 12 (food -4); the floor swaps 12 for 13 (-1), then 10 for 14 (+1): `worked = [11, 13, 14]`.
7. **Locks.** Given test 6's city, when `LockTile {tile: 12, lock: true}`, then greedy adds 10 and 11 (food -4), the floor swaps 10 for 13 and 11 for 14, `worked = [12, 13, 14]` (food +1). Locking 10 and then 11 succeeds (three locks; food -4, locks override the floor); a lock on 13 is then refused (`ERR_CITY_NO_FREE_CITIZEN`).
8. **Claim order.** Given ring 1 owned, ring-2 grassland tile 97, ring-2 tile 120 with `res.wheat`, ring-3 tile with `res.silk`, when a tile is claimed, then 120; once all 12 ring-2 tiles are owned, claims go to ring 3.
9. **Culture claim.** Given `t` = 3, store 18.0, border culture 3.0, when borders runs, then a tile is claimed for 20, store 1.0, `t` = 4, next cost 24; a ring-4 tile at `t` = 30 costs 256.
10. **Tile price.** Classical, `t` = 6, distance 3: `x` = 70 x 110 = 7,700, price `5 x floor(7,950 / 500)` = 75; Ancient, `t` = 0: 60 at distance 4, 20 at distance 2; Renaissance, `t` = 10, distance 2: 90. Classical, `t` = 1, distance 2: `x` = 25 x 110 = 2,750 (27.5 gold), price `5 x floor(3,000 / 500)` = 30 (the half rounds up; no earlier floor). `tilePrice` returns these prices in tenths (the first is a `Breakdown` totalling 750, CITY-570), and buying the 75-gold tile from a treasury of 1,000 tenths leaves 250. `t` is unchanged after buying.
11. **Overflow.** Given production toward the item 12, a Warrior (30) with 25 progress and a Settler next, when production runs, then the Warrior completes, overflow is 7 (cap `max(30, 12)`), and the next step adds 19 to the Settler. Given a Warrior with 10 progress, when a 45-production chop (Medieval, tiles-improvements.md table 3.7) enters its progress at once (CITY-680, progress 55) and production runs, then it completes with excess 37 (`10 + 45 + 12 - 30`) and overflow 30 (`min(0 + 37, max(0, 30, 12))`, CITY-640).
12. **Repeat.** Given `queue = [unit.warrior]`, `repeat` true, when it completes, then the queue is `[unit.warrior]` and no `QueueEmpty`; with `repeat` false the queue is empty and `QueueEmpty` is emitted. Given a Classical-era city with an active Campus and `queue = [proj.campus_research_grants]` alone, `repeat` false, cost 80, progress 72, production toward the item 24, when production runs, then `ItemProduced` is emitted, immediately followed by `ProjectCompleted {city, project: proj.campus_research_grants, civ}` (DIST-610's great-person `EffectGranted` comes before both), the queue is still `[proj.campus_research_grants]` with progress 0, overflow 16, no `QueueEmpty`, and the next production step emits no `ProjectStarted`.
13. **Purchase.** Given `buildersTrained` = 0 (Builder cost 40), a Builder in the queue with 7.5 progress and treasury 150, when it is bought with gold, then it costs 132 (`4 x ceil(325 / 10)` = 4 x 33; `purchasePrice` totals 1,320 tenths, CITY-570), the treasury is 18, the Builder stands on the City Center (`UnitCreated`, cause `purchased`), its progress and queue entry are gone and `buildersTrained` = 1. With Monumentality (ERA-550, -20%) the gold price is 105 (`floor(4 x 33 x 80 / 100)`) and the faith price 52 (`floor(2 x 33 x 80 / 100)`). Buying a Warrior with faith under Monumentality is refused (`ERR_CITY_NOT_PURCHASABLE`).
14. **Settler.** Given `settlersTrained` = 1 and population 2, when a Settler completes, then it cost 90, population is 1, `settlersTrained` = 2, the next costs 115 and cannot be queued there until population 2.
15. **Gold.** Given 3 cities, treasury 10, income 20, building maintenance 3, district 2, units 4, when the gold step runs, then city upkeep is 3 and the treasury 18. Given treasury 5, net -12, science 30: treasury 0, science 23, `deficitTurns` 1, `TreasuryShortfall {shortfall: 7}`; on the third such turn the highest-upkeep unit is removed (cause `deficit`).
16. **Luxuries.** Given cities A (capital, population 6), B (5), C (4), D (3), E (1), only the Palace as a source, two luxury types, then needs are 2, 2, 1, 1, 0; each type goes to B, A, C, D; surpluses A +1, B 0, C +1, D +1, E 0.
17. **War weariness.** Given a Medieval civilization with 40 points whose unit attacks abroad and dies, then it gains 18 (`(4 + 6) x 175%`) to 58 and loses 1 amenity, in its captured city first; no decay that round; 52 after the next round without combat; 0 on `PeaceMade`.
18. **Capture.** Given A at war with B and at peace with C, when A captures B's original capital (population 9), then no dialog, population 6, and B's Palace goes to its largest city (ties to the earliest founded). When A captures a city founded by C from B, then keep, raze and liberate are offered and `EndTurn` is refused until `ResolveCapture`.
19. **Palace return.** Given B's Palace in Y after losing its original capital, when B recaptures it, then `how` = `returned`, no dialog, `CapitalMoved {from: Y}`, and Y loses the Palace yields at the next step 2.
20. **Raze.** Given A captured a population-4 city founded by B (no bar) whose territory includes a farm and a pillaged mine with roads, when A razes it, then `removeImprovement` returns `['improvement']` for the farm tile, `['improvement', 'pillaged']` for the mine tile and `[]` for every other tile, and the events are `CityRazed`, one `TileChanged` per territory tile in TileIndex order (fields `['owner']`; `['owner', 'improvement']` on the farm tile; `['owner', 'improvement', 'pillaged']` on the mine tile), then `CityRemoved`; the tiles are unowned, both improvements are gone (`improvement` null, `pillaged` false), the roads stay.
21. **Liberate a city-state.** Given C conquered city-state X and A takes X's city from C, when A liberates, then the city goes to X (`liberated`) with its post-capture population and city-states.md revives X.
22. **No growth when stopped.** Given housing 4, population 8 (stopped: 8 >= 4 + 3 + 1), food 60.0 and food total `S` = +3 (so `g` = 0), when a harvest adds 20 food, then food is 80.0; when growth runs, population stays 8, no `CityGrew` is emitted and food is 71.9 (`min(800, 10 x 72 - 1)` = 719 tenths).
23. **War-weariness passes.** Given a civilization with cities X (captured, population 4, need 1, cap 2), A (founded, population 6, need 2) and B (founded, population 3, need 1), when its war weariness is 150 (loss 3), then pass 1 gives X, A and B 1 each (X -1, A -1, B -1; filling X first would wrongly give X -2, A -1). At 250 (loss 5): pass 2 gives X and A one more (X -2, A -2, B -1). At 400 (loss 8): the same, every city is at its cap and the remaining 3 are not applied.
24. **Population grant.** Given a city of population 5 with food 40.0 and a free claim candidate, when `won.angkor_wat` completes for its owner, then population is 6, food stays 40.0 (cap `10 x 53 - 1`), one `PopulationChanged {from: 5, to: 6, cause: 'grant'}` (CITY-385), then one `CityGrew {population: 6}` and one `TileClaimed` (cause `growth`) are emitted; the grant does not count against CITY-370's one growth per turn. A population-1 city of the same owner in Unrest also gains its citizen.
25. **Raze bar (5).** Given A and B at war since T60 and A allied with C: city Y, founded by C, was C's until B captured it on T70 (`acquired` `{captured, 70, C}`), and city Z, founded by D, was A's until B captured it on T40 in an earlier war (`{captured, 40, A}`). When A captures Y, then raze is not offered (C is a current ally and 70 >= 60) and keep and liberate are. When A captures Z, then raze is offered (40 < 60), and Z's new `acquired` is `{captured, turn, B}`.
26. **Blocked by an enemy unit.** Given a Library (cost 70) at progress 60 as `queue[0]`, production toward it 15, and a barbarian Warrior standing on the Campus tile, when production runs, then the Library is blocked: progress becomes 70 and 5 goes to overflow (`min(0 + 5, max(0, 70, 15))`); the next step adds all its production to overflow (step 3, cap 70); once the Warrior leaves, the Library completes in the next production step.
27. **Capture order.** Given A captures a city founded by B (population 5, food 30.0, B's capital but not its original capital, a `unit.warrior` in its queue with 20 progress), when combat calls `transferCity(city, A, 'captured')`, then cities' reaction sets population 3 and food 0, resets the queue and progress, moves B's Palace to B's largest remaining city (`CapitalMoved`), then computes the options (keep, raze) and emits `CaptureChoiceRequired`; loyalty.md's reaction, which runs after it, sees population 3.
28. **One record per victory project (VIC-515, CITY-580, CITY-680; ruling F7).** Given the science victory is enabled, X knows `tech.rocketry` and holds no component, cities M and N each have a complete Industrial Zone with a Factory, N has no component queued, and M's queue is `[proj.launch_booster]` with 300 stored progress, when `SetQueue {city: M, items: [unit.builder]}` runs, then M keeps its booster progress of 300 (CITY-680). When `SetQueue {city: N, items: [proj.launch_booster]}` runs next, then M's booster progress record is deleted, N has no record until its next production step creates one (`ProjectStarted`), and no other progress of M changes. Had M re-queued the booster instead, its 300 would have counted; while N's queue holds the booster, a `SetQueue` putting it into M's queue is refused with `ERR_VICTORY_COMPONENT_QUEUED` (VIC-510 (5)). Utopia follows the same rule: given the culture victory is enabled, X has adopted 20 policies and knows an Industrial-era tech, M and N each have a complete Theater Square, and M holds 2,000 tenths of `proj.utopia` progress with Utopia in no queue, when `SetQueue {city: N, items: [proj.utopia]}` runs (valid: no other city queues it, table 3.7b row 7), then M's Utopia record is deleted and N has none until its next production step creates one (`ProjectStarted`); while N's queue holds Utopia, a `SetQueue` putting it into M's queue is refused with `ERR_POL_UTOPIA_QUEUED` (POL-710 (6)). Had `SetQueue {city: M, items: [proj.utopia]}` run instead, M's 2,000 would have been kept and counted.
29. **Moved wonder site and a lost race (CITY-580, CITY-630, DIST-770, DIST-800).** Given civ 1 with cities A and B, A's queue `[won.pyramids@t1, unit.warrior]` and civ 1's Pyramids site on t1 at 300 of 1,700 tenths, when `SetQueue {city: B, items: [won.pyramids@t2]}` runs with t2 passing DIST-760, then `placeWonderSite` deletes the t1 site with its 300 (`TileChanged {fields: ['wonder']}`, DIST-775), emits `WonderPlaced` for t2 and returns t1, and cities removes A's Pyramids item, so A's queue is `[unit.warrior]` and no `QueueEmpty` is emitted (had A's queue been `[won.pyramids@t1]` alone, it would be empty and `QueueEmpty {city: A}` emitted). Given later B's site at 1,000 tenths, 50 tenths toward it per round, B's overflow 0, and a civ 2 city whose Pyramids site completes in the same production step, when the step runs, then B (earlier in CivId order) reaches 1,050, civ 2's `completeWonder` returns the loss `{city: B, wonder: won.pyramids, refund: 525}` and cities applies it at once: B's `overflow` is 525 (uncapped, CITY-640), its queue is empty and `QueueEmpty {city: B}` is emitted. If B's queue is then set to `[bld.library]` (cost 700 tenths, its Campus active) with 50 tenths toward it, the next production step gives the Library 575 (CITY-620 step 4) and B's `overflow` is 0.
30. **Granted building refund (CITY-670, CITY-620, CITY-640, DIST-495; ruling F8).** Given city R with an active Campus holding a Library, `queue = [bld.university, dist.commercial_hub@t]`, 1,200 tenths stored on the University (`progress['building:bld.university']`), R's Commercial Hub site on t at 300 of its locked 2,400 tenths, `overflow` 0 and production toward the Commercial Hub 150 tenths, when a `building` grant gives R the University (DIST-495; for example Newton, GP-740), then `BuildingCompleted {city: R, building: bld.university, tile}` (the Campus tile) is emitted and cities' reaction to it sets R's `overflow` to 1,200 (in full; the CITY-640 cap does not apply) and deletes the University record; the University item stays in the queue. When the next production step runs, then step 1 removes the University item, deleting nothing (CITY-670), and step 4 sets the site's progress to 1,650 (`300 + 150 + 1,200`, through `setSiteProgress`) with `overflow` 0; the site does not complete. Had the University item left R's queue before the grant (its record kept, CITY-680), the refund would be the same.

## 10. Out of scope

- City connections and road-network gold (Civ V); trade routes, Commercial Hubs and Harbors give the income instead.
- Civ V global happiness, resistance, puppets and annexation; production switching penalties or decay; selling buildings; buying districts, wonders or projects (ruling A5); buying repairs with faith (DIST-670).
- Governors (Civ VI's appointed city leaders; unrelated to the automatic citizen manager of CITY-240), the Neighborhood and other cut districts, Civ V's food-keeping Aqueduct, manual luxury allocation, bankruptcy amenity penalties, culture per citizen, great-person points from specialists.
- Per-city tech cost, settlement caps, razing city-states, reviving eliminated majors (G2).

## 11. Derivation

- **Territory:** distance 4, radii 3 and 4, culture cost `8 + 4t` with ring 4 doubled, one tile per citizen gained and the purchase formula are ruling A9 (from G6 and the economy check, calibrated with the growth claim). Claim order and wonder claims are Civ VI's (G6). Ruling A9 defines `t` as culture claims in both formulas; CITY-190 applies it literally.
- **City Center:** the 2/1 minimum is Civ V and VI; +1 gold is `economy.md` 3.2's and the simulation's (`pacesim.py` centre 2/1/1). Removing woods, rainforest and marsh and the improved centre resource are Civ VI. **Palace:** ruling A10.
- **Citizen manager:** `economy.md` 3.8's 3/3/2/1.5 weights, doubled to integers, culture as science, faith as gold; the food floor replaces Unciv's early food doubling behind the food-bias complaint. Specialists are automatic with locks as in Civ VI; the economy check's science civilization drew 72 science from specialists at T200, which manual-only specialists would turn into micromanagement. Unemployed 1 production: `economy.md` 3.3 and the simulation. Specialist yields: Civ VI (`districts.md` 1.1), owned by DIST table 3.1 and quoted here.
- **Growth:** canonical `round(0.8 x Civ VI)` (constants verified in GlobalParameters.xml); capitals reach 8 by T100 and 13 to 15 by T200. Starvation resets to 0 (Civ V, `economy.md` 1.3).
- **Housing and amenities:** ruling B1 and `districts.md` 3.6 and 3.7 (Civ VI water housing; Gathering Storm yield effects, vanilla growth effects, thresholds one step lower). Housing binds only late in the simulation and amenity surplus averages 0 to +3. War weariness: `districts.md` 3.7 (Civ VI / 8); the rounding and the stats counter are integer forms.
- **Production:** one completion per turn and kept progress are Civ VI (as TECH-140); the overflow cap is Civ V's (`economy.md` 1.3, Unciv), which bounds chop overflow, the exploit Firaxis patched. A blocked item keeps filling up to its cost instead of sending its production to the capped overflow, so a Settler waiting for population or a building whose district is occupied loses nothing. Production stored toward a building that a grant then provides is refunded to overflow, uncapped (ruling F8, DIST-495), for the same reason. Repairs can be bought with gold because slow district repair is a common complaint (`districts.md` 2 and 3.5, CFC 647670).
- **Purchase:** 4 gold per remaining production (ruling A5; Civ VI Settler 80 for 320); faith at half (`religion.md` 3.2). Ruling A5 bars only districts (Civ VI); wonders and projects are barred by DIST, POL and VIC.
- **Gold:** `N(N-1)/2` (ruling A7, Civ IV structure; the sweep moved victories 3 turns or less), floored in tenths so that every divisor in the tuning range 2 to 4 has a defined result; unit upkeep ruling A6; deficit rule `economy.md` 3.7 and architecture.md step 4; no simulated profile hit zero gold; starting gold 30 from the simulation.
- **Capture:** -25% population (`combat.md` 3.7, Civ VI); options, raze bars and Palace return (G2, ruling B2). G2's bar "a city that was yours or an ally's when the war began" is read from state the game keeps: the city's previous `acquired` record (`from`, `turn`) against diplomacy's `war.since`. Two simplifications: "an ally" means an ally now, and only the last transfer is checked. Capture runs as cities' reaction to `CityTransferred` because `combat` (order 80) cannot import `cities` (110) (ARCH-100). Improvements in a razed territory are removed as G2 says. Automatic Keep and `returned` remove dialogs without a choice (`player-feedback.md` 3.1).

## 12. Tuning notes

- **Watch:** founding turns of cities 2 to 7 (simulation: T17, 29, 40, 53, 62, 82); capital population at T50/100/150/200 (4/8/12/15); share of city-turns at 25% and 0% housing growth; amenity surplus (mostly 0 to +3, Unrest under 2% of city-turns); zero-treasury turns and debt disbands (near 0 for AIs); tiles bought per civilization; specialists per city by focus; war-weariness amenity loss; raze and liberate counts.
- **Move first:** `GROWTH_SCALE_PERCENT` (67 or 100 shifts victories -2 or +10 turns), `CULTURE_TILE_STEP`, `CITY_UPKEEP_DIVISOR` (only if conquest bankrupts or wide play dominates), `GOLD_PER_PRODUCTION`, then DIST's housing and amenity values before this document's thresholds.
- **Tile buying:** if any profile buys more than 15 tiles per city by T150, the planner should switch CITY-190's `t` to tiles owned beyond ring 1 (ruling A9 fixes `t`).
- **Do not move:** `CITY_MIN_DISTANCE`, `WORK_RADIUS`, `CLAIM_RADIUS` (map check and district placement depend on them), `FOOD_PER_CITIZEN`.
