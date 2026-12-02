# Loyalty, golden and dark ages, eurekas, great people

Web tools worked. **V** = confirmed in a source read this session; **U** = recalled or search excerpt only. "R&F XML" = Firaxis Rise and Fall data files mirrored in GitHub Swiftwork/civ6-explorer. "GS extract" = Gathering Storm tables generated from an install by GitHub j1m5s3/Sovereign (third party; game version not stated). "Wiki" = civilization.fandom.com wikitext via the MediaWiki API.

## Franchise reference

### Loyalty (Civ VI Rise and Fall / Gathering Storm)

| Rule | Value | Source | Flag |
|---|---|---|---|
| Scale | 0 to 100 per city (LOYALTY_START 100, MAXIMUM 100) | R&F XML | V |
| Levels | Loyal 76-100: no penalty. Wavering 51-75: growth x0.75, all yields -25%. Disloyal 26-50: growth x0.25, yields -50%. Unrest 0-25: no growth, yields -100% | Wiki Loyalty; GS extract | V |
| Revolt | At 0 while the per-turn change is negative, the city becomes a Free City | Wiki | V |
| Citizen pressure | Domestic = AgeFactor x sum(pop x (10 - distance)); Foreign = same per foreign civ, using that civ's age. Only cities within 9 tiles count; a city counts itself at distance 0. Free Cities and city-states exert none. Each capital citizen adds 1 more (CITIZEN_IDENTITY_PRESSURE_CAPITAL 1) | Wiki; R&F XML (radius cutoff 10) | V |
| Age factor | Normal 1.0, Dark 0.5, Golden or Heroic 1.5 | Wiki Loyalty and Age | V |
| Net pressure | 10 x (Domestic - Foreign) / (min(Domestic, Foreign) + 0.5), capped at +/-20. Equivalent to the XML: neutral ratio 1.0 gives 0, ratio 3.0 gives the 20 maximum | Wiki; R&F XML (MAX_LOYALTY 20, MAX_RATIO 3.0, NEUTRAL_RATIO 1.0) | V |
| Amenities | Ecstatic +6, Happy +3, Content 0, Displeased -3, Unhappy or worse -6 (GS tiers: happy at +3..+4 surplus, ecstatic +5) | Wiki; GS extract | V |
| Governor | +8 in its city, from assignment; Victor +4 within 9 tiles (GS); Amani +2 / -2 within 9 tiles | Wiki | V |
| Garrison-type sources | Limitanei +2; Martial Law +2 (GS +4); Persia +5; Zulu +3 (+5 Corps/Army); all need a garrison | Wiki | V |
| Occupation | R&F: -5 in an occupied city, negated by a garrison (IDENTITY_PER_TURN_FROM_OCCUPATION -1..-5). GS: replaced by a penalty scaled by grievances with the founder (multiplier 25, max 10) | Wiki; R&F XML; GS extract | V |
| Other | Monument +1; Government Plaza +8; Colosseum +2 within 6 tiles; religion you founded followed +3, not followed -3; starvation -4; Statue of Liberty locks 100 within 6 tiles | Wiki; R&F XML | V |
| After transfer | Captured in combat: 50. Liberated to original owner: 100. Joined by loyalty: 100 | R&F XML | V |
| Free City | Hostile to all; trains units of the last owner's era; +10 base loyalty (city-states +20); joins the civ with most pressure, which may accept or reject (reject bars it for the game) | Wiki; R&F XML | V |

### Ages and era score

| Rule | Value | Source | Flag |
|---|---|---|---|
| World era | All civs change age together. A 10-turn countdown starts when at least half the civs reach the next era, or on the era's minimum/maximum length | Wiki Era; R&F XML NEXT_ERA_TURN_COUNTDOWN 10 | V |
| Era length | Minimum 40, maximum 60 turns per world era (standard speed, 500-turn game) | R&F XML Expansion1_Eras.xml | V |
| Thresholds | Dark below 12, Golden at 24 or more, plus 1 per city at the start of the age, +5 per past Golden, -5 per past Dark. Counted from the score at the era change; excess is lost | R&F XML (12 / 24 / 1 / +5 / -5); wiki text | V |
| Later values | GS extract shows 14 / 28 and an Ancient-era shift of -3; a GS file copied in another mod shows 12 / 24. Patch that changed it not identified | GS extract; luul11 mod copy | V (both read; conflict) |
| Shift wording | Parameter is THRESHOLD_SHIFT_PER_PAST_GOLDEN_AGE; whether it counts all past ages or only the last is ambiguous in every source read | R&F XML, wiki | V / ambiguity |
| Effects | Golden: loyalty x1.5 plus the chosen dedication's golden bonus. Dark: loyalty x0.5, Dark Age policy cards, lower next thresholds. Heroic (Golden reached from Dark): three golden dedication bonuses | Wiki Age | V |
| Dedications | Pick 1 (Heroic 3) at each world era; COMMEMORATE_BASE_CHOICES_ALLOWED 1, OPTIONS_MAX 3. Normal/Dark version gives era score, Golden version gives a bonus and no score | R&F XML; wiki | V |
| Dedication list | 12 in GS, 4 offered per era from era-gated sets: Monumentality, Free Inquiry, Pen Brush and Voice, Exodus of the Evangelists, Hic Sunt Dracones, Reform the Coinage, Heartbeat of Steam, To Arms!, plus 4 late-era ones. Values used are quoted in section 2 | Wiki; GS extract | V |
| Moment values | 0 to 5 each, about 140 moment types; values used are in the "Civ VI" column of the section 2 table | R&F XML Moments; GS extract | V |
| Taj Mahal | Extra era score on moments worth 2+ | Wiki | V |
| Dramatic Ages mode | No Normal or Heroic ages; a dark age revolts 5-40% of the human's cities; Free Cities exert pressure | Wiki | V |
| BBG (balance mod) | Dark base threshold set to 18 ("increased by 3"); Monumentality discount 30% to 10%; Pen, Brush +2 culture +1 gold per district; To Arms +10 vs cities; Exodus replaced by a military bonus | BBG GitHub SQL | V |
| Civ V golden age | Excess happiness fills a counter; 10 turns of +20% production and culture | Wiki Civ5 | V |

### Eurekas

| Rule | Value | Source | Flag |
|---|---|---|---|
| Boost size | 50% of tech cost in vanilla, 40% after Rise and Fall; China and golden Free Inquiry +10% | Wiki Boost | V |
| Coverage | All techs except Pottery, Animal Husbandry, Mining (and Future Tech); most Information-era techs only via Great Scientist or spy | Wiki | V |
| Other sources | Tribal villages, Great Scientists, spies, alliances | Wiki | V |
| Mods | RGB pace mod comment "Boosts, base game 50, rise & fall 40, real tech tree 35", and sets 30 | Infixo RGB_Scaling.sql | V |

### Great people

| Rule | Value | Source | Flag |
|---|---|---|---|
| Classes | General, Admiral, Engineer, Merchant, Prophet (max 1 per civ), Scientist, Writer, Artist, Musician | Wiki; GS extract | V |
| Points | Empire-wide pool per class. Districts +1; buildings +1 to +3 (Library, University, Research Lab +1 scientist each); wonders, policies, projects (district projects +10 points), Classical Republic +15% | GS extract; wiki | V |
| Cost by era | Classical 60, Medieval 120, Renaissance 240, Industrial 420, Modern 660, Atomic 960, Information 1320 (standard) | Wiki; GS extract | V |
| Era-ahead cost | base x (1 + 0.3d)^d, d = eras the person is ahead of the world era (240 -> 312 at d=1; 420 -> 1075 at d=2) | Wiki | V |
| Queue | One visible per class, random within era; next era opens when one is exhausted; each person exists once | Wiki | V |
| Patronage | Faith 150 + 10 x missing points; gold 200 + 15 x missing points; Oracle -25% faith | Wiki | V |
| Pass | Keep points; not offered that individual again. Wiki: "a small portion" of points goes to competitors; GS extract narrative: no cost | Wiki; GS extract narrative | V (conflict) |
| Unused points | Converted to faith 1:1 when a class is unavailable (GS) | Wiki; GS extract FAITH_PER_UNUSED_GREAT_PERSON_POINT 1 | V |
| Aura | General/Admiral: +5 combat strength and +1 movement to units of their era and the next within 2 tiles; plus a one-time retire effect | GS extract | V |
| Civ V | Specialist points per city; first GP 100 (Generals, Admirals 200); next one costs double | Wiki Civ5 | V |

## Player feedback

Consensus (several threads agree; all V unless marked):
- **Loyalty is accepted as a check on forward settling and conquest.** "Loyalty is one of the best new ideas" (Aristos, CFC 642721); "Conquest NEEDS a check" (pokiehl, CFC 676480). Defenders outnumber critics about 3:1 on page 1 of 642721.
- **Single conquered cities flip back too fast.** "I did all this work to take a city and you punish me?", rebels with the "MOST ADVANCED UNITS" (CivAddict2013, 676480); a conquered city "kept flipping" despite governor, garrison and religion (Sherlock, 642721). Defence: conquer in sequence; "you conquered the wrong city at the wrong time" (Leyrann).
- **Loyalty exploits:** "let it flip 3 turns later, capture it back" (UWHabs); endless liberation loops (Oberinspektor Derrick); it "messes up with AI much more than a human" (LastSword).
- **Dark Ages beat Normal Ages.** "A dark age is actually beneficial for you in many circumstances" (kaspergm); players hold off barbarian camps to time one (acluewithout); Normal Ages give nothing (Chefofrats); "I wish Era Score rolled over" (Casualty of war); Monumentality "extremely OP"; Heroic Age "needs to be completely reworked"; same dedications every game (all CFC 656317).
- **Thresholds badly tuned:** Standard "far too easy ... a golden age every single era", Online "almost impossible", "+1 per city seems too low", golden in 60-70% of games (CFC 643450).
- **Review:** PCGamesN 7/10: Dark Ages "simply a lot more fun"; Golden Ages "can often feel like turning the Loyalty system off".

Divided:
- **Eurekas** (about even: 8 critics / 6 defenders in CFC 625210; about half positive in 632904). Liked: "one of the best new features", help you "play the map" (Trav'ling Canuck); "short term goals" (Softly). Disliked: "dumb, rote tasks that the player must do EVERY game" (noto2); "The 50% boost is so powerful" (Art Morte); "I get half of them without making any effort" (UncivilizedGuy); forts "I'm never going to use just for the eureka" (Softly). Suggested: 15-20%, 25%, 30% (most common); "2 or 3 conditions" rotating; OR conditions (Cerilis).
- **Great people.** Racing is liked ("engaging to ... compete", Eagle Pursuit). Complaints: many "quite useless (1 eureka etc.)" (TomKQT); scientists give eurekas already earned; buying a useless one "just to clear the queue"; passing "punishes you for being first" (kaspergm); generals and admirals ignored (CFC 609550). GS: GPs arrive "too late to really be useful"; costs jump "exponentially" when later-era people are claimed early (CFC 677030). Era changes cut prices so several civs finish on the same turn (search excerpt, U).
- One-off: loyalty tied to culture (TheMarshmallowBear); citizens keep nationality after capture (UWHabs); Dark Ages should starve and slow production (blackcatatonic).

## Recommendations for our game

Scale: about 200 turns against Civ VI's 500 (x0.4). Per-turn rates (loyalty, yields) stay near Civ VI; lump sums (production, gold, science, great-person costs) are x0.4, as in the economy report. Governors, policy cards, espionage and tourism are cut, so their Civ VI levers are replaced.

### 1. Loyalty

| Item | Rule | Derivation and motivating feedback |
|---|---|---|
| Score | 0-100. Founded cities start at 100. Captured: 60. Returned to original owner (liberation): 100. Joined from a Free City: 100 | Civ VI 100/50/100/100 (V); captured raised to 60 because single-city flips are the top complaint |
| Levels | Civ VI exactly: 76-100 none; 51-75 yields -25%, growth x0.75; 26-50 yields -50%, growth x0.25; 0-25 yields -100%, no growth | Clear, already-tested signal |
| Pressure | Cities within 6 tiles (hex). D = sum over own cities (itself at d = 0) of pop x (7 - d) x age; F = same over other major civs; age Golden/Heroic 1.5, Normal 1.0, Dark 0.5. Free Cities and city-states exert none | Civ VI 9 tiles, (10 - d), same ages (V); x2/3 for our work radius 2 and 3-tile spacing (economy report) |
| Net pressure | P = 10 x (D - F) / (min(D, F) + 0.5), clamped to -10..+10 | Civ VI formula, cap halved from 20 so other levers matter more ("happiness and military presence should be a lot more important", kaspergm, U) |
| Amenities | Ecstatic +6, Happy +3, Content 0, Displeased -3, Unhappy or worse -6 | Civ VI (V); tiers from the amenities report |
| Garrison | Friendly land military unit in the city centre: +3 | Replaces governors and Limitanei/Martial Law (+2 to +8 in Civ VI) |
| Occupation | City not founded by its owner and not liberated: -5 unless garrisoned | Civ VI R&F (V). Garrisoned vs empty differs by 8, a Civ VI governor's worth |
| Religion | +3 if most citizens follow the religion you founded; -3 if you founded one and they don't | Civ VI (V); hook for the religion report |
| Other | Starvation -4; Monument +1 (optional); great-person retire effects (section 4) | Civ VI (V) |
| Total | Delta = sum of the above, applied at the owner's turn start; clamp 0..100 | |
| Original capitals | Cannot revolt (loyalty floor 1) but suffer level penalties normally | Ours: keeps the domination victory (hold every original capital) free of loyalty flips |
| Revolt | At 0 with Delta < 0 the city becomes a Free City | Civ VI (V) |
| Free City | Hostile to all, no diplomacy or trade; spawns one defender of the last owner's best land unit, then none. Loyalty restarts at 50; Delta = +5 + P', where P' is the formula above with D = its own pop x 7 and F = pressure of the single strongest civ. At 0 it joins that civ; a human gets accept/reject, and rejecting bars that civ's loyalty from it for the game. Conquest works normally; the original owner retaking it counts as liberation (100) | Civ VI +10 with cap 20 (V), halved with our cap; one spawn answers "MOST ADVANCED UNITS" |
| Anti-exploit | A city that revolted gives no capture gold or plunder for 20 turns, and "Free City joins" era score once per city per game | "Let it flip, capture it back" loop (UWHabs) |
| UI | Loyalty lens; per-city breakdown tooltip; "revolts in N turns" (N = ceil(loyalty / -Delta)) on the city banner; the settler preview shows the predicted Delta of a tile | Civ VI settle preview |
| AI | Before settling or attacking, the AI computes P for the target tile or city and avoids targets with predicted Delta below -4 unless it can take a neighbouring city within 10 turns; it always garrisons conquered cities | "messes up with AI much more" |

Worked check (our numbers): a pop-1 city forward-settled with no own city in range and F = 40 gets P = -10, so it drops from 100 to Wavering in 3 turns, to Disloyal in 5 and revolts in 10; garrisoned (-7 per turn) it is Disloyal in 8 and revolts in 15. A pop-6 city captured deep in enemy land (F = 88, D = 42) gets P = -10; garrisoned and Content it loses 7 per turn and revolts in 9 turns, against 3 to 4 in Civ VI, which leaves time to take the next city. In a Golden Age its D becomes 63, P = -3.9 and Delta about -1. A captured border city next to your own cities is positive.

### 2. Ages and era score

| Item | Rule | Derivation |
|---|---|---|
| World era | The highest era that at least ceil(N/2) living major civs have entered (a civ enters an era with its first tech of that era). When first met, a 5-turn countdown starts. Ancient lasts 35-60 turns; later eras 20-40 | Civ VI rule, 10-turn countdown, 40-60 turns (V), scaled to ~33-turn eras |
| Use of world era | Ages, era-score windows and great-person era costs only. Roads, quests and envoys use each civ's own era (trade report) | |
| Transitions | 5 per game (into Classical, Medieval, Renaissance, Industrial, Modern). The Modern age lasts to the end | |
| Era score | Sum of historic moments (table below) earned during the era; resets at the change except carry-over | Civ VI (V) |
| Thresholds | Dark if score < DarkT; Golden if score >= GoldenT; Normal between. Heroic = Golden reached while in a Dark Age | Civ VI (V) |
| Base values | Scoring the Ancient era: DarkT 10, GoldenT 22. Scoring Classical to Industrial: DarkT 7, GoldenT 16 | Civ VI 12/24 over 40-60-turn eras (V); Ancient ~50 turns, later ~26 |
| Adjustments | + number of cities owned at the start of the era being scored; +4 if the previous age was Golden or Heroic, -4 if Dark (previous age only) | Civ VI +1, +/-5 (V); previous-only is simpler |
| Carry-over | Half the score above GoldenT, rounded down, at most 5, starts the next era | "I wish Era Score rolled over"; reduces holding moments back |
| Golden | Loyalty x1.5; the chosen dedication's golden bonus | Civ VI (V) |
| Heroic | Loyalty x1.5; pick two golden bonuses | Civ VI three (V); two, because dark-to-heroic slingshots are gamed |
| Normal | Dedication earns era score | Civ VI (V) |
| Dark | Loyalty x0.5; nothing else; next thresholds -4 | Dark policy cards made Civ VI dark ages "too good" |
| Visibility | End-turn ring shows score, thresholds, countdown; tooltip lists moments | 1-point misses |
| Calibration target | Headless AI games at the middle difficulty: per transition about 25% Dark, 50% Normal, 25% Golden; a reference human about 40% Golden. Tune the base values, not the moment table | Civ VI Standard: 60-70% golden, "too easy" |

Historic moments (once per game unless "each"; "first" = first civ in the world, same-turn ties all qualify):

| Moment | Civ VI | Ours |
|---|---|---|
| Tribal village explored (Ancient only), each | 1 | 1 |
| Barbarian camp destroyed (to Medieval), each | 2 (3 near your city) | 2 |
| Meet a civilization, each | 1 | 1 |
| Meet every civilization | 3 (first 5) | 3 (first 4) |
| Natural wonder discovered, each | 1 (first 3) | 1 (first 3) |
| First city on another continent, per continent | 2 | 2 |
| Pantheon founded | 1 (first 2) | 1 (first 2) |
| Religion founded | 2 (first 3) | 2 (first 3) |
| Great person recruited (any method), each | 1 (gold/faith 3) | 1 |
| World wonder, each | 4 (earlier era 3) | 4 (earlier era 3) |
| Unique unit trained / unique building built, first time each | 4 | 3 |
| District with the top adjacency tier, first per type | 3 ("Splendid") | 2 |
| First tech of a new era | 1 (first 2) | 1 (first 2) |
| Social policy branch completed, each | 2-3 (governments) | 2 (first 3) |
| First city of size 8 / size 12 | "Bustling" / "Large" city 1 each (first 2) | 1 each (first 2) |
| Trade route to a new civilization, each | 1 | 1 |
| First suzerain of a city-state ever, each | 2 | 2 |
| Foreign original capital captured, each | 4 | 4 |
| Free City joins / city returned to original owner | 2 / 2 | 2 / 2 |
| First railroad connection | 2 (first 3) | 2 (first 3) |
| Space-launch stage completed, each | 2 (first 4) | 2 (first 4) |

Reference estimate: Ancient about 26 for a strong human (3 villages, 2 camps, all civs met, a natural wonder, pantheon, wonder, unique unit), 15-18 for an average AI; later eras about 19 and 12.

Dedications: four, offered at every transition (Heroic picks two); the simplest set serving every victory type. The AI picks by personality.

| Dedication | Normal / Dark: era score | Golden bonus | From Civ VI |
|---|---|---|---|
| Monumentality | +1 per specialty district completed | Settlers and Builders may be bought with faith; -20% purchase cost (gold or faith); Builders +1 movement | 30% and +2 moves (V); BBG 10% (V); "extremely OP" |
| Free Inquiry | +1 per eureka triggered | Eurekas +10 points (30% to 40%); Commercial Hubs and Harbors also yield science equal to their gold adjacency | Civ VI golden exact (V); science-building trigger dropped |
| Reform the Coinage | +1 per trade route started | Your traders cannot be plundered; international routes +2 gold per specialty district at the destination | Civ VI per completed route, +3 gold (V) |
| To Arms! | +1 per non-barbarian military unit killed (max 3 per turn); +2 per city captured | +15% production toward military units; +5 combat strength attacking cities (on Civ VI's strength scale) | Civ VI +15% (V); BBG +10 vs cities (V) |

Optional, era-gated, if content allows: Exodus of the Evangelists (Classical-Renaissance; +2 per city first converted; golden: religious units +2 moves and +2 charges) and Hic Sunt Dracones (Renaissance-Industrial; +3 per new continent or natural wonder; golden: naval and embarked +2 moves, new overseas cities +3 pop and +2 loyalty). Both Civ VI exact (V).

### 3. Eurekas

| Rule | Value | Derivation |
|---|---|---|
| Size | 30% of the tech's cost (40% with golden Free Inquiry) | Civ VI 50 then 40 (V); players suggest 25-30%; pace mods 30-35% |
| Cost compensation | Multiply all tech costs by 1.2 | 2/3 of eurekas firing saves 20% (1 / (1 - 0.67 x 0.3) = 1.25); re-fit after headless runs |
| Timing | Can fire for any unresearched tech, even before its prerequisites; applies immediately and may complete it; overflow carries | Civ VI (V) |
| Variety | "A or B" triggers where a map may block A | "Rote ... EVERY game"; OR conditions (Cerilis) are cheaper than random rotation |
| Other sources | Tribal village: one random eureka from the current or next era. Great Scientists grant listed eurekas; an already boosted or researched target instead gives science equal to 30% of your cheapest unresearched tech | Civ VI (V); fixes wasted scientist eurekas |
| UI | Tech tree shows each trigger and the hollow 30% bar; a toast on completion | Civ VI (V) |

Triggers (Civ VI GS column from the wiki list, V; "(none)" in that column = a Civ V name with a new trigger):

| Tech | Civ VI trigger | Ours |
|---|---|---|
| Pottery, Animal Husbandry, Mining | none | none |
| Sailing | Found a city on the Coast | same |
| Archery | Kill a unit with a Slinger | Kill any unit (barbarians count) |
| Astrology | Find a Natural Wonder | same |
| Irrigation | Farm a resource | same |
| Writing | Meet another civilization | same |
| Masonry | Build a Quarry | same |
| Bronze Working | Kill 3 Barbarians | same |
| The Wheel | Mine a resource | same |
| Optics | (Celestial Navigation) Improve 2 sea resources | same |
| Currency | Make a trade route | same (Trader must come earlier, e.g. The Wheel) |
| Horseback Riding | Build a Pasture | same |
| Iron Working | Build an Iron Mine | Mine Iron, or kill 2 units with melee units |
| Shipbuilding | Own 2 Galleys | Own 2 naval units |
| Mathematics | Build 3 different specialty districts | same |
| Construction | Build a Water Mill | Harvest 2 forests or jungles |
| Engineering | Build Ancient Walls | same |
| Military Tactics | Kill a unit with a Spearman | Kill a mounted unit with an anti-cavalry unit |
| Philosophy | (Mysticism inspiration) Found a Pantheon | same |
| Apprenticeship | Build 3 Mines | same |
| Machinery | Own 3 Archers | Own 3 ranged units |
| Education | Earn a Great Scientist | same, or build 3 Libraries |
| Chivalry / Stirrups | Have the Feudalism civic | Own 3 mounted units |
| Military Engineering | Build an Aqueduct | same |
| Castles | Government with 6 policy slots | Adopt 6 social policies |
| Buttress / Physics | Build a Classical-era or later wonder | same |
| Compass | (Cartography) Build 2 Harbors | Build a Harbor |
| Cartography | Build 2 Harbors | same |
| Astronomy | University next to a Mountain | Campus adjacent to a Mountain |
| Banking | Have the Guilds civic | Build 2 Markets |
| Printing / Printing Press | Build 2 Universities | same |
| Gunpowder | Build an Armory | same, or 2 Encampments |
| Square Rigging | Kill a unit with a Musketman | same |
| Navigation | (Foreign Trade inspiration) Discover a second continent | same |
| Mass Production | Build a Lumber Mill | same |
| Metal Casting | Own 2 Crossbowmen | Own 2 Medieval ranged units |
| Siege Tactics | Own 2 Trebuchets | Own 2 siege units |
| Metallurgy | (none) | Walls in 3 cities |
| Economics | Build 2 Banks | same |
| Chemistry | Level-2 alliance (R&F) | Have an alliance or defensive pact |
| Scientific Theory | Have The Enlightenment civic | Own 3 Universities |
| Military Science | Kill a unit with a Knight | same (heavy cavalry) |
| Ballistics | Have 2 Forts | Own 2 gunpowder siege units |
| Industrialization | Build 2 Workshops (GS) | same |
| Steam Power | Build 2 Shipyards | same |
| Railroad | (none) | Improve a Coal resource |
| Sanitation | Build 2 Neighborhoods | Grow a city to size 12 |
| Rifling | Build a Niter Mine | Mine Niter, or own 3 gunpowder units |
| Replaceable Parts | Own 3 Line Infantry | Own 3 musket-line units |
| Steel | Build a Coal Mine and an Ironclad | same; if Steel is Medieval (tech-pacing tree): mine 2 Iron |
| Electricity | Own 2 Privateers (GS) | Own 2 Renaissance naval units |
| Refining | Build a Coal Power Plant | Build 2 Factories |
| Fertilizer | (none) | Build 8 Farms |
| Flight | Build an Industrial-era or later wonder | same |
| Radio | Build a National Park | Own 3 Theater Squares |
| Combustion | Extract an Artifact | Improve an Oil resource |
| Plastics | Build an Oil Well | Own 2 improved Oil |
| Electronics | (none) | Build a Power Plant |
| Computers | Government with 8 policy slots | Adopt 15 social policies |
| Rocketry | Great Scientist or Spy only | Earn a Modern Great Scientist, or build 2 Research Labs |

### 4. Great people

| Rule | Value | Derivation |
|---|---|---|
| Types (7) | Scientist (Campus), Engineer (Industrial Zone), Merchant (Commercial Hub), General (Encampment), Admiral (Harbor), Prophet (Holy Site; max 1 per civ, only if the religion report founds religions with a prophet), Artist (Theater Square; merges Writer, Artist, Musician) | Civ VI 9 (V); merges suggested by UWHabs; fold Admiral into General for 6 types |
| Points | Per civ, per type, empire-wide. District +1; each building in it +1; listed wonders +2; Prophet points convert to faith 1:1 once you have one or prophets run out; any exhausted type converts the same way | Civ VI (V) |
| Base cost by the person's era | Classical 25, Medieval 50, Renaissance 100, Industrial 170, Modern 265 | Civ VI 60/120/240/420/660 (V) x0.4: half the civs (4 vs 8), half the era length, 0.6x the roster |
| Era-ahead | cost = base x (1 + 0.3d)^d, d = eras ahead of the world era | Civ VI (V) |
| Roster | 2 per type per era, Classical-Modern (10 per type); Prophets 4, Classical-Medieval | Civ VI about 24 per class; "many never appear" |
| Choice | Show both current candidates of a type; the civ that reaches the cost picks one or passes. Passing keeps points; you are offered again when either is taken | "Punishes you for being first", "useless person to clear the queue" |
| Same-turn ties | Most accumulated points picks first; then seeded random | Era-change price drops let the AI win ties (U) |
| Patronage | Gold 80 + 15 x missing points; faith 60 + 10 x missing | Civ VI 200/150 (V) x0.4; per-point unchanged as points are already x0.4 |
| Aura (General, Admiral) | +5 combat strength and +1 movement to own land (sea) units within 2 tiles whose era is the person's era or the next; spent on retiring | Civ VI (V); on Civ VI's strength scale |
| Era score | +1 per recruit | Civ VI 1 (3 for patronage, dropped) |

Roster (effects from the GS extract, V; lump sums x0.4):

| Type | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|
| Scientist | Euclid: eureka Mathematics + 1 random Medieval. Hypatia: free Library here; +1 science per Library | Aryabhata: 3 random Classical-Medieval eurekas. Omar Khayyam: 2 random Medieval-Renaissance eurekas | Galileo: 100 science per Mountain next to the Campus. Isaac Newton: free Library and University; +2 science per University | Darwin: 200 science per adjacent natural wonder. Mendeleev: eureka Chemistry + 1 random | Einstein: +4 science per Research Lab, 1 random eureka. Turing: eureka Computers + 1 random Modern |
| Engineer | Imhotep: 140 production toward an Ancient/Classical wonder, else 70 (2 charges). Isidore: 85 toward a wonder (2) | Bi Sheng: +1 district capacity here, eureka Printing. James of St. George: free Walls in 3 cities | Brunelleschi: 125 toward a wonder (2). Leonardo: 1 random Modern eureka; +3 culture per Workshop | James Watt: free Workshop and Factory; +2 production per Factory. Eiffel: 190 toward a wonder (2) | Tesla: +2 production per Factory in range. Goddard: eureka Rocketry; +20% production on space projects |
| Merchant | Zhang Qian: +1 trade route. Crassus: 25 gold and a free tile (3) | Marco Polo: +1 route and a free Trader. Piero de' Bardi: 80 gold and 1 city-state influence point | Medici: free Market and Bank. Fugger: 80 gold and 2 influence points | Adam Smith: 200 gold. Astor: 200 gold and 2 influence points | Rockefeller: +2 gold per route per strategic resource at the destination. Melitta Bentz: +1 route |
| General | Hannibal: one unit gains a promotion. Boudica: converts adjacent barbarians | Aethelflaed: +2 loyalty in this city. Timur: promotion and +25% XP | Gustavus Adolphus: free Bombard. Amina: 1 influence point | San Martin: +4 loyalty here. Rani Lakshmibai: free Cavalry | Monash: promotion and +75% XP. Sudirman: +6 loyalty here |
| Admiral | Themistocles: free Quadrireme; +20% military production. Artemisia: naval unit gains a promotion | Leif Erikson: naval units may enter Ocean, +1 sight. Zheng He: +1 route and a free Trader | Drake: free Privateer; +50% plunder. Magellan: 120 gold and a copy of the luxury on its tile | Nelson: free Lighthouse and Shipyard; +50% naval flanking. Ching Shih: 200 gold | Togo: +6 loyalty here. Von Hipper: free Battleship |
| Prophet | Confucius, Zoroaster, Laozi: found a religion | Bodhidharma: found a religion | - | - | - |
| Artist | Homer, Valmiki: Great Work +2 culture per turn | Murasaki Shikibu, Li Bai: +2 | Michelangelo, Shakespeare: +3 / +2 | Rembrandt, Beethoven: +3 / +4 | Tchaikovsky, Tolstoy: +4 / +2 |

Great Works need a slot (2 per Theater Square building, districts report); without one the Artist cannot act (Civ VI).

## Open questions and risks

- Civ VI base thresholds: 12/24 in R&F XML versus 14/28 in the GS extract (patch not found). Whether shifts count all past ages or only the last is ambiguous; we use the last.
- All thresholds, dedication values and great-person costs are untested; calibrate in headless AI games against the stated targets.
- Loyalty assumes Civ VI amenity tiers (the economy report once proposed merging housing and amenities).
- Eureka triggers name content (Armory, Lumber Mill, Privateer, Niter, Oil, Theater Square) other reports may cut; re-map each to the final lists. Prophets and Great Work slots depend on the religion and districts reports; "+5 combat strength" assumes Civ VI's strength scale.
- In a 2-civ game the leader alone triggers world eras; the minimum era length guards against that.
- Risk: AIs ignore loyalty and lose cities in cascades, as in Civ VI; AI settling and war targeting must read the predicted Delta.

## Sources

- Wiki (MediaWiki API wikitext): https://civilization.fandom.com/wiki/Loyalty_(Civ6), /Age_(Civ6), /Era_(Civ6), /Historic_Moment_(Civ6), /List_of_Historic_Moments_in_Civ6, /Boost_(Civ6), /List_of_boosts_in_Civ6, /Great_People_(Civ6), /Great_Scientist_(Civ6) and the other GP class pages, /Dramatic_Ages_(Civ6), /Governor_(Civ6), /Great_Person_(Civ5), /Golden_Age_(Civ5)
- R&F XML: https://github.com/Swiftwork/civ6-explorer/tree/master/src/assets/game/RiseAndFall (Expansion1_GlobalParameters.xml, Expansion1_Eras.xml, Expansion1_Moments.xml)
- GS extract: https://github.com/j1m5s3/Sovereign/tree/main/specs/civ6/data (global-parameters.md, eras-moments-loyalty.md, great-people.md, projects.md) and specs/civ6/07-economy-trade-great-people.md
- GS file copy: https://github.com/luul11/luke_CivilizationVI_mods (Expansion2_GlobalParameters.xml)
- BBG: https://github.com/CivilizationVIBetterBalancedGame/BetterBalancedGame/blob/main/sql/XP1/Other_XP1_or_XP2.sql
- RGB pace mod: https://github.com/Infixo/Civ6-Mods/blob/master/RGB/RGB_Scaling.sql
- Feedback: https://forums.civfanatics.com/threads/do-people-actually-like-eurekas-inspirations.632904/ , https://forums.civfanatics.com/threads/eureka-system-anyone-else-started-to-dislike-it.625210/ , https://forums.civfanatics.com/threads/i-hate-loyalty-more-than-any-other-mechanic.676480/ , https://forums.civfanatics.com/threads/god-i-hate-loyalty-worst-mechanic-ever.642721/ , https://forums.civfanatics.com/threads/so-how-do-people-feel-about-eras.656317/ , https://forums.civfanatics.com/threads/the-golden-age-threshold-for-the-ancient-era-is-too-low.643450/ , https://forums.civfanatics.com/threads/what-do-you-think-of-the-civ-vi-great-people.609550/ , https://forums.civfanatics.com/threads/great-people-seem-too-slow-in-gs.677030/ , https://forums.civfanatics.com/threads/best-elements-of-civ-6-that-should-be-retained.680808/ (prior summary only) , https://www.pcgamesn.com/civilization-vi/civilization-6-rise-and-fall-review , https://steamcommunity.com/app/289070/discussions/0/1696048879948691893
- Work files: /home/dabest/gamedev/plan/research/_work/civ6-extras/ (dl/ downloads, scripts/)
