# Cities, yields and growth

Research for the small Civ-style 4X. All yields are written food/production/gold (F/P/G).

**Sources actually read this session:** Unciv source code and its "Civ V - Gods & Kings" ruleset (GitHub), civilopedia.net (mirror of the in-game Civ VI Gathering Storm Civilopedia), CivFanatics (CFC) threads, Carl's Civ 5 Guide, Freeciv rulesets, designer essays (Shafer, Johnson).
**Not readable:** civilization.fandom.com returned HTTP 402 on every fetch, and no Reddit thread could be opened (searches surfaced none). Wiki-only numbers are therefore marked unverified.

**Flags:** **V** = confirmed in a source read this session. **V\*** = confirmed in Unciv, an open-source re-implementation of Civ V (high confidence, not first-party). **U** = recalled, not confirmed.

## 1. Franchise reference

### 1.1 Terrain and feature yields

| Tile | Civ V (V\*, Unciv Terrains.json) | Civ VI GS (V, civilopedia.net) | Freeciv classic, square grid (V) |
|---|---|---|---|
| Grassland | 2/0/0 | 2/0/0 | 2/0/0 |
| Plains | 1/1/0 | 1/1/0 | 1/1/0 (U) |
| Desert | 0/0/0 | none listed | 0/1/0 |
| Tundra | 1/0/0 | 1/0/0 | not read |
| Hills | sets tile to 0/2/0 | +1P on base (grass hills 2/1/0, plains hills 1/2/0) | 1/0/0, mine +3P |
| Mountain | impassable, no yield | not read | not read |
| Coast | 1/0/1 | 1/0/1 (coast and lake) | 1/0/2 |
| Ocean | 1/0/1 | 1/0/0 | 1/0/2 |
| Lake | 2/0/1 | 1/0/1 | 1/0/2 |
| Forest (Woods) | sets tile to 1/1/0 | +1P | 1/2/0 |
| Jungle (Rainforest) | sets tile to 2/0/0 | +1F | 1/0/0 |
| Marsh | -1F (on grassland) | +1F | not read |
| Flood plains | +2F on desert | +2F (desert floodplains) | n/a |
| Oasis | 3/0/1 | 3/0/1 | n/a |
| River | +1G on adjacent tiles; fresh water | no yield; fresh water raises housing | n/a |

### 1.2 Resources and improvements

| Item | Civ V (V\*) | Civ VI GS (V) |
|---|---|---|
| Bonus resources | Wheat, Cattle, Sheep, Deer, Fish, Bananas +1F; Stone +1P | not read |
| Strategic | Horses, Iron, Coal +1P | not read |
| Luxury | +2G (Gems +3G); each unique luxury +4 happiness | 1 amenity to each of up to 4 cities |
| Farm | +1F, 7 turns; +1F on fresh water at Civil Service; +1F elsewhere at Fertilizer | +1F, +0.5 housing; adjacency +1F at Feudalism and Replaceable Parts |
| Mine | +1P, 7 turns; +1P at Chemistry | +1P; +1P at Apprenticeship; +1P at Industrialization |
| Pasture | Cattle/Horses +1P, Sheep +1F; 8 turns | +1P, +0.5 housing; +1F at Stirrups |
| Plantation | +1G; 6 turns | +2G, +0.5 housing |
| Camp | Deer +1P, Furs/Ivory +1G; 7 turns | +2G, +0.5 housing |
| Quarry | +1P; +1P at Chemistry; 8 turns | +1P; +1P at Gunpowder |
| Fishing boats | +1F; +1G at Compass | +1F, +0.5 housing |
| Lumber mill | +1P (Construction); +1P at Scientific Theory | +2P (Construction); +1P at Steel |
| Road | 4 turns; 1 gold per tile per turn | built by traders |

### 1.3 City rules and growth

| Rule | Value | Game, source | Flag |
|---|---|---|---|
| Food to grow from size n | 15 + 8(n-1) + (n-1)^1.5, floored: 15, 24, 33, 44, 55, 66, 77, 89, 101, 114 | Civ V (Unciv CityPopulationManager); Civ VI (CFC formula thread, 694910) | V\* / V |
| Same, vanilla 2010 | 15 + 6(n-1) + (n-1)^1.8 | Civ V vanilla, CFC Number Crunching thread | V |
| Same | 30 + 3(n-1) + (n-1)^3.3 | Civ VII, CFC 694910 | V |
| Same | (20 + 10(n-1)) x foodbox% | Freeciv classic game.ruleset | V |
| Food eaten per citizen | 2 | Civ V (Unciv), Civ VI (Civilopedia), Freeciv | V\* / V |
| Starvation | store below 0: lose 1 pop (min 1), store reset to 0 | Civ V (Unciv) | V\* |
| City centre tile | at least 2F/1P, worked for free | Civ V (Unciv) | V\* |
| Palace | +3P +3G +3 science +1 culture | Civ V (Unciv) | V\* |
| Palace | +2P +5G +2 science +1 culture +1 housing +2 amenities | Civ VI | V |
| Work radius | 3 tiles | Civ V (Unciv), Civ VI (Civilopedia) | V\* / V |
| Work radius | radius_sq 5 = 21 tiles | Freeciv classic | V |
| Starting territory | centre + 6 neighbours | Civ V (Unciv) | V\* |
| Minimum city distance | 3 tiles between centres | Civ V (Unciv ModConstants; Carl's "4 is the minimum") | V\* / V |
| Minimum city distance | 3 tiles between centres | Civ VI (guides via search; one dissenting source) | U |
| Housing | 2 no water / 3 coast / 5 river-lake-oasis; Granary +2; Aqueduct +2 (or up to 6) | Civ VI Civilopedia | V |
| Housing growth rate | 100% at 2+ below cap; 50% at 1 below; 25% at cap; stops at cap +5 | Civ VI Civilopedia | V |
| Amenities needed | 1 per 2 pop, starting at pop 3 | Civ VI Civilopedia | V |
| Amenity tiers | content 0..+2, happy +3..+4, ecstatic +5; displeased -1..-2, unhappy -3..-4, unrest -5..-6, revolt -7 | Civ VI, gamewatcher.com | V |
| Amenity effects | happy +10% growth +5% yields; ecstatic +20% / +10%; unrest stops growth | Civ VI Civilopedia | V |
| Global happiness | base 9 (Prince); -3 per city; -1 per citizen; +4 per unique luxury | Civ V (Unciv; Carl's confirms -3 and -1) | V\* / V |
| Unhappy effects | -1..-10: growth -75%. Below -10: no growth, -50% production, no settlers | Civ V (Unciv GlobalUniques) | V\* |
| Per-city penalties | +5% tech cost and +10% policy cost per city | Civ V BNW, Carl's Guide | V |
| Governor weights | food 14, production 12, science 9, culture 8, gold 6; food x2 below pop 5 | Unciv (not original Civ V) | V |
| Production overflow | carried over, capped at max(item cost, city production) | Civ V (CFC 419352, Unciv) | V |

### 1.4 Costs (standard speed)

| Item | Civ V G&K (V\*: cost / gold maintenance) | Civ VI GS (V: cost / maintenance) |
|---|---|---|
| Scout | 25 | not read |
| Warrior | 40 | 40 (buy 160) |
| Worker / Builder | Worker 70, permanent | Builder 50, +4 per builder built, 3 charges, instant (buy 200) |
| Settler | 106; city needs pop 2; growth stops, surplus food becomes production | 80 base (buy 320); costs 1 pop. Escalation +20 per settler in 2016 Units.xml (V), +30 in later patches (CFC modding thread, patch not stated) |
| Monument | 40 / 1 | 60 / 0 |
| Granary | 60 / 1 (+2F) | 65 / 0 (+1F, +2 housing) |
| Library | 75 / 1 (+1 science per 2 pop) | 90 / 1 (+2 science), needs Campus 54 / 1 |
| Walls | 75 / 0 | 80 |
| Barracks | 75 / 1 | 90 / 1 |
| Water mill | 75 / 2 (+2F +1P, river) | 80 (+1F +1P, river) |
| Market | 100 / 0 (+2G, +25% gold) | 120 |
| Aqueduct | 100 / 1 (keeps 40% food on growth) | district |
| Colosseum | 100 / 1 (+2 happiness) | not read |
| Workshop | 120 / 2 (+2P, +10%) | 195 / 1 (+3P) |
| University | 160 / 2 (+33% science) | 250 / 2 (+4 science, +1 housing) |
| Bank | 200 / 0 (+2G, +25%) | not read |
| Factory | 360 / 3 (+4P, +10%) | not read |
| District scaling | n/a | base x (1 + 9 x max(techs/67, civics/50)); -25% if below average count (CFC 606701) |

### 1.5 Borders and gold

| Rule | Value | Game, source | Flag |
|---|---|---|---|
| Culture for next tile | 6 x (t + 1.4813)^1.3 = 10, 20, 30, 42, 55, 68 (t = tiles beyond ring 1) | Unciv CityExpansionManager | V\* |
| Culture for next tile | 20 + (10(t-1))^1.1 = 20, 33, 47, 62 | Civ V vanilla, CFC 389702 | V |
| Culture for next tile | 10 + (6t)^1.3 = 10, 20, 35, 53, 72 | Civ VI 2016, CFC 600534 ("confirmed") | V |
| Border reach | grows to 5 tiles, works 3 | Civ V (Unciv) | V\* |
| Gold to buy a tile | 50 x (distance - 1) + 5 x tiles claimed | Civ V (Unciv) | V\* |
| Gold to buy a tile | scales with tech/civic progress; no formula found | Civ VI | U |
| Rush-buy | int((30 x cost)^0.75 x (1 + hurry%) / 10) x 10; 40P = 200 gold, 100P = 400 gold | Civ V, CFC 393892 and Unciv | V |
| Rush-buy | 4 gold per production (Settler 80 -> 320) | Civ VI Civilopedia | V |
| Unit maintenance | 3 free units; 0.5 gold each, rising with game progress | Civ V (Unciv; CFC formula) | V |
| Unit maintenance | Warrior 0, Swordsman 2 | Civ VI Civilopedia (Swordsman read) | V / U |
| City connection income | 1.1 x city pop + 0.15 x capital pop - 1 | Civ V (Unciv CityStats) | V\* |
| City maintenance | distance / 4.5 gold; plus a per-city count term capped at 6 gold per city (Monarch) | Civ IV, CFC "City Upkeep Explained" (empirical) | V |
| Deficit | negative treasury reduces science | Civ V (Unciv) | V\* |
| Game speed | Quick multiplies all costs by 0.67 | Civ V (Unciv Speeds.json) | V\* |
| Settlement cap | soft cap raised by techs; about -5 happiness per excess settlement | Civ VII (search summaries of dev diary and guides only) | U |

## 2. Player feedback

**Broad consensus (several independent sources)**

- **Civ V's global happiness over-punished expansion.** Designer Jon Shafer: "happiness strongly encouraged you to stay small" and "Penalties should be challenges to overcome, not an insurmountable wall" (gamedeveloper.com). CFC posters call it "a very limiting mechanic" (572863); another notes it still "failed to stop ICS" (661399).
- **The four-city Tradition meta is seen as stale.** "Even if you could settle 6+ cities you would probably be better off just doing a 4 city Tradition build" (CFC 547876). Carl's Guide defines tall as five or fewer cities.
- **Civ VI swung the other way.** "Going tall is terrible in civ6"; six size-10 cities give "double the amount" of districts of three size-20 cities; population past 10 has "likely a negative return" (CFC 636636). The cause named is flat per-city yields. One poster says Civ VI went "a little too 'soft cap'" on sprawl, yet is better than Civ V's "empire of 4 cities".
- **Anti-sprawl mechanics are not fun in themselves.** Soren Johnson: corruption (III), maintenance (IV) and global unhappiness (V) "weren't intended to be" fun because "more cities are still always better" (designer-notes.com). A CFC summary credits Civ IV maintenance with making a new city a net cost first and an asset later.
- **Amenities are ignorable, housing is a real cap.** "The amenities in Civ 6 I barely pay any attention to" (CFC 661399); housing is "a much harder cap" (12gramsofcarbon.com).
- **Builder charges beat permanent workers, but late-game clicking is disliked.** CFC poll, 62 votes: 64.5% Civ VI charges, 17.7% Civ IV unlimited workers, 11.3% pay gold (634232). Complaint in the same thread: "tedious managing 40+ cities just to build farm clusters".
- **Citizen micromanagement matters early and is busywork late.** Players manage tiles until the medieval era, then stop (CFC 637022). The governor "is overly keen on food tiles" and will work 2F over 1F/3P.
- **No fixed opening is wanted.** CFC poll, 90 votes: 52.2% "changes every game"; scout-first openings lead the fixed options (650345).

**Mixed or minority views**

- **Districts:** praised for planning ("An excellent addition", CFC 680808), criticised for late-game micromanagement, for adjacency that is "incredibly important, poorly expressed" (PC Gamer), and for high costs ("everything in civ 6 costs so many damn hammers", CFC 661399).
- **Border growth:** Johnson says random tile-by-tile growth in V and VI frustrated players because it was "disconnected from their choices".
- **Civ VII's settlement cap:** split between "penalties are needed" and "lessen them"; nobody calls it confusing (CFC 699065).
- **Hills:** one poster finds Civ VI's additive hill yields make hill starts too strong and prefers Civ V's override (CFC 661399).

## 3. Recommendations for the small game

### 3.1 One pace scalar

`P = totalTurns / 100`. Multiply food-to-grow, every production cost and culture tile costs by `0.4 x P` of the Civ V/VI standard value. Do not scale yields, gold prices per production point, or upkeep.

**Derivation:** Civ scales speed with one cost multiplier (Quick = 0.67). The value 0.4 at 100 turns was chosen with a rough simulation (section 3.9) so that the first growth takes 2 to 3 turns, the second city lands near turn 12, and the capital reaches pop 10 near turn 75.

### 3.2 Yields

| Tile | Yield | Derivation |
|---|---|---|
| Grassland / Plains / Desert / Tundra | 2/0/0, 1/1/0, 0/0/0, 1/0/0 | identical in V and VI |
| Hills | 0/2/0 (override) | Civ V; avoids the Civ VI hill-start complaint |
| Forest | 1/1/0 (override) | Civ V |
| Coast, Ocean | 1/0/1, 1/0/0 | Civ VI |
| Mountain | impassable, unworkable | both |
| River tile | +1G, counts as fresh water | Civ V |
| Optional: Lake, Oasis, Flood plains, Jungle, Marsh | 2/0/1, 3/0/1, 2/0/0, 2/0/0, 1/0/0 | Civ V |
| City centre | max(tile, 2F/1P) + 1G, worked free | Civ V minimum plus 1G |
| Palace | +2P +3G +2 science +1 culture | between V and VI |

| Resource | On tile | When improved |
|---|---|---|
| Wheat, Cattle, Fish | +1F | Farm/Pasture/Boats: +1 more of F (Cattle +1P) |
| Stone, Horses, Iron | +1P | Quarry/Pasture/Mine: +1P |
| 3 or 4 luxuries | +2G | Plantation: +1G; first copy gives +1 housing in every city |

| Improvement | Effect | Upgrade tech |
|---|---|---|
| Farm (flat grass, plains, flood plains) | +1F | +1F at one mid tech (Civ V Civil Service) |
| Mine (hills) | +1P | +1P at one mid tech (Civ VI Apprenticeship) |
| Lumber mill (forest), optional | +1P | none |

### 3.3 City and growth

- **Work radius 2:** 18 tiles on hex. On squares use the 20-tile "fat cross" (5x5 minus corners). Cities here peak near pop 10 to 14, so three rings would be unused and would crowd small maps.
- **Citizens:** each eats 2F. An unassigned citizen yields 1P.
- **Growth:** `foodToGrow(n) = max(4, round(0.4 x P x (15 + 8(n-1) + (n-1)^1.5)))`.

| Size n | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| P = 0.5 | 4 | 5 | 7 | 9 | 11 | 13 | 16 | 18 | 20 | 23 | 25 | 28 |
| P = 1 | 6 | 10 | 14 | 18 | 22 | 26 | 31 | 36 | 41 | 46 | 51 | 56 |
| P = 2 | 12 | 19 | 27 | 35 | 44 | 53 | 62 | 72 | 81 | 91 | 101 | 112 |

- **Surplus food carries over.** Starvation as Civ V: store below 0 costs 1 pop.
- **One size cap, "Housing"**, merging Civ VI housing and amenities and replacing global happiness. Base 3; +3 fresh water or +1 coast; +1 capital; Granary +2; Aqueduct +2; Arena +2; +1 per unique luxury (max 4).
- **Growth rate against the cap:** 100% at 2 or more below, 50% at 1 below, 25% at the cap, 0 at cap +3 (Civ VI steps, earlier stop).

### 3.4 Costs at P = 1

Round scaled costs to the nearest 5.

| Item | Cost | Maintenance | Effect | Derived from |
|---|---|---|---|---|
| Scout | 10 | - | - | V 25 x 0.4 |
| Warrior | 15 | - | - | V/VI 40 x 0.4 |
| Builder | 20 | - | 3 charges, instant | VI 50 x 0.4 |
| Settler | 30 + 10 per settler already built | - | city must be pop 2+, loses 1 pop | VI 80 + 30 per copy, x 0.4 |
| Monument | 15 | 0 | +2 culture | V 40 |
| Granary | 25 | 0 | +2F, +2 housing | V 60, VI 65 |
| Library | 30 | 1 | +1 science per 2 pop | V 75 |
| Walls / Barracks | 30 | 0 / 1 | combat area | V 75 |
| Harbor (coastal) | 30 | 1 | +1F on water tiles | V Lighthouse 75 |
| Market | 40 | 0 | +2G, +25% gold | V 100 |
| Aqueduct | 40 | 1 | +2 housing | V 100, VI +2 |
| Arena | 40 | 1 | +2 housing | V Colosseum 100 |
| Workshop | 50 | 1 | +2P, +25% production | V 120 |
| University | 65 | 2 | +50% science | V 160 |
| Bank | 80 | 0 | +2G, +25% gold | V 200 |
| Factory | 120 | 3 | +4P, +25% production | V 360, compressed |

- **Prefer per-population and percentage effects over flat ones.** Flat per-city yields are what players blame for "more cities is always better" in Civ VI.
- **No districts.** Keep the placement interest cheaply through terrain requirements (Water Mill needs a river in both games).
- **Overflow:** carry it all over, capped at the cost of the finished item.

### 3.5 Expansion limiter

1. **Settler cost** escalates (30, 40, 50, ...) and costs 1 pop.
2. **City upkeep:** total = `N x (N - 1) / 2` gold per turn for N cities, captured ones included. The k-th city costs k-1. Totals: 3 cities 3, 5 cities 10, 6 cities 15, 8 cities 28, 10 cities 45.
3. **Minimum distance:** 3 tiles between centres (2 on maps under about 800 tiles).
4. **Not used:** global happiness, per-city tech cost, hard caps.

**Why:** this is Civ IV's structure (new city is a net cost first), the one anti-sprawl rule sources describe favourably. It is one visible number. In the simulation it puts the gold optimum at 4 to 6 cities and the science and production optimum at 6 to 8, so neither tall nor wide dominates. A milder curve (k-th city costs k/2) left wide strictly better.

### 3.6 Border growth

- Found with centre + ring 1 (6 hex or 8 square neighbours). Territory stops at radius 2, which is exactly 12 more tiles on both grids.
- **Culture cost of the next tile:** `P x (4 + 2t)`, t = tiles gained so far. All 12 cost 180 culture, about 45 to 60 turns at 3 to 4 culture per turn. Civ's first tile costs 10 to 20; x 0.4 gives 4 to 8. Linear, because Civ's curve assumes a 3 to 5 ring territory.
- **Tile choice:** highest-yield unowned tile in radius 2, shown to the player in advance, answering the "disconnected from choices" complaint.
- **Buy a tile:** 20 + 5 x t gold (Civ V 50 + 5 per tile, x 0.4).
- **If the game has no culture yield:** claim one tile each time the city grows.

### 3.7 Gold economy

| Income | Value |
|---|---|
| Tile gold, city centre +1, Palace +3 | as tables |
| Connected city (road or harbor to capital) | floor(pop / 2), about 0.4 x Civ V's 1.1 per pop |
| Market, Bank | +2G and +25% each |

| Expense | Value |
|---|---|
| Building maintenance | table 3.4 |
| Units | free: 3 + number of cities; 1 gold each beyond (Civ V: 3 free) |
| City upkeep | N(N-1)/2 |

- **Rush-buy:** 3 gold per remaining production point, rounded to 5. Civ VI is 4; Civ V is 4 to 5. Lower here because the game has fewer gold sources: simulated net income is about 10 gold per turn mid-game. Keep it a tunable constant (2 to 4).
- **Deficit:** treasury stops at 0; the shortfall is taken from science that turn (Civ V); if it persists 3 turns, disband one unit.

### 3.8 Builders and citizens

- **Builder with 3 charges, instant improvements.** Majority preference, no work-in-progress state, simple AI. Clearing forest costs a charge and yields 10P.
- **Governor:** automatic by default, re-run on growth and tile changes. Score = 3F + 3P + 2 science + 1.5G; double F while starving; halve F at the housing cap. A clicked tile is locked. This addresses the food-bias complaint and keeps late-game clicks optional.

### 3.9 Simulation check and option scaling

Crude Python model, P = 1, generic land, peace, science = 1 per pop + Library + University, upkeep as 3.5. Indicative only.

| Target cities | Founded on turns | Pop at turn 100 | Science per turn | Production per turn | Gold banked over game | Total science |
|---|---|---|---|---|---|---|
| 2 | 1, 14 | 22 | 51 | 48 | 799 | 2,658 |
| 4 | ..., 22, 32 | 41 | 95 | 81 | 1,053 | 4,012 |
| 6 | ..., 42, 45 | 58 | 132 | 111 | 1,056 | 4,490 |
| 8 | ..., 53, 62 | 71 | 149 | 136 | 900 | 4,478 |
| 10 | ..., 70, 74 | 82 | 151 | 151 | 671 | 4,298 |

A lone capital reaches pop 6, 8, 10, 11 at turns 25, 50, 75, 100. At 200 turns (P = 2) the same shape holds, with the optimum at 5 to 8 cities.

| Undecided option | Rule |
|---|---|
| Hex or square | Radius 2 either way: 18 or 20 workable tiles; 12 border tiles on both |
| Game length | P = turns / 100 (50 turns 0.5, 200 turns 2.0) |
| Stacks instead of one unit per tile | military unit costs x 0.7 and free units x 2 (Shafer: Civ V slowed unit production because of one unit per tile) |
| Number of civs, map size | city sites ~ land tiles / 14 x 0.6; if sites per civ fall below 4, use the 2-tile minimum distance |

## 4. Open questions and risks

- **User decisions:** builder charges, permanent workers, or no worker unit at all (Civ VII style: pick a tile to improve on growth). Is culture a yield? Are roads built by units, and do they define "connected"?
- **Merged Housing cap** drops global happiness entirely. If the victory or diplomacy design needs war weariness, it must attach to Housing or to gold.
- **Upkeep curve** was tuned on a crude model without war or AI. It must be re-tuned in playtests; conquest raises N quickly and may need a grace period.
- **Gold may be too scarce** with only one unit type of income per city; raise connection income before lowering the rush-buy ratio below 3.
- **Coastal cities** are weak until a Harbor (1/0/1 water tiles); this complaint is recalled, not verified.
- **Unverified franchise values:** Civ VI current settler escalation (+30), Civ VI tile purchase and negative amenity modifiers, all Civ IV growth numbers, the Civ VII cap penalty.
- **Percentages on small integers** produce fractions: store yields as floats and display rounded.

## 5. Sources

- Unciv ruleset and source: https://github.com/yairm210/Unciv (android/assets/jsons/Civ V - Gods & Kings/{Terrains,TileImprovements,TileResources,Buildings,Units,Techs,Speeds,Difficulties,GlobalUniques}.json; core/src/com/unciv/logic/city/managers/CityPopulationManager.kt, CityExpansionManager.kt; logic/city/CityStats.kt, CityConstructions.kt; logic/civilization/transients/CivInfoStatsForNextTurn.kt; models/ModConstants.kt; logic/automation/Automation.kt)
- Civ VI Civilopedia mirror: https://www.civilopedia.net/en-US/gathering-storm/ (units, buildings, improvements, features, concepts/cities_12 to cities_17)
- Freeciv rulesets: https://github.com/freeciv/freeciv/tree/main/data/classic
- https://forums.civfanatics.com/threads/the-number-crunching-thread.389702/
- https://forums.civfanatics.com/threads/rush-buying-formula.393892/
- https://forums.civfanatics.com/threads/hammer-overflow.419352/
- https://forums.civfanatics.com/threads/formula-thread.600534/
- https://forums.civfanatics.com/threads/district-settler-builder-cost-formula-october-2016.600489
- https://forums.civfanatics.com/threads/district-cost-actual-numbers.606701/
- https://forums.civfanatics.com/threads/settler-exponential-production-increase.640071/
- https://forums.civfanatics.com/threads/population-growth-formula.694910/
- https://civfanatics.com/civ4/strategy/game-mechanics/the-curious-cat-city-upkeep-explained/
- https://www.carlsguides.com/strategy/civilization5/empire/tall-wide.php
- https://www.gamewatcher.com/civilization-6-amenities
- https://www.gamedeveloper.com/design/revisiting-the-design-of-civ-5
- https://www.designer-notes.com/old-world-designer-notes-2-city-sites/
- https://forums.civfanatics.com/threads/playing-tall.636636
- https://forums.civfanatics.com/threads/what-benefits-are-there-to-playing-wide.547876/page-2
- https://forums.civfanatics.com/threads/why-amenities-and-not-happiness.572863/
- https://forums.civfanatics.com/threads/civ5-vs-civ6-what-each-of-those-games-did-better.661399
- https://forums.civfanatics.com/threads/how-should-builders-work.634232/
- https://forums.civfanatics.com/threads/how-often-do-you-manage-population.637022/
- https://forums.civfanatics.com/threads/early-game-so-many-decisions-build-orders-are-extinct.650345/
- https://forums.civfanatics.com/threads/my-opinion-about-districts.673807/
- https://forums.civfanatics.com/threads/best-elements-of-civ-6-that-should-be-retained.680808/
- https://forums.civfanatics.com/threads/civ-7-reduces-micromanagement-but-stronger%E2%80%94and-uncapped%E2%80%94penalties-for-exceeding-the-settlement-limit-are-needed-to-keep-it-that-way.699065/
- https://12gramsofcarbon.com/p/on-towards-the-stars-tall-vs-wide
- https://www.pcgamer.com/14-tiny-things-that-drive-me-crazy-about-civ-6/ (search summary only)
- Simulation script: /tmp/claude-1000/-home-dabest-gamedev/d13c6e76-df2b-4764-aaa0-057c81b3d868/scratchpad/research/scripts_econ/sim4.py
