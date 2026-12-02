# Map generation, start balance and visibility

Flags: **V** = confirmed in a source read this session (30 Nov 2026). **U** = recalled. **D** = my arithmetic on V numbers. **Design** = my choice.

Main sources: Civ VI vanilla files (mirror without Rise and Fall or Gathering Storm), Unciv's port of Civ V's AssignStartingPlots (commit 18b8feb), Better Balanced Starts (BBS), the Fandom wiki, Red Blob Games, CivFanatics (CFC) and Steam.

## 1. Franchise reference

### 1.1 Map sizes (all V; tiles per major is D)

| Game | Sizes | W×H | Default majors | Default city-states | Natural wonders | Tiles per major |
|---|---|---|---|---|---|---|
| Civ V | Duel, Tiny, Small, Standard, Large, Huge | 40×24, 56×36, 66×42, 80×52, 104×64, 128×80 | 2, 4, 6, 8, 10, 12 | 4, 8, 12, 16, 20, 24 | 2 to 7 | 480, 504, 462, 520, 666, 853 |
| Civ VI | same | 44×26, 60×38, 74×46, 84×54, 96×60, 106×66 | 2, 4, 6, 8, 10, 12 (max 4 to 20) | 3, 6, 9, 12, 15, 18 = floor(1.5 × players) | 2 to 7 = continents + 1 | 572, 570, 567, 567, 576, 583 |
| Unciv | Tiny to Huge | 23×15, 33×21, 44×29, 66×43, 87×57 | Auto size: target tiles = 384 × majors − 134 + 60 × city-states, so the nearest neighbour sits about 13 tiles away | | | |

Civ V and VI wrap east to west; Unciv defaults to no wrap (V).

### 1.2 Land, terrain, features, rivers

| Item | Value | Source | Flag |
|---|---|---|---|
| Land threshold | Fractal height at the water-percent percentile, so the land share is exact | Civ VI | V |
| Continents | Water 57 / 62 / 66% (sea level low / normal / high). Top and bottom floor(H/13) rows forced to ocean. Regenerate until the largest landmass holds ≤ 64% of the land | Civ VI | V |
| Pangaea | Water 53 / 58 / 63%. Regenerate until the largest landmass holds ≥ 84% of the land | Civ VI | V |
| Pangaea shape | 0.75 × Perlin + 0.25 × ellipse covering 85 to 95% of the map. Up to 30 retries until exactly one landmass is larger than 25 tiles | Unciv | V |
| Noise | 6 octaves, persistence 0.5, lacunarity 2, sampled at hex world coordinates | Unciv | V |
| Terrain bands | Snow at latitude ≥ 0.80, tundra ≥ 0.65, all grass below 0.10. Desert in latitude 0.20 to 0.50 where the desert fractal is in its top 25%. Plains where the plains fractal is in its top 50%. Otherwise grass | Civ VI | V |
| Resulting mix | Grass about 40%, plains 28%, tundra 18%, desert 9%, snow 6% (assuming land evenly spread over latitudes 0 to 0.85) | from Civ VI | D |
| Features | Jungle 12%, forest 18%, marsh 3%, oasis 1% | Civ VI | V |
| Relief | Ridge fractals; hill bands at percentiles 28 ± a and 72 ± a (a = 3 at normal world age); mountains above the 97 − a − 5 percentile on Continents. Actual land share not measured | Civ VI | V |
| Relief | Elevation noise: above 0.7 mountain, above 0.5 hill, then 5 cellular passes that grow chains | Unciv | V |
| Lakes | Enclosed water of 9 tiles or fewer (Civ VI `LAKE_MAX_AREA_SIZE`); 10 or fewer in Unciv | Civ VI, Unciv | V |
| Equator overload | Rainforest covers 35 to 40% of workable tiles on the roughly 15% of rows at the equator; forest 15 to 20% everywhere. The BBS "Forest Balancing" option targets about 35% forest and rainforest map-wide | BBS | V |
| Rivers | Run along hex edges and end in water; adjacent desert becomes flood plains. Crossing costs 3 MP; +5 defence against melee across a river; +2 Commercial Hub adjacency | Civ V, Civ VI | V |
| River placement | Sources on hills or mountains with no fresh water within 4 tiles and no sea within 3. Passes continue until a landmass has (tiles / 12) + 1 river edges | Civ VI | V |
| River placement | Rivers = land × 0.01; minimum length 5; trace vertex to vertex to the nearest water; each tile stores 3 edge flags | Unciv | V |

### 1.3 Resources

| Item | Value | Source | Flag |
|---|---|---|---|
| Density | 29% of valid plots get a resource (Sparse −3, Abundant +3). Of these, luxury 20%, strategic 19%, bonus 61%, which is 5.8%, 5.5% and 17.7% of plots (D). 4 luxury types per continent. Water luxury types 2 to 4 by size. Bonus site score = 500 / ((adjacent resources + 1) × 1.1) + rand(100) | Civ VI | V |
| Bonus resources | One per N tiles: Fish 10 coast; Cattle 18 grassland; Sheep 13 hills; Deer 8 tundra forest; Wheat 27 plains or 10 fresh-water desert; Bananas 14 jungle | Civ V (Unciv) | V |
| Strategic resources | One major deposit per marsh 9, desert 13, tundra 16, snow 17, hills 22, grassland, plains or jungle 33, forest 39, coast 60 tiles. Minor deposits: land / 30 + 1. Topped up so each type has at least 1 per civ (at most +2) | Civ V (Unciv) | V |
| Luxuries | 1 regional type per region. 2 copies at each start in rings 1 and 2 (else ring 3), +1 if the region is below average fertility, +1 on Legendary starts. 1 near each city-state | Civ V (Unciv) | V |
| Start options | Balanced (Civ VI): strategic near each start, 1 luxury per 250 fertility, 1 bonus per 75. Legendary: +1 luxury and +2 bonus. In the vanilla Balanced loop `iHighestFertility` is computed but never read, so gaps between starts are not closed | Civ VI | V (code read) |
| Guarantees | Horses and Iron within 3 rings; other strategics within 5. 2 to 3 luxuries in rings 1 to 3 | BBS | V |

### 1.4 Start placement, normalisation, distances

| Item | Value | Source | Flag |
|---|---|---|---|
| Regions | Continents receive regions by fertility / (1 + regions already given). Each region is split recursively at the fertility percentile. The worst region picks first | Civ V (Unciv) | V |
| Fertility | Plains 4, grassland 3, tundra 2, coast 2, desert 1. Hill +1, jungle −1, marsh −2. Fixed: snow −1, mountain −2, oasis 4, flood plains 5. River +2 (river +1, fresh water +1), coastal land +2 | Unciv G&K | V |
| Site minimums | Cumulative over rings 1 / 2 / 3: food tiles 1 / 4 / 4, production 0 / 0 / 2, good 3 / 6 / 8. Junk ≤ 9 | Civ V (Unciv) | V |
| Site score | Coastal +40. Ring 1 by count: food [0,8,14,19,22,24,25], production [0,10,16,20,20,12,0]. Ring 2, cumulative: food [0,2,5,10,20,25,28,30,32,34,35], production [0,10,20,25,30,35], with production capped at (food + 1) / 2 unless production ≥ 2 × food. Ring 3: +1 per tile. Each ring: +1 per river tile, +2 per good tile, −3 per junk tile (−2 in ring 3). Search the region centre first; river beats coast, which beats dry | Civ V (Unciv) | V |
| Close-start penalty | Percent by distance 0 to 13: 99, 97, 95, 92, 89, 69, 57, 24, 20, 16, 12, 8, 6, 4 | Civ V (Unciv) | V |
| Normalisation | Hill on a dry flat ring-1 tile if inner production is 0, or below 2 with outer below 8. Small strategic in ring 2 if production is poor. Food score = Σ floor(F² / 4) over rings 1 and 2 decides 0 to 5 food bonuses (2 in ring 1, 3 in ring 2). +1 or +2 production bonuses on very grassy starts | Civ V (Unciv) | V |
| Hard rules | Reject a site within 10 of another major; with no fresh water or coast; with ≥ 2 impassable, ≥ 3 water, ≥ 4 water + impassable, > 2 desert or > 1 snow in ring 1; with a natural wonder within 2; or in the top or bottom 15% of rows. Balanced makes each limit 1 stricter | Civ VI | V |
| Start bias | Tiers 1 to 5 (Canada tier 1 tundra, Mali tier 1 desert, Portugal tier 1 coast) | Civ VI | V |
| Setup option | Start Position: Balanced, Standard (variable quality), Legendary | Civ VI | V |
| BBS rules | Only tundra-bias civs start in tundra, only desert-bias civs in desert. Balance by the yield of the best 4 tiles. Minimum food and production. A harbour site is never blocked | BBS 1.6.9 | V |
| BBS rules | Minimum between majors: 12 Pangaea, 10 Continents (8 to 15 by map type). No start on a resource, within 4 of a natural wonder, with ≥ 3 water or mountain tiles in ring 1, or on an island under 35 tiles. Mountains next to water within ring 5 removed | BBS 2.x | V |
| BBS yield floors | "Standard" tiles (food + production = 4): at least 2 in ring 1, 3 in ring 2, 4 in ring 3. Rings 1 and 2 pulled to the mean of all starts within ±2 food, ±2 production and ±1 standard tile, at most 20 changes. Luxuries 2 to 3 in rings 1 to 3 | BBS 2.x | V |
| City to city | Civ V at least 3 (2 across water, Unciv). Civ VI at least 4 (3 across water) | wiki, Unciv | V |
| City-state distances | Civ VI rejects within 6 of a major and within 5 of a city-state. Unciv impact radii 6 and 4. BBS 8 | game files | V |
| Natural wonders | Civ VI at least 8 apart (wiki); placement score rises to 10 tiles, then flattens. Unciv: map height / 5 apart, not within 5 of a start, fewest-candidates first | game files, wiki | V |
| Tribal villages | Unciv 2.5% of suitable tiles. Civ VI `TilesPerGoody` 128, `GoodyRange` 3 | game files | V |

### 1.5 Sight

| Item | Value | Source | Flag |
|---|---|---|---|
| Base sight | Most units 2. Hills, forest, jungle and mountains block line of sight. A unit on a hill sees over everything except mountains. Promotions and abilities give +1 | Civ V | V |
| Base sight | Most units 2; settlers and some ships 3. Four heights (flat or water, hill, wooded hill, mountain). A tile one beyond range is visible if taller than the tile in front. Ranged attacks need line of sight unless range is 3 or more | Civ VI | V |
| Algorithm | Visible if viewer height ≥ the highest blocker, or target height > the highest blocker. Forest and jungle add +1 to tile height but not to unit height. A civ sees its own tiles and their neighbours | Unciv | V |

## 2. Player feedback

**Consensus**
- **Re-rolling is normal.** In the CFC poll "Do you restart if you have early setbacks", 66 of 113 (58.4%) chose "I'm a restart button abuser". "I probably restart on turn 0 about 20-30 times" (CFC Restartitis thread). On Steam, Civ VI was called "restart simulator", and "about one in ten [starts] is playable".
- **Desert and tundra are the top trigger, then terrain that ignores the civ.** "Between desert and tundra" or a peninsula tip (azmundai). "Too much desert or tundra near my capital" (Red_warning). Russia in desert, Egypt in tundra, Sweden in jungle. Also: no fresh water, a close neighbour, isolation, "little land to expand to" (CFC threads).
- **Balanced starts are in demand.** BBS has 202,764 Steam subscribers (plus 69,572 on its old version). Its headline features are the desert and tundra ban, yield floors, even spacing and guaranteed strategics.
- **Crowding comes from placement.** "The game just crams everyone together no matter what". A large map with one rival still had "their capital... less than 8, it may have even been 6, tiles from mine". Players asked for a "Starting positions: Cramped, Normal, Free Range" option (Steam).
- **The AI is weak at sea.** "Notoriously bad at naval warfare and that's why island maps tend to be a lot easier". "AIs on another continent can't do anything" (CFC, Civ V). The Civ VI AI hops "3-4 tiles of coast" but invades rarely (CFC). Our AI report leaves naval invasions out.
- **Forward settling is hated when extreme.** The AI will "dump cities directly on your border no matter how far away from their own lands". The Civ VI AI "always settles 3 tiles away from its own border". Loyalty reduced it (CFC).

**Split or minority views**
- **Map type** (CFC poll, Civ VI base game, 110 voters): Continents 39.1%, Fractal 35.5%, Pangaea 8.2%. "Pangaea is most balanced"; Pangaea weakens naval civs.
- **Isolation.** A continent to oneself felt "very weird. The game isn't balanced for it"; a Fractal game ended "completely uncontested".
- **Bad starts as challenge.** "The weird starts are the fun ones!"; "No restarts here". So fairness should set floors, not make every start identical.
- **Map size poll** (CFC, 193 voters): Standard 31.6%, Huge 27.5%, Large 24.4%, Small 15.5%. Small for turn times; Large because Huge has "crowded starts".

## 3. Recommendations for our game

### 3.1 Grid
Pointy-top hexes. Store in odd-r offset W×H arrays; run algorithms in axial (q, r): Red Blob's `axial_distance = (abs(dq) + abs(dq + dr) + abs(dr)) / 2`, rectangle storage `array[r][q + floor(r/2)]`, neighbours (+1,0), (+1,−1), (0,−1), (−1,0), (−1,+1), (0,+1). **No wrap in version 1**: 2 ocean columns at the east and west edges and floor(H/13) polar rows of ocean and ice (Civ VI buffer). This is Unciv's default, and it keeps distances, paths and fairness metrics simple. Sample noise at world coordinates x = √3 × (q + r/2), y = 1.5 × r (Unciv samples hex world coordinates too). **Design**

### 3.2 Map sizes (about 570 tiles per major, as Civ VI)

| Size | W×H | Tiles | Default majors | Allowed | City-states | Natural wonders | Land tiles, Continents / Pangaea |
|---|---|---|---|---|---|---|---|
| Small (Civ VI Duel) | 44×26 | 1144 | 2 | 2 to 3 | 3 | 3 | 458 / 480 |
| Medium | 54×32 | 1728 | 3 | 2 to 4 | 5 | 4 | 691 / 726 |
| Large (Civ VI Tiny) | 60×38 | 2280 | 4 | 2 to 4 | 6 | 5 | 912 / 958 |

- Allowed rule: tiles per major ≥ 380. City-state and wonder counts follow the trade report (keyed to civ count, not size). Large fits the AI report's 2,400-tile scale.
- Check (D): Small Continents gives about 195 usable land tiles per civ; at 16 tiles per city (spacing 4) that is 6 to 9 cities, matching the economy optimum of 5 to 8.

### 3.3 Map types: Continents (default), Pangaea, Random

| | Pangaea | Continents |
|---|---|---|
| Land share | 42% (Civ VI normal 58% water) | 40% (Civ VI 38% normal, 43% low; a little extra because 2 majors may share a landmass) |
| Shape | e = 0.75 × fbm + 0.25 × ellipse(centre, radii 0.42W × 0.40H) (Unciv weights) | e = 0.5 × fbm + 0.5 × (1 − d), d = distance to the nearer of two ellipse centres at x = 0.27W and 0.73W (Red Blob shaping); columns W/2 ± 2 forced to water |
| Accept | Largest landmass ≥ 84% of land (Civ VI) | Two largest landmasses each ≥ 28% of land, largest ≤ 64% (Civ VI), at least 3 water tiles between them; islands ≤ 12% of land |
| Majors | All on the main landmass | The human always shares a landmass with ≥ 1 AI. 2 civs: both on landmass A (about 62% of land); B is an empty new world with ceil(city-states / 2) city-states and its share of villages. 3 civs: 2 + 1 (the lone civ is an AI). 4 civs: 2 + 2 |
| Minimum major spacing | 12 (BBS 12; Civ VI 11) | 11 on the same landmass (BBS 10, Civ VI 11) |

Why: the AI cannot invade by sea and overseas AIs are harmless, so every AI-versus-human war must be possible by land. The new world keeps Continents' exploration (39% poll share). Fractal and archipelago are left out: they need AI naval play and make fairness tests flaky. Optional: sea level ±4 land points.

### 3.4 Terrain targets (share of land; forced exactly by quantile cut)

| Terrain | Target ± tolerance | Civ VI (D) | Reason |
|---|---|---|---|
| Grassland | 36 ± 4% | ~40% | |
| Plains | 33 ± 4% | ~28% | Production for early cities |
| Desert (latitude 0.15 to 0.45) | 10 ± 3% | ~9% | |
| Tundra | 12 ± 3% | ~18% | Top restart complaint; maps are small |
| Snow | 4 ± 2% | ~6% | Same |
| Hills (modifier) | 18 ± 3% | not measured | **Design**; very hilly maps were called "too slow" (BBS guide) |
| Mountains (chains) | 8 ± 2% | not measured | **Design** |
| Forest / jungle / marsh / oasis | 18 / 10 / 3 / 1% of eligible land | 18 / 12 / 3 / 1 | Jungle only below latitude 0.35. Forest plus jungle ≤ 45% in any 5-row band (BBS equator fix) |

### 3.5 Rivers and lakes
- **Use edge rivers, not river tiles.** Civ V and VI use edges, and our Civ VI systems need them: fresh-water housing, the crossing penalty and +5 defence, and Commercial Hub +2 adjacency. Each tile owns 3 edges (E, SE, SW) as a 3-bit mask; `hasRiver(tile, dir)` reads the neighbour for the other 3 (Unciv's model).
- River edges per landmass ≈ land / 12 + 1 (Civ VI). Sources on mountains, then hills, with no water within 4 tiles. Walk vertex to vertex toward the lowest neighbouring elevation, breaking ties toward the nearest coast; stop at water or another river; drop rivers under 4 edges.
- Desert next to a river becomes flood plains, at most 8 contiguous (BBS default). Water bodies ≤ 9 tiles are lakes (fresh water). Add 1 lake per 150 land tiles, 1 to 3 tiles each. **Design**

### 3.6 Resources (Civ VI rates on eligible land, about 85% of land; types come from the other reports)

| Category | Rate | Small C / P | Medium C / P | Large C / P | Rules |
|---|---|---|---|---|---|
| Luxury | 5.8% | 23 / 24 | 34 / 36 | 45 / 47 | Each major gets 1 regional type (unique per map) with exactly 2 copies in rings 1 to 3 (3 if its region fertility is below average), plus 1 to 2 elsewhere in its region. Add 2 random types with 3+ copies each, and 1 luxury within 2 tiles of each city-state (Civ V). Same-type copies ≥ 2 apart |
| Water luxury | 1 per 40 coast tiles | ≈2 | ≈3 | ≈4 | 1 type (2 on Large) |
| Strategic | 5.5% | 21 / 22 | 32 / 34 | 43 / 45 | Terrain weights from the Civ V frequencies (1.3). Each major gets both ancient types within 4 tiles (BBS guarantee); each later type ≥ 1 per major on the map, at most 2 top-ups (Civ V) |
| Bonus, land | 17.7% | 69 / 72 | 104 / 109 | 137 / 144 | "1 per N tiles" frequencies (Civ V) with the Civ VI adjacency penalty |
| Bonus, sea | 1 per 10 coast | | | | Fish (Civ V) |

No resource on a start tile, and in ring 1 only normalisation food bonuses (the BBS forbidden-site rule).

### 3.7 Natural wonders, city-states, villages
- **Natural wonders:** civs + 1. At least 8 apart (fallback 6), at least 5 from a major start and 3 from a city-state; the distances to the two nearest majors differ by ≤ 4 (trade report). Place the wonder with the fewest candidate sites first (Civ V); score = min(distance to the nearest wonder, 10) × 100 + rand(100) (Civ VI).
- **City-states:** at least 7 from majors and 6 from each other (Civ VI rejects ≤ 6 and ≤ 5). 1 per region first (Unciv's ratio table); the rest go to the new world or to gaps that maximise the distance to all starts. Light normalisation: up to 2 food bonuses (Unciv minor table) and 1 luxury.
- **Villages:** round(land × 0.02) (world-systems report): 9 / 10, 14 / 15 and 18 / 19. Exactly 1 at 3 to 6 tiles from each start; the rest at least 3 apart (Civ VI `GoodyRange`) and at least 3 from starts. No barbarian camps at generation.

### 3.8 Start selection (score candidates, then search combinations)
1. **Filter:** passable, no resource, fresh water or coast. Ring 1: ≤ 1 impassable, ≤ 2 water, ≤ 3 water + impassable, ≤ 2 desert, 0 snow. Rings 1 and 2: ≤ 4 tundra or snow. Not within 4 of a reserved natural-wonder site, not in the top or bottom 15% of rows, on a landmass ≥ 35 tiles, with ≥ 60 passable tiles reachable within 6 steps (no peninsula tips). Desert-bias and tundra-bias civs lift their own limit only.
2. **Score:** the Civ V site score and ring minimums (1.4), with tile classes from our yields: food = potential food ≥ 2; production = potential production ≥ 2; good = potential total ≥ 3; junk = impassable or snow.
3. **Candidates:** the top 40 per eligible landmass, at least 3 apart.
4. **Search:** every n-combination (C(40, 4) = 91,390) that meets the landmass rules and spacing D. Objective = 10 × minimum pairwise distance + lowest score − 2 × (highest − lowest score). Keep the best 50.
5. **Land share:** multi-source BFS over passable land from the starts (path distance, up to 10 steps), counting tiles with fertility ≥ 1. Require max / min ≤ 1.30.
6. **Expansion room:** greedily pack city sites (spacing 4, score ≥ 60% of the capital's) in each start's share. Require ≥ 5 per major and max / min ≤ 1.4.
7. **Assign civs:** coast-bias civs first, then other positive biases, then avoids, then random (Unciv order). Each takes the set member with the most bias tiles in rings 1 to 3; the human takes a random remaining slot. If nothing passes, D − 1 (floor 9), then regenerate the land.

### 3.9 Normalisation (after resources)
1. Remove mountains touching water within ring 5 (BBS choke fix).
2. Run Civ V production and food normalisation in full (1.4).
3. Apply BBS floors in our yields: tiles with potential food + production ≥ 4: ring 1 ≥ 2, ring 2 ≥ 3, ring 3 ≥ 4. Convert the poorest flat non-river, non-resource, non-bias tile, or add a hill.
4. Balance to the mean of all starts (rings 1 and 2): food and production within ±2, standard tiles within ±1, at most 20 changes per start, bias tiles protected (BBS).
5. Check 2 to 3 luxuries in rings 1 to 3.
6. Legendary option: +2 food bonuses and +1 luxury (Civ VI, Unciv).

### 3.10 Pipeline

| Step | Action and parameters |
|---|---|
| 0 | A string seed hashed (cyrb128) into sfc32 (bryc: sfc32 and mulberry32 are the best JavaScript PRNGs). One stream per stage, `rng(seed, "stage")`, as Unciv does, so stages stay independent. simplex-noise 4.0.3 (MIT) takes the seeded function |
| 1 | Land: fbm with 6 octaves, persistence 0.5, lacunarity 2, wavelength 0.45 W; shape per 3.3; forced edge and polar water; threshold at the (1 − land share) quantile. Validate; up to 30 noise reseeds |
| 2 | Cleanup: water ≤ 9 tiles becomes lake; islands of 1 to 2 tiles removed; coast = water next to land |
| 3 | Relief: separate fbm (4 octaves, wavelength 8). Top 8% of land become mountains, next 18% hills; 5 Unciv cellular passes. Each landmass must stay connected with mountains impassable; open passes where a chain splits off ≥ 20 tiles |
| 4 | Climate: lat = abs(row − H/2) / (H/2) + 0.08 × noise. Moisture fbm with its own seed (Red Blob). Bands and quantiles per 3.4 |
| 5 | Rivers, lakes and flood plains (3.5). Features with 1-octave noise at wavelength 3 (Unciv), quantile shares and band cap |
| 6 | Reserve natural-wonder candidate sites; starts (3.8); natural wonders and city-states (3.7) |
| 7 | Resources in order: start luxuries, city-state luxuries, regional and random luxuries, strategic guarantees, strategic fill, bonus. Then normalisation (3.9), then villages |
| 8 | Acceptance (3.11). On failure redo from step 6 with the next sub-seed (up to 20 times), then from step 1 (up to 5 times); then keep the best attempt and log it. Target: Large under 1.5 s in a Web Worker |

### 3.11 Automated fairness acceptance test (in-game and in CI over 100 seeds × sizes × types × n)

**Every map:**
1. Starts on passable land with no resource; fresh water or coast; pairwise ≥ D (≥ 9 after relaxation); each major reaches another major by land.
2. The 3.8 ring filters hold (bias exceptions included); 2 to 3 luxuries in rings 1 to 3; both ancient strategics within 4 tiles; ≥ 2 tiles with food ≥ 3 or a food bonus in rings 1 and 2.
3. Lowest site score ≥ 0.90 × highest (recomputed after normalisation). Rings 1 and 2 food and production within ±2 of the mean; standard tiles within ±1.
4. Land share max / min ≤ 1.30; expansion room ≥ 5 sites per major, max / min ≤ 1.4.
5. City-states ≥ 7 from majors and ≥ 6 apart, reachable by land or coastal. Natural wonders ≥ 8 apart (≥ 6 only if logged), ≥ 5 from starts, nearest-two-major gap ≤ 4. One village at 3 to 6 tiles from each start.
6. Land share ±2 points of target; terrain shares within tolerance; landmasses connected.

**Batch:** mean attempts < 3, p99 < 10. The human slot's mean score within 3% of the AI slots'. Terrain means within half their tolerance. Generation p99 < 1.5 s. Later, AI-only autoplay: no start slot wins more than 1.5× its share over 200 games.

### 3.12 Sight and fog

| Rule | Value | Source |
|---|---|---|
| Sight | 2 for units; 3 for Settler and the first naval recon or melee ship (Civ VI). Scout 3 is a **Design** choice, because early exploration is the most liked phase. Recon promotion +1 | Civ VI |
| Embarked units | 2 | U |
| Cities | The civ sees its own tiles plus 1 ring | Unciv |
| Heights | Flat or water 0, hill 1, mountain 2; forest or jungle add +1 to tile height only | Unciv, equivalent to Civ VI's levels |
| Line of sight | Unciv's `getViewableTiles`, ring by ring: a tile is visible if viewer height ≥ the lowest "highest height seen" among its neighbours one ring closer, or if its own height is above that value. The ring at range + 1 is visible only where taller than the viewer | Unciv, Civ VI |
| Ranged attacks | Need line of sight; range ≥ 3 may use any friendly vision | Civ V, Civ VI |
| Fog | Unexplored (black); explored (last-seen terrain, cities and improvements; no units); visible. The AI obeys fog. Optional full reveal from the first space stage | Civ series |

### 3.13 Setup and re-rolls
Show the seed. Offer "Regenerate" on setup and "New map, same settings" on turn 1. Start Quality: Balanced (default), Standard (skip 3.9 steps 3 and 4) or Legendary, as in Civ VI. Standard keeps the "weird starts" some players enjoy.

## 4. Open questions and risks
- These numbers assume Civ VI's 3-ring city (decision 5). The economy report's radius-2 model would need about 25% fewer tiles and city spacing 3.
- Continents with 2 civs on one landmass resembles Civ VI's Terra map. Separate starts need AI naval invasions, which the AI report excludes.
- No wrap departs from Civ convention; revisit after version 1.
- Hill and mountain shares (18% and 8%) and all fairness thresholds are untested design values. The batch test will show how many attempts Small maps need.
- The resource rates assume 6 to 10 types per category. With fewer types, keep the rates and raise copies per type.
- The six civs need at most one tier-1 or tier-2 start bias each, or assignment may fail (unique-civilizations report).
- Civ VI values come from the vanilla files only; the `iHighestFertility` bug is a code reading, not tested.

## 5. Sources
- Civ VI vanilla: https://github.com/mrobaczyk/civ6 (Base/Assets/Gameplay/Data/{Maps,GlobalParameters,Improvements}.xml; Base/Assets/Maps/{Continents,Pangaea}.lua; Maps/Utility/{AssignStartingPlots,TerrainGenerator,FeatureGenerator,MountainsCliffs,RiversLakes,NaturalWonderGenerator,ResourceGenerator}.lua)
- Unciv: https://github.com/yairm210/Unciv (logic/map/{MapSize,MapParameters,TileMap}.kt, tile/Tile.kt, mapgenerator/{MapGenerator,MapLandmassGenerator,MapElevationGenerator,MapGenerationRandomness,RiverGenerator,NaturalWonderGenerator}.kt, mapregions/{MapRegions,RegionStartFinder,StartNormalizer,MapGenTileData,MinorCivPlacer}.kt, resourceplacement/*.kt, models/ModConstants.kt, civilization/transients/CivInfoTransientCache.kt, jsons/Civ V - Gods & Kings/{Terrains,TileResources}.json)
- BBS: https://github.com/CivilizationVIBetterBalancedGame/BetterBalancedStarts ; guide https://docs.google.com/document/d/1mWkO9Beu6xmVuveLJnC2tI1nP9OIuL2uW2KhWEy1_5I/ ; https://steamcommunity.com/sharedfiles/filedetails/?id=2749991372 ; https://steamcommunity.com/sharedfiles/filedetails/?id=1958135962
- Wiki (via https://civilization.fandom.com/api.php): Map_(Civ5), Map_(Civ6), Sight_(Civ5), Sight_(Civ6), Start_bias_(Civ6), Natural_wonder_(Civ6), River_(Civ5), River_(Civ6), Resource_(Civ6), City_(Civ6), Fog_of_War, Starting_a_new_game_(Civ6)
- https://www.redblobgames.com/grids/hexagons/ ; https://www.redblobgames.com/maps/terrain-from-noise/ ; https://github.com/jwagner/simplex-noise.js ; https://github.com/bryc/code/blob/master/jshash/PRNGs.md
- CFC: threads 641215 (bad start poll), 643520 (Restartitis), 603234 (map type poll), 647105 (most balanced map), 640220 (map size poll), 532828 (AIs on another continent), 664877 p2 (overseas invasions), 602104 (AI forward settling), 629193 (AI settling) — https://forums.civfanatics.com/threads/<id>/
- Steam Civ VI discussions: 810218160537238002 (spawns are terrible), 154641879463388391 (AI settling in your face), 135508031954956559 (maps too crowded), 154643982162176886 (map feels cramped) — https://steamcommunity.com/app/289070/discussions/0/<id>/
- Search summary only: the Canada "restarting 10 times" quote and the Mali desert threads.
