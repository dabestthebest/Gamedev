# Districts, buildings, wonders, housing and amenities

Research for the compact Civ VI-like (200 turns, 6 eras, about 40 techs). Franchise values are **Civ VI Gathering Storm (GS), standard speed** unless a row says otherwise.
**Flags:** **V** = confirmed in a source read this session. **U** = recalled, or seen only in a search-engine summary. **C** = community-derived formula read this session in a forum, not taken from game files.
**Read this session:** Civilization Wiki raw wikitext via the MediaWiki API, the civilopedia.net Civilopedia, CivFanatics (CFC) threads, Better Balanced Game (BBG) 7.5 pages. Not readable: PC Gamer, GamesBeat (403), Steam Workshop (429). Downloads and parsers: `/home/dabest/gamedev/plan/research/_work/districts/`.
**Cross-report note:** economy.md says "No districts"; user decision 5 overrides it. Its P = 2 building costs are matched in 3.1.

## 1. Franchise reference

### 1.1 District rules (Civ VI)

| Rule | Value | Flag |
|---|---|---|
| Cost | `base x (1 + 9 x max(T, C))`, where T and C are the fractions of the tech and civic trees done: 10x over a game. Locked when placed | V wiki |
| Base cost | 54; Aqueduct 36; Government Plaza 30; Dam/Canal 81; Spaceport flat 1,800; unique districts half | V wiki |
| Launch (2016) | base 60, discount 25%; "about 10 hammers extra per tech" | V CFC 606701 |
| Discount | -40% on type T if B >= A and C(T) < B/A. A = specialty types unlocked, B = specialty districts completed, C(T) = copies of T completed or placed. Re-evaluated only when a tech or civic completes | V wiki |
| Population limit | 1 specialty district at pop 1, 2 at 4, 3 at 7: +1 per 3 pop. Aqueduct, Neighborhood, Spaceport, Dam, Canal exempt | V wiki |
| Per city | One of each specialty type; one Aqueduct | V |
| Range | Within 3 tiles of the City Center, inside that city's territory | V |
| Forbidden tiles | Luxury/strategic resource, wonder, district, natural wonder, mountain. Woods, rainforest, marsh or a bonus resource are allowed once their removal tech is known, but are removed with no harvest yield | V |
| Special placement | Harbor: coast/lake adjacent to land. Encampment: not adjacent to its City Center. Aqueduct: adjacent to City Center and to river, lake, oasis or mountain. Spaceport: flat. None adjacent to another city's City Center | V |
| Tile | Loses its own yields, cannot be worked, gets a road; cannot be moved or removed. Districts cannot be bought with gold (only via governors) | V |
| AoE buildings | Factory, Power Plant, Zoo, Stadium affect every City Center within 6 tiles; the same building type does not stack | V |
| Specialists | 1 slot per district building (max 3 per type): Campus +2 science, Holy Site +2 faith, Theater +2 culture, Encampment +1 production +2 gold, Commercial Hub +4 gold, Harbor +1 food +2 gold, Industrial Zone +2 production; GS tier-3 buildings add +1 | V |
| Great-person points | +1 per turn per district and per most buildings; repeatable district projects convert 15 to 30% of production into yield | V |

### 1.2 Adjacency (GS)

Major +2, standard +1, minor +0.5. Minor bonuses are floored **per source category** (one mine plus one lumber mill = 0). Every district, including the City Center and Aqueduct, gives adjacent districts +0.5. Ownership of the source tile is irrelevant. (V wiki)

| District | Unlock | Adjacency | Note |
|---|---|---|---|
| Campus | Writing (Ancient) | +2 per Great Barrier Reef/Reef/Geothermal/Pamukkale tile; +1 per Mountain; +0.5 per Rainforest; +0.5 per district | |
| Holy Site | Astrology (Ancient) | +2 per natural wonder tile; +1 per Mountain; +0.5 per Woods; +0.5 per district | faith purchases |
| Encampment | Bronze Working (Ancient) | none | land units spawn here; shoots with walls; captured, not pillaged |
| Theater Square | Drama and Poetry (Classical civic) | +2 per wonder; +2 per Entertainment Complex (GS); +0.5 per district | |
| Commercial Hub | Currency (Classical) | +2 if adjacent to a river (once); +2 per Harbor; +0.5 per district | +1 trade route if no Harbor |
| Harbor | Celestial Navigation (Classical) | +2 if adjacent to City Center; +1 per sea resource; +0.5 per district | ships spawn here |
| Entertainment Complex | Games and Recreation (Classical civic) | none | +1 amenity |
| Industrial Zone | Apprenticeship (Medieval) | Vanilla: +1 per Mine/Quarry, +0.5 per district. GS: +2 per Aqueduct/Dam/Canal; +1 per Quarry or strategic resource; +0.5 per Mine, Lumber Mill or district | |
| Aqueduct | Engineering (Classical) | none | water housing = max(current + 2, 6) |

Civ VI buildings (cost, maintenance, yields) are listed beside our values in 3.4 (V, wiki infoboxes). Not reused: Stable 120 (cavalry alternative to Barracks), Archaeological Museum 290, Water Mill 80 (+1 food +1 production), walls 80 / 225 / 305.

### 1.3 Pillage, repair, chopping

| Rule | Value | Flag |
|---|---|---|
| Pillage | 3 movement points or all remaining; turn continues. Each action damages one building (most advanced first), then the district | V wiki, Civilopedia |
| Plunder | By type: Campus and Industrial Zone science, Theater culture, Holy Site faith, Commercial Hub/Harbor/Aqueduct gold, Entertainment Complex heals 50 HP; scales with progress in GS | V types; amounts U |
| Repair a building | Production queue, 25% of its original cost | V Civilopedia |
| Repair a district | From the current scaled cost; "38 turns for a district and only 7 for a T1 building"; cannot be rushed with gold | C, CFC 647670 |
| Occupied or pillaged district | No building or repair there | V |
| Harvest a bonus resource | +20 food, +20 production or +40 gold, scaling with progress; 1 builder charge; removes the resource | V wiki |
| Remove a feature | Woods: production; Rainforest: production and food; Marsh: food; "progressive" | V wiki |
| Chop formula | `floor(20 x (1 + 9 x max(techs%, civics%)))`; harvests and district costs "scale with the same value" | C, CFC 658870 and resource 26703 |
| Chop abuse fixes | Magnus +100% (R&F) cut to +50% (GS); boosted-chop overflow fixed in the Feb 2019 update | V wiki |

### 1.4 Wonders (V, wiki list of 53)

| Era | Cost | Examples (placement) |
|---|---|---|
| Ancient | 180 to 290 | Pyramids 220; Hanging Gardens 180; Stonehenge 180; Oracle 290 |
| Classical | 290 to 400 | Great Library, Colossus, Colosseum, Machu Picchu, Terracotta Army 400 each |
| Medieval | 710 | Alhambra, Angkor Wat |
| Renaissance | 920 to 1,060 | Forbidden City, Venetian Arsenal 920 |
| Industrial | 1,240 to 1,450 | Oxford, Ruhr Valley 1,240; Big Ben 1,450 |
| Modern / Atomic | 1,620 / 1,740 to 1,850 | Broadway 1,620; Estádio do Maracanã 1,740 |

Civ VI placement and effects for the wonders reused are in 3.9.

Rules (V): one per world; occupies a tile; removes features without yield; required adjacent terrain may lie outside the city's territory; once one city starts a wonder, the civ's other cities cannot; a race loser gets 50% of the production back; borders grow 2 tiles on completion.

### 1.5 Housing and amenities

| Rule | Value | Flag |
|---|---|---|
| Water housing | Fresh water 5; coast 3; none 2; with Aqueduct 7 / 6 / 6 | V wiki |
| Other housing | Palace +1; Granary +2; Sewer +2; University, Barracks, Military Academy, Lighthouse, Seaport +1; Lighthouse +2 more if coastal (GS); Neighborhood +2 to +6 | V |
| Improvements | +0.5 per Farm, Pasture, Plantation, Camp or Fishing Boats within 3 tiles | V |
| Growth vs housing | Spare >= 2: 100%; spare 1: 50%; pop = housing to housing + 4: 25%; housing + 5: 0%. Lost housing never kills population | V wiki, CFC guide |
| Amenities needed | Vanilla/R&F: ceil(pop/2 - 1); GS: ceil(pop/2), with a free amenity only in the capital | V |
| Levels, vanilla/R&F | Ecstatic +3: +10% non-food yields, +20% growth. Happy +1..+2: +5%, +10%. Displeased -1..-2: -5%, -15% growth. Unhappy -3..-4: -10%, -30%. Unrest -5..-6: -30% and rebels. Revolt <= -7: -60% | V |
| Levels, GS | Ecstatic +5: +20% all yields. Happy +3..+4: +10%. Content 0..+2. Displeased -10%. Unhappy -20%. Unrest -30%. Revolt -40% | V |
| Luxury | Each distinct luxury: +1 amenity to up to 4 cities, automatic; copies add nothing | V wiki, CFC 625463 |
| Entertainment | Entertainment Complex +1; Arena +2; Zoo +1 regional; Stadium +2 regional (vanilla); Palace +1 (GS +2) | V |
| War weariness | Per battle 16 at home, 32 abroad in the Ancient era, up to 40/80 in Industrial; a death adds 3 x base. -1 amenity per 400. Decay 50 per war turn without battle, 200 per peace turn, 2,000 on making peace. Founded cities capped at their requirement, conquered at 4x | V wiki |
| Bankruptcy | -1 amenity per 10 gold of deficit at 0 treasury | V |

### 1.6 Speed scaling and balance mods

| Item | Value | Flag |
|---|---|---|
| Speeds | Online 250 turns ("200% speed"), Quick 330 ("150%"), Standard 500; speed scales every cost, harvest and pillage yield | V wiki |
| Online = 0.5x | BBG lists Online-speed costs: Library 45, Granary 32, Pyramids 110, exactly half of standard. Quick = 2/3 is inferred | V / U |
| BBG 7.5 buffs | Barracks +2 production (base +1); Armory +3 (+2); Military Academy +4 (+3); Amphitheater +3 culture (+2); Sewer +1 amenity; Hanging Gardens +1 housing to cities within 6 tiles | V |

## 2. Player feedback

**Broad consensus**
- **Districts are Civ VI's best-loved addition.** About 7 of 14 posters on page 1 of CFC 680808 want them kept ("An excellent addition"; "District placement puzzles"; "Probably the only reason why I also play this game"). CFC 673807 is about 60/40 positive ("does lead to some planning and optimizing"). Ed Beach wanted to "make the map much more important" (GamesBeat, search summary, U).
- **Cost scaling punishes late cities.** CFC 606701: CaiusDrewart says late cities "struggle to build districts without chopping"; Gort: "I hate this design choice quite a lot"; Acken: "one of their most stupid decisions"; elitetroops says it fails as an anti-sprawl tool. Proposed fixes: scale by district count (KrikkitTwo) or step per era. CFC 677073 (Leyrann): districts get dearer "while those buildings do not"; early placement to lock the cost is "a bit like an exploit".
- **The AI places districts badly.** CFC 648444: the human edge comes "from humans placing superior districts"; the AI builds "a lot of +0 or +1 districts" (Sostratus). It scores only "a good spot for this specific district I will build now" (ezzlar), and its settle score ignores adjacency. Fix proposed by several posters: plan the layout at founding, revise after each build (Troy Bruckner; Karmah: a "constraints engine").
- **Repairing a district is far too slow** (CFC 647670): "like 20% of the game" (iammaxhailme); gold cannot rush it (Troy Bruckner).
- **Housing is badly explained.** Gort (CFC housing guide): penalties "when you're one below your housing number" are "counter-intuitive"; he suggests calling it "ideal city size". The wiki calls the Aqueduct tooltip "misleading". A Steam poster says the game does "a horrible job with mechanics exposition, particularly with housing" (search summary, U).

**Mixed**
- **Adjacency overhead.** Krajzen: "great in the early game and meaningless misery halfway through"; kaspergm wants to move "away from flat adjacency bonus"; TheMarshmallowBear: "if a city lacks good adjacency I never build them" (CFC 680808). The wiki advises "Use Map Pins to plan ahead". Planning mods (Detailed Map Tacks, Mega Auto Pins) fill the gap (search summaries, U).
- **Chopping.** CFC 633528 splits about 6 to 6: "Just chop everything a city will ever build" (Archon_Wing) vs acluewithout, who keeps chops but wants the escalation to stop. Firaxis halved Magnus's bonus and fixed overflow; chop timing is valued skill (CFC 658870).
- **Weak districts.** CFC 604928 (2016): Encampment "usually not worth it", Theater "marginal", Harbor a "weaker second version" of the Commercial Hub. The wiki calls the Entertainment Complex "one of the districts that players most often overlook". Fixes: GS gave Theater +2 from Entertainment Complexes and remade Industrial Zone adjacency; BBG buffed Encampment and Amphitheater yields.
- **Amenities.** CFC 625463: "There's no way to distribute amenities into one city you wish to grow" (stealth_nsk) vs "seems to do a superb job" (Jaybe); Victoria ignores amenities until warnings appear. economy.md quotes "The amenities in Civ 6 I barely pay any attention to" (CFC 661399).
- **District count.** Some build few (Rg339); others say cities are "at their strongest when they are capping out on districts" (Leyrann, CFC 677073).

## 3. Recommendations for our game

### 3.1 Scale constants

| Constant | Value | Derivation |
|---|---|---|
| `BUILD_SCALE` | 2/3 of Civ VI GS standard cost, rounded to 5 | Civ VI Quick (330 turns) ends around turns 150 to 220, like our target. Matches economy.md at P = 2: Library 60 = 60, Market 80 = 80, Granary 45 vs 50, Factory 220 vs 240 |
| `WONDER_SCALE` | 1/2 of Civ VI standard (Online) | Civ VI wonders assume chops, policy cards and city-state boosts. We lack policy cards and cap chops (3.8). Result: a wonder costs about 2.2x the era's best building instead of 2.5 to 3.2x |
| `DISTRICT_BASE` | 35 | 54 x 2/3 |
| `AQUEDUCT_BASE` | 25 | 36 x 2/3 |

### 3.2 District set: 8 specialty districts plus the Aqueduct

All specialty districts: +1 great-person point of their type per turn; +0.5 adjacency to neighbouring districts; one per city; road on the tile. Unlock names are Civ VI's; the tech plan maps them.

| District | Unlock (era) | Maint. | Placement | Adjacency yield | Specialist | Effect |
|---|---|---|---|---|---|---|
| Campus | Writing (Ancient) | 1 | any | science: +2 per reef-type natural wonder tile; +1 per Mountain; +0.5 per Rainforest; +0.5 per district | +2 science | |
| Holy Site | Astrology (Ancient) | 1 | any | faith: +2 per natural wonder tile; +1 per Mountain; +0.5 per Woods; +0.5 per district | +2 faith | faith purchases (religion plan) |
| Encampment | Bronze Working (Ancient) | 1 | not adjacent to own City Center | none | +1 production, +2 gold | land units spawn here; ranged strike with walls; captured, not pillaged; blocks enemy units |
| Theater Square | Drama and Poetry (Classical) | 1 | any | culture: +2 per wonder; +2 per Entertainment Complex; +0.5 per district | +2 culture | |
| Commercial Hub | Currency (Classical) | 0 | any | gold: +2 if any adjacent river; +2 per Harbor; +0.5 per district | +4 gold | +1 trade route if no Harbor |
| Harbor | Celestial Navigation (Classical) | 0 | coast/lake adjacent to land | gold: +2 if adjacent to City Center; +1 per sea resource; +0.5 per district | +1 food, +2 gold | ships spawn here; inland ship building; no embark cost on its tile; +1 trade route if no Commercial Hub |
| Entertainment Complex | Games and Recreation (Classical) | 1 | any | none | none | +1 amenity |
| Industrial Zone | Apprenticeship (Medieval) | 1 | any | production: +2 per Aqueduct; +1 per Quarry or strategic resource; +0.5 per Mine or Lumber Mill; +0.5 per district | +2 production | AoE buildings |
| Aqueduct (no pop slot) | Engineering (Classical) | 0 | adjacent to City Center and to Mountain, Lake, Oasis or river | none | none | water housing = max(water + 2, 6) |

Cut: Neighborhood, Government Plaza, Diplomatic Quarter, Water Park, Preserve, Dam, Canal, Aerodrome. **Science-victory projects** are built in a city whose Industrial Zone has a Factory, not in a Spaceport. Optional tenth district: Spaceport (flat, no pop slot, no scaling, 0.6 x a Modern wonder).
**Derivation:** these are the six types the city-state, trade and great-person reports already reference, plus Harbor (naval play), Entertainment Complex (amenities) and Aqueduct (housing and the IZ +2). Adjacency is Civ VI GS with Dam and Canal removed.
**Adjacency computation:** sum all sources, floor once. Civ VI floors each minor category; flooring once is simpler and differs by at most 1. Recompute on change. Districts of any of the owner's cities count; foreign ones do not. The tooltip lists the sources.

### 3.3 Cost rule, limit and placement

`districtCost = roundTo5(DISTRICT_BASE x (1 + 0.6 x eraIndex) x discount)`. eraIndex runs 0 (Ancient) to 5 (Modern) and is the era of the owner's latest tech. `discount = 0.6` if `copies(T) < B / A` and `B >= A` (Civ VI's definitions), recalculated live and shown on the button. The cost is locked on placement; progress stays on the tile if production switches.

| Era | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Cost / discounted | 35 / 20 | 55 / 35 | 75 / 45 | 100 / 60 | 120 / 70 | 140 / 85 |

**Derivation:** Civ VI's 10x per-tech creep is the most-criticised district rule; a flat cost made late districts one-turn builds in a mod (search summary). So the cost still rises, but capped at 4x and stepped per era (visible; a forum proposal). economy.md's upkeep and settler escalation already limit sprawl. A Modern district (140) is about half a tier-3 building (295), close to Civ VI's early ratio. The discount is Civ VI's 40%. Continuous alternative: `1 + 3 x techsResearched / totalTechs`.

**Population limit:** `1 + floor((pop - 1) / 3)` specialty districts (Civ VI). Cities peaking at pop 10 to 14 hold 4 to 5 of 8 types, which forces specialisation.
**Placement:** within 3 tiles of the City Center, in the city's territory; not on mountain, luxury or strategic resource, wonder, natural wonder, another district, or next to another city's City Center. Features and bonus resources are removed without yield after a confirmation offering to harvest first. The tile stops yielding. Districts cannot be bought with gold; unique districts cost half.

### 3.4 Buildings (ours = Civ VI cost x 2/3, rounded to 5)

Each gives +1 citizen slot and +1 great-person point of its district type unless marked "no slot". Tier 2 needs tier 1, tier 3 needs tier 2. Buildings can be bought with gold.

| District | Building (era, Civ VI tech) | Civ VI cost / maint. | Ours | Maint. | Effect (ours) |
|---|---|---|---|---|---|
| City Center | Granary (Ancient, Pottery) | 65 / 0 | 45 | 0 | +1 food, +2 housing; no slot |
| City Center | Sewer (Industrial, Sanitation) | 200 / 2 | 135 | 2 | +2 housing; no slot |
| Campus | Library (Ancient, Writing) | 90 / 1 | 60 | 1 | +2 science |
| Campus | University (Medieval, Education) | 250 / 2 | 165 | 2 | +4 science, +1 housing |
| Campus | Research Lab (Modern, Chemistry) | 580, GS 440 / 3 | 295 | 3 | +5 science; Campus specialists +1 |
| Holy Site | Shrine (Ancient, Astrology) | 70 / 1 | 45 | 1 | +2 faith; buy missionaries |
| Holy Site | Temple (Classical, Theology) | 120 / 2 | 80 | 2 | +4 faith; buy apostles (worship buildings: religion plan) |
| Theater | Amphitheater (Classical, Drama and Poetry) | 150 / 1 | 100 | 1 | +3 culture (BBG; Civ VI +2) |
| Theater | Art Museum (Renaissance, Humanism) | 290 / 2 | 195 | 2 | +2 culture, 3 great-work slots; +4 culture if great works are cut |
| Theater | Broadcast Center (Modern, Radio) | 580, GS 440 / 3 | 295 | 3 | +4 culture; Theater specialists +1 |
| Encampment | Barracks (Ancient, Bronze Working) | 90 / 1 | 60 | 1 | +2 production (BBG), +1 housing, +25% land XP |
| Encampment | Armory (Medieval, Military Engineering) | 195 / 2 | 130 | 2 | +3 production (BBG), +25% land XP |
| Encampment | Military Academy (Industrial, Military Science) | 390, GS 330 / 2 | 220 | 2 | +4 production (BBG), +1 housing; land units here -15% cost (ours, replaces corps) |
| Commercial Hub | Market (Classical, Currency) | 120 / 0 | 80 | 0 | +3 gold |
| Commercial Hub | Bank (Renaissance, Banking) | 290 / 0 | 195 | 0 | +5 gold |
| Commercial Hub | Stock Exchange (Industrial, Economics) | 390, GS 330 / 0 | 220 | 0 | +7 gold; Commercial Hub specialists +2 |
| Harbor | Lighthouse (Classical, Celestial Navigation) | 120 / 0 | 80 | 0 | +1 food, +1 gold, +1 housing (+1 more if the City Center is coastal), +25% naval XP |
| Harbor | Shipyard (Renaissance, Mass Production) | 290 / 2 | 195 | 2 | production = Harbor adjacency; +1 production on unimproved coast |
| Harbor | Seaport (Modern, Electricity) | 580, GS 440 / 0 | 295 | 0 | +2 food, +2 gold, +1 housing; +1 gold on coast tiles (Civ VI +2) |
| Industrial Zone | Workshop (Medieval, Apprenticeship) | 195 / 1 | 130 | 1 | +3 production (GS) |
| Industrial Zone | Factory (Industrial, Industrialization) | 390, GS 330 / 2 | 220 | 2 | +3 production to every own City Center within 6 tiles; no stacking |
| Industrial Zone | Power Plant (Modern, Electricity) | 580 / 3 (R&F) | 385 | 3 | +4 production within 6 tiles; no stacking; no power system |
| Ent. Complex | Arena (Classical, Games and Recreation) | 150 / 1 | 100 | 1 | +2 amenities, +1 culture; no slot |
| Ent. Complex | Zoo (Industrial, Natural History) | 445, GS 360 / 2 | 240 | 2 | +1 amenity to own City Centers within 6 tiles; no slot |
| Ent. Complex | Stadium (Modern; Atomic in Civ VI, Professional Sports) | 660, GS 480 / 3 | 320 | 3 | +2 amenities within 6 tiles (vanilla); no slot |

**Derivation:** Civ VI values, except that BBG's buffs are adopted for the Encampment and Amphitheater, the two districts rated weakest (CFC 604928). Stable dropped. Tier-3 specialist bonuses follow the June 2019 rule. Optional (cut first): a repeatable project per specialty district turning 25% of production into its yield plus great-person points (Civ VI 15 to 30%); it is a useful AI production sink.

### 3.5 Pillage and repair

| Rule | Value | Derivation |
|---|---|---|
| Pillage | Military unit on the tile; 3 movement points or all remaining; one building per action (newest first), then the district. The Encampment is captured, not pillaged | Civ VI |
| Plunder | 25% of the item's cost in the district's yield: Campus/Industrial Zone science, Theater culture, Holy Site faith, Commercial Hub/Harbor/Aqueduct gold x2; Entertainment Complex heals 50 HP | Civ VI types; amount ours |
| Repair | Production queue: district 25% of its locked cost; building 25% of its cost; district first; buildings inactive meanwhile; can be bought with gold | Civilopedia 25%; CFC 647670 complaints |

### 3.6 Housing

| Source | Housing |
|---|---|
| City Center water | fresh water (adjacent river, lake, oasis) 5; coastal 3; none 2 |
| Aqueduct | water housing becomes max(water + 2, 6): 7 / 6 / 6 |
| Palace | +1 |
| Granary, Sewer | +2 each |
| University, Barracks, Military Academy, Lighthouse, Seaport | +1 each |
| Farm, Pasture, Plantation, Camp, Fishing Boats owned by the city | +0.5 each, total floored |
| Wonders, beliefs, civ abilities | per their tables |

**Growth multiplier on surplus food:** pop < housing: 100%; housing <= pop < housing + 4: 25%; pop >= housing + 4: 0%.
**Derivation:** Civ VI sources unchanged. The 50% step one below the cap, the confusing part (Gort), is dropped; the stop moves from +5 to +4 for our smaller cities. Late totals: river capital 5 + 1 + 2 + 2 + 4 + 1 + 2 = 17; dry city 6 + 2 + 3 + 2 = 13. That fits economy.md's peak of 10 to 14 without a Neighborhood.
**UI:** "Housing 9 / 11" in the banner with the current multiplier; breakdown list; the Aqueduct tooltip shows the result ("water housing 3 -> 6").

### 3.7 Amenities

**Required:** `max(0, ceil(pop / 2) - 1)`: pop 3-4 need 1, 5-6 need 2, 11-12 need 5 (Civ VI vanilla/R&F).
**Sources:** each distinct luxury gives +1 to up to 4 cities, automatically, neediest first, ties to the larger city; copies are tradable. Palace +1. Entertainment Complex +1. Arena +2. Zoo +1 and Stadium +2 to own City Centers within 6 tiles. Wonders (3.9). Beliefs, great people and city-states per their reports.

| Surplus | Level | Effect |
|---|---|---|
| >= +4 | Ecstatic | +20% non-food yields, +20% growth |
| +2 to +3 | Happy | +10% non-food yields, +10% growth |
| 0 to +1 | Content | none |
| -1 to -2 | Displeased | -10% non-food yields, -15% growth |
| -3 to -4 | Unhappy | -20%, -30% growth |
| <= -5 | Unrest | -30%, no growth, no settlers, one barbarian rebel spawns next to the city every 5 turns |

**Derivation:** GS yield effects (stronger, against "barely pay attention"), vanilla growth effects, thresholds one step lower because our requirement tops out near 6, Unrest and Revolt merged, rebels reuse barbarians. A per-city luxury allocation list answers the opacity complaint while distribution stays automatic (opinion on manual control was split).

**War weariness (for the diplomacy and combat plans):** per combat 2 points at home, 4 abroad or against a city, +6 if your unit dies, times an era factor of 1.0 / 1.4 / 1.75 / 2.1 / 2.5 / 2.5. Lose 1 amenity per full 50 points, assigned to conquered cities first, then the largest; each city is capped at its requirement (2x if conquered). Decay is 6 per war turn without combat, 25 per turn at peace with everyone, 250 on peace. Derivation: Civ VI values divided by 8; the 4x cap for conquered cities reduced to 2x. **Bankruptcy:** -1 amenity per 10 gold of deficit, unless economy.md's deficit rule replaces it.

### 3.8 Chopping and harvesting

Each costs 1 builder charge. **Remove Woods:** production = `round(0.35 x DISTRICT_BASE x eraFactor)`, i.e. 12 / 20 / 27 / 34 / 42 / 49 by era. **Rainforest:** the same amount, half food and half production. **Marsh:** the same in food. **Harvest a bonus resource:** the same amount in its yield (gold x2). The yield goes to the tile's owning city. No percentage modifier ever applies to a chop. Overflow follows economy.md's cap. Districts and wonders placed on features remove them with no yield, after a confirmation.
**Derivation:** Civ VI ties chops to the district factor (Woods 20 / district 54 = 37%). We keep the ratio but inherit the 4x cap, so a late chop is 49, not about 130 at our scale. This answers "stop escalating" (acluewithout) and "chop everything" (Archon_Wing) and keeps early chop timing.

### 3.9 World wonders (ours = Civ VI cost x 1/2, rounded to 5)

| Wonder | Era | Cost | Placement | Effect (Civ VI unless noted) |
|---|---|---|---|---|
| Pyramids | Ancient | 110 | desert or floodplains, no hills | +2 culture; all builders +1 charge |
| Hanging Gardens | Ancient | 90 | next to a river | +15% growth in all cities; +2 housing here, +1 in own cities within 6 tiles (BBG) |
| Stonehenge * | Ancient | 90 | flat, adjacent to Stone | +2 faith; free Great Prophet |
| Oracle | Ancient | 145 | hills | +1 culture, +1 faith; this city's districts give +2 great-person points each |
| Great Library | Classical | 200 | flat, adjacent to Campus with Library | +2 science; eurekas for all Ancient and Classical techs |
| Colossus | Classical | 200 | coast, adjacent to land and Harbor | +3 gold; +1 trade route; free Trader |
| Colosseum | Classical | 200 | flat, adjacent to Entertainment Complex with Arena | +2 culture, +2 amenities to own cities within 6 tiles (R&F) |
| Terracotta Army * | Classical | 200 | flat grassland/plains, adjacent to Encampment with Barracks | every current land unit gains a promotion |
| Machu Picchu | Classical | 200 | mountain | +4 gold; Mountains give +1 to Commercial Hub, Theater and Industrial Zone in all your cities |
| Angkor Wat | Medieval | 355 | adjacent to Aqueduct | +2 faith; +1 pop in current cities; +1 housing in all cities |
| Alhambra | Medieval | 355 | hills, adjacent to Encampment | +2 amenities; +1 Great General point; fort defense; one free social policy (replaces the military slot) |
| Forbidden City | Renaissance | 460 | flat, adjacent to City Center | +5 culture; one free social policy (replaces the wildcard slot) |
| Venetian Arsenal * | Renaissance | 460 | coast, adjacent to Industrial Zone | each naval unit trained is doubled |
| Oxford University | Industrial | 620 | flat grassland/plains, adjacent to Campus with University | +20% science here; 1 free tech (Civ VI 2: one is 2.5% of a 40-tech tree) |
| Ruhr Valley | Industrial | 620 | next to a river, adjacent to Industrial Zone with Factory | +20% production here; +1 production per Mine and Quarry here |
| Big Ben | Industrial | 725 | next to a river, adjacent to Commercial Hub with Bank | +6 gold; treasury +50% once (GS) |
| Broadway * | Modern | 810 | flat, adjacent to Theater Square | +20% culture here; +3 writer and musician points |
| Estádio do Maracanã | Modern (Atomic in Civ VI) | 810 | flat, adjacent to Entertainment Complex with Stadium | +6 culture, +2 amenities in every city |

18 wonders; the 4 marked * are cut first (14 core). District-linked placement makes wonders part of city planning (Theater +2 per wonder). Rules as Civ VI (1.4); race rules (50% refund, warning when a rival is close, no AI difficulty bonus) as world-systems.md 3.7. **Reconcile:** this list replaces world-systems.md's 8 (Great Wall and Statue of Zeus dropped). Tune `WONDER_SCALE` so the best city builds an era's wonder in 10 to 15 turns at the era's start.

### 3.10 AI district placement heuristic

`planCity` runs at founding, on border growth and when a type unlocks; the result is cached as hidden pins.
1. Candidates: valid tiles within 3 tiles, owned or claimable (claimable x 0.8).
2. `score(T, t) = w_T x adj(T, t | built + planned) + synergy - loss`. `loss = 0.5 x (3F + 2P + G of the tile) + 6 if it removes a bonus resource or improvement + 4 if it takes woods a planned Holy Site needs`. `synergy`: +1 per adjacent planned district; Commercial Hub +2 next to the planned Harbor; Theater +2 next to a planned wonder or Entertainment Complex; Industrial Zone +2 next to the planned Aqueduct.
3. Reserve first the Aqueduct tile and one tile per wanted wonder. Assign types greedily by `w_T x best score`, then run one pass of pairwise swaps that raises the total.
4. **Build choice:** `value = w_T x (plannedAdj + 2) + need`. need: Entertainment Complex 3 x amenity deficit; Encampment +4 in a border city or at war; Harbor +4 if coastal and the civ has none; Holy Site 0 once religions are closed to the AI. Skip Campus, Holy Site, Theater, Commercial Hub or Industrial Zone when planned adjacency < 1 unless discounted. Feed `value / turnsToBuild` into ai.md's build utility.
5. **Weights:** science focus Campus 1.5; culture Theater 1.5; domination Encampment 1.2, Industrial Zone 1.3; else 1.0; ±10% personality jitter.
6. **Settling:** add `2 x (best Campus + best Commercial Hub + best Industrial Zone adjacency within 3 tiles)` to the settle score (Sostratus).
The AI gets no adjacency bonus at higher difficulty (same rules for all).

### 3.11 Interface

- Placement lens with each tile's adjacency number and sources, plus warnings for removed resources and blocked wonder sites. Map pins showing live adjacency (Detailed Map Tacks) and a "Suggest layout" button running `planCity` for the human (Mega Auto Pins), against the planning-overhead complaint.
- City panel: "Districts 2 / 3 (next slot at pop 7)", district cost with era and discount, housing and amenity breakdowns.

## 4. Open questions and risks

- **Work radius:** economy.md proposes radius 2 without districts. Districts and wonders need radius 3; at radius 2 (18 tiles) they would eat a third of a city. Recommend 3.
- **Scales:** both constants assume economy.md's yields. world-systems.md's wonder ladder is cheaper (Ruhr about 390 vs 620 here); the plan must pick one, then calibrate with AI-only simulations.
- **Great works and great-person types** decide what Theater buildings hold and whether writer, artist and musician merge.
- **Holy Site unlock** and worship buildings belong to the religion plan; **science-project location** (Factory city vs optional Spaceport) to the victory plan.
- **Civics as techs:** Drama and Poetry, Games and Recreation, Theology, Humanism, Natural History and Professional Sports need tech homes.
- **No Neighborhood:** housing tops out at 13 to 17. If pacing needs bigger cities, add a Modern +3-housing building, not a district.
- **AI planner cost:** about 8 types x 36 tiles per city; cache it and recompute only on change.
- **Unverified:** Civ VI plunder amounts; the chop formula (community); district repair scaling (community); Quick = 2/3 (inferred); Beach and Steam quotes (search summaries); whether Civ VI counts the owner's other cities' districts for adjacency.

## 5. Sources

- Civilization Wiki via `https://civilization.fandom.com/api.php?action=parse&prop=wikitext&format=json&page=<page>`: District_(Civ6), Adjacency_bonus_(Civ6), List_of_districts_in_Civ6, the 13 district pages (Campus_(Civ6) etc.), 35 building pages (Library_(Civ6) etc.), Building_(Civ6), List_of_buildings_in_Civ6, List_of_wonders_in_Civ6, Wonder_(Civ6), Housing_(Civ6), Amenities_(Civ6), War_weariness_(Civ6), Specialists_(Civ6), Combat_(Civ6), Builder_(Civ6), Woods/Rainforest/Marsh/Stone/Wheat_(Civ6), Resource_(Civ6), Production_(Civ6), City_(Civ6), Speed_(Civ6), District_(Civ7), Quarter_(Civ7), Happiness_(Civ7)
- Civilopedia (GS) pillaging: https://www.civilopedia.net/gathering-storm/concepts/combat_13
- CivFanatics: https://forums.civfanatics.com/threads/district-cost-actual-numbers.606701/ ; https://forums.civfanatics.com/threads/where-does-the-ai-go-wrong-with-districts.648444 ; https://forums.civfanatics.com/threads/best-elements-of-civ-6-that-should-be-retained.680808/ ; https://forums.civfanatics.com/threads/my-opinion-about-districts.673807/ ; https://forums.civfanatics.com/threads/anyone-else-barely-build-districts.677073 ; https://forums.civfanatics.com/threads/deity-district-guide.604928 ; https://forums.civfanatics.com/threads/what-is-a-district-why-is-it-so-hard-to-repair.647670/ ; https://forums.civfanatics.com/threads/housing-guide.603211/ ; https://forums.civfanatics.com/threads/distribution-of-amenities-from-luxury.625463/ ; https://forums.civfanatics.com/threads/how-would-your-game-play-without-chopping.633528/ ; https://forums.civfanatics.com/threads/to-chop-or-not-or-how-to-chop-that-is-the-question.658870/ ; https://forums.civfanatics.com/resources/constant-harvesting-yields.26703
- BBG 7.5: https://civ6bbg.github.io/en_US/buildings_7.5.html , https://civ6bbg.github.io/en_US/world_wonder_7.5.html , https://civ6bbg.github.io/en_US/misc_7.5.html , https://civ6bbg.github.io/en_US/improvements_7.5.html
- Search summaries only (U): https://gamesbeat.com/?p=121609 (Ed Beach), Steam housing discussions, Detailed Map Tacks and Mega Auto Pins Workshop pages
- Companion reports in /home/dabest/gamedev/plan/research/: economy.md, tech-pacing.md, ai.md, world-systems.md, trade-citystates-wonders.md, player-feedback.md
