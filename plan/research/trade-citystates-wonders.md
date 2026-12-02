# Trade routes, roads, city-states and natural wonders

Research for the compact Civ VI-like (2 to 4 civilizations, about 200 turns). Flags: **V** = confirmed in a source read this session; **U** = recalled, not confirmed. Wiki pages were read as wikitext through the Fandom MediaWiki API (the normal page fetch returned HTTP 402). Reddit was not reachable from the search tool, so player feedback comes from CivFanatics threads, one GameRant article, the Better Balanced Game (BBG) mod site and search-result summaries (marked "summary only" where the page itself was not opened).

Assumption used throughout: per-turn yields stay at Civ VI magnitudes and the 200-turn pacing is achieved by scaling costs. If the economy report scales yields instead, multiply every yield below by the same factor. Time values are scaled by 200/500 = 0.4 from Civ VI standard speed.

## 1. Franchise reference

### 1.1 Trade routes

| Rule | Value | Game / ruleset | Flag |
|---|---|---|---|
| Capacity, base | 1 from the Foreign Trade civic | Civ VI | V |
| Capacity, per city | +1 per city with Commercial Hub or Harbor, not cumulative in one city; from Rise and Fall the Market or Lighthouse is required | Civ VI | V |
| Capacity, other | +1 each: Colossus, Great Zimbabwe, several Great Merchants | Civ VI | V |
| Capacity | 8 technologies give +1 slot each (one or two per era), plus Colossus and Petra | Civ V BNW | V |
| Trader | 40 production, 160 gold, progressive cost, moves 1 tile per turn on a route | Civ VI | V |
| Caravan / Cargo Ship | 75 / 100 production; move 2 / 4 tiles per turn; not controllable while on a route | Civ V BNW | V |
| Range | Land 15, sea 30; each own Trading Post on the way resets the range (+15) | Civ VI | V |
| Range | Land 10, sea 20; +50% with Caravansary or Harbor; more with later techs | Civ V BNW | V |
| Range | Land 10/15/20 and sea 30/45/60 by age | Civ VII | V |
| Duration | Minimum 21 turns, ends when the trader is back home (4-tile route 24 turns, 10-tile route 40 turns); Gathering Storm adds 10/20/30 turns by world era | Civ VI standard | V |
| Duration | Routes do not expire; removed only by age change, war or plunder | Civ VII | V |
| Duration | 30 turns | Civ V BNW standard | U |
| Trading Post | Created in origin and destination when a route completes; +1 gold to every own route through that city | Civ VI | V |
| One route per pair | Only one route from city A to city B at a time | Civ VI | V |
| Yields go to | The origin city; they update as the destination adds districts; they start the turn the route is set | Civ VI | V |
| Sea routes | Gold doubled compared with land | Civ V BNW | V |
| Destination side | Destination owner also gains gold (Civ V); receiver gains 2/3/4 gold by age (Civ VII); nothing in Civ VI | Civ V, VII | V |
| War | Routes to the enemy are cancelled, traders return and are reassigned, not lost | Civ VI | V |
| Plunder | Enemy or barbarian unit enters the trader's tile: trader destroyed, plunderer gains gold, the move ends the unit's turn | Civ VI | V (amount U) |
| Side effects | Lays roads; religious pressure 0.5 each way; +1 diplomatic visibility; +25% tourism | Civ VI | V |

Civ VI yield per district at the destination (V):

| Destination has | Domestic route gives origin | International route gives origin |
|---|---|---|
| City Center (always) | 1 food, 1 production | 3 gold |
| Campus | 1 food | 1 science |
| Holy Site | 1 food | 1 faith |
| Theater Square | 1 food | 1 culture |
| Entertainment Complex | 1 food | 1 food |
| Encampment | 1 production | 1 production |
| Industrial Zone | 1 production | 1 production |
| Commercial Hub | 1 production | 3 gold |
| Harbor | 1 production | 3 gold |

Civ VI adds flat bonuses through policy cards: Caravansaries +2 gold, Triangular Trade +4 gold +1 faith, Collectivization +4 food on domestic routes (V).

### 1.2 Roads

| Rule | Value | Game | Flag |
|---|---|---|---|
| Who builds | Traders as they travel; Military Engineer (2 charges, 1 tile per charge) | Civ VI | V |
| Free roads | Every district, city center and wonder tile has a road | Civ VI | V |
| Ancient road | Terrain costs 1 movement point; river crossing still penalised | Civ VI | V |
| Classical road | Bridges: river crossing costs 1 | Civ VI | V |
| Industrial road | 0.75 per tile | Civ VI | V |
| Modern road | 0.5 per tile | Civ VI | V |
| Railroad | 0.25 per tile, built by Military Engineer for 1 iron + 1 coal | Civ VI Gathering Storm | V |
| Upgrade | Roads in own territory upgrade on reaching the era | Civ VI | V |
| Worker roads | Need The Wheel; 1 gold per tile per turn upkeep (railroad 2) | Civ V | V |
| Road speed | 0.5 per tile, 1/3 with the improved-roads tech, railroad 0.1; the speed is a property of the moving civ | Unciv (Civ V rules) | V |
| City connection gold | 1.1 x city population + 0.15 x capital population - 1 | Civ V | V |

### 1.3 City-states

| Rule | Value | Game | Flag |
|---|---|---|---|
| Count | Duel 3, Tiny 6, Small 9, Standard 12 by default (1.5 per civilization) | Civ VI | V |
| Types | Scientific, Cultural, Religious, Trade, Militaristic, Industrial | Civ VI | V |
| 1 envoy | +2 of the type's yield in the capital (+4 gold for Trade; Militaristic +2 production toward units; Industrial +2 production toward buildings, districts, wonders) | Civ VI vanilla | V |
| 3 envoys | +2 (Trade +4) in every district of the matching type | Civ VI vanilla | V |
| 6 envoys | A further +2 (Trade +4) in every such district | Civ VI vanilla | V |
| Suzerain | At least 3 envoys and strictly more than anyone else; ties give no suzerain | Civ VI | V |
| Suzerain gets | Unique bonus, the city-state's luxury and strategic resources, vision, the city-state joins its wars and peace | Civ VI | V |
| Levy | Gold equal to the total production cost of its military units; control for 30 turns | Civ VI | V |
| Influence | 1 per turn (100 per envoy) with no government; then 3 per turn/100 for 1 envoy; 5 per turn/150 for 2; 7 per turn/200 for 3 | Civ VI | V |
| Other envoys | First civ to meet: +1; each completed quest: +1; 13 civics grant 1, 2 or 3 each | Civ VI | V |
| Quests | One on meeting, a new one on era change; types: train unit, build district, trigger eureka, recruit great person, send trade route, destroy barbarian outpost within 5 tiles, convert | Civ VI | V |
| Banking | Envoys may be held unassigned | Civ VI | V |
| War on city-state | Removes all your envoys there | Civ VI | V |
| Liberation | 3 envoys up to Medieval, 6 in Renaissance/Industrial, 9 later | Civ VI | V |
| Walls | City-states start with Ancient Walls on Immortal and above | Civ VI Gathering Storm | V |
| Influence scale | Friend at 30, Ally at 60, decays 1 per turn toward 0; only one Ally | Civ V | V |
| Gold gifts | Influence = gold^1.01 / 9.8, reduced by up to two thirds as the game progresses, rounded down to 5 | Unciv, citing the Civ V DLL | V |
| Type bonuses | Cultured 3/6/13 culture as friend by era, doubled as ally; Maritime +2 food in capital, ally +1 food in every city; Militaristic a unit about every 20 (17) turns | Unciv (Civ V G&K rules) | V |
| Meeting | 15 gold, doubled for the first civ | Civ V | V |

Suzerain bonuses used as models (Civ VI, V): Geneva +15% science while at peace; Antananarivo +2% culture per great person, cap 30%; Zanzibar two unique luxuries worth 6 amenities each; Mogadishu traders immune to plunder on water; Kabul double experience from battles you start; Brussels +15% production toward wonders; Auckland +1 production on worked shallow water, +1 more in the Industrial era; Valletta city-center and Encampment buildings and walls purchasable with faith; Jerusalem (vanilla) converts to your religion and spreads it like a holy city. BBG 7.5 changes (V): Geneva becomes "eurekas give +5% more"; Zanzibar 4 amenities each; Mogadishu immune everywhere and +2 gold on international routes; Singapore simplified to +2 production per international route.

### 1.4 Natural wonders

| Rule | Value | Game | Flag |
|---|---|---|---|
| Count | 2 to 7 by map size (number of continents + 1) | Civ VI | V |
| Spacing | At least 8 hexes apart | Civ VI | V |
| Size | 1 to 4 tiles; passable wonders give yields on their own tiles, impassable ones give yields to adjacent tiles | Civ VI | V |
| Discovery | +1 era score, +3 for the first civ in the world; recon units gain experience | Civ VI Rise and Fall | V |
| Discovery | Permanent happiness per wonder found (+1 in Unciv); El Dorado gives 500 gold to the first finder | Civ V / Unciv | V |
| Tiles | Cannot be improved or built on; major Holy Site adjacency | Civ VI | V (the +2 value is U) |

| Wonder | Civ VI effect (V) | BBG 7.5 version (V) |
|---|---|---|
| Mount Kilimanjaro, 1 tile, impassable | +2 food to adjacent tiles | same |
| Torres del Paine, 2 tiles, impassable | Doubles base terrain yields of adjacent tiles | same |
| Great Barrier Reef, 2 coast tiles, passable | 3 food, 2 science; major Campus adjacency | 3 food, 1 production, 2 science |
| Matterhorn, 1 tile, impassable | +1 culture adjacent; land units that move next to it ignore hills and get +3 strength on hills | drops the +3 strength |
| Crater Lake, 1 tile, passable | 5 faith, 1 science, fresh water | 2 food, 2 science, 5 faith |
| Uluru, 1 tile, impassable | +2 culture, +2 faith adjacent | same |
| Paititi, 3 tiles, impassable | +2 culture, +3 gold adjacent; +4 gold on the owning city's international routes | +1 culture, +1 gold adjacent; route bonus kept |
| Giant's Causeway | +5 strength to land units that visit | +3, when attacking only |
| Chocolate Hills, Gobustan, Pantanal, Eye of the Sahara | weak on-tile yields | all raised and given food |
| Cerro de Potosi | 10 gold on the tile (Civ V) | +1 production, +3 gold adjacent |

## 2. Player feedback

**Trade routes**
- Consensus: expiry and re-assignment is the main complaint. "Constantly having to reset trade routes", "click fest at the end game", "micromanagement nightmare"; requests for auto-renew, a repeat button, or routes with no expiry after a minimum period (about 8 posters, CivFanatics "Rework trade routes"). Repeated two years later: "Why can't trade routes auto renew?", with a cooldown suggested to prevent abuse; Beyond Earth had an auto-renew checkbox ("Do trade routes need an overhaul?").
- The Better Trade Screen mod exists to fix this: repeat route, repeat best route, cancel automation, sorting by yield, correct turns remaining; "Auto resume is a must."
- Consensus: duration is too long early. A 10-tile route locks a trader for 40 turns; "40 turns is crazy". Interrupting routes is split: some want it at any time, others say the lock prevents quick trading-post and quest abuse.
- Consensus (2016): domestic routes beat international ones; players want the two kinds to feel distinct and want both ends of an international route to benefit, as in Civ V (about 7 posters). By 2018 one expert said the opposite for high-level play, so the balance point is narrow.
- Praise: yields that depend on destination districts; roads that "grow organically"; trading posts enabling long routes.
- Complaint: traders are the only practical road source ("make a crappy trade route just to make a road"); early roads feel weak; players want a road between their own cities for troops.
- Minority: replace trader units with an abstract capacity screen.

**City-states**
- Civ V gold-buying is widely criticised as pay-to-win: "once I have enough gold, I can dominate all the City-States"; GamesBeat's Brave New World review says easier gold made buying allegiance easier (summary only). Civ VI envoys are credited with removing this.
- Counter-view: Civ VI city-states feel like "an afterthought", a contest of counts; Civ V's felt more alive because of frequent quests (summary only).
- Suzerain bonuses named as best by 4 or more posters: Auckland, Stockholm, Valletta, Buenos Aires, Zanzibar, Brussels; by 3: Nan Madol, Kabul, Yerevan. Liked ones are broadly useful and simple. Geneva is called "ripe for a nerf". Many others are called situational or "borderline useless"; Industrial and Militaristic type bonuses are rated poor.
- AI competition: the AI banks envoys and flips city-states right after the player levies ("very annoying"); a log check found it "is not an AI cheat"; one player with 20 envoys could not displace an AI, another holds half the city-states on Deity.
- The first-meet envoy is valued (4 gold per turn from a Trade city-state on turn 10) and drives early scouting.

**Natural wonders**
- Top-rated wonders give yields to adjacent tiles or bonuses that need no worked tile: Mount Roraima, Piopiotahi, Torres del Paine, Great Barrier Reef (GameRant S tier); Zhangye Danxia, Pamukkale, Paititi (CivFanatics elimination thread).
- Worst-rated: on-tile yields without food on tiles that cannot be improved (Cliffs of Dover "the worst by a mile", Gobustan); wonders in bad terrain (Eye of the Sahara "utterly useless", desert wonders in general); wonders locked behind mountains (Everest); wonders too far out to sea (Bermuda Triangle). BBG's fix is to add food and production to on-tile wonders.
- Balance problem: a strong wonder next to a start decides games ("Find it early and you've won the game" on Paititi; Zhangye Danxia "devastating"; Matterhorn "game breaking good at the start"). BBG cut Paititi's adjacent yields and the unit bonuses.
- Unit bonuses for visiting are remembered as highlights ("game-changer" early).

## 3. Recommendations for our game

### 3.1 Trade routes

| Item | Rule | Derivation |
|---|---|---|
| Unlock | Trader and capacity 1 at the Ancient trade technology chosen by the tech-tree report (suggested: The Wheel) | Civ VI Foreign Trade; Civ V first slot in the Ancient era |
| Capacity | 1 + 1 per city that has a Commercial Hub or a Harbor (one per city). Wonders and great people may add +1 each | Civ VI vanilla rule; the building requirement of Rise and Fall is dropped because "the market takes forever" |
| Trader unit | Civilian, 40 production on the Civ VI cost scale (same as a Warrior, U), +10 per trader already owned (our choice); purchase at the normal gold rate | Civ VI 40 production / 160 gold |
| Range | Budget of 20 points per leg: a land tile costs 2, a water tile costs 1 (10 land or 20 sea). A leg starts at the origin or at any city holding one of your trading posts | Civ V base 10/20; Civ VI relay rule. Lower pair chosen because the map is smaller than Civ VI Standard |
| Sea legs | Need the sea-trade technology (Celestial Navigation equivalent); both cities must be coastal or have a Harbor | Civ VI |
| Destinations | Own cities, city-states, cities of civs not at war with you; the city must be discovered and a path through revealed tiles must exist; one route per origin-destination pair; borders never block traders | Civ VI, Civ V |
| Duration | Routes never expire. A route can be changed after a 10-turn lock. Changing origin is instant | 21 turns x 0.4 = 8.4, rounded to 10; answers the auto-renew demand and keeps the anti-abuse lock |
| Trading post | Created in the destination city once a route to it has run 10 turns; permanent | Civ VI creates it on completion |
| Movement | The trader shuttles along the path at 2 land tiles or 4 water tiles per turn | Civ V speeds; Civ VI's 1 tile x 2.5 pacing factor |
| War or lost city | Route cancelled, trader returns to its origin city idle | Civ VI |
| Plunder | An enemy or barbarian military unit entering the trader's tile destroys it and gains 50 gold (Ancient, Classical), 100 (Medieval, Renaissance) or 150 (Industrial, Modern); the move ends its turn | Civ VI rule; amounts are our choice |
| Idle traders | Appear in the needs-orders queue. Each trader has an Automate toggle that picks the best route with the AI scoring in 3.5 | Better Trade Screen "repeat best route" |
| Interface | One trade panel: every route, its yields, lock turns left, a Change button; route picker sorted by total yield with per-yield sorting | Better Trade Screen |

Yield formula (all yields go to the origin city; recomputed every turn):

- **Domestic**: food = 1 + number of {Campus, Holy Site, Theater Square, Entertainment Complex} in the destination; production = 1 + number of {Encampment, Commercial Hub, Harbor, Industrial Zone} in the destination; +1 food and +1 production once the owner reaches the Renaissance era. Omit districts the game does not have.
- **International** (other civs and city-states): gold = 3 + 3 if the destination has a Commercial Hub + 3 if it has a Harbor + 2 if the path uses any water tile + 1 per own trading post in a city on the path (destination included) + 1 per era the owner is past Ancient (0 to 5). Also +1 science per Campus, +1 culture per Theater Square, +1 faith per Holy Site, +1 production per Encampment and per Industrial Zone, +1 food per Entertainment Complex in the destination.
- **Destination side**: the owner of the destination city gains 2 gold per incoming foreign route, and both civs get a small positive attitude modifier while the route runs (size set by the diplomacy report; count at most 2 routes).
- Religion hook: a route adds religious pressure in both directions (value from the religion report).

Derivation: the district table is Civ VI's unchanged. The era term replaces policy cards (Caravansaries +2, Triangular Trade +4). The water term stands in for Civ V's doubled sea gold and the Gathering Storm water bonus. Destination gold follows Civ V and Civ VII and the "both sides should benefit" feedback. Expected values: early international route 3 to 6 gold; Industrial-era route to a developed city 12 to 16 gold plus 1 to 3 science, culture or faith; domestic route 3 to 5 food and 3 to 5 production. Domestic stays the tool for growing a new city, international the source of gold and goodwill.

### 3.2 Roads

| Tier | From era | Effect |
|---|---|---|
| 1 Track | Ancient | Moving from road tile to road tile costs 1 movement point whatever the terrain or feature; river crossings keep their penalty |
| 2 Road | Classical | River crossings between road tiles cost nothing extra |
| 3 Paved road | Renaissance | 0.5 movement point per tile |
| 4 Highway | Modern | 0.25 movement point per tile (cut first if scope is tight) |

- A tile only stores "has road". The tier used is the moving unit's own civilization's tier (Unciv does this); no per-tile upgrades.
- Traders lay a road on every land tile they enter. City centers and districts have a road. Roads are neutral, need no upkeep and cannot be pillaged.
- Builders get a "Build road" action from the trade technology: it uses the builder's whole turn and no build charge. This answers the complaint that a route is the only way to get a road.
- Derivation: Civ VI's four tiers, moved earlier for six eras; 0.75 is skipped because a 2-movement unit gains no extra tile from it; 0.25 is the Gathering Storm railroad value.

### 3.3 City-states

| Item | Rule | Derivation |
|---|---|---|
| Count | 3, 5, 6 for 2, 3, 4 civilizations, drawn from the pool of 8 with no type repeated until all six types are used | Civ VI 1.5 per civ (Duel 3, Tiny 6) |
| Start | Founded on turn 1 with Walls, one melee and one ranged unit; never settles; builds its type's district first | Gathering Storm gives walls on high difficulty; early capture is the known exploit |
| Army | Cap of 2 units in Ancient, 3 in Classical to Renaissance, 4 later; units match the average era of the major civs; they stay within 3 tiles of its border | Civ V: follows the general tech level |
| Influence | 2 points per turn in Ancient and Classical, 3 in Medieval and Renaissance, 4 in Industrial and Modern; 40 points = 1 envoy; about 15 envoys in 200 turns, the first on turn 20 | Civ VI rates scaled by 0.4 give one envoy per 40, 13, 6 and 4 turns; flattened because there are no governments |
| Other envoys | +1 free envoy on entering each new era (5); +1 placed in a city-state for the first civ to meet it; +1 placed for each completed quest | Era envoys replace the 26 envoys from civics; total about 30 per game for 6 city-states, the Civ VI density of about 5 per city-state |
| No gold gifts | Envoys cannot be bought | Civ V pay-to-win criticism |
| Quests | One per civ per city-state, issued on meeting and again each time the civ enters a new era if none is active. Types: send a trade route there; destroy a barbarian camp within 5 tiles of it; trigger the eureka for a named technology; build a named district; recruit a great person of a named type | Civ VI list; keeps city-states "alive" |
| Banking | Envoys may be held; assignment is permanent | Civ VI |
| Thresholds | 1, 3 and 6 envoys | Civ VI |
| Suzerain | At least 3 envoys and strictly the most. Gains the unique bonus, the city-state's luxury and strategic resources and vision of its territory; the city-state joins the suzerain's wars and makes peace when the suzerain does or changes | Civ VI |
| Levy (optional) | Gold equal to the summed production cost of its military units; control for 12 turns | Civ VI, 30 turns x 0.4 |
| War | Declaring war on a city-state removes all your envoys and gives a negative modifier with every civ that has envoys there. A captured city-state can be liberated: the liberator gets 3 envoys (6 from the Renaissance) | Civ VI |

Type bonuses (Civ VI vanilla values):

| Type | District | 1 envoy (capital) | 3 envoys (each matching district) | 6 envoys (each matching district) |
|---|---|---|---|---|
| Scientific | Campus | +2 science | +2 science | +2 more |
| Cultural | Theater Square | +2 culture | +2 culture | +2 more |
| Religious | Holy Site | +2 faith | +2 faith | +2 more |
| Trade | Commercial Hub | +4 gold | +4 gold | +4 more |
| Militaristic | Encampment | +2 production toward units | +2 toward units | +2 more |
| Industrial | Industrial Zone | +2 production toward buildings, districts, wonders | +2 | +2 more |

The pool of 8 (rename any that collide with a civilization's city list):

| City-state | Type | Suzerain bonus | Source and change |
|---|---|---|---|
| Geneva | Scientific | +10% science in all your cities while you are at war with no major civilization | Civ VI +15%, "ripe for a nerf" |
| Antananarivo | Cultural | +3% culture per great person you have recruited, up to +30% | Civ VI +2% each; fewer great people in 200 turns |
| Jerusalem | Religious | You may buy Walls and city-center and Encampment buildings with faith | Civ VI Valletta, a top-rated bonus; gives faith a use without a religious victory |
| Zanzibar | Trade | Two unique luxury resources, each working like a normal luxury | Civ VI 6 amenities each, BBG 4 |
| Mogadishu | Trade | Your traders cannot be plundered; +2 gold on your international routes | BBG version |
| Kabul | Militaristic | Your units earn double experience in battles they start | Civ VI unchanged |
| Brussels | Industrial | +15% production toward wonders | Civ VI unchanged |
| Auckland | Industrial | +1 production on worked coast tiles, +1 more from the Industrial era | Civ VI unchanged; supports naval play |

### 3.4 Natural wonders

General rules:
- Count: civilizations + 1 (3, 4 or 5 per game), drawn from the seven below. Civ VI uses 2 to 7 by map size.
- Placement: at least 8 tiles between wonders (6 if the map cannot fit 8); at least 5 tiles from any major start and 3 from a city-state; the distances to the two nearest major starts differ by at most 4 tiles where possible; at least 3 passable land tiles adjacent and reachable.
- Wonder tiles cannot be improved or hold districts. Impassable wonders cannot be worked; adjacent-tile bonuses apply to whoever works the tile. Each wonder tile gives +2 adjacency to a Holy Site.
- Discovery (a wonder tile becomes visible): +1 era score, +3 for the first civ in the world; a recon unit that makes the discovery gains 10 experience; the first civ also gains 50 gold (our choice, after El Dorado). Show a full-screen reveal.

| Wonder | Tiles | Placement | Effect | Source and change |
|---|---|---|---|---|
| Mount Kilimanjaro | 1, impassable, counts as mountain | Alone on grassland or plains | Adjacent tiles +2 food | Civ VI unchanged |
| Torres del Paine | 2, impassable | Not in desert, tundra or snow | Adjacent tiles: base terrain yields doubled (not features, resources or improvements) | Civ VI unchanged, S tier |
| Great Barrier Reef | 2 coast, passable, workable | Coast within 2 tiles of land | Each tile 3 food, 1 production, 2 science; +2 adjacency to a Campus | BBG values |
| Matterhorn | 1, impassable, counts as mountain | In or beside hills | Adjacent tiles +1 culture; land military units ending a move adjacent permanently pay 1 movement point for hills and get +3 strength on hills | Civ VI unchanged; open to every civ that visits |
| Crater Lake | 1 lake, workable | Inland, not desert | Tile yields 2 food, 1 science, 5 faith; fresh water | Civ VI plus the BBG food fix |
| Cerro de Potosi | 1, impassable, counts as mountain | Hills or plains | Adjacent tiles +2 gold; a city owning an adjacent tile gets +3 gold on each international route it sends | Paititi's route bonus (+4) reduced; adjacent gold between Civ VI Paititi (+3) and BBG (+1) |
| Uluru | 1, impassable | Desert, with at least 3 adjacent non-desert or floodplain tiles | Adjacent tiles +2 culture, +2 faith | Civ VI unchanged; placement rule fixes the "desert wonders are useless" complaint |

### 3.5 AI behaviour

**Traders**
1. If trade capacity exceeds traders owned, add a Trader to a city's build list with the same priority as a Builder.
2. Score every valid route as the sum of yield x weight: gold 1.0, food 1.0 (1.5 if the origin city has fewer than 4 population), production 1.5, science 1.5, culture 1.5, faith 0.75; multiply the yield matching the AI's victory focus by 1.5. Add 3 if origin and destination are both its own cities with no road between them; add 2 for a route to a civ it is friendly with; subtract 5 if the path passes within 2 tiles of a known barbarian camp; exclude civs it plans to attack within 10 turns.
3. Assign the best route. Every 10 turns, after the lock, switch only if another route scores at least 25% higher.
4. When a route is cancelled, reassign at once with the same scoring. At war, military units next to an enemy trader plunder it.

**Envoys**
1. Place an envoy as soon as it is earned unless rule 4 applies.
2. Score each met city-state: 10 if this is its first envoy there; 6 if it reaches 3; 5 if it reaches 6; +8 if the envoy makes it suzerain or breaks a rival's suzerainty; +4 if it is suzerain and a rival is within 1 envoy; x1.5 if the type matches its victory focus (Scientific for science, Cultural for culture, Militaristic or Industrial for domination); -3 if the city-state is closer to a rival's capital than to its own. Highest score wins.
3. Send a trader or a unit to complete a quest only if the cost is under 10 turns of the unit's time.
4. On the two higher difficulties, an AI that is suzerain of a contested city-state keeps one envoy banked to retake it.
5. The AI never declares war on a city-state; it fights one only when at war with its suzerain. The AI's influence rate takes the same difficulty bonus as its other yields and no hidden extras.

## 4. Open questions and risks

- Map dimensions are not known here. A 20-point range suits a map about 40 to 60 tiles wide; recheck against the map report, and keep the 8-tile wonder spacing only if 5 wonders fit.
- Technology names, the final district list and the cost scale come from other reports; the yield table drops rows for missing districts.
- The domestic versus international balance was contested in Civ VI for years. The era term (+1 gold per era) and the Renaissance domestic bump are the two tuning knobs; test with AI-only runs.
- With 2 civilizations there are only 4 foreign destinations owners (1 civ and 3 city-states); the one-route-per-pair rule may push late routes to domestic. Probably fine, needs a playtest.
- About 30 envoys per game is an estimate; quest completion rates decide it. If one civ routinely holds every city-state, raise the envoy cost from 40 to 50.
- "Enter a new era" must mean the civ's own era (as in vanilla Civ VI) unless the golden-age report defines world eras; road tiers, influence rate, era envoys and quests all depend on this.
- Free builder roads could be spammed. They are harmless (no yield, roads are neutral) but if playtests disagree, charge 1 build charge per 3 road tiles.
- Uluru (+4 yields on up to 6 tiles) and Torres del Paine are the strongest wonders; the start-distance rule is the main safeguard. Matterhorn's permanent unit bonus favours whoever is nearest.
- Jerusalem's bonus needs a faith purchase price; use the religion report's rate, or the gold price if none exists.
- Levy needs temporary unit ownership; it is optional and should be the first cut.
- Not verified this session: Civ V route duration (30 turns), Civ VI plunder gold amount, natural wonder count per map size, the +2 Holy Site adjacency value, the Warrior cost of 40, the envoy value (1) of the first four envoy civics.
- Reddit could not be read, so r/civ opinion is missing; the CivFanatics sample is small (5 to 20 posters per thread).

## 5. Sources

Wiki (read through `https://civilization.fandom.com/api.php?action=parse&prop=wikitext&page=...`):
- https://civilization.fandom.com/wiki/Trade_Route_(Civ6)
- https://civilization.fandom.com/wiki/Trader_(Civ6)
- https://civilization.fandom.com/wiki/Trading_Post_(Civ6)
- https://civilization.fandom.com/wiki/Road_(Civ6)
- https://civilization.fandom.com/wiki/Railroad_(Civ6)
- https://civilization.fandom.com/wiki/Movement_(Civ6)
- https://civilization.fandom.com/wiki/Combat_(Civ6)
- https://civilization.fandom.com/wiki/Commercial_Hub_(Civ6), https://civilization.fandom.com/wiki/Harbor_(Civ6), https://civilization.fandom.com/wiki/Market_(Civ6), https://civilization.fandom.com/wiki/Lighthouse_(Civ6)
- https://civilization.fandom.com/wiki/City-state_(Civ6)
- https://civilization.fandom.com/wiki/Envoy_(Civ6)
- https://civilization.fandom.com/wiki/Suzerain_(Civ6)
- https://civilization.fandom.com/wiki/List_of_city-states_in_Civ6
- https://civilization.fandom.com/wiki/Natural_wonder_(Civ6)
- https://civilization.fandom.com/wiki/List_of_natural_wonders_in_Civ6
- https://civilization.fandom.com/wiki/International_trade_route_(Civ5)
- https://civilization.fandom.com/wiki/Trade_route_(Civ5)
- https://civilization.fandom.com/wiki/Caravan_(Civ5), https://civilization.fandom.com/wiki/Cargo_Ship_(Civ5), https://civilization.fandom.com/wiki/Caravansary_(Civ5), https://civilization.fandom.com/wiki/Harbor_(Civ5)
- https://civilization.fandom.com/wiki/Road_(Civ5), https://civilization.fandom.com/wiki/Railroad_(improvement)_(Civ5)
- https://civilization.fandom.com/wiki/City-state_(Civ5), https://civilization.fandom.com/wiki/Influence_(Civ5)
- https://civilization.fandom.com/wiki/Natural_wonder_(Civ5), https://civilization.fandom.com/wiki/List_of_natural_wonders_in_Civ5
- https://civilization.fandom.com/wiki/Trade_Route_(Civ7)

Code and mods:
- Unciv, master branch: https://github.com/yairm210/Unciv (files `CityStateFunctions.kt`, `DiplomacyManager.kt`, `RoadStatus.kt`, `MovementCost.kt`, `CivInfoStatsForNextTurn.kt`, `CityStats.kt`, `jsons/Civ V - Gods & Kings/CityStateTypes.json`, `Quests.json`)
- Better Balanced Game 7.5: https://civ6bbg.github.io/en_US/natural_wonder_7.5.html, https://civ6bbg.github.io/en_US/city_states_7.5.html, https://civ6bbg.github.io/en_US/misc_7.5.html
- Better Trade Screen: https://forums.civfanatics.com/threads/better-trade-screen-gathering-storm-update-released.602636

Player feedback (opened):
- https://forums.civfanatics.com/threads/rework-trade-routes.606912
- https://forums.civfanatics.com/threads/do-trade-routes-need-an-overhaul.632095/
- https://forums.civfanatics.com/threads/best-city-state-suzerain-bonus.629292/
- https://forums.civfanatics.com/threads/city-states-what-they-are-and-how-to-exploit-them.603781/
- https://forums.civfanatics.com/threads/envoy-ai-cheat.647337
- https://forums.civfanatics.com/threads/natural-wonder-elimination-thread.662306/
- https://gamerant.com/civilization-6-natural-wonder-tier-list-best-worst-good-bad/

Player feedback (search-result summary only, page not opened):
- https://forums.civfanatics.com/threads/diplomacy-is-one-dimensional-heres-how-to-fix-it.611433
- https://forums.civfanatics.com/threads/city-state-revision.455108
- https://gamesbeat.com/civilization-v-brave-new-world-review/
- https://steamcommunity.com/workshop/filedetails/discussion/873246701/4358998752036228975
