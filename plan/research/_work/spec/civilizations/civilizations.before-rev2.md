# The six civilizations (CIV)

The six playable civilizations of version 1: leaders, abilities, unique units, districts and buildings, start biases, colours, city names, and each leader's AI personality and public agenda. Content IDs come from `content-registry.md` (REG 3.15 and the unique rows of 3.5, 3.7, 3.8); tech homes from `technology.md`. Rules of units, districts, trade, religion and great people are cited, not restated. AI decision logic is `ai.md`'s; this document supplies the data it reads.

## 1. Purpose and player experience

A civilization should change how the game is played from the first turns to the last, with one rule the player can keep in their head. Each has one ability of at most two clauses and one unique item, and each covers one play style: military (Aztecs), science (Korea), culture (Greece), naval and trade (England), religion (Arabia), expansion (Rome). Every bonus is a named line in the number it changes, and every AI leader shows what it likes and why.

| Player feedback | Answer |
|---|---|
| Generic civilizations ("rather generic"); "I like the ones that force you to play a different style" (CFC 663214, 612908; `policies-civs.md` 2) | Each ability changes a habit: Aztecs chase luxuries and attack, Korea rings hill academies with Mines, Rome gets roads without Builders. |
| Bottom-tier civilizations have "bonuses too minuscule for how situational they are" (England, Steam R&F tier list) | No clause depends on a map feature that may be missing; every map type has coast; hill uniques get a hills start bias. |
| A unique only useful early leaves no identity (Eagle Warrior "dead weight", `policies-civs.md` 4) | Every ability outlives its unique (the Aztec luxury bonus works in every era). |
| Repeating free policies or techs (Poland, Babylon) top every tier list | Only one-shot grants: Greece gets one free policy, once. |
| Restrictions such as Venice's are "like playing another game" | No civilization loses a rule others have. |
| Opaque numbers (`player-feedback.md`; ruling D3) | Each clause is a labelled `Breakdown` part with its count (section 7). |
| Agendas the player cannot act on "are just arbitrary penalties" (`diplomacy.md` research 2) | One public agenda per leader, computed from facts the player sees and can change, worth a fixed ±6 with its reason shown. |
| AI leaders "all crazy, and in the exact same way" (Shafer, `ai.md` research 2) | Five personality multipliers spread from 0.80 to 1.30, a preferred victory focus and a policy order per leader, shown as words. |
| Restart-worthy starts: desert, tundra, peninsula tips (`mapgen.md` 2) | Start biases are mild, never desert, tundra or snow, at most one strong bias per civilization. |
| Micromanagement (ruling B12) | Abilities need no orders: Rome's roads and posts and the Aztecs' captured Builders appear by themselves. |

## 2. Rules

### 2.1 Roster and setup

- **CIV-010** Version 1 has exactly the six civilizations of table 3.1 and the six leaders of table 3.2, one per civilization (REG-300). `civs.json` holds six `CivDef`, six `LeaderDef` and the palette (table 3.8), with the fields of table 3.14.
- **CIV-020** A game holds each civilization at most once. Game creation (victory-flow.md owns the setup screen and seat order) uses the generator `rngFor(seed, 'setup', 'civs')` (ARCH-600): a human choice of "Random" becomes `pick(rng, all six in ruleset order)`; then the civilizations the human did not take, in ruleset order, are shuffled with `shuffle(rng, list)` and the first `n` (1 to 3 opponents) become the AI majors.
- **CIV-030** A major's `Civ.civType` is its civilization, `Civ.leader` that civilization's leader and `Civ.colour` its palette index (table 3.1). Other owners: `faction.barbarian` 6, `faction.free_city` 7, a city-state 8 plus the position of its type in city-states.md table 3.1 (scientific 0, cultural 1, religious 2, trade 3, militaristic 4, industrial 5).
- **CIV-040** Each civilization has one **ability** (table 3.3) and one **unique item** (table 3.1). Leaders carry personality and agenda data only; no version 1 effect has source kind `leaderAbility`.

### 2.2 Implementation of abilities and uniques

- **CIV-100** **Static effects.** `CivDef.effects` (table 3.3) use kinds owned by other documents. `collectEffects` (ARCH-460) returns them for targets of a living civilization of that type with source `{kind: 'civAbility', id: <civ ID>}`; a civilization with `Civ.alive` false has none.
- **CIV-110** **Dynamic effects.** The four kinds marked dynamic in table 3.12 appear only in `CivDef.effects`, and no system applies them directly. The `abilities` system (ARCH Table 3.1b, order 210) registers the effect provider `civAbilityDynamics`, which converts each into the base effect table 3.12 names, with the amount computed from the state when the provider is called and the CIV-100 source. City and tile yields therefore use the state at the start of the `yields` step (ARCH-570); combat strength uses the state when the combat is predicted or resolved.
- **CIV-120** **Special handlers.** Non-numeric behaviour is a `special` effect whose `handler` names a reaction in `src/rules/abilities/handlers/` (ARCH-470); the four handlers are table 3.13. A handler acts only for a living civilization whose `CivDef` (for `eagleWarriorCapture`, whose unit's `UnitDef`) carries it.
- **CIV-130** **Uniques** follow REG-110 and count as the replaced item for every rule of every document (upgrade lines and obsolescence, district limits and discounts, building eligibility, projects, TRADE-040, TECH-430, city-state type bonuses, moments). Effects in a unique's own definition use source kind `uniqueUnit` or `uniqueBuilding` with the unique's ID. Unique districts cost DIST-100 to DIST-120 with `UNIQUE_DISTRICT_COST_PCT` (table 3.6). Captured unique districts and buildings revert to the generic item (REG section 5).

### 2.3 Aztecs (Montezuma)

- **CIV-200** **Gifts for the Tlatoani, clause 1:** `luxury.reach` +`AZTEC_LUXURY_REACH`, so each available luxury type reaches `LUXURY_CITIES + 1` cities (CITY-450).
- **CIV-210** **Clause 2:** let `L` be the number of distinct luxury-class types (REG 3.3) lying on a tile owned by an Aztec city under an unpillaged matching improvement, or under an Aztec City Center (CITY-080). Deal and suzerainty luxuries do not count; types whose copies are traded away still count. Every Aztec military unit gets `combat.strength` `+min(AZTEC_LUX_STRENGTH_MAX, AZTEC_LUX_STRENGTH_PER x L)` when attacking (melee, ranged or bombard; against units, cities and Encampments), never when defending.
- **CIV-220** **Eagle Warrior** (table 3.4) replaces `unit.warrior` from turn 1. Starting and difficulty units stay `unit.warrior` (victory-flow.md); the Aztecs cannot train Warriors but may upgrade them.
- **CIV-230** **Captives.** Handler `eagleWarriorCapture` reacts to `CombatResolved`: when one combatant is a surviving Eagle Warrior (`killed` false) and the other is a unit with `killed` true whose owner's `Civ.kind` is `major` or `cityState`, the Eagle Warrior's owner gains one `unit.builder`, whether the Eagle Warrior attacked or defended. Barbarian and Free City victims give nothing.
- **CIV-240** The Builder is created by `createUnit` (cause `ability`) on the first tile where an Aztec civilian may stand (UNIT-120): the killed unit's tile if it is land, else the Eagle Warrior's tile; else none is created and `CIV_EAGLE_NO_ROOM` is notified. It has `EAGLE_BUILDER_CHARGES` plus the owner's `charges.flat` effects for Builders (TILE-610), does not raise `buildersTrained` (TILE-600), and moves per UNIT-090 for spawned units.

### 2.4 Korea (Seondeok)

- **CIV-300** **Three Kingdoms:** each Korean-owned tile with an unpillaged `imp.mine` gets +`KOREA_MINE_SCIENCE` science, and each with an unpillaged `imp.farm` +`KOREA_FARM_FOOD` food, per adjacent tile holding an active (DIST-030) `dist.seowon` of any Korean city. It is a flat part of the tile's yield `Breakdown` (TILE-200).
- **CIV-310** **Seowon** (table 3.5) replaces `dist.campus`: Hills only (DIST-210), otherwise Campus placement. Its adjacency is rows S0 and S1 only: `SEOWON_BASE_ADJ` for its own tile plus `SEOWON_DISTRICT_ADJ` per adjacent Korean district or site (City Center and Aqueduct included), clamped at 0 (DIST-350); Campus `adjacency.flat` effects (Free Thought) apply.

### 2.5 Greece (Pericles)

- **CIV-400** **Surrounded by Glory, clause 1:** every Greek city gets `yield.pct` culture `+GREECE_CULTURE_PCT_PER_SUZERAIN x n`, `n` = living city-states whose suzerain is Greece (CS-500). It joins the city's one percentage step (ARCH-470) and so also raises border culture (CITY-560).
- **CIV-410** **Clause 2:** handler `freePolicyOnEra` reacts to `CivEraEntered`: when Greece enters the Classical era, whatever caused it, it receives the grant `freePolicy` `GREECE_FREE_POLICIES` (POL-400). It happens once per game.
- **CIV-420** **Acropolis** (table 3.5) replaces `dist.theater_square`: Hills only, otherwise Theater Square placement, Utopia eligibility (`proj.utopia`) and buildings; adjacency rows A1 to A5.

### 2.6 England (Victoria)

- **CIV-500** **The Sun Never Sets, clause 1:** `moves.flat` +`ENGLAND_NAVAL_MOVES` for own `uclass.naval_melee` and `uclass.naval_ranged` units, and +`ENGLAND_EMBARKED_MOVES` for every own land unit (military, civilian, religious or great person) while embarked (UNIT-030, UNIT-340).
- **CIV-510** **Clause 2:** international routes whose origin city has an active `dist.harbor` (the Dockyard counts) yield +`ENGLAND_ROUTE_GOLD` gold to the origin (`tradeRoute.yield`, TRADE-560).
- **CIV-520** **Royal Navy Dockyard** (table 3.5) replaces `dist.harbor`: Harbor placement, adjacency (B1 to B3), buildings, naval production and spawn tile, and trade-capacity status (TRADE-200), plus CIV-530 to CIV-550.
- **CIV-530** **Dockyard ships.** When a naval unit is trained or bought in a city, `Unit.movesBonus` is set to the sum of that city's active `moves.trainedHere` effects for the naval domain (the Dockyard gives `DOCKYARD_TRAINED_MOVES`), else 0. UNIT-030 adds `movesBonus` to `base`. It is permanent (survives upgrades and loss of the city); granted units get 0, and a Venetian Arsenal copy (`doubleNavalUnits`) copies the original's value.
- **CIV-540** **Colonial gold.** The Dockyard yields +`DOCKYARD_OFF_HOME_GOLD` gold to its city while `city.offHomeLandmass` holds (table 3.12).
- **CIV-550** **Extra capacity.** The Dockyard gives `tradeRoute.capacity` +`DOCKYARD_EXTRA_CAPACITY` (scope `thisCity`) while the city also has an active `dist.commercial_hub`, so such a city adds 2 to capacity instead of TRADE-200's 1.

### 2.7 Arabia (Saladin)

- **CIV-600** **The Last Prophet, clause 1:** Arabia has the flag `greatPerson.reserveLastProphet`, applied by GP-470: when a claim leaves exactly one Great Prophet and Arabia has claimed none, Arabia claims it at once (method `free`). Founding then follows religion.md; the claim never expires (REL-290). REL-280 describes the same trigger; it is implemented once, as GP-470.
- **CIV-610** **Clause 2:** let `f` be the following cities (REL-440) of the religion Arabia founded that Arabia does not own (majors', city-states' and Free Cities' cities alike), 0 while it has founded none. Arabia gets +`ARABIA_SCIENCE_PER_CITY x f` science and +`ARABIA_CULTURE_PER_CITY x f` culture in its empire totals (scope `civ`, CITY-550).
- **CIV-620** **Madrasa** (table 3.4b) replaces `bld.university`: +`MADRASA_SCIENCE` science, +`MADRASA_HOUSING` housing and faith equal to its Campus's adjacency value (`yield.fromAdjacency`, DIST-370; tenths, never rounded). Like the University it needs `bld.library`, gives 1 specialist slot and +1 Great Scientist point (DIST-400, DIST-410) and satisfies the Research Lab's requirement.

### 2.8 Rome (Trajan)

- **CIV-700** **All Roads Lead to Rome, clause 1:** handler `romeFreeMonument` reacts to `CityFounded` by Rome (capital included): `EffectGranted` with target the city and grant `building: bld.monument`, applied by the districts system as in POL-570 (completed, `BuildingCompleted`, no production or purchase). Transferred cities get no Monument.
- **CIV-710** **Clause 2:** handler `romeCityLinks` reacts to `CityFounded` by Rome and to `CityTransferred` with `to` = Rome (any `how`): (1) unless Rome already has a post there, `establishTradingPost(state, rome, city)` (TRADE-680); (2) the road of CIV-720.
- **CIV-720** **Road.** A breadth-first search in steps runs from the city's City Center over tiles that are passable land (TILE-040), not natural wonders, and unowned or Roman, up to `ROME_ROAD_RANGE` steps. The target is the other Roman city whose City Center is reached in the fewest steps (ties: lower CityId); if none, no road. The path runs back from the target, each step to the neighbour whose search distance is one less, lowest `TileIndex` first. Every path tile, both City Centers included, gets a road through TILE-820 with `RoadBuilt.by = 'city'` (TILE-810).
- **CIV-730** **Legion** (table 3.4) replaces `unit.swordsman`. Every Legion, however created (upgrades included), starts with `LEGION_CHARGES` charges, unaffected by `charges.flat`, and has the actions of tiles-improvements.md table 3.9. With 0 charges it stays a combat unit. Upgrading to `unit.man_at_arms` removes its charges.

### 2.9 Start bias, names, colours

- **CIV-800** `CivDef.startBias` is table 3.7 in map.md table 3.10's schema, applied by MAP-600. Each civilization has at most one tier-1 or tier-2 entry, uses only `coast`, `river`, `hills` and `feature`, and never targets desert, tundra or snow.
- **CIV-810** `CivDef.cityNames` is table 3.10: 16 keys `CITY_<CIV>_<NN>` (NN 01 to 16) whose English values are the names. The first names the capital; CITY-910 assigns the rest and handles exhaustion. No name is in two lists or equals a city-state name.
- **CIV-820** The palette (table 3.8) gives each owner a primary colour (badge fill, border, banner) and a secondary (badge rim and glyph, banner text) with contrast of at least 3:1. Colour is never the only cue; the emblem accompanies it (art-audio.md, ui-ux.md).

### 2.10 AI personality and agendas

- **CIV-900** **Personality:** `LeaderDef.personality` holds five integer percentages from `PERSONALITY_MIN` to `PERSONALITY_MAX`: `expansion`, `aggression`, `science`, `builder`, `loyalty` (table 3.2), the multipliers of `ai.md` research 3.1. ai.md specifies where each applies; diplomacy.md also reads `aggression` (war motivation) and `loyalty` (betrayal penalties).
- **CIV-910** **Temperament:** `warmongerHate` (percent multiplier on the Warmonger modifier) and `greed` (percent deal margin) are diplomacy.md inputs (`diplomacy.md` research 3.9).
- **CIV-920** **Victory focus:** `victoryFocus.weights` (domination, science, culture; integers summing to 100) is the prior ai.md uses for its turn-1 choice and 20-turn re-evaluation (ruling B11); `preferred` is the highest weight.
- **CIV-930** **Policy order:** four trees, ranked 4 to 1 by culture-policies.md's AI hook.
- **CIV-940** **Agenda:** for an AI major X and a major Y it has met, `agendaStance(state, ctx, X, Y)` in `rules/diplomacy` returns `liked`, `disliked` or `neutral` with a reason key and parameters, by X's leader's test in table 3.9, computed live.
- **CIV-950** diplomacy.md applies one attitude modifier of X toward Y: `AGENDA_LIKED_ATTITUDE` when liked, `AGENDA_DISLIKED_ATTITUDE` when disliked, none when neutral; no decay. A human-controlled major has no attitude, so its leader's agenda is unused (it applies under debug `autoplay`).
- **CIV-960** Agenda tests use only facts the player can see: luxury inventories (deal screen), techs known (victory screen, ruling A16), suzerains and envoys (city-states screen), trade routes with that civilization, state religion (religion lens) and city counts.

## 3. Data tables

### 3.1 Civilizations

| ID | Name / adjective | Leader | Palette | Ability | Unique | Replaces | Role |
|---|---|---|---|---|---|---|---|
| `civ.aztec` | Aztecs / Aztec | `ldr.montezuma` | 0 | Gifts for the Tlatoani | `unit.eagle_warrior` | `unit.warrior` | military |
| `civ.korea` | Korea / Korean | `ldr.seondeok` | 1 | Three Kingdoms | `dist.seowon` | `dist.campus` | science |
| `civ.greece` | Greece / Greek | `ldr.pericles` | 2 | Surrounded by Glory | `dist.acropolis` | `dist.theater_square` | culture |
| `civ.england` | England / English | `ldr.victoria` | 3 | The Sun Never Sets | `dist.royal_navy_dockyard` | `dist.harbor` | naval and trade |
| `civ.arabia` | Arabia / Arabian | `ldr.saladin` | 4 | The Last Prophet | `bld.madrasa` | `bld.university` | religion |
| `civ.rome` | Rome / Roman | `ldr.trajan` | 5 | All Roads Lead to Rome | `unit.legion` | `unit.swordsman` | expansion |

### 3.2 Leaders and AI personality

Personality in percent: expansion / aggression / science / builder / loyalty. Focus weights: domination / science / culture.

| ID | Name | Personality | Warmonger hate | Greed | Preferred | Weights | Policy order (4 to 1) | Agenda |
|---|---|---|---|---|---|---|---|---|
| `ldr.montezuma` | Montezuma | 115 / 130 / 85 / 95 / 80 | 50 | 10 | domination | 60 / 20 / 20 | `ptree.honor`, `ptree.liberty`, `ptree.commerce`, `ptree.piety` | Tlatoani |
| `ldr.seondeok` | Seondeok | 95 / 80 / 130 / 110 / 115 | 120 | 5 | science | 15 / 60 / 25 | `ptree.tradition`, `ptree.liberty`, `ptree.rationalism`, `ptree.commerce` | Cheomseongdae |
| `ldr.pericles` | Pericles | 90 / 80 / 100 / 120 / 110 | 110 | 5 | culture | 15 / 25 / 60 | `ptree.tradition`, `ptree.piety`, `ptree.commerce`, `ptree.liberty` | Delian League |
| `ldr.victoria` | Victoria | 110 / 95 / 110 / 100 / 100 | 100 | 15 | science | 30 / 50 / 20 | `ptree.liberty`, `ptree.commerce`, `ptree.tradition`, `ptree.rationalism` | Workshop of the World |
| `ldr.saladin` | Saladin | 100 / 90 / 110 / 105 / 105 | 130 | 5 | culture | 15 / 35 / 50 | `ptree.piety`, `ptree.tradition`, `ptree.rationalism`, `ptree.commerce` | Ayyubid Dynasty |
| `ldr.trajan` | Trajan | 130 / 110 / 95 / 100 / 90 | 80 | 10 | domination | 50 / 20 / 30 | `ptree.liberty`, `ptree.honor`, `ptree.commerce`, `ptree.tradition` | Optimus Princeps |

### 3.3 Abilities: exact effects

Source `{kind: 'civAbility', id}` (CIV-100); dynamic kinds per CIV-110 and table 3.12.

| Civilization | Clause | Effect: kind (scope) parameters; conditions | Applied by |
|---|---|---|---|
| `civ.aztec` | 1 | `luxury.reach` (`civ`) `AZTEC_LUXURY_REACH` | CITY-450 |
| | 2 | dynamic `combat.strengthPerLuxury` (`units`) `amountPer: AZTEC_LUX_STRENGTH_PER, max: AZTEC_LUX_STRENGTH_MAX`; `combat.role {attack}` | UNIT-530 |
| `civ.korea` | 1 | dynamic `yield.perAdjacentDistrict` (`civ`) `district: dist.seowon, improvement: imp.mine, yield: science, amount: KOREA_MINE_SCIENCE`; and the same with `imp.farm`, food, `KOREA_FARM_FOOD` | TILE-200 |
| `civ.greece` | 1 | dynamic `yield.pctPerSuzerainty` (`allCities`) `yield: culture, pct: GREECE_CULTURE_PCT_PER_SUZERAIN` | CITY-540 |
| | 2 | `special` `{handler: freePolicyOnEra, era: era.classical, amount: GREECE_FREE_POLICIES}` | CIV-410, POL-400 |
| `civ.england` | 1 | `moves.flat` (`units`) `ENGLAND_NAVAL_MOVES` for own naval melee and naval ranged; `moves.flat` (`units`) `ENGLAND_EMBARKED_MOVES`; `self.embarked` | UNIT-030, UNIT-340 |
| | 2 | `tradeRoute.yield` (`allCities`) `routeKind: international, partner: any, yield: gold, amount: ENGLAND_ROUTE_GOLD`; `hasDistrict {dist.harbor}` | TRADE-560 |
| `civ.arabia` | 1 | `greatPerson.reserveLastProphet` (`civ`) | GP-470 |
| | 2 | dynamic `yield.perForeignFollowingCity` (`civ`) science `ARABIA_SCIENCE_PER_CITY`; again culture `ARABIA_CULTURE_PER_CITY` | CITY-550 |
| `civ.rome` | 1 | `special` `{handler: romeFreeMonument}` | CIV-700 |
| | 2 | `special` `{handler: romeCityLinks}` | CIV-710, TRADE-680, TILE-820 |

### 3.4 Unique units (`units.json`; units-combat.md table 3.1 columns)

| ID | Class | Era | Unlocked by | CS | Move | Sight | Cost | Resource | Upkeep | Upgrades to | Upgrade gold | Charges | Effects |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `unit.eagle_warrior` | `uclass.melee` | Ancient | start (`civ.aztec`) | 28 | 2 | 2 | 50 | - | 0 | `unit.swordsman` | 50 | 0 | `special {handler: eagleWarriorCapture}` |
| `unit.legion` | `uclass.melee` | Classical | `tech.iron_working` (`civ.rome`) | 40 | 2 | 2 | 90 | Iron | 2 | `unit.man_at_arms` | 90 | `LEGION_CHARGES` | none (actions: TILE table 3.9) |

Both: domain land, RS, bombard and range none, melee promotions (units-combat.md table 3.5). Rome's Warrior upgrades to the Legion for 130 gold (UNIT-900).

### 3.4b Unique building (`buildings.json`; DIST table 3.12 fields)

| ID | District | Tier | Requires | Unlocked by | Cost | Maint. | Slots | GPP | Effects (`thisCity`) |
|---|---|---|---|---|---|---|---|---|---|
| `bld.madrasa` | `dist.campus` | 2 | `bld.library` | `tech.education` (`civ.arabia`) | 200 | 2 | 1 | Great Scientist 1 | `yield.flat` science `MADRASA_SCIENCE`; `housing.flat` `MADRASA_HOUSING`; `yield.fromAdjacency {faith, dist.campus}` |

Also `replaces: bld.university`, `greatWorkSlots: 0`, `aoe: null`, `buildable: true`, `pillageable: true`.

### 3.5 Unique districts (`districts.json`; DIST table 3.12 fields)

| Field | `dist.seowon` | `dist.acropolis` | `dist.royal_navy_dockyard` |
|---|---|---|---|
| `tech`, `civ`, `replaces` | `tech.writing`, `civ.korea`, `dist.campus` | `tech.drama_poetry`, `civ.greece`, `dist.theater_square` | `tech.shipbuilding`, `civ.england`, `dist.harbor` |
| `specialty`, `baseCost`, `costPct`, `maintenance` | true, 600, 50, 1 | true, 600, 50, 1 | true, 600, 50, 0 |
| `placement` | land, not Mountain, `hillsOnly` | land, not Mountain, `hillsOnly` | water: `ter.coast` or `ter.lake` adjacent to land |
| `adjacencyYield` | science | culture | gold |
| `adjacency` rows, in order (tenths) | S0 `ownFlat` `SEOWON_BASE_ADJ` (40); S1 `district` `SEOWON_DISTRICT_ADJ` (-10) | A1 `wonder` 20; A2 `district:dist.entertainment_complex` 20; A3 `district:dist.city_center` 20; A4 `relief:mountain` 10, `requiresWonder: won.machu_picchu`; A5 `district` 10 | B1 `district:dist.city_center` 20; B2 `waterResource` 10; B3 `district` 5 |
| `gpClass`; `specialistYield`; `lootYield` | `gp.great_scientist`; science 2; science | `gp.great_artist`; culture 2; culture | `gp.great_admiral`; food 1, gold 2; gold |
| `flags` | `pillageable` | `pillageable` | `spawnsNaval`, `navalProduction`, `tradeCapacity`, `pillageable` |
| `effects` (`thisCity`, source `uniqueBuilding`) | none | none | `moves.trainedHere {naval, DOCKYARD_TRAINED_MOVES}`; `yield.flat {gold, DOCKYARD_OFF_HOME_GOLD}` with `city.offHomeLandmass`; `tradeRoute.capacity {DOCKYARD_EXTRA_CAPACITY}` with `hasDistrict {dist.commercial_hub}` |
| `plan` (DIST table 3.9) | weights 150 / 100 / 100 / 100 (science, culture, domination, other); min. adjacency 2; synergy +1 per adjacent own Mine or Farm | Theater Square's weights and synergy; min. adjacency 2 | Harbor's weights, minimum and synergy |

`ownFlat` is a flat bonus for the district's own tile, matched once (not flat relief). DIST table 3.2 copies these rows.

### 3.6 Unique district costs (production; DIST-100 to DIST-120)

| Owner's era at placement | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Generic specialty district | 60 | 95 | 130 | 170 | 205 | 240 |
| Unique | 30 | 50 | 65 | 85 | 105 | 120 |
| Unique, discounted (DIST-110) | 20 | 30 | 40 | 50 | 65 | 75 |

### 3.7 Start biases (map.md table 3.10)

| Civilization | Entries (`kind`, `target`, tier) | Reason |
|---|---|---|
| `civ.aztec` | `feature`, `feat.rainforest`, 3 | Flavour; tier 3 because rainforest exists only below latitude 0.35 |
| `civ.korea` | `hills`, -, 2 | Seowon and Mines on Hills |
| `civ.greece` | `hills`, -, 2; `coast`, -, 3 | Acropolis on Hills; Aegean coast |
| `civ.england` | `coast`, -, 1 | Dockyard and naval clause |
| `civ.arabia` | `river`, -, 3 | Fresh water for an early Holy Site city |
| `civ.rome` | none | Expansion works anywhere (Civ VI) |

### 3.8 Palette (index = `Civ.colour`)

| Index | Owner | Primary | Secondary | Contrast |
|---|---|---|---|---|
| 0 | `civ.aztec` | `#E69F00` orange | `#2B1700` | 7.6 |
| 1 | `civ.korea` | `#56B4E9` sky blue | `#0B2545` | 6.7 |
| 2 | `civ.greece` | `#0072B2` blue | `#FFFFFF` | 5.2 |
| 3 | `civ.england` | `#D55E00` vermillion | `#FFFFFF` | 3.9 |
| 4 | `civ.arabia` | `#007A5A` green | `#FFFFFF` | 5.3 |
| 5 | `civ.rome` | `#7B3294` purple | `#F0E442` | 5.8 |
| 6 | `faction.barbarian` | `#1B1B1B` | `#E03C31` | 4.0 |
| 7 | `faction.free_city` | `#8A8F98` | `#111111` | 5.8 |
| 8 to 13 | city-state types in CIV-030 order | `#C9E6F7`, `#D7B5E8`, `#F4F4F4`, `#F6E27A`, `#F08A80`, `#F6B26B` | `#0B2545`, `#2E1440`, `#1B2633`, `#2B2300`, `#2B0A06`, `#2B1700` | above 7 |

City-state entries are light tints of city-states.md table 3.1's colour keys, so they differ in lightness from the majors; art-audio.md may retune entries 6 to 13.

### 3.9 Agendas

`A(c)`: available luxury types (CITY-450); `T(c)`: techs of the 40 known; `C(c)`: living cities owned. X is the leader's civilization, Y the other major. The disliked test is checked first; if neither holds, neutral.

| Leader, agenda (`LeaderDef.agenda`) | Disliked when | Liked when | Reasons (disliked; liked) |
|---|---|---|---|
| Montezuma, Tlatoani (`tlatoani`) | `|A(Y)| >= |A(X)| + TLATOANI_ENVY_MARGIN` | `|A(X) ∩ A(Y)| >= TLATOANI_SHARED_MIN` | "Hoards {n} more luxuries than the Aztecs"; "Shares {n} luxuries with the Aztecs" |
| Seondeok, Cheomseongdae (`cheomseongdae`) | `T(Y) <= T(X) - CHEOM_DISLIKED_BEHIND` | `T(Y) >= T(X) - CHEOM_LIKED_WITHIN` | "Neglects learning ({n} techs behind)"; "Pursues knowledge" |
| Pericles, Delian League (`delianLeague`) | Y is suzerain of a living city-state where Greece has at least 1 envoy | Y has no envoy in any living city-state whose suzerain is Greece | "Took {cs} from Greece's league"; "Respects Greece's league" |
| Victoria, Workshop of the World (`workshopOfTheWorld`) | `routesBetween(X, Y) = 0` and Y owns at least `WORKSHOP_DISLIKE_ROUTES` routes to cities of majors other than X and Y | `routesBetween(X, Y) >= 1` (either direction) | "Trades with rivals but not England"; "Trades with England" |
| Saladin, Ayyubid Dynasty (`ayyubidDynasty`) | X founded religion R and Y's state religion (REL-350) exists and is not R | X founded R and Y's state religion is R | "Follows a rival faith"; "Follows {religion}" |
| Trajan, Optimus Princeps (`optimusPrinceps`) | `100 x C(Y) < OPTIMUS_DISLIKE_PCT x C(X)` | `C(Y) >= C(X)` | "A petty realm of {n} cities"; "A worthy empire of {n} cities" |

### 3.10 City names (in order)

| Civilization | Names |
|---|---|
| `civ.aztec` | Tenochtitlan, Texcoco, Tlacopan, Tlatelolco, Teotihuacan, Azcapotzalco, Xochicalco, Malinalco, Cholula, Tula, Chalco, Cempoala, Tlaxcala, Coyoacan, Xochimilco, Huexotla |
| `civ.korea` | Gyeongju, Hanseong, Busan, Pyongyang, Kaesong, Daegu, Gwangju, Jeonju, Chungju, Sangju, Gongju, Buyeo, Hamhung, Wonju, Jinju, Ulsan |
| `civ.greece` | Athens, Sparta, Corinth, Thebes, Argos, Delphi, Olympia, Megara, Miletus, Syracuse, Rhodes, Knossos, Ephesus, Eretria, Chalcis, Massalia |
| `civ.england` | London, York, Nottingham, Canterbury, Bristol, Winchester, Plymouth, Portsmouth, Liverpool, Manchester, Birmingham, Norwich, Coventry, Leeds, Dover, Exeter |
| `civ.arabia` | Mecca, Medina, Damascus, Baghdad, Cairo, Aleppo, Basra, Kufa, Mosul, Alexandria, Taif, Jeddah, Sanaa, Muscat, Tripoli, Fez |
| `civ.rome` | Rome, Antium, Cumae, Neapolis, Ravenna, Arretium, Mediolanum, Ostia, Capua, Veii, Brundisium, Aquileia, Tarentum, Verona, Pompeii, Ancona |

### 3.11 Civilopedia texts (`CIV_<X>_PEDIA`)

| Civilization | Text |
|---|---|
| Aztecs | From island Tenochtitlan the Mexica ruled central Mexico through tribute, trade and war. Montezuma I (reigned 1440 to 1469) carried their empire to the Gulf coast; eagle warriors won rank by taking captives. |
| Korea | Silla united most of the Korean peninsula in the seventh century. Seondeok (reigned 632 to 647), its first reigning queen, is credited with Cheomseongdae, among East Asia's oldest surviving observatories. Later dynasties founded seowon, private Confucian academies. |
| Greece | Classical Greece was a world of rival city-states joined by language, gods and festivals. Pericles (about 495 to 429 BC) led Athens at its height and spent the Delian League's treasury on the temples of the Acropolis. |
| England | An island kingdom that turned to the sea, England built a navy and trade network that became a global empire. Victoria (reigned 1837 to 1901) ruled it in the age of steam, when the Royal Navy's dockyards were among the world's largest industrial sites. |
| Arabia | In the seventh century a new faith spread from Arabia across three continents, and the caliphates' cities became centres of scholarship. Saladin (about 1137 to 1193), founder of the Ayyubid dynasty, united Egypt and Syria and endowed madrasas. |
| Rome | From a city on the Tiber, Rome grew into a Mediterranean empire held together by legions, law and paved roads. Trajan (reigned 98 to 117) brought it to its greatest extent; his column in Rome records his Dacian wars. |

Other keys (REG-050 style): `CIV_<X>_ADJ`, `CIV_<X>_ABILITY_NAME`, `CIV_<X>_ABILITY_DESC`, `LDR_<X>_AGENDA_NAME`, `LDR_<X>_AGENDA_DESC`, `LDR_<X>_AGENDA_LIKED`, `LDR_<X>_AGENDA_DISLIKED` (table 3.9 parameters).

### 3.12 Effect and condition kinds defined here (ARCH-470)

| Kind | Parameters | Converted to (CIV-110) or meaning |
|---|---|---|
| `combat.strengthPerLuxury` (dynamic; unit targets) | `amountPer`, `max` | `combat.strength {min(max, amountPer x L)}` with the effect's conditions; nothing when `L = 0` (CIV-210) |
| `yield.perAdjacentDistrict` (dynamic; tiles the civilization owns) | `district`, `improvement`, `yield`, `amount` | `yield.flat {yield, amount x k}` on a tile with an unpillaged `improvement` (`tile.improvement`, TILE-230); `k` = adjacent active districts of that type owned by the civilization |
| `yield.pctPerSuzerainty` (dynamic; city targets) | `yield`, `pct` | `yield.pct {yield, pct x n}` (CIV-400) |
| `yield.perForeignFollowingCity` (dynamic; civ target) | `yield`, `amount` | `yield.flat {yield, amount x f}`, scope `civ` (CIV-610) |
| `moves.trainedHere` (static; district) | `domain`, `amount` | Read by the units system at creation (CIV-530) |
| `city.offHomeLandmass` (condition; city) | - | The city's City Center `landmass` differs from that of the owner's capital's City Center; false without a capital |

### 3.13 Special handlers (`src/rules/abilities/handlers/`)

| Handler | Carried by | Reacts to | Rule | Emits |
|---|---|---|---|---|
| `eagleWarriorCapture` | `unit.eagle_warrior` | `CombatResolved` | CIV-230, CIV-240 | `UnitCreated` (cause `ability`) |
| `freePolicyOnEra` | `civ.greece` | `CivEraEntered` with the handler's `era` | CIV-410 | `EffectGranted` (`freePolicy`) |
| `romeFreeMonument` | `civ.rome` | `CityFounded` | CIV-700 | `EffectGranted` (`building`), `BuildingCompleted` |
| `romeCityLinks` | `civ.rome` | `CityFounded`, `CityTransferred` | CIV-710, CIV-720 | `TradingPostEstablished`; `RoadBuilt`, `TileChanged` per new road |

### 3.14 Ruleset fields (`civs.json`)

| Definition | Fields |
|---|---|
| `CivDef` | `id`; `leader`; `palette`; `startBias`; `cityNames` (16 keys); `unique`; `effects` |
| `LeaderDef` | `id`; `civ`; `personality {expansion, aggression, science, builder, loyalty}`; `warmongerHate`; `greed`; `victoryFocus {preferred, weights {domination, science, culture}}`; `policyOrder` (4 IDs); `agenda` (table 3.9 key); `effects` (empty) |
| `palette` | 14 `{primary, secondary}` entries |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `AZTEC_LUXURY_REACH` | 1 | extra cities per luxury type | 1 to 2 | Civ VI 2, halved (`policies-civs.md` 3.6) |
| `AZTEC_LUX_STRENGTH_PER` | 1 | strength per luxury type | fixed | Civ VI |
| `AZTEC_LUX_STRENGTH_MAX` | 4 | strength | 3 to 6 | `policies-civs.md` 3.6 |
| `EAGLE_BUILDER_CHARGES` | 2 | charges | 1 to 3 | `policies-civs.md` 3.6 |
| `KOREA_MINE_SCIENCE`, `KOREA_FARM_FOOD` | 1, 1 | per adjacent Seowon | fixed | Civ VI |
| `SEOWON_BASE_ADJ` | 4 | science (40 tenths) | 3 to 4 | Civ VI |
| `SEOWON_DISTRICT_ADJ` | -1 | science per adjacent district | fixed | Civ VI |
| `GREECE_CULTURE_PCT_PER_SUZERAIN` | 5 | % culture | 3 to 8 | Civ VI |
| `GREECE_FREE_POLICIES` | 1 | policies, once | fixed | Civ VI wildcard slot |
| `ENGLAND_NAVAL_MOVES` | 1 | movement | 1 to 2 | Civ V +2, halved |
| `ENGLAND_EMBARKED_MOVES` | 1 | movement | 0 to 1 | Civ V |
| `ENGLAND_ROUTE_GOLD` | 2 | gold per international route | 1 to 3 | `policies-civs.md` 3.6 |
| `DOCKYARD_TRAINED_MOVES` | 1 | movement | fixed | Civ VI |
| `DOCKYARD_OFF_HOME_GOLD` | 2 | gold | 1 to 4 | Civ VI |
| `DOCKYARD_EXTRA_CAPACITY` | 1 | trade routes | 0 to 1 | `policies-civs.md` 3.6 |
| `ARABIA_SCIENCE_PER_CITY`, `ARABIA_CULTURE_PER_CITY` | 1, 1 | per foreign following city | 0 to 2 | Civ VI; `policies-civs.md` 3.6 |
| `MADRASA_SCIENCE`, `MADRASA_HOUSING` | 5, 1 | science, housing | 4 to 5; fixed | Civ VI |
| `ROME_ROAD_RANGE` | 8 | steps | 6 to 10 | `policies-civs.md` 3.6 |
| `LEGION_CHARGES` | 1 | charges | 1 to 2 | Civ VI |
| `PERSONALITY_MIN`, `PERSONALITY_MAX` | 70, 130 | percent | fixed | `ai.md` research 3.1 |
| `AGENDA_LIKED_ATTITUDE`, `AGENDA_DISLIKED_ATTITUDE` | 6, -6 | attitude | 4 to 8 (magnitude) | `diplomacy.md` research 3.3, 3.11 |
| `TLATOANI_SHARED_MIN`, `TLATOANI_ENVY_MARGIN` | 2, 2 | luxury types | 1 to 3 | design |
| `CHEOM_LIKED_WITHIN`, `CHEOM_DISLIKED_BEHIND` | 1, 5 | techs | 0 to 2; 4 to 7 | design (5 is about one era column) |
| `WORKSHOP_DISLIKE_ROUTES` | 2 | routes | 1 to 3 | design |
| `OPTIMUS_DISLIKE_PCT` | 50 | % of Rome's cities | 40 to 60 | design |

## 5. Edge cases

- **Unique district captured:** becomes Campus, Theater Square or Harbor for the captor with generic adjacency; recaptured by its civilization, the unique again (REG section 5). Ships already built keep `movesBonus`. A captured Madrasa is a University, a Madrasa again if Arabia retakes it.
- **Korea:** a Mine next to a captured former Seowon gets nothing; next to Seowons of two Korean cities, +2. A pillaged Seowon (not active) or a pillaged Mine or Farm gives no tile bonus; the Seowon's own adjacency still counts pillaged neighbours (DIST-340).
- **Aztec `L`:** a luxury under a City Center counts; traded-away types count; deal, Zanzibar and other suzerain luxuries never do. City and Encampment strikes are not units and never get clause 2.
- **Eagle Warrior:** if both units die, no Builder. A victim killed on water puts the Builder on the Eagle Warrior's tile if free. An Eagle Warrior upgraded to a Swordsman loses the handler.
- **Greece:** entering two eras in one round (TECH-360) still grants once; no later era grants. A conquered city-state has no suzerain and stops counting.
- **England:** a Trader on a route is moved by trade.md and ignores CIV-500. A pillaged Dockyard stops CIV-540 and CIV-550 while TRADE-200 still counts its city, and ships trained meanwhile get no `movesBonus`. A lake Dockyard on the capital's landmass gets no colonial gold. Without a capital (until the Palace returns, ruling B2) there is none.
- **Arabia:** no reservation when the prophet offer is empty (world era past `PROPHET_LAST_WORLD_ERA`) or when Arabia already claimed by points. In a two-civilization game (`maxReligions` 2) the rival's first claim leaves one, so Arabia claims at once. Eliminated, its claim lapses (REL-290). A foreign city Arabia captures stops counting for `f`.
- **Rome:** the road never enters another civilization's tiles, so a city captured deep in enemy land usually gets only its post. A city 9 or more steps from every other Roman city gets no road; Rome's first city gets a Monument and a post but no road. An existing Roman post in a captured city means no new post and no event.
- **Agendas:** apply both ways between AIs, each by its own leader; no stance toward an unmet major.

## 6. Interactions

- **content-registry.md:** 3.15 rows, unique rows in 3.5, 3.7, 3.8; REG-110; REG section 5. No new IDs.
- **units-combat.md:** UNIT-010, UNIT-030, UNIT-340 (England, `movesBonus`), UNIT-530 (Aztec strength), UNIT-060, UNIT-900, table 3.4.
- **districts-buildings-wonders.md:** DIST-010, DIST-020, DIST-120, DIST-210, table 3.2 rows S0 to A5 (copied from table 3.5), DIST-370, table 3.9 `plan`, `building` grants.
- **tiles-improvements.md:** TILE-200, TILE-230, TILE-600, TILE-610, TILE-650, table 3.9 (Legion), TILE-810, TILE-820.
- **cities.md:** CITY-450, CITY-540, CITY-550, CITY-910. **culture-policies.md:** POL-400, table 3.5, section 8 (policy order).
- **great-people.md:** GP-470, table 3.5. **religion.md:** REL-230, REL-280, REL-350, REL-440.
- **trade.md:** TRADE-040, TRADE-200, TRADE-560, TRADE-680, table 3.5, `routesBetween`.
- **city-states.md:** CS-500 (Greece, Pericles), CS-070 (palette indices 8 to 13). **map.md:** table 3.10, MAP-600. **eras-ages.md:** `CivEraEntered`; moment rows 7 and 15. **loyalty.md:** table 3.4 (Rome's Monuments).
- **diplomacy.md:** the agenda modifier (a REG-070 `attitude.*` row it creates), `aggression`, `loyalty`, `warmongerHate`, `greed`. **ai.md:** table 3.2 and the uniques' `plan`. **victory-flow.md:** setup and seat order around CIV-020, starting units. **art-audio.md, ui-ux.md:** emblems, medallions, palette retuning, screens.
- **architecture.md:** `abilities` system (order 210); `Civ.colour`, `Civ.leader`, `Ruleset.civs`, `leaders`, `palette`; events `CombatResolved`, `CityFounded`, `CityTransferred`, `CivEraEntered`, `EffectGranted`. **Contract additions:** `Unit.movesBonus: number` (default 0); kinds `moves.trainedHere`, `city.offHomeLandmass` and the four dynamic kinds; a road-setting function exported by `rules/tiles` implementing TILE-820.

## 7. Player-facing information

- **Setup card** (victory-flow.md): medallion, leader and civilization names, ability text, unique with stats and "Replaces Swordsman", agenda text, bias in words ("Usually starts near hills"), "Usually pursues: Culture" (`victoryFocus.preferred`).
- **Leader screen** (diplomacy.md): agenda, stance and reason ("Optimus Princeps: A worthy empire of 6 cities +6"); personality in words: at most 85 "Low", 86 to 114 "Moderate", at least 115 "High".
- **Breakdown lines:** combat preview "Gifts for the Tlatoani (3 luxuries) +3" (Aztec attacks only); tile "Three Kingdoms (2 Seowons) +2 science"; city culture "Surrounded by Glory (2 city-states) +10%"; unit movement "The Sun Never Sets +1", "Royal Navy Dockyard +1"; route "The Sun Never Sets +2 gold" (TRADE-550); city gold "Royal Navy Dockyard (colony) +2"; empire "The Last Prophet (4 foreign cities) +4 science", "+4 culture"; "Madrasa +5 science", "Madrasa (Campus adjacency) +3.5 faith".
- **Previews:** Seowon placement shows its adjacency and the Mines and Farms that gain; the Aztec unit panel shows `L`; a Roman Settler's founding preview shows "Free Monument, trading post, road to Antium (6 tiles)" or "No road: no Roman city within 8 tiles".
- **Notifications:** "Your Eagle Warrior took captives: a Builder joins you" (info); `CIV_EAGLE_NO_ROOM` (info); Greece's free policy via `PolicyAffordable`; Arabia's claim via religion.md's prophet notices, cause "The Last Prophet".
- **Civilopedia:** per civilization (table 3.11, ability, unique, bias, names) and per leader (agenda, personality words, preferred focus).

## 8. AI hooks

Logic is ai.md's, through the same selectors as the UI.

- Focus from `victoryFocus.weights`; personality multipliers wherever ai.md applies them; `policyOrder` (culture-policies.md section 8).
- Uniques: the Aztec AI trains Eagle Warriors and attacks while they are current; Korea and Greece plan Hills districts with table 3.5's `plan`, and Korea's builder AI values Mines and Farms beside Seowons (the yield preview includes the bonus); England plans the Dockyard as a Harbor (`PLAN_NEED_HARBOR`); Rome spends Legion charges on Forts at chokepoints and roads between cities.
- Valuations of envoys, luxury trades and religion count ability effects through the selectors (Greek suzerain culture, Aztec `L`, Arabian foreign followers), never by civilization ID.
- Agendas reach the AI only through diplomacy.md's attitude and never bypass war gates.

## 9. Test scenarios

Default constants; whole units unless stated.

1. **Draw.** Given seed "civtest", the human picks Rome and 3 opponents, when the game is created, then the three AI civilizations are distinct and none is Rome, and the same seed and choice give the same three in the same order.
2. **Luxury reach.** Given the Aztecs own 6 cities and 1 available luxury type, then exactly 5 cities get +1 amenity from it; Korea with the same empire gives it to 4.
3. **Aztec strength.** Given Aztec Plantations on Wine and Silk, a pillaged Mine on Salt and Cotton under the capital's City Center, when an Aztec Swordsman (CS 35) attacks a Korean Warrior on flat open ground, then `L = 3` and the attacker's strength is 38 with "Gifts for the Tlatoani (3 luxuries) +3". When the Warrior attacks the unfortified Swordsman, its strength is 35. With 6 types the part is +4.
4. **Captives.** Given an Aztec Eagle Warrior kills a Korean Warrior at 10 HP on unowned grassland with no civilian and advances, then an Aztec Builder with 2 charges stands there (`UnitCreated` cause `ability`) and `buildersTrained` is unchanged; with Aztec `won.pyramids`, 3 charges. A barbarian victim gives nothing.
5. **Seowon.** Given Korea in the Classical era, without discount, places a Seowon on hills adjacent to its City Center and Aqueduct, then the locked cost is 50 and the adjacency is +2 science (4 − 1 − 1); with Free Thought, +3.
6. **Three Kingdoms.** Given a Korean hills Mine adjacent to active Seowons of Gyeongju and Busan, and a Korean Farm adjacent to one, then the Mine tile shows "Three Kingdoms (2 Seowons) +2 science" and the Farm "+1 food"; once the Mine is pillaged its part is gone.
7. **Greek culture.** Given Greece is suzerain of Geneva and Kabul and a Greek city has culture 20.0 before percentages and no other percentage, then its culture is 22.0; after Rome conquers Kabul, 21.0.
8. **Greek policy.** Given Greece with `freePolicies` 0 completes `tech.currency`, its first Classical tech, then `CivEraEntered {era.classical}` is followed by `EffectGranted` `freePolicy` 1 and `freePolicies` is 1; entering the Medieval era grants nothing.
9. **English movement.** Given England knows `tech.shipbuilding`, a Galley trained in a city with an active Dockyard has maximum movement 5 (3 + 1 + 1) and one trained elsewhere 4; an embarked English Settler has 3, and 4 after `tech.navigation`.
10. **English route.** Given Classical England sends an international route from a Dockyard city to a Greek city with a Commercial Hub and no Harbor over a path using water, no posts, then gold is 3 + 3 + 2 + 1 = 9 plus "The Sun Never Sets +2" = 11; from a city without Harbor or Dockyard, 9.
11. **Dockyard colony.** Given England's capital is on landmass 1 and an English city on landmass 2 has an active Dockyard and an active Commercial Hub, then the city shows "Royal Navy Dockyard (colony) +2" gold and adds 2 to trade capacity.
12. **Last prophet.** Given 4 majors (`maxReligions` 3, `prophetCap` 3) and Arabia with 8 prophet points and no claim, when Korea claims the second prophet, then Arabia claims the third at once (method `free`) without spending its points, which then convert to faith (GP-150, REL-270), and no further prophet can be claimed.
13. **Foreign followers.** Given Arabia founded Islam, the majority in 3 Arabian cities, 2 Greek cities, 1 city-state and 1 Free City, then Arabia's empire science and culture each include "The Last Prophet (4 foreign cities) +4".
14. **Madrasa.** Given an Arabian Campus with adjacency 3.5 and a Library, when the Madrasa completes, then the city gains 5 science, 1 housing, 3.5 faith (35 tenths), 1 specialist slot and 1 Great Scientist point per turn; no Arabian city can queue `bld.university`.
15. **Roman founding.** Given Rome's capital at axial (0,0) and unowned grassland to the east, when a Roman Settler founds a city at (6,0), then it has a completed Monument, a Roman trading post (`TradingPostEstablished`) and roads on the 5 tiles between the two City Centers (`RoadBuilt` by `city`). A city founded 9 steps from every Roman city gets the Monument and post only.
16. **Roman capture.** Given Rome captures a Greek city 7 steps from Antium through Roman and unowned tiles, then Rome gains a post and the road, and no Monument; if every such path crosses Greek tiles, no road.
17. **Legion.** Given Rome knows `tech.iron_working` with an Iron slot free, a trained Legion has CS 40, cost 90 and 1 charge; after a Fort it has 0 charges and stays; its upgrade to Man-at-Arms costs 90 gold. Korea with the same techs is offered the Swordsman (70), never the Legion.
18. **Agenda.** Given AI Rome (Trajan) with 6 cities has met the human with 2 cities, then Rome's attitude shows "A petty realm of 2 cities −6"; at 6 human cities "A worthy empire of 6 cities +6"; at 4, no agenda line.
19. **Start bias.** Given England, Korea, Arabia and Rome and exactly one coastal tile among the four chosen starts, when MAP-600 runs, then England takes the coastal tile, Korea the remaining tile with most hills in rings 1 to 3, Arabia the best remaining by its river score (ties lower `TileIndex`) and Rome the last.
20. **Colours and names.** Given Greece as the human, its `Civ.colour` is 2 and its capital is Athens; a cultural city-state's `Civ.colour` is 9.

## 10. Out of scope

- Separate leader abilities and Civ VI's other components: Legend of the Five Suns, Hwarang (governors cut), Plato's Republic wildcard slot (no policy cards; one free policy instead), Pax Britannica, Workshop of the World as an ability, Righteousness of the Faith; Trajan's Column is folded into Rome's clause 1.
- Alternate leaders, more than one unique per civilization, unique improvements, civilization music, leader animation and voice.
- Hidden or random agendas, agenda-driven war declarations, agendas toward city-states.
- Duplicate civilizations in one game, custom civilizations, renaming civilizations or leaders.

## 11. Derivation

- **Structure.** `policies-civs.md` 3.6: one ability of at most two clauses plus one unique, built from Civ VI components, under the tier-list rules (no map-dependent clause, no restriction, no repeating free stream, identity beyond an early unique). Each combined ability takes the name of the Civ VI component carrying its main clause.
- **Costs and strengths.** Ruling A1's exception: unique units at Civ VI x 0.8 (Eagle Warrior 65 → 50, Legion 110 → 90; REG 3.5, `roster_out.md`), Civ VI strengths 28 and 40 as validated by the military check (ruling C); upkeep as the replaced units (0, 2). Unique districts at half cost (Civ VI); the Madrasa at the University's 200.
- **Aztecs.** Montezuma is Civ VI S-tier, so the research halves the luxury reach (our empires have 6 to 10 cities), caps the strength at +4 and gives captive Builders 2 charges. Free Cities are excluded like barbarians since neither is a civilization. Starting Warriors stay generic so the Aztecs do not start with a free 50-production unit.
- **Korea.** Civ VI exact minus Hwarang; a Seowon beside only its City Center gives +3 against a typical Campus's +1.5 to 3, about +20 to 30% science with Mines (research).
- **Greece.** Civ VI's +5% per suzerainty; the wildcard slot becomes one free policy at Classical (about 85 culture). Research model: 20th policy at T152 against T159 for a generic culture civilization.
- **England.** Civ VI England is bottom-tier for situational bonuses, so both clauses work on every map; Civ V's +2 naval movement is halved because Civ VI ships move 3 to 6. The Dockyard's capacity counts only where a Commercial Hub would make it redundant (trade.md table 3.5). Civ VI's +4 colonial loyalty is dropped: loyalty range 6 rarely reaches overseas colonies.
- **Arabia.** The last-prophet rule matters because 4 civilizations share 3 religion slots (REL-200); with no religious victory, religion pays in science and culture. GP-470 is used rather than REL-280's handler because great-people.md owns every prophet claim (GP-460).
- **Rome.** Civ VI's Trajan's Column and All Roads Lead to Rome. The road links the nearest Roman city within 8 steps rather than the capital (`policies-civs.md` 3.6), so the network grows with the empire; steps with a lowest-index tie-break keep it deterministic. The registry's "captured" is widened to every transfer to Rome. The gain from free Monuments is tempo (50 production a city) and early loyalty.
- **Personality.** Unciv's 1 to 10 leader values mapped by `m = 0.7 + 0.6(v − 1)/9` and spread apart (research 3.6). Changes: Victoria's science and Trajan's aggression 100 → 110 to match their focuses; Saladin's builder 100 → 105. Focuses give two leaders per victory type; Arabia moves from the research's science to culture because its first tree, Piety, is a culture tree (culture-policies.md table 3.2) and culture would otherwise have one leader. Warmonger hate and greed use `diplomacy.md` research 3.9's ranges.
- **Agendas.** Civ VI's agendas, except Victoria's continent-based Sun Never Sets, which the player cannot act on, replaced by a trade test. Each test uses a visible, changeable fact (`diplomacy.md` research 3.11, ±6).
- **Biases.** `mapgen.md` 4: at most one tier-1 or tier-2 bias per civilization or assignment may fail; map.md bans desert, tundra and snow. Civ VI gives England coast and Rome nothing.
- **Colours.** Okabe-Ito hues (`engine-art.md` 3.5) with Civ VI associations (Greek blue, English red, Arabian green, Roman purple and gold). Arabia's green is darkened from `#009E73` and Rome uses a non-Okabe-Ito purple to reach 3:1 contrast and stand off the teal grass `#35dda4` (`plan/research/_work/spec/civilizations/check.py`).
- **Names.** Civ VI lists where they exist, capital first, 16 historical cities each; Silla's capital Gyeongju leads Korea's.

## 12. Tuning notes

- **Watch:** win share per civilization in AI-only games (12 to 22%, `policies-civs.md` 3.7); median win turn per civilization and victory type (ruling A17: T160 to T185); Greece's 20th policy (flag before T150); Korea's tree completion (flag before T150); Aztec captures before T100 and captive Builders per game; Rome's cities and ability roads at T100; England's routes at T150 (flag above 7); Arabia's founding turn and foreign following cities at T150; each agenda's non-neutral share (30 to 70% of AI turns).
- **Move first:** `GREECE_CULTURE_PCT_PER_SUZERAIN` (to 3) if Greece wins over 22%; `SEOWON_BASE_ADJ` (to 3) for Korea; `AZTEC_LUX_STRENGTH_MAX`, `EAGLE_BUILDER_CHARGES`; `ARABIA_CULTURE_PER_CITY` (to 0); `DOCKYARD_EXTRA_CAPACITY` (to 0); `ROME_ROAD_RANGE`. Adjust personality before abilities when a civilization underperforms only as an AI.
- **Do not move** unique unit costs or strengths without a planner decision (ruling A1, ruling C).
