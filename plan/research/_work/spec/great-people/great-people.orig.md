# Great people (GP)

The seven great-person classes, great-person points, costs, the named roster with every person's exact effect, recruitment, passing, patronage with gold and faith, great-person units and their activation, the Great General and Great Admiral auras, and the Great Works that Great Artists create. Content IDs are in `content-registry.md`; individual people (`person.*`) are created in table 3.4 (REG-070). Founding a religion is religion.md's; this document only decides who gets a Great Prophet and when.

## 1. Purpose and player experience

Great people are a race between civilizations for a short list of famous figures, each giving one memorable boost. They reward specialised cities (Campus cities earn Great Scientists, Encampment cities Great Generals) and give every victory path a few spikes of progress. Each one should feel like a decision, never a chore or a dud.

| Player feedback (`research/civ6-extras.md` 4) | Answer |
|---|---|
| Many are "quite useless (1 eureka etc.)"; eurekas already earned | Sizeable one-time effects, many with a permanent legacy (GP-800); a known tech's eureka becomes science (TECH-470) |
| Buying a useless person "just to clear the queue"; passing "punishes you for being first" | Two candidates per class (GP-200); passing is free, keeps every point and skips only that person (GP-350) |
| Great people arrive "too late to really be useful" | Costs at 0.4 x Civ VI (ruling B3): a focused civilization earns one of its class every 8 to 12 turns; Classical people never pay the era-ahead surcharge (GP-230); legacies start at recruitment |
| Costs jump "exponentially"; era changes let several civilizations finish on the same turn | The surcharge is shown line by line (section 7); simultaneous claimants are ordered by points, then by the seeded RNG, never by turn order (GP-300, GP-370) |
| Generals and admirals are ignored | Visible aura (+5 strength, +1 movement) and retire effects that matter: promotions for a whole stack, free current units, loyalty for conquered cities |
| Micromanagement; opaque numbers | Units appear where they can act (GP-610) and act once from any tile of that city (GP-710); a forgotten click loses nothing (GP-320); every number is a `Breakdown` or a computed preview |
| Slog | No end-turn blocker; notifications grouped per class; AI decisions inside its turn budget |

## 2. Rules

### 2.1 Classes and roster

- **GP-010** There are exactly seven classes (table 3.1), in this **class order**: `gp.great_scientist`, `gp.great_engineer`, `gp.great_merchant`, `gp.great_general`, `gp.great_admiral`, `gp.great_prophet`, `gp.great_artist` (writer, artist and musician merged). Every class except the Great Prophet has a unit type.
- **GP-020** The roster is the 64 people of table 3.4: 10 per non-prophet class (2 per era, Classical to Modern) and 4 Great Prophets. Each exists once per game. Roster order is row order within a class.
- **GP-030** A recruited person is **claimed** (`greatPeople.claimed[person] = civ`) for the rest of the game, whatever happens to its unit or civilization, and is never offered again.
- **GP-040** Only living major civilizations hold points, recruit, pass, patronize or own great-person units.

### 2.2 Points

- **GP-100** Each living major has one pool per class, `greatPeople.points[civ][class]` (T10), starting at 0.
- **GP-110** A city's points per turn for a class are its `gpp[class]` `Breakdown` (round step 2), in ARCH-470 order: base parts of DIST-400 (`GPP_PER_DISTRICT` per active specialty district of the class, `GPP_PER_BUILDING` per active building in it); flat parts from `gpp.flat` and `gpp.perDistrict` effects; one percentage step of the class's `gpp.pct` effects; a `clamp` at 0. No amenity, loyalty, age or difficulty percentage applies (CITY-540).
- **GP-120** A civilization's points per turn for a class are its cities' totals plus civilization-level `gpp.flat` effects (`CivYieldSnapshot.gpp`).
- **GP-130** Round step 12 `greatPeople` does, in order: (1) auto-recruit (GP-320); (2) for each living major in CivId order and each class in class order, add the round's points to the pool, or, if the class is closed for it (GP-150), convert the round's points and the whole pool to faith; (3) prophet claims (GP-460); (4) availability notices (GP-360).
- **GP-140** Lump points (`gpPoints` from district projects, DIST-610; `prophetPoints` from Stonehenge, DIST-880; policy or ability grants) are added when their `EffectGranted` is applied; for a class closed for the civilization they become faith at once. After a `prophetPoints` grant, a prophet-eligible civilization whose prophet points reach the current cost claims the prophet at once (GP-330, method `points`).
- **GP-150** A class is **closed** for a civilization when no person of it can still come to it: a non-prophet class whose offer is empty (all 10 claimed); the Great Prophet once the civilization has claimed one or the prophet offer is empty (GP-210). Closed points convert at `GP_FAITH_PER_POINT_PCT` percent into `Civ.faith` through an `EffectGranted` faith grant (source kind `system`, id `greatPeopleConversion`); the pool becomes 0.
- **GP-160** Points leave a pool only by recruitment, conversion or elimination; they never move with a captured city.

### 2.3 Offers and costs

- **GP-200** The **offer** of a non-prophet class (`greatPeople.offers[class]`) is the unclaimed people of the lowest era that still has one, in roster order: two people, or one after the other is claimed; empty once all 10 are claimed (the class is **exhausted**).
- **GP-210** The **prophet offer** is the first unclaimed prophet in roster order while `prophetsClaimed < prophetCap` and the world era index (`eras.world`, ERA-030) is at most `PROPHET_LAST_WORLD_ERA`; otherwise empty. `prophetCap = min(4, maxReligions)`, religion.md's religion limit for the game.
- **GP-220** Offers are recomputed after every claim and every `WorldEraStarted`. When a class's offer changes, `GreatPersonOffered {cls, people}` is emitted and every civilization's `passed` entries of that class are removed. Game creation sets each class's two Classical people and Confucius, without events.
- **GP-230** The **cost** of a non-prophet person P in whole points is `floor(GP_BASE_COST[era(P)] x GP_ERA_AHEAD_PCT[d] / 100)`, `d = max(0, eraIndex(P) - max(worldEraIndex, GP_ERA_AHEAD_MIN_WORLD_ERA))` (table 3.2); `cost10 = cost x 10`. It is recomputed on every read and changes only with the world era.
- **GP-240** The offered prophet costs `PROPHET_COST_FIRST` while `prophetsClaimed = 0`, else `PROPHET_COST_BASE + PROPHET_COST_STEP x prophetsClaimed` (20, 45, 60, 75; ruling B3).
- **GP-250** Costs are equal for every civilization; nothing modifies them. Modifiers act on points (GP-110) and patronage prices (GP-420).

### 2.4 Recruitment and passing

- **GP-300** For civilization C and an offered person P of class K: `canAfford(C, P)` is `points[C][K] >= cost10(P)` (a prophet's cost by GP-240). For a non-prophet P, a **priority rival** is another living major D with `canAfford(D, P)`, P not in `passed[D]`, and `points[D][K] > points[C][K]`. Equal points give no priority.
- **GP-310** `RecruitGreatPerson {person}` is valid when P is offered, is not a prophet, `canAfford(C, P)` holds and C has no priority rival for P (passing P earlier does not matter). It recruits P (GP-330, method `points`).
- **GP-320** **Auto-recruit** (step 12.1). Snapshot, for each non-prophet class K, `E_K` = living majors with some offered P they can afford and have not passed, and each civilization's current `passed` list as `Pass0`. Then for each class in class order, repeat: of the civilizations still in `E_K` that can afford an offered person not in their `Pass0`, the one with the most points of K (ties GP-370) recruits the first such person in roster order (method `points`) and leaves `E_K`. People newly offered during this step are not auto-recruited in it. Points added in step 12 therefore always leave the civilization a full turn to recruit or pass first.
- **GP-330** **Recruitment** of P by C with method M: (1) method `points` subtracts `cost10(P)`; patronage per GP-400; `free` spends nothing; (2) `claimed[P] = C`, `recruited[C] += 1`, and for a prophet `prophetsClaimed += 1`; (3) the class's offer is recomputed (GP-220); (4) a non-prophet's unit is created (GP-600) and recorded in `greatPeople.units`; (5) `GreatPersonRecruited {civ, person, method, unit}` (`unit: null` for prophets or when no tile exists); (6) `GreatPersonOffered`, and outside step 12 the GP-360 (b) notices; (7) for a prophet, `GreatPersonAvailable {civ: C, person: P}`, to which religion.md reacts by adding C to the religion slice's `foundable` list, then GP-470. P's legacy (GP-800) is active from step 2.
- **GP-350** `PassGreatPerson {person}` is valid when P is offered, is not a prophet and is not in `passed[C]`. It appends P to `passed[C]` and emits `GreatPersonPassed`. Points are kept; P is skipped by auto-recruit and gives C no priority; C may still recruit or patronize P.
- **GP-360** `GreatPersonAvailable {civ, person}` (notification, not logged) is emitted for each non-prophet pair with `canAfford(C, P)` and P not in `passed[C]`: (a) at the end of step 12 for every such pair, in CivId, class and roster order; (b) after an offer change outside step 12 or a `WorldEraStarted`, for each pair that did not hold just before.
- **GP-370** **Ties** in GP-320 and GP-460: tied civilizations sorted by CivId; the winner is at index `rng.int(0, n - 1)` of the stored `greatPeople` stream (architecture.md Table 3.12). No draw without a tie.

### 2.5 Patronage

- **GP-400** `PatronizeGreatPerson {person, currency}` is valid when P is offered, `canAfford(C, P)` is false, no other living major D has `canAfford(D, P)` with P not in `passed[D]` (for a prophet: no other prophet-eligible D), P's class is not closed for C, a prophet P also needs GP-450 for C, and C holds the price. Effects: pay; `points[C][K] += missing x 10`; recruit (GP-330, method `gold` or `faith`), which leaves 0 to 9 tenths.
- **GP-410** `missing = max(1, ceil((cost10(P) - points[C][K]) / 10))`.
- **GP-420** Base price: gold `PATRONAGE_GOLD_BASE + PATRONAGE_GOLD_PER_POINT x missing`; faith `PATRONAGE_FAITH_BASE + PATRONAGE_FAITH_PER_POINT x missing`. Paid: `max(1, floor(base x (100 + c) / 100))`, with `c` the sum of `cost.pct` effects of item class `patronage` for that currency (Oracle -25 faith, DIST table 3.5; policies). Whole gold or faith.
- **GP-430** Patronage is the only purchase of a great person: never through `PurchaseItem`, deals or gifts.

### 2.6 Great Prophets

- **GP-450** A civilization is **prophet-eligible** when it has not claimed a prophet and the prophet offer is not empty. Further founding conditions (Holy Site, Holy City) are religion.md's and apply after the claim.
- **GP-460** **Prophet claims** (step 12.3): while some prophet-eligible civilization holds prophet points of at least the current cost, the one with the most (ties GP-370) claims the offered prophet (GP-330, method `points`); the cost is re-read after each claim. Prophets are claimed only here, by patronage and by GP-470; `RecruitGreatPerson` and `PassGreatPerson` refuse prophets.
- **GP-470** **Last prophet.** When a claim leaves `prophetCap - prophetsClaimed = 1` with the prophet offer not empty, and a living major with an active `greatPerson.reserveLastProphet` effect (civilizations.md: Arabia) has not claimed a prophet, that civilization claims the last prophet at once (method `free`).
- **GP-480** A prophet founds a religion only through religion.md. A claim that is never used still holds its religion slot.

### 2.7 Free great people and point grants

- **GP-500** Grant `greatPerson {class}` (culture-policies.md, civilizations.md) gives the first person of that class's offer, ignoring points, passes and priority (GP-330, method `free`). `class` is a non-prophet class or `highestPoints`: the non-prophet class with a non-empty offer in which the civilization has the most points (ties: class order). An empty named offer falls back to `highestPoints`; if every non-prophet offer is empty, the civilization gains `GP_BASE_COST_MODERN` faith.
- **GP-510** Selectors for DIST-880: `canStillGetProphet(civ)` (prophet-eligible) and `prophetCost()`.

### 2.8 Great-person units

- **GP-600** A non-prophet recruitment creates one unit of the class's type through `createUnit` (`UnitCreated`, cause `greatPerson`) in the spawn city (GP-610), by UNIT-080's civilian rule; failing a tile there, the other cities in spawn order; failing all, no unit (the person stays claimed; its legacy applies).
- **GP-610** **Spawn order**: the civilization's cities by this round's points of the class (the yields selector when recruited during a turn), descending, then city ID. The spawn city is the first whose territory satisfies the person's site (table 3.3); for `anywhere`, or if none does, the first city.
- **GP-620** Great-person units follow units-combat.md table 3.2 (movement 4, sight 2, embark with `abl.embark_land`, no upkeep). They use the civilian slot (UNIT-120), have no strength, experience or promotions, cannot attack or be attacked, never expire, and are created with full movement. A captured unit is removed (UNIT-760); a removed or disbanded unit's person stays claimed with its legacy.
- **GP-630** `greatPeople.units[unit] = {person}` is written at creation and deleted by the reaction to its `UnitRemoved`.

### 2.9 Activation

- **GP-700** `ActivateGreatPerson {unit}` (for Generals and Admirals: "Retire") is valid when the unit is the civilization's own great-person unit, it is the civilization's turn, `moves > 0`, and the unit's tile satisfies the person's site (table 3.3).
- **GP-710** The **target city** is the own city owning the unit's tile (every site except `anywhere`, which has none). Any tile the city owns counts: City Center, district, land or water.
- **GP-720** Effects: `GreatPersonActivated {civ, person, unit, tile}`; each grant of the person's Activation column as an `EffectGranted` (source kind `greatPerson`, id the person) in column order, applied by the system of table 3.6, with amounts computed now; the unit is removed (`UnitRemoved`, cause `consumed`).
- **GP-730** **Science** adds `floor(cheapest10 x pct / 100)` to the research bank (`overflow`, TECH-310) and emits `ResearchGranted {civ, amount, cause: 'greatPerson'}`; `cheapest10` is TECH-470's `baseCost10`.
- **GP-740** **Buildings** are added in list order to the target city's district of their type, without production and ignoring unlock techs, each emitting `BuildingCompleted`. A unique replacement is granted instead (REG-110: `bld.madrasa` for `bld.university`). A building the city already has, or whose district is missing or pillaged, is skipped; if every listed building is skipped, the civilization gains the last listed building's base cost x `GP_FALLBACK_GOLD_PER_PRODUCTION` gold.
- **GP-750** **Units** name a type or an upgrade line (units-combat.md table 3.4). A line gives its newest type available to the civilization (UNIT-050: tech, resource slots, uniques). It appears at the target city by UNIT-080 for its kind; a granted Trader's home is the target city. If no type of the line is available or no tile is found, the civilization gains the line's first type's cost x `GP_FALLBACK_GOLD_PER_PRODUCTION` gold.
- **GP-760** **Wonder production** goes to the target city's wonder site that is first in its queue, else the one with the most progress (ties: DIST table 3.5 order): `floor(cost10 x pct / 100)`, `pct` being the matched percentage when the wonder's era is listed, else the other. No modifier applies; DIST-780 completes the wonder at once if progress reaches its cost.
- **GP-770** **Eurekas**: a named eureka follows TECH-450 (known or boosted: TECH-470 fallback); each random eureka is a separate TECH-460 draw restricted to the listed eras, an empty pool giving the fallback.
- **GP-780** **Range grants** affect own units within `GP_EFFECT_RANGE` of the unit's tile (its own included): `promote N` calls `grantPromotionLevel` (UNIT-860) N times on each military unit of the domain (land: every non-ship, embarked included; naval: ships); `heal` sets their HP to 100.
- **GP-790** **Loyalty A/B** adds A to the target city and B to every other own city whose City Center is within `GP_LOYALTY_RANGE` of it, capped at loyalty.md's maximum. **Tiles N** calls `claimTiles(targetCity, N, 'reward')` (CITY-200). **Envoys N** grants unspent envoys (`EnvoysEarned`, source `greatPerson`).

### 2.10 Legacy effects

- **GP-800** A person's Legacy column lists permanent effects, active for the claiming civilization from recruitment while it is alive, whether the unit is activated, lost or still waiting. They are static effects selected by `claimed`, source kind `greatPerson`, so each changed number names the person in its `Breakdown`.
- **GP-810** "Every city with B" means each city of the civilization with an active B; a unique counts as the building it replaces.

### 2.11 Great Generals and Great Admirals

- **GP-850** **Aura.** A living Great General gives each land military unit of its civilization within `GP_AURA_RANGE` whose type's era index (UNIT-020) is from the General's era index to that plus `GP_AURA_ERA_SPAN`: `+GP_AURA_STRENGTH` combat strength in every combat (UNIT-530 part named after the person) and `+GP_AURA_MOVES` movement when its movement is computed in range (UNIT-030: movement reset, creation). A Great Admiral does the same for ships. Embarked land units get the General's aura, not the Admiral's; cities and Encampments get none.
- **GP-860** Auras never stack: at most one General and one Admiral aura per unit (the qualifying great-person unit with the lowest ID). Auras work embarked and in any territory.
- **GP-870** Retiring applies the Activation column and removes the unit, ending its aura.

### 2.12 Great Works

- **GP-900** A Great Artist's activation emits grant `greatWork`; culture-policies.md's culture system creates a `GreatWork` (`person` = the artist) in the target city and emits `GreatWorkCreated`.
- **GP-910** The work takes the target city's first free slot in building order Amphitheater, Art Museum, Broadcast Center (2, 3 and 1 slots, DIST table 3.4); only active buildings in a Theater Square or Acropolis have free slots.
- **GP-920** A Great Work yields its artist's "GW culture" per turn to its city, as a culture part named after the work, while its building is active (DIST-510). An artist's one-time culture goes to the culture pool and its lifetime total.
- **GP-930** After creation, Great Works are culture-policies.md's (capture, razing, policy bonuses). They are never moved, traded or themed.

### 2.13 Elimination and transfers

- **GP-950** On `CivEliminated` the civilization's pools and `passed` list are deleted; victory-flow.md removes its units; its people stay claimed and its legacies end.
- **GP-960** A captured city keeps buildings great people granted (DIST-710); nothing else of this system moves with it.

## 3. Data tables

### 3.1 Classes

Points per turn: +1 for each district and each building listed (DIST-400), plus the extra sources named.

| ID | Unit type | Points from | Aura |
|---|---|---|---|
| `gp.great_scientist` | `unit.great_scientist` | Campus (Seowon); Library, University (Madrasa), Research Lab; Great Library +1; Campus Research Grants | — |
| `gp.great_engineer` | `unit.great_engineer` | Industrial Zone; Workshop, Factory, Power Plant; Venetian Arsenal +2 | — |
| `gp.great_merchant` | `unit.great_merchant` | Commercial Hub; Market, Bank, Stock Exchange; Commercial Hub Investment | — |
| `gp.great_general` | `unit.great_general` | Encampment; Barracks, Armory, Military Academy; Terracotta Army +2; Alhambra +1 | land |
| `gp.great_admiral` | `unit.great_admiral` | Harbor (Royal Navy Dockyard); Lighthouse, Shipyard, Seaport; Colossus +1; Harbor Shipping | naval |
| `gp.great_prophet` | none | Holy Site; Shrine, Temple, worship building; Holy Site Prayers; Stonehenge grant | — |
| `gp.great_artist` | `unit.great_artist` | Theater Square (Acropolis); Amphitheater, Art Museum, Broadcast Center; Broadway +3; Theater Square Festival | — |

Every class also gains the Oracle's +2 per district of its class in the Oracle's city, and policy, belief (Divine Spark: Holy Site, Campus, Theater Square) and ability effects.

### 3.2 Cost ladder (every non-prophet class)

Points by the person's era and `d` (GP-230); `GP_ERA_AHEAD_PCT` = 100, 130, 256, 686, 2,343 for d = 0 to 4 (Civ VI `(1 + 0.3d)^d`, rounded to whole percent).

| Person era | d = 0 | d = 1 | d = 2 | d = 3 | d = 4 |
|---|---|---|---|---|---|
| Classical | 25 | — | — | — | — |
| Medieval | 50 | 65 | — | — | — |
| Renaissance | 100 | 130 | 256 | — | — |
| Industrial | 170 | 221 | 435 | 1,166 | — |
| Modern | 265 | 344 | 678 | 1,817 | 6,208 |

Great Prophets (GP-240): 20, 45, 60, 75. Patronage from 0 points (GP-420, no modifier): a 25-point person costs 455 gold or 310 faith; 50: 830 or 560; 100: 1,580 or 1,060; 170: 2,630 or 1,760; 265: 4,055 or 2,710; the first prophet 380 or 260.

### 3.3 Activation sites

| Site | The unit stands on |
|---|---|
| `anywhere` | any tile (no target city) |
| `ownCity` | a tile owned by one of the civilization's cities |
| `ownCity+D` | as `ownCity`; the city has a complete, unpillaged district D or its unique (Campus: Seowon; Harbor: Royal Navy Dockyard) |
| `coastalCity` | as `ownCity`; the city has a complete Harbor or Royal Navy Dockyard, or its City Center touches `ter.coast` or `ter.ocean` |
| `wonderSite` | as `ownCity`; the city has a wonder site (DIST-770) |
| `greatWorkSlot` | as `ownCity`; the city has a free great-work slot (GP-910) |

### 3.4 Roster

Row order is roster order. "Science X%" is GP-730; "wonder X% (eras) / Y%" GP-760; "promote N", "heal" GP-780 within 2 tiles; "loyalty A/B" GP-790; "unit: L line" GP-750. Generals and Admirals also have the GP-850 aura.

**Great Scientists**

| ID | Name | Era | Site | Activation | Legacy |
|---|---|---|---|---|---|
| `person.euclid` | Euclid | Classical | `anywhere` | eureka `tech.mathematics`; 1 random eureka (Medieval) | — |
| `person.hypatia` | Hypatia | Classical | `ownCity+dist.campus` | building `bld.library` | +1 science in every city with a Library |
| `person.aryabhata` | Aryabhata | Medieval | `anywhere` | 3 random eurekas (Classical, Medieval) | — |
| `person.omar_khayyam` | Omar Khayyam | Medieval | `anywhere` | eurekas `tech.education`, `tech.banking`; 1 random eureka (Renaissance) | — |
| `person.galileo_galilei` | Galileo Galilei | Renaissance | `ownCity+dist.campus` | science 20% x (1 + Mountain tiles adjacent to the city's Campus) | — |
| `person.isaac_newton` | Isaac Newton | Renaissance | `ownCity+dist.campus` | buildings `bld.library`, `bld.university` | +2 science in every city with a University |
| `person.charles_darwin` | Charles Darwin | Industrial | `ownCity` | science 60% + 30% per natural-wonder tile within 3 tiles of the City Center | — |
| `person.dmitri_mendeleev` | Dmitri Mendeleev | Industrial | `anywhere` | eureka `tech.chemistry`; 1 random eureka (Modern) | — |
| `person.albert_einstein` | Albert Einstein | Modern | `anywhere` | 1 random eureka (Modern) | +3 science in every city with a Research Lab |
| `person.alan_turing` | Alan Turing | Modern | `anywhere` | 2 random eurekas (Modern) | — |

**Great Engineers**

| ID | Name | Era | Site | Activation | Legacy |
|---|---|---|---|---|---|
| `person.imhotep` | Imhotep | Classical | `wonderSite` | wonder 50% (Ancient, Classical) / 25% | — |
| `person.isidore_of_miletus` | Isidore of Miletus | Classical | `wonderSite` | wonder 35% (every era) | — |
| `person.bi_sheng` | Bi Sheng | Medieval | `anywhere` | eureka `tech.printing_press` | +1 district capacity in the capital (`district.capacity`, DIST-170) |
| `person.james_of_st_george` | James of St. George | Medieval | `ownCity` | the city and the 2 other own cities with the nearest City Centers (ties: lower city ID) each get buildings `bld.ancient_walls` and, if `tech.castles` is known, `bld.medieval_walls` (GP-740 per city, without the gold fallback) | — |
| `person.filippo_brunelleschi` | Filippo Brunelleschi | Renaissance | `wonderSite` | wonder 50% (Medieval, Renaissance) / 30% | — |
| `person.leonardo_da_vinci` | Leonardo da Vinci | Renaissance | `anywhere` | 1 random eureka (Industrial) | +2 culture in every city with a Workshop |
| `person.james_watt` | James Watt | Industrial | `ownCity+dist.industrial_zone` | buildings `bld.workshop`, `bld.factory` | +2 production in every city with a Factory |
| `person.gustave_eiffel` | Gustave Eiffel | Industrial | `wonderSite` | wonder 50% (Industrial, Modern) / 30% | — |
| `person.nikola_tesla` | Nikola Tesla | Modern | `ownCity+dist.industrial_zone` | buildings `bld.workshop`, `bld.factory`, `bld.power_plant` | +2 production in every city with a Power Plant |
| `person.robert_goddard` | Robert Goddard | Modern | `anywhere` | eureka `tech.rocketry` | +15% production toward `proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule` |

**Great Merchants**

| ID | Name | Era | Site | Activation | Legacy |
|---|---|---|---|---|---|
| `person.zhang_qian` | Zhang Qian | Classical | `ownCity` | unit `unit.trader` | +1 trade route capacity |
| `person.marcus_crassus` | Marcus Crassus | Classical | `ownCity` | 120 gold; tiles 3 | — |
| `person.marco_polo` | Marco Polo | Medieval | `ownCity` | unit `unit.trader` | international trade routes +2 gold |
| `person.piero_de_bardi` | Piero de' Bardi | Medieval | `anywhere` | 160 gold; envoys 1 | — |
| `person.giovanni_de_medici` | Giovanni de' Medici | Renaissance | `ownCity+dist.commercial_hub` | buildings `bld.market`, `bld.bank` | +2 gold in every city with a Bank |
| `person.jakob_fugger` | Jakob Fugger | Renaissance | `anywhere` | 200 gold; envoys 2 | — |
| `person.adam_smith` | Adam Smith | Industrial | `anywhere` | 300 gold | Commercial Hub specialists +2 gold |
| `person.john_jacob_astor` | John Jacob Astor | Industrial | `anywhere` | 400 gold; envoys 2 | — |
| `person.john_rockefeller` | John Rockefeller | Modern | `anywhere` | 500 gold | international trade routes +3 gold |
| `person.melitta_bentz` | Melitta Bentz | Modern | `ownCity` | unit `unit.trader`; 200 gold | +1 trade route capacity |

**Great Generals** (aura: land units)

| ID | Name | Era | Site | Retire |
|---|---|---|---|---|
| `person.hannibal_barca` | Hannibal Barca | Classical | `anywhere` | promote 1 (land) |
| `person.boudica` | Boudica | Classical | `ownCity` | unit: Melee line; heal (land) |
| `person.timur` | Timur | Medieval | `anywhere` | promote 1 (land); heal (land) |
| `person.aethelflaed` | Aethelflaed | Medieval | `ownCity` | loyalty 50/25 |
| `person.gustavus_adolphus` | Gustavus Adolphus | Renaissance | `ownCity` | unit: Siege line |
| `person.amina` | Amina | Renaissance | `anywhere` | promote 1 (land) |
| `person.jose_de_san_martin` | Jose de San Martin | Industrial | `ownCity` | loyalty 50/25 |
| `person.rani_lakshmibai` | Rani Lakshmibai | Industrial | `ownCity` | unit: Light cavalry line; heal (land) |
| `person.john_monash` | John Monash | Modern | `anywhere` | promote 2 (land) |
| `person.sudirman` | Sudirman | Modern | `ownCity` | loyalty 50/25; heal (land) |

**Great Admirals** (aura: ships)

| ID | Name | Era | Site | Retire | Legacy |
|---|---|---|---|---|---|
| `person.themistocles` | Themistocles | Classical | `coastalCity` | unit: Naval ranged line | — |
| `person.artemisia` | Artemisia | Classical | `anywhere` | promote 1 (naval) | — |
| `person.leif_erikson` | Leif Erikson | Medieval | `coastalCity` | unit: Naval melee line | embarked units +1 movement (UNIT-340) |
| `person.zheng_he` | Zheng He | Medieval | `ownCity` | unit `unit.trader` | +1 trade route capacity |
| `person.francis_drake` | Francis Drake | Renaissance | `coastalCity` | unit: Naval ranged line, then promote 1 on that unit | — |
| `person.ferdinand_magellan` | Ferdinand Magellan | Renaissance | `anywhere` | 240 gold | ships +1 movement |
| `person.horatio_nelson` | Horatio Nelson | Industrial | `ownCity+dist.harbor` | buildings `bld.lighthouse`, `bld.shipyard`; promote 1 (naval) | — |
| `person.ching_shih` | Ching Shih | Industrial | `anywhere` | 400 gold; heal (naval) | — |
| `person.togo_heihachiro` | Togo Heihachiro | Modern | `anywhere` | promote 2 (naval) | — |
| `person.franz_von_hipper` | Franz von Hipper | Modern | `coastalCity` | unit: Naval ranged line | — |

**Great Artists** (site `greatWorkSlot`; activation: one Great Work, GP-900)

| ID | Name | Era | GW culture per turn | One-time culture |
|---|---|---|---|---|
| `person.valmiki` | Valmiki | Classical | 3 | — |
| `person.homer` | Homer | Classical | 2 | 40 |
| `person.murasaki_shikibu` | Murasaki Shikibu | Medieval | 3 | — |
| `person.li_bai` | Li Bai | Medieval | 2 | 60 |
| `person.michelangelo` | Michelangelo | Renaissance | 4 | — |
| `person.william_shakespeare` | William Shakespeare | Renaissance | 3 | 80 |
| `person.ludwig_van_beethoven` | Ludwig van Beethoven | Industrial | 5 | — |
| `person.rembrandt` | Rembrandt | Industrial | 4 | 100 |
| `person.pyotr_tchaikovsky` | Pyotr Tchaikovsky | Modern | 5 | — |
| `person.leo_tolstoy` | Leo Tolstoy | Modern | 4 | 120 |

**Great Prophets** (no unit; GP-460, GP-400, GP-470; cost GP-240): `person.confucius` Confucius, `person.zoroaster` Zoroaster, `person.laozi` Laozi, `person.bodhidharma` Bodhidharma, in this roster order; data era Classical.

### 3.5 Effect kinds

| Kind | Parameters | Used by |
|---|---|---|
| `gpp.flat` | class, amount; scope `thisCity` or `civ` | wonders (DIST), policies, abilities |
| `gpp.perDistrict` | amount, district types | Oracle (DIST), Divine Spark (religion.md) |
| `gpp.pct` | class, pct | policies (culture-policies.md) |
| `cost.pct` | item class `patronage`, currency, pct | Oracle, policies |
| `combat.strength`, `moves.flat` | amount; conditions `nearGreatPerson {class, range, eraSpan}`, `embarked`, `domain` | auras (dynamic provider), Leif Erikson, Ferdinand Magellan |
| `yield.flat` | yield, amount; scope `allCities`; condition `cityHasBuilding {building}` (GP-810) | Hypatia, Newton, Einstein, Leonardo, Watt, Tesla, Medici |
| `tradeRoute.capacity`; `tradeRoute.yield` | amount; route kind `international`, yield | merchants, Zheng He |
| `specialist.yield` | district type, yield, amount | Adam Smith |
| `district.capacity` | amount; scope `capital` | Bi Sheng |
| `production.pct` | project IDs, pct | Robert Goddard |
| `greatPerson.reserveLastProphet` | — | civilizations.md (Arabia), GP-470 |

### 3.6 Grant kinds (`grant` effect, ARCH-450)

| Grant | Parameters | Applied by |
|---|---|---|
| `eureka`, `randomEureka` | tech; count, eras | tech (GP-770) |
| `science` | pct, perMountain, perNaturalWonder | tech (GP-730) |
| `wonderProduction` | matchPct, matchEras, otherPct | districts (GP-760) |
| `building` | ordered buildings, each with an optional required tech; `cities` (`target`, or `targetAndNearest` with a count); `goldFallback` (true except James of St. George) | districts (GP-740) |
| `unit` | type or line, promotionLevels | units via `createUnit` (GP-750) |
| `gold`, `faith`, `culture` | amount | cities, religion, culture |
| `envoys`, `tiles`, `loyalty` | count; count; target, other | citystates, cities, loyalty (GP-790) |
| `promote`, `heal` | levels, domain; domain | units (GP-780) |
| `greatWork` | — | culture (GP-900) |
| `greatPerson`, `gpPoints`, `prophetPoints` | class; class, amount; amount | greatpeople (GP-500, GP-140) |

### 3.7 Reason keys and ruleset fields

Reason keys: `ERR_GP_NOT_OFFERED`, `ERR_GP_PROPHET`, `ERR_GP_POINTS` (have, cost), `ERR_GP_RIVAL_PRIORITY` (rival, rivalPoints), `ERR_GP_ALREADY_PASSED`, `ERR_GP_AFFORDABLE`, `ERR_GP_PRICE` (price, have), `ERR_GP_CLASS_CLOSED`, `ERR_GP_PROPHET_INELIGIBLE`, `ERR_GP_NOT_GREAT_PERSON`, `ERR_GP_NO_MOVES`, `ERR_GP_SITE` (site, district).

| Definition (`great-people.json`) | Fields |
|---|---|
| `GreatPersonClassDef` | `id`; `unitType` (or null); `district` (DIST-400 district, display); `aura` (`'land'`, `'naval'` or null); `order` |
| `GreatPersonDef` | `id`; `class`; `era`; `order`; `site` (`kind`, `district` or null); `grants` (ordered table 3.6 grants); `legacy` (`Effect[]`); `greatWorkCulture` (T10 or null) |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `GP_BASE_COST_CLASSICAL` | 25 | points | 20 to 35 | civ6-extras.md 4 (Civ VI 60 x 0.4); ruling B3 |
| `GP_BASE_COST_MEDIEVAL` | 50 | points | 40 to 65 | Civ VI 120 x 0.4 |
| `GP_BASE_COST_RENAISSANCE` | 100 | points | 80 to 125 | Civ VI 240 x 0.4 |
| `GP_BASE_COST_INDUSTRIAL` | 170 | points | 140 to 210 | Civ VI 420 x 0.4 |
| `GP_BASE_COST_MODERN` | 265 | points | 220 to 330 | Civ VI 660 x 0.4 |
| `GP_ERA_AHEAD_PCT` | 100, 130, 256, 686, 2,343 | % for d = 0 to 4 | shape fixed | Civ VI `(1 + 0.3d)^d` |
| `GP_ERA_AHEAD_MIN_WORLD_ERA` | 1 | eraIndex | 0 to 1 | design: Classical people never ahead |
| `PROPHET_COST_FIRST` | 20 | points | 15 to 30 | ruling B3 |
| `PROPHET_COST_BASE` | 30 | points | 25 to 40 | religion.md research 3.2; ruling B3 |
| `PROPHET_COST_STEP` | 15 | points per prophet claimed | 10 to 20 | religion.md research 3.2 |
| `PROPHET_LAST_WORLD_ERA` | 3 | eraIndex (Renaissance) | 2 to 4 | Civ VI: no prophets from the Industrial era |
| `PATRONAGE_GOLD_BASE` | 80 | gold | 50 to 120 | civ6-extras.md 4; economy check |
| `PATRONAGE_GOLD_PER_POINT` | 15 | gold per point | 10 to 20 | Civ VI |
| `PATRONAGE_FAITH_BASE` | 60 | faith | 40 to 90 | civ6-extras.md 4; economy check |
| `PATRONAGE_FAITH_PER_POINT` | 10 | faith per point | 8 to 15 | Civ VI |
| `GP_FAITH_PER_POINT_PCT` | 100 | % | 50 to 100 | Civ VI GS, 1 faith per unused point |
| `GP_AURA_RANGE` | 2 | tiles | 1 to 3 | Civ VI |
| `GP_AURA_STRENGTH` | 5 | combat strength | 3 to 7 | Civ VI |
| `GP_AURA_MOVES` | 1 | movement | 0 to 1 | Civ VI |
| `GP_AURA_ERA_SPAN` | 1 | eras | 1 to 2 | Civ VI (own era and the next) |
| `GP_EFFECT_RANGE` | 2 | tiles | 1 to 3 | design: the aura range |
| `GP_LOYALTY_RANGE` | 6 | tiles | 4 to 9 | ruling B2 pressure range |
| `GP_FALLBACK_GOLD_PER_PRODUCTION` | 4 | gold per production | 2 to 4 | ruling A5 purchase price |

Per-person amounts in table 3.4 are content data, tuned in `great-people.json` (ruling D4). Read from elsewhere: `GPP_PER_DISTRICT`, `GPP_PER_BUILDING`, `DISTRICT_PROJECT_GPP_PCT` (DIST), `EUREKA_FALLBACK_PERCENT` (TECH), the loyalty maximum (loyalty.md), `maxReligions` (religion.md).

## 5. Edge cases

- **Equal points on the same turn.** No in-turn priority (GP-300): the first to act may recruit; the rest is settled at step 12 by GP-370.
- **Saving points.** A civilization that passes both candidates is never auto-recruited for them. When a rival takes one, its passes clear and it is notified (GP-360 b); if it then does nothing, it receives the other at the next step 12.
- **World era advances.** Costs drop at `WorldEraStarted` (step 21); newly able civilizations are notified at once and have the whole next turn before auto-recruit.
- **Patronage while a rival can afford the person:** refused (`ERR_GP_RIVAL_PRIORITY`).
- **Engineer's wonder site deleted** (capture, DIST-720; wonder lost, DIST-800): use another city's site.
- **Listed buildings present:** Hypatia in a city whose Campus has a Library gains 280 gold; Newton in a city with only a Library gains just the University (GP-740).
- **Artist whose city's only slots are in a pillaged Amphitheater:** no free slot, `ERR_GP_SITE`.
- **Prophet points without a Holy Site** (Stonehenge, patronage): the claim happens; religion.md decides when founding is possible.
- **Retire with no units in range:** valid; the preview says "affects 0 units".
- **Two Generals by one stack:** one +5 and one +1 movement (GP-860). An embarked General beside ships buffs only embarked land units.
- **Eliminated civilization with an unused prophet claim:** the religion slot stays used.

## 6. Interactions

- **districts-buildings-wonders.md:** DIST-400 points; wonder `gpp.flat`, Oracle `gpp.perDistrict` and faith `cost.pct`; DIST-610 `gpPoints`; DIST-880 Stonehenge (`prophetPoints`, GP-140, GP-510); DIST-780 wonder production; DIST-170 capacity; DIST-490 and DIST-510 buildings and slots. DIST applies the `building` and `wonderProduction` grants.
- **technology.md:** TECH-450, TECH-460, TECH-470 eurekas and fallback; TECH-310 bank; the Education and Rocketry eurekas read `GreatPersonRecruited`; the Computers target of technology.md table 3.6 becomes Turing's Modern eurekas.
- **units-combat.md:** table 3.2 statistics, table 3.4 lines, UNIT-030, UNIT-050, UNIT-080, UNIT-120, UNIT-530, UNIT-760, UNIT-860.
- **cities.md:** CITY-540, CITY-200, treasury, yields selector. **eras-ages.md:** world era (ERA-030, ERA-040), `WorldEraStarted`, `moment.great_person` (row 12).
- **religion.md:** founding after a claim (`GreatPersonAvailable`, the religion slice's `foundable` list, the `foundReligion` blocker); `maxReligions`; Divine Spark; faith.
- **culture-policies.md:** Great Works after creation; `gpp.pct`, `cost.pct` and `greatPerson` grants (Liberty's finisher can use `highestPoints`, Honor's Warrior Code `gp.great_general`); culture grants.
- **civilizations.md:** Arabia's `greatPerson.reserveLastProphet`. **city-states.md:** envoys; Antananarivo reads `recruited[civ]`; the great-person quest reads `GreatPersonRecruited`.
- **trade.md:** capacity and route-yield legacies; Trader home city. **loyalty.md:** `loyalty` grants. **victory-flow.md:** elimination; Goddard's `production.pct` on space components.
- **architecture.md:** `GreatPeopleSlice`; commands `RecruitGreatPerson`, `PassGreatPerson`, `PatronizeGreatPerson`, `ActivateGreatPerson`; events `GreatPersonOffered`, `GreatPersonAvailable`, `GreatPersonRecruited`, `GreatPersonPassed`, `GreatPersonActivated`, `EffectGranted`; round step 12; stream `greatPeople`; module `ai/greatpeople`.

## 7. Player-facing information

- **Great People screen** (ui-ux.md), one row per class:
  - Each offered person: era, site, activation and legacy with numbers computed for the player now ("+204 science in Florence: 2 Mountains"), cost, and Recruit, Pass and Patronize (gold, faith) buttons.
  - Cost `Breakdown`: "Base (Medieval) 50", "1 era ahead of the world (Classical) +15".
  - Points `Breakdown`: city parts ("Campus +1", "Oracle +2", "Humanism +25%"), banked, per turn, turns to recruit (`ceil((cost10 - points10) / perTurn10)`).
  - Met rivals' points, with a "priority" marker (GP-300).
  - Patronage `Breakdown`: "Base 80", "7 missing points x 15 = 105", "Oracle -25%".
  - "Joins you automatically next turn unless you pass" on affordable, unpassed people; "Points become faith" on closed classes; a Recruited tab (person, owner, turn, city).
- **Notifications:** available ("Euclid or Hypatia can join you"), own recruitment ("Hypatia joined you in Athens", marked "chosen automatically" after GP-320), rival recruitments, new offers, prophet claimed (religion.md's founding prompt), class closed.
- **Unit panel:** Activate or Retire with a preview of every grant, fallbacks and "affects N units"; if the site fails, the reason, the valid cities and "Go to nearest" (`MoveUnit`).
- **Map:** valid activation tiles highlighted; aura ring and an icon on each unit receiving it; combat preview "Great General (Hannibal Barca) +5".

## 8. AI hooks

Logic in ai.md (`ai/greatpeople`, ruling B11). In its turn the AI decides:

1. **Recruit or pass** each affordable candidate, passing only to wait for a better one of the same class; input `personValue(civ, person)`, the gold-equivalent of each grant and legacy.
2. **Patronage:** person, currency and timing within its reserves; its victory-focus class and a prophet while slots remain come first.
3. **Movement and activation:** target from `activationTargets(unit)` with previews; engineers to the site with the most remaining cost.
4. **Generals and Admirals:** which army or fleet to stack with; retire when a promotion reaches 3 or more units, when units in range are about to leave the aura's era span, or when loyalty saves a city predicted to revolt.

## 9. Test scenarios

1. **Points (GP-110).** Given A's only city R has Campus, Library, University, Theater Square, Amphitheater and the Oracle, A has a `gpp.pct` +25 effect for scientists and 180 tenths of scientist points, when step 12 runs, then R contributes 62 tenths of scientist points (50 + 12) and 40 of artist points, and A's scientist pool is 242.
2. **Era-ahead (GP-230).** Given the world era is Classical and the scientist offer is Aryabhata and Omar Khayyam, when costs are read, then each is 65. Given world era Ancient and offer Euclid and Hypatia, then 25. Given world era Medieval and only Modern scientists left, then 1,817.
3. **Priority (GP-310).** Given A holds 300 and B 270 tenths of scientist points and the offer is Euclid and Hypatia at 25, when B sends `RecruitGreatPerson {person.hypatia}`, then it fails with `ERR_GP_RIVAL_PRIORITY {rival: A}`. When A then recruits Euclid (keeping 50), then B's same command succeeds and B keeps 20.
4. **Auto-recruit with tie (GP-320, GP-370).** Given A and B hold 300 tenths each, nothing passed and no action during the turn, when step 12 runs and `rng.int(0, 1)` returns 1, then B recruits Euclid, then A recruits Hypatia, each keeping 50 before this round's points, and the last `GreatPersonOffered` is `{cls: gp.great_scientist, people: [person.aryabhata, person.omar_khayyam]}`.
5. **Pass (GP-350, GP-360).** Given A holds 260 tenths and passed Euclid and Hypatia, when step 12 runs, then A recruits nobody. When B recruits Euclid in its turn, then A's passes clear and `GreatPersonAvailable {civ: A, person: person.hypatia}` is emitted; when A then does nothing, then the next step 12 gives A Hypatia.
6. **Patronage (GP-410, GP-420).** Given Euclid costs 25 and A holds 184 tenths, when prices are read, then missing is 7 and the price is 185 gold or 130 faith (97 faith with the Oracle). When A patronizes with faith (Oracle owned), then A pays 97 faith, recruits Euclid with method `faith` and keeps 4 tenths.
7. **Prophets (GP-240, GP-460, GP-470).** Given three majors, `maxReligions` 2, and after step 12.2 A holds 23 prophet points, B 18 and Arabia (C, reservation effect) 6, when step 12.3 runs, then A claims Confucius (cost 20, keeps 3), C at once claims Zoroaster with method `free`, the prophet offer is empty, and at the next step 12 B's 18 points plus that round's become faith.
8. **Conversion (GP-150).** Given A has claimed a prophet and owns a Holy Site with a Shrine, when step 12 runs, then A gains 20 tenths of faith and its prophet pool stays 0. Given all merchants are claimed and A holds 120 merchant points and earns 4, when step 12 runs, then A gains 124 faith.
9. **Aura (GP-850, GP-860).** Given Hannibal Barca (Classical) at G and A's units below, when each is attacked, then S1 and M show "+5 Hannibal Barca" and W, K and S2 do not; at movement reset S1 has 12 Q4 (base 2 + 1). Given a second Classical General is adjacent to S1, then S1 still gets +5 once.

```
 . W . . .     S1 Swordsman (Classical), distance 2   M Man-at-Arms (Medieval), distance 1
. S1 G M .     W Warrior (Ancient), distance 1         K Musketman (Renaissance), distance 1
 . K . . S2    S2 Swordsman, distance 3
```

10. **Wonder production (GP-760).** Given R's Great Library site (cost 260) has 40 progress and is first in R's queue, when Imhotep activates on a tile R owns, then progress is 170; when Brunelleschi activates there instead, then it gains 78 (30%).
11. **Science (GP-730).** Given A's cheapest unknown tech costs 340 and the target city's Campus touches 2 Mountains, when Galileo activates there, then 2,040 tenths go to A's bank and `ResearchGranted {civ: A, amount: 2040, cause: 'greatPerson'}` is emitted.
12. **Legacy (GP-800).** Given A has 3 cities, two with a Library, when A recruits Hypatia, then each of those two shows "+1 science (Hypatia)" from the next yields computation; when Hypatia activates in the third city (Campus, no Library), then it gains a Library and +3 science.
13. **Building grants (GP-740).** Given a city with a Workshop and a Factory, when James Watt activates there, then A gains 1,060 gold (4 x 265). Given Arabia's city with a Campus and no buildings, when Newton activates there, then it gains a Library and a Madrasa.
14. **Great Work (GP-910).** Given R has an Amphitheater with 1 of 2 slots used and an Art Museum with 3 free slots, when Valmiki activates in R, then a Great Work fills the Amphitheater's second slot and R gains a culture part of 3; when another artist activates in R, then it fills the Art Museum's first slot.
15. **Free person (GP-500).** Given A holds 40 scientist, 10 engineer and 40 artist points, when A receives `greatPerson {class: highestPoints}`, then A gets the first offered scientist (class order breaks the tie) with method `free` and its pools are unchanged.
16. **Spawn (GP-610).** Given A's cities R (3 scientist points, no Campus) and S (2, Campus), when A recruits Hypatia, then her unit appears in S; when A recruits Euclid, then his unit appears in R.
17. **Stonehenge (GP-140).** Given A holds 8 prophet points, has claimed no prophet and `prophetsClaimed` is 1 (cost 45), when A completes Stonehenge and receives 37 prophet points (DIST-880), then A claims Zoroaster at once, in the production step.

## 10. Out of scope

- Separate writers, artists and musicians; Great Work types, theming, tourism, archaeology, moving or trading works, wonder slots.
- Great Prophet units, apostles, Holy Site activation; prophets after the Renaissance world era.
- Multi-charge people; Great Comandantes; governors; point-boosting policy cards; specialist points (cities.md); faith-bought people; era score 3 for patronage; a price for passing; expiry, upkeep, gifts or trades of people; city-state great people.
- Franchise effects needing cut systems (spies, tourism, Privateers, national parks, Computers), replaced in table 3.4.

## 11. Derivation

- **Classes:** seven (REG-300, civ6-extras.md 4, ruling B3); Admiral kept because naval play is a user decision; writer, artist and musician merged.
- **Points:** Civ VI district +1, building +1 (DIST-400). With them the economy check's simulation gives a focused civilization one of its class every 8 to 12 turns at 2, 6, 13, 19 and 33 points per turn from Classical to Modern (`_check-economy-pacing.md`). No city percentage and 1:1 faith conversion are Civ VI GS.
- **Costs:** 25/50/100/170/265 = Civ VI 60/120/240/420/660 x 0.4 (ruling B3); era-ahead is Civ VI. Classical people are exempt because world eras lag tech eras by about 6 turns (eras-ages.md 11: world eras start near T55, 81, 107, 130, 154); 32 points would push the first person toward T55. Prophets 20/45/60 (ruling B3): with the economy simulation's Holy Site at T28 and Shrine at T34 (1, then 2 points per turn) the first prophet comes at T41; a religion-first civilization that builds its Holy Site first (Astrology is a first-column tech; Holy Site T22, Shrine T28) claims at T35, inside the ruling's T35 to T40.
- **Recruitment:** two candidates and a free pass answer "punishes you for being first" and "clear the queue". Priority by points with seeded ties is civ6-extras.md 4's tie rule, derived from points on every read so no reservation is stored. The one-turn auto-recruit stops hoarders from blocking rivals and makes a forgotten click harmless; it is the one deliberate departure from Civ VI, where enough points can wait forever.
- **Patronage:** gold 80 + 15 and faith 60 + 10 per missing point for every class (economy check, Corrections 2); Oracle -25% faith is Civ VI. **Prophets:** claimed automatically (every prophet does the same thing); one prophet per religion and Arabia's last prophet are Civ VI.
- **Roster:** civ6-extras.md 4's two per class and era with Civ VI GS names, rescaled. Gold at 0.8 x Civ VI because rush-buying and income are Civ VI-like (rulings A1, A5): Piero 200 becomes 160, Adam Smith and Astor 500 become 300 and 400. Science as a share of the cheapest unknown tech, so it tracks the tree (Civ VI Galileo's 250 per Mountain is about 38% of a Renaissance tech; here 40% to 100%). Wonder production as a share of the wonder (Civ VI Isidore 215 of a 400 wonder is 54%; single-charge Imhotep and Brunelleschi 50% in their eras). Free units are the newest available type of a line, so they never date. Cut-content replacements: Drake's Privateer becomes a naval ranged unit; Turing's Computers eureka two Modern eurekas; Leif Erikson's early Ocean travel (bypassing UNIT-320) +1 embarked movement; Boudica's barbarian conversion a free melee unit; loyalty-per-turn generals one-time loyalty. Great Work culture 2 to 5 follows civ6-extras.md 4 (Homer +2 to Beethoven +4); each era pairs a higher per-turn work with a lower one plus `20 + 20 x eraIndex` culture; the economy simulation counted 32 culture from great works at T200 for the culture civilization.
- **Legacy at recruitment:** Civ VI applies permanent effects on activation; applying them at recruitment needs no stored activation record, pays at once, and makes a lost unit cost only its one-time effect. **Spawn and sites:** Civ VI requires the exact district tile; the city-wide site answers the micromanagement complaint. **Auras:** Civ VI (combat.md 3, late-units-naval.md 3).

## 12. Tuning notes

- **Watch:** people per civilization per class per era by AI profile (focused class 6 to 10 per game, others 1 to 5); turn each class is exhausted (not before T150); first and last prophet claims (T35 to T40 for a religion-first civilization; all slots by T80); patronage share of recruitments (10 to 30%); AI auto-recruits (under 5%); Generals and Admirals retired by domination AIs (at least 1 each per game); great-work share of the culture civilization's culture at T150 (10 to 20%); turns Goddard saves on a science win (at most 3).
- **Move first:** the five `GP_BASE_COST_*` together; then `PATRONAGE_*_PER_POINT`; then per-person amounts. Move `PROPHET_COST_FIRST` only against the founding-turn target. Keep `GP_ERA_AHEAD_PCT`'s shape; if late people pile up unclaimed, lower `GP_BASE_COST_MODERN`.
- If engineers decide more than a third of contested wonder races, lower the matched wonder percentages from 50 to 40.
