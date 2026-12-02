# The six civilizations (CIV)

The six playable civilizations of version 1: leaders, abilities, unique units, districts and buildings, start biases, colours, city names, and each leader's AI personality, public agenda and diplomacy messages. Content IDs come from `content-registry.md` (REG 3.15 and the unique rows of 3.5, 3.7, 3.8); tech homes from `technology.md`. Rules of units, districts, trade, religion and great people are cited, not restated. AI decision logic is `ai.md`'s; this document supplies the data it reads.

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
- **CIV-020** A game holds each civilization at most once (victory-flow.md VIC-020, `ERR_VICTORY_SETUP_CIV_DUPLICATE`). Every `'random'` civilization choice, human or AI slot, is resolved by victory-flow.md VIC-030 (one draw per random slot from the pool of civilizations not chosen, stream `rngFor(seed, 'setup', 'civs')`). Seat order is `setup.players` order: `players[i]` becomes CivId `i` (VIC-100). This document defines no other draw.
- **CIV-030** A major's `Civ.civType` is its civilization, `Civ.leader` that civilization's leader and `Civ.colour` its palette index (table 3.1). Other owners: `faction.barbarian` 6, `faction.free_city` 7, a city-state 8 plus the position of its type in city-states.md table 3.1 (scientific 0, cultural 1, religious 2, trade 3, militaristic 4, industrial 5).
- **CIV-040** Each civilization has one **ability** (table 3.3) and one **unique item** (table 3.1). Leaders carry personality and agenda data only; no version 1 effect has source kind `leaderAbility`.

### 2.2 Implementation of abilities and uniques

- **CIV-100** **Static effects.** `CivDef.effects` (table 3.3) other than the dynamic kinds of table 3.12 use kinds owned by other documents. `collectEffects` (ARCH-460) returns them for targets of a living civilization of that type with source `{kind: 'civAbility', id: <civ ID>}`; a civilization with `Civ.alive` false has none. Static collection never returns an entry of a dynamic kind (CIV-110).
- **CIV-110** **Dynamic effects.** The four kinds marked dynamic in table 3.12 appear only in `CivDef.effects`, and no system applies them directly. Each entry's `scope` is the scope of the effect it converts into, and table 3.12 names the target kind it reaches. The `abilities` system (ARCH Table 3.1b, order 210) registers the effect provider `civAbilityDynamics`, which converts each into the base effect table 3.12 names, with the amount computed from the state when the provider is called and the CIV-100 source. City and tile yields therefore use the state at the start of the `yields` step (ARCH-570); combat strength uses the state when the combat is predicted or resolved.
- **CIV-120** **Special handlers.** Non-numeric behaviour is a `special` effect whose `handler` names a reaction in `src/rules/abilities/handlers/` (ARCH-470); the four handlers are table 3.13. A handler acts only for a living civilization whose `CivDef` (for `eagleWarriorCapture`, whose unit's `UnitDef`) carries it.
- **CIV-130** **Uniques** follow REG-110 and count as the replaced item for every rule of every document (upgrade lines and obsolescence, district limits and discounts, building eligibility, projects, TRADE-040, TECH-430, city-state type bonuses, moments). Effects in a unique's own definition use source kind `uniqueUnit` or `uniqueBuilding` with the unique's ID. Unique districts cost DIST-100 to DIST-120 with DIST-120's `UNIQUE_DISTRICT_COST_PCT` (table 3.6); `DistrictDef` has no per-definition cost percentage. Captured unique districts and buildings follow CIV-140 (REG section 5, DIST-710).
- **CIV-140** **Built-as record and transfers.** Each district record (sites included) stores `builtAs`, the type it was placed as (DIST-280; `dist.city_center` for a City Center), and each building entry stores `builtAs`, the building it was added as (completed, bought or granted, DIST-495 included); neither ever changes. On `CityTransferred` to civilization C (any `how`), applied by DIST-710: a district or building whose `builtAs` is a unique of civilization U (its definition's `civ`) takes the type `builtAs` if C is U, else the type `builtAs` replaces; every other district and building keeps its type. So a civilization never converts a generic item it captures: Korea, Greece, England and Arabia keep a captured `dist.campus`, `dist.theater_square`, `dist.harbor` and `bld.university` respectively as they are. Such a civilization may own and use the captured generic item (its buildings, repairs and projects), but cannot add its unique in that city: a Seowon, Acropolis or Dockyard takes the generic type's place (DIST-160, `ERR_DIST_TYPE_LIMIT`), and a Madrasa counts as the University the city already has (DIST-480, `ERR_DIST_ALREADY_BUILT`). Ability clauses read the current type only: Three Kingdoms (CIV-300) counts districts whose type is `dist.seowon`, and CIV-530 to CIV-550 apply only to a `dist.royal_navy_dockyard`.

### 2.3 Aztecs (Montezuma)

- **CIV-200** **Gifts for the Tlatoani, clause 1:** `luxury.reach` +`AZTEC_LUXURY_REACH`, so each available luxury type reaches `LUXURY_CITIES + 1` cities (CITY-450).
- **CIV-210** **Clause 2:** let `L` be the number of distinct luxury-class types (REG 3.3) lying on a tile owned by an Aztec city under an unpillaged matching improvement, or under an Aztec City Center (CITY-080). Deal and suzerainty luxuries do not count; types whose copies are traded away still count. Every Aztec military unit gets `combat.strength` `+min(AZTEC_LUX_STRENGTH_MAX, AZTEC_LUX_STRENGTH_PER x L)` when attacking (melee, ranged or bombard; against units, cities and Encampments), never when defending.
- **CIV-220** **Eagle Warrior** (table 3.4) replaces `unit.warrior` from turn 1. Starting and difficulty Warriors (victory-flow.md VIC-110, table 3.3) are `unit.warrior` for every civilization, the Aztecs included; the Aztecs cannot train Warriors but may upgrade them. The Eagle Warrior holds the Warrior's place in the melee line (units-combat.md table 3.4), so it is never an upgrade target: an Aztec Warrior upgrades under UNIT-880 to the next unlocked type after it, first `unit.swordsman` (90 gold, UNIT-900).
- **CIV-230** **Captives.** Handler `eagleWarriorCapture` reacts to `CombatResolved`: when one combatant is a surviving Eagle Warrior (`killed` false) and the other is a unit with `killed` true whose owner's `Civ.kind` is `major` or `cityState`, the Eagle Warrior's owner gains one `unit.builder`, whether the Eagle Warrior attacked or defended. Barbarian and Free City victims give nothing.
- **CIV-240** The Builder is created by `createUnit` (cause `ability`) on the first tile where an Aztec civilian may stand (UNIT-120): the killed unit's tile if it is land, else the Eagle Warrior's tile; else none is created and nothing is emitted. It has `EAGLE_BUILDER_CHARGES` plus the owner's `charges.flat` effects for Builders (TILE-610), does not raise `buildersTrained` (TILE-600), and moves per UNIT-090 for spawned units.

### 2.4 Korea (Seondeok)

- **CIV-300** **Three Kingdoms:** each Korean-owned tile with an unpillaged `imp.mine` gets +`KOREA_MINE_SCIENCE` science, and each with an unpillaged `imp.farm` +`KOREA_FARM_FOOD` food, per adjacent tile holding an active (DIST-030) district whose current type is `dist.seowon` (CIV-140) of any Korean city. It is a flat part of the tile's yield `Breakdown` (TILE-200).
- **CIV-310** **Seowon** (table 3.5) replaces `dist.campus`: Hills only (DIST-210), otherwise Campus placement. Its adjacency is rows S0 and S1 only: `SEOWON_BASE_ADJ` for its own tile plus `SEOWON_DISTRICT_ADJ` per adjacent Korean district or site (City Center and Aqueduct included), clamped at 0 (DIST-350); Campus `adjacency.flat` effects (Free Thought) apply.

### 2.5 Greece (Pericles)

- **CIV-400** **Surrounded by Glory, clause 1:** every Greek city gets `yield.pct` culture `+GREECE_CULTURE_PCT_PER_SUZERAIN x n`, `n` = living city-states whose suzerain is Greece (CS-500). It joins the city's one percentage step (ARCH-470) and so also raises border culture (CITY-560).
- **CIV-410** **Clause 2:** handler `freePolicyOnEra` reacts to `CivEraEntered`: when Greece enters the Classical era, whatever caused it, it receives the grant `freePolicy` `GREECE_FREE_POLICIES` (POL-400). It happens once per game.
- **CIV-420** **Acropolis** (table 3.5) replaces `dist.theater_square`: Hills only, otherwise Theater Square placement, Utopia eligibility (`proj.utopia`) and buildings; adjacency rows A1 to A5.

### 2.6 England (Victoria)

- **CIV-500** **The Sun Never Sets, clause 1:** two `moves.flat` effects (scope `units`, UNIT-030): +`ENGLAND_NAVAL_MOVES` with condition `self.class {in: [uclass.naval_melee, uclass.naval_ranged]}` (units-combat.md table 3.14: true when the unit's class is listed), and +`ENGLAND_EMBARKED_MOVES` with condition `self.embarked` (UNIT-340), which only a land unit (military, civilian, religious or great person) can meet. No other English unit gets either.
- **CIV-510** **Clause 2:** international routes whose origin city meets `hasDistrict {district: dist.harbor}` (culture-policies.md table 3.6: completed and active, DIST-030; the Dockyard counts as its unique replacement) yield +`ENGLAND_ROUTE_GOLD` gold to the origin (`tradeRoute.yield`, TRADE-560). A pillaged or occupied Harbor or Dockyard gives nothing.
- **CIV-520** **Royal Navy Dockyard** (table 3.5) replaces `dist.harbor`: Harbor placement, adjacency (B1 to B3), buildings, naval production and spawn tile, and trade-capacity status (TRADE-200), plus CIV-530 to CIV-550.
- **CIV-530** **Dockyard ships.** When a naval unit is trained or bought in a city, `Unit.movesBonus` is set to the sum of that city's active `moves.trainedHere` effects for the naval domain (whole MP, schema type `int`, table 3.12; the Dockyard gives `DOCKYARD_TRAINED_MOVES`), else 0. Maximum movement is `maxMoves = 4 x (base + Unit.movesBonus + sum of applicable moves.flat effects)` in Q4 with every term in MP, which is UNIT-030's formula for a unit that is not embarked (its `baseQ4` includes `4 x Unit.movesBonus`; the contract field `Unit.movesBonus`, default 0, section 6); when `movesBonus > 0` the movement `Breakdown` has the part `BD_UNIT_TRAINED_BONUS` labelled with the district ("Royal Navy Dockyard +1"). It is permanent: an upgrade changes only the unit's type (UNIT-910), and losing the city changes nothing. Granted, spawned and levied units get 0; a Venetian Arsenal copy (`doubleNavalUnits`) copies the original's value.
- **CIV-540** **Colonial gold.** The Dockyard yields +`DOCKYARD_OFF_HOME_GOLD` gold to its city while `city.offHomeLandmass` holds (table 3.12): the city stands on a continent (TECH-440) other than the landmass of its owner's original capital, the same "new continent" test as eras-ages.md moment row 7.
- **CIV-550** **Extra capacity.** The Dockyard gives `tradeRoute.capacity` +`DOCKYARD_EXTRA_CAPACITY` (scope `thisCity`) while the city also has an active `dist.commercial_hub`, so such a city adds 2 to capacity instead of TRADE-200's 1.

### 2.7 Arabia (Saladin)

- **CIV-600** **The Last Prophet, clause 1:** Arabia has the flag `greatPerson.reserveLastProphet`, applied by GP-470: when a claim leaves `openSlots = 1` (GP-210) with the prophet offer not empty and Arabia is prophet-eligible (it holds no prophet, GP-450), Arabia claims the offered prophet at once (method `free`). Founding then follows religion.md; the claim never expires (REL-290). GP-470 is checked only inside a claim (GP-330 step 7, REL-260): only a claim can trigger the reservation, never an elimination or any other event, and no slot ever reopens (REL-290, GP-480). The free claim spends no prophet points. It closes the Great Prophet class for Arabia (GP-150), so its pool stays as it is until the next round step 12.2, which converts the pool plus that round's prophet points to faith (GP-130, GP-150, REL-270); the claim itself converts nothing. religion.md REL-280 restates GP-470's trigger and only applies REL-260 to the resulting claim; there is no second handler or trigger.
- **CIV-610** **Clause 2:** let `f` be the following cities (REL-440) of the religion Arabia founded that Arabia does not own (majors', city-states' and Free Cities' cities alike), 0 while it has founded none. Arabia gets +`ARABIA_SCIENCE_PER_CITY x f` science and +`ARABIA_CULTURE_PER_CITY x f` culture in its empire totals (scope `civ`, CITY-550).
- **CIV-620** **Madrasa** (table 3.4b) replaces `bld.university`: +`MADRASA_SCIENCE` science, +`MADRASA_HOUSING` housing and faith equal to its Campus's adjacency value (`yield.fromAdjacency`, DIST-370; tenths, never rounded). Like the University it needs `bld.library`, gives 1 specialist slot and +1 Great Scientist point (DIST-400, DIST-410) and satisfies the Research Lab's requirement.

### 2.8 Rome (Trajan)

- **CIV-700** **All Roads Lead to Rome, clause 1:** handler `romeFreeMonument` reacts to `CityFounded` by Rome (capital included) by emitting `EffectGranted {target: {kind: 'city', city}, effect: {kind: 'grant', scope: 'thisCity', params: {building: {buildings: ['bld.monument'], cities: {kind: 'target'}, goldFallback: false}}, when: []}, source: {kind: 'civAbility', id: 'civ.rome', civ: <Rome's CivId>, city: null}}`, the `building` grant schema of great-people.md table 3.6 as POL-570 uses it. The districts system applies it by DIST-495: the Monument is appended to the City Center's buildings and `BuildingCompleted` is emitted, with no production and no purchase; a city that already has a Monument gets nothing and no gold. Transferred cities get no Monument.
- **CIV-710** **Clause 2:** handler `romeCityLinks` reacts to `CityFounded` by Rome and to `CityTransferred` with `to` = Rome (any `how`): (1) unless Rome already has a post there, `establishTradingPost(state, rome, city)` (TRADE-680); (2) the road of CIV-720.
- **CIV-720** **Road.** A breadth-first search in steps runs from the city's City Center over tiles that are passable land (TILE-040), not natural wonders, and unowned or Roman, up to `ROME_ROAD_RANGE` steps. The target is the other Roman city whose City Center is reached in the fewest steps (ties: lower CityId); if none, no road. The path runs back from the target, each step to the neighbour whose search distance is one less, lowest `TileIndex` first. Every path tile, both City Centers included, in path order from the target, is passed to `addRoad(state, ctx, tile, 'city')` (TILE-820, exported by `rules/tiles`), which lays a road and emits `RoadBuilt {tile, by: 'city'}` and `TileChanged` only where none exists. This is the "Rome" source of tiles-improvements.md TILE-810 and table 3.12.
- **CIV-730** **Legion** (table 3.4) replaces `unit.swordsman`. Every Legion, however created (upgrades included), starts with `LEGION_CHARGES` charges, unaffected by `charges.flat`, and has the actions of tiles-improvements.md table 3.9. With 0 charges it stays a combat unit. Upgrading to `unit.man_at_arms` removes its charges.

### 2.9 Start bias, names, colours

- **CIV-800** `CivDef.startBias` is table 3.7 in map.md table 3.10's schema, applied by MAP-600. Each civilization has at most one tier-1 or tier-2 entry, uses only `coast`, `river`, `hills` and `feature`, and never targets desert, tundra or snow.
- **CIV-810** `CivDef.cityNames` is table 3.10: 16 keys `CITY_<CIV>_<NN>` (NN 01 to 16) whose English values are the names. The first names the capital; CITY-910 assigns the rest and handles exhaustion. No name is in two lists or equals a city-state name.
- **CIV-820** The palette (table 3.8) gives each owner a primary colour (badge fill, border, banner) and a secondary (badge rim and glyph, banner text) with contrast of at least 3:1. Colour is never the only cue; the emblem accompanies it (art-audio.md, ui-ux.md).

### 2.10 AI personality and agendas

- **CIV-900** **Personality:** `LeaderDef.aiPersonality` holds five integer percentages from `PERSONALITY_MIN` to `PERSONALITY_MAX`: `expansion`, `aggression`, `science`, `builder`, `loyalty` (table 3.2), the multipliers of `ai.md` research 3.1 (100 = x1.00). Table 3.2 is the only source of every leader value in this section; ai.md table 3.2 cites it. ai.md specifies where `expansion`, `aggression`, `science` and `builder` apply (AI-100 jitters and stores them); diplomacy.md reads only `loyalty` (DIP-140, `attitude.betrayed_us`).
- **CIV-910** **Temperament:** `warmongerHate` (integer percent from 50 to 150, the multiplier on DIP-250's warmonger term) and `greed` (integer percent from 0 to 15, the deal margin of DIP-740) are read by diplomacy.md table 3.11 under these names (`diplomacy.md` research 3.9).
- **CIV-915** **AI weights:** `religionWeight` is an integer in tenths (5 low, 10 medium, 20 high; ai.md uses `religionWeight / 10` wherever its rules and tables write `religionWeight`, for example AI-140 and AI-710), and `cityTarget` is the number of cities at or above which ai.md scales Settler value by `CITY_TARGET_OVER_PCT` (ai.md table 3.2 text).
- **CIV-920** **Victory focus:** `focusPref {domination, science, culture}` (integer scores) is ai.md AI-110's `FOCUS_PREF`: the turn-1 choice takes the highest `FOCUS_PREF + int(rng, 0, FOCUS_JITTER)` and the 20-turn review uses it as its base term (ai.md table 3.5). A leader's **preferred** focus, shown to the player (section 7), is its highest `focusPref`; table 3.2 has no ties.
- **CIV-930** **Policy order:** four trees, ranked 4 to 1 by culture-policies.md's AI hook (ai.md table 3.2's "Trees in order" cites this column).
- **CIV-940** **Agenda:** for an AI major X and a major Y it has met, `agendaStance(state, ctx, X, Y)` in `rules/diplomacy` returns `liked`, `disliked` or `neutral` with a reason key and parameters, by X's leader's test in table 3.9, computed live.
- **CIV-950** diplomacy.md applies one attitude modifier of X toward Y (`attitude.agenda`, diplomacy.md table 3.11), whose value is this document's constant: `AGENDA_LIKED_ATTITUDE` when liked, `AGENDA_DISLIKED_ATTITUDE` when disliked, none when neutral; no decay. A human-controlled major has no attitude, so its leader's agenda is unused (it applies under debug `autoplay`).
- **CIV-960** Agenda tests use only facts the player can see: luxury inventories (deal screen), techs known (victory screen, ruling A16), suzerains and envoys (city-states screen), trade routes with that civilization, state religion (religion lens) and city counts.
- **CIV-970** **Personality words** (leader screen, setup card, Civilopedia) are computed from `LeaderDef.aiPersonality`, never from ai.md's jittered `pers.*` values: below `PERSONALITY_WORD_LOW` "Low" (`UI_PERS_LOW`), from `PERSONALITY_WORD_LOW` to `PERSONALITY_WORD_HIGH` "Moderate" (`UI_PERS_MODERATE`), above `PERSONALITY_WORD_HIGH` "High" (`UI_PERS_HIGH`). This is the only personality-word rule; ai.md AI-100 cites it.
- **CIV-980** **Leader messages.** The line of a ui-ux.md UI-680 leader message, "keyed by event and personality", is the key `LEADER_MSG_<L>_<E>` of table 3.15. "Personality" means the speaking major's leader ID (`Civ.leader`, CIV-030); `<L>` is that ID without `ldr.`, in upper case, as in table 3.11's `LDR_<X>_` keys (`ldr.montezuma` gives `MONTEZUMA`); `<E>` and the speaker come from table 3.15's event table. Only an AI-controlled major speaks: a speaker that is a city-state, the Free Cities, the barbarians or the human has no line, so UI-680 shows no message for it. An event with several speakers gives one message per speaker, in ascending CivId. The line never depends on attitude, agenda stance or how often the event has happened.
- **CIV-990** **Message text.** Each of table 3.15's 30 lines is English text of at most 25 words (separated by spaces) with no placeholder, so its key takes no parameters. The keys derive from leader IDs and event keys, like REG-050's content keys (ARCH-780); ui-ux.md table 3.18 reserves the prefix `LEADER_MSG_`, and the strings live in `data/i18n/en` (ARCH-780). A `FIRST_CONTACT` message also shows, below the line, the speaker's `LDR_<L>_AGENDA_NAME` (table 3.2) and `LDR_<L>_AGENDA_DESC` (table 3.11b); this is UI-680's "with agenda".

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

The single source of leader data (CIV-900 to CIV-930); ai.md table 3.2 and diplomacy.md table 3.11 cite it. `aiPersonality` in percent: expansion / aggression / science / builder / loyalty. `warmongerHate` and `greed` in percent. `religionWeight` in tenths (10 = 1.0). `cityTarget` in cities. `focusPref` (ai.md `FOCUS_PREF`): domination / science / culture. "Preferred" is derived (highest `focusPref`, CIV-920), not stored.

| ID | Name | `aiPersonality` | `warmongerHate` | `greed` | `religionWeight` | `cityTarget` | `focusPref` | Preferred | `policyOrder` (4 to 1) | Agenda |
|---|---|---|---|---|---|---|---|---|---|---|
| `ldr.montezuma` | Montezuma | 115 / 130 / 85 / 95 / 80 | 50 | 10 | 10 | 7 | 140 / 80 / 80 | domination | `ptree.honor`, `ptree.liberty`, `ptree.commerce`, `ptree.piety` | Tlatoani |
| `ldr.seondeok` | Seondeok | 95 / 80 / 130 / 110 / 115 | 120 | 5 | 5 | 6 | 70 / 140 / 90 | science | `ptree.tradition`, `ptree.liberty`, `ptree.rationalism`, `ptree.commerce` | Cheomseongdae |
| `ldr.pericles` | Pericles | 90 / 80 / 100 / 120 / 110 | 110 | 5 | 20 | 5 | 70 / 90 / 140 | culture | `ptree.tradition`, `ptree.piety`, `ptree.commerce`, `ptree.liberty` | Delian League |
| `ldr.victoria` | Victoria | 110 / 95 / 110 / 100 / 100 | 100 | 15 | 10 | 7 | 100 / 120 / 80 | science | `ptree.liberty`, `ptree.commerce`, `ptree.tradition`, `ptree.rationalism` | Workshop of the World |
| `ldr.saladin` | Saladin | 100 / 90 / 110 / 105 / 105 | 130 | 5 | 20 | 6 | 80 / 100 / 130 | culture | `ptree.piety`, `ptree.tradition`, `ptree.rationalism`, `ptree.commerce` | Ayyubid Dynasty |
| `ldr.trajan` | Trajan | 130 / 110 / 95 / 100 / 90 | 80 | 10 | 5 | 8 | 130 / 80 / 110 | domination | `ptree.liberty`, `ptree.honor`, `ptree.commerce`, `ptree.tradition` | Optimus Princeps |

### 3.3 Abilities: exact effects

Source `{kind: 'civAbility', id}` (CIV-100); dynamic kinds per CIV-110 and table 3.12. For a dynamic entry the scope is that of the converted effect, and the target column of table 3.12 says which targets the provider answers; static collection never returns it.

| Civilization | Clause | Effect: kind (scope) parameters; conditions | Applied by |
|---|---|---|---|
| `civ.aztec` | 1 | `luxury.reach` (`civ`) `AZTEC_LUXURY_REACH` | CITY-450 |
| | 2 | dynamic `combat.strengthPerLuxury` (`units`; unit targets of the civilization) `amountPer: AZTEC_LUX_STRENGTH_PER, max: AZTEC_LUX_STRENGTH_MAX`; `combat.role {is: attack}` | UNIT-530 |
| `civ.korea` | 1 | dynamic `yield.perAdjacentDistrict` (`allCities`; tile targets `{kind: 'tile', tile, civ}` whose tile is owned by a city of the civilization, the city-scope tile reach of religion.md table 3.9) `district: dist.seowon, improvement: imp.mine, yield: science, amount: KOREA_MINE_SCIENCE`; and the same with `imp.farm`, food, `KOREA_FARM_FOOD` | TILE-200 |
| `civ.greece` | 1 | dynamic `yield.pctPerSuzerainty` (`allCities`; city targets of the civilization) `yield: culture, pct: GREECE_CULTURE_PCT_PER_SUZERAIN` | CITY-540 |
| | 2 | `special` `{handler: freePolicyOnEra, era: era.classical, amount: GREECE_FREE_POLICIES}` | CIV-410, POL-400 |
| `civ.england` | 1 | `moves.flat` (`units`) `{amount: ENGLAND_NAVAL_MOVES}` when `[self.class {in: [uclass.naval_melee, uclass.naval_ranged]}]`; `moves.flat` (`units`) `{amount: ENGLAND_EMBARKED_MOVES}` when `[self.embarked]` | UNIT-030, UNIT-340 |
| | 2 | `tradeRoute.yield` (`allCities`) `routeKind: international, partner: any, yield: gold, amount: ENGLAND_ROUTE_GOLD`; `hasDistrict {district: dist.harbor}` | TRADE-560 |
| `civ.arabia` | 1 | `greatPerson.reserveLastProphet` (`civ`) | GP-470 |
| | 2 | dynamic `yield.perForeignFollowingCity` (`civ`; the civilization's civ target) science `ARABIA_SCIENCE_PER_CITY`; again culture `ARABIA_CULTURE_PER_CITY` | CITY-550 |
| `civ.rome` | 1 | `special` `{handler: romeFreeMonument}` | CIV-700 |
| | 2 | `special` `{handler: romeCityLinks}` | CIV-710, TRADE-680, TILE-820 |

### 3.4 Unique units (`units.json`; units-combat.md table 3.1 columns)

| ID | Class | Era | Unlocked by | CS | Move | Sight | Cost | Resource | Upkeep | Upgrades to | Upgrade gold | Charges | Effects |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `unit.eagle_warrior` | `uclass.melee` | Ancient | start (`civ.aztec`) | 28 | 2 | 2 | 50 | - | 0 | `unit.swordsman` | 50 | 0 | `special {handler: eagleWarriorCapture}` |
| `unit.legion` | `uclass.melee` | Classical | `tech.iron_working` (`civ.rome`) | 40 | 2 | 2 | 90 | `res.iron` | 2 | `unit.man_at_arms` | 90 | `LEGION_CHARGES` | none (actions: TILE table 3.9) |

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
| `specialty`, `baseCost`, `maintenance` | true, 750, 1 | true, 750, 1 | true, 750, 0 |
| `placement` | land, not Mountain, `hillsOnly` | land, not Mountain, `hillsOnly` | water: `ter.coast` or `ter.lake` adjacent to land |
| `adjacencyYield` | science | culture | gold |
| `adjacency` rows, in order (tenths) | S0 `ownFlat` `SEOWON_BASE_ADJ` (40); S1 `district` `SEOWON_DISTRICT_ADJ` (-10) | A1 `wonder` 20; A2 `district:dist.entertainment_complex` 20; A3 `district:dist.city_center` 20; A4 `relief:mountain` 10, `requiresWonder: won.machu_picchu`; A5 `district` 10 | B1 `district:dist.city_center` 20; B2 `waterResource` 10; B3 `district` 5 |
| `gpClass`; `specialistYield`; `lootYield` | `gp.great_scientist`; science 2; science | `gp.great_artist`; culture 2; culture | `gp.great_admiral`; food 1, gold 2; gold |
| `flags` | `pillageable` | `pillageable` | `spawnsNaval`, `navalProduction`, `tradeCapacity`, `pillageable` |
| `effects` (`thisCity`, source `uniqueBuilding`) | none | none | `moves.trainedHere {naval, DOCKYARD_TRAINED_MOVES}`; `yield.flat {gold, DOCKYARD_OFF_HOME_GOLD}` with `city.offHomeLandmass`; `tradeRoute.capacity {DOCKYARD_EXTRA_CAPACITY}` with `hasDistrict {district: dist.commercial_hub}` |
| `plan` (DIST table 3.9) | weights 150 / 100 / 100 / 100 (science, culture, domination, other); min. adjacency 2; synergy +1 per adjacent own Mine or Farm | Theater Square's weights and synergy; min. adjacency 2 | Harbor's weights, minimum and synergy |

`ownFlat` is a flat bonus for the district's own tile, matched once (not flat relief). DIST table 3.2 copies these rows. There is no `costPct` field: the half cost is DIST-120's `UNIQUE_DISTRICT_COST_PCT` (CIV-130), so it is tuned in one place.

### 3.6 Unique district costs (production; DIST-100 to DIST-120)

A copy of DIST table 3.7's rows (`DIST_BASE_COST` 75, ruling A2), which govern if the two differ.

| Owner's era at placement | Ancient | Classical | Medieval | Renaissance | Industrial | Modern |
|---|---|---|---|---|---|---|
| Generic specialty district | 75 | 120 | 165 | 210 | 255 | 300 |
| Unique | 40 | 60 | 85 | 105 | 130 | 150 |
| Unique, discounted (DIST-110) | 25 | 35 | 50 | 65 | 80 | 90 |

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

`A(c)`: available luxury types (CITY-450); `T(c)`: techs of the 40 known; `C(c)`: living cities owned. X is the leader's civilization, Y the other major. The disliked test is checked first; if neither holds, neutral. `LS(X)`: the living city-states whose suzerain (CS-500) is X.

| Leader, agenda (`LeaderDef.agenda`) | Disliked when | Liked when | Reasons (disliked; liked) | Reason parameters |
|---|---|---|---|---|
| Montezuma, Tlatoani (`tlatoani`) | `|A(Y)| >= |A(X)| + TLATOANI_ENVY_MARGIN` | `|A(X) ∩ A(Y)| >= TLATOANI_SHARED_MIN` | "Hoards {n} more luxuries than the Aztecs"; "Shares {n} luxuries with the Aztecs" | disliked `n = |A(Y)| - |A(X)|`; liked `n = |A(X) ∩ A(Y)|` |
| Seondeok, Cheomseongdae (`cheomseongdae`) | `T(Y) <= T(X) - CHEOM_DISLIKED_BEHIND` | `T(Y) >= T(X) - CHEOM_LIKED_WITHIN` | "Neglects learning ({n} techs behind)"; "Pursues knowledge" | disliked `n = T(X) - T(Y)`; liked none |
| Pericles, Delian League (`delianLeague`) | Y is suzerain of a living city-state where Greece has at least 1 envoy | `LS(X)` is not empty and Y has 0 envoys in every city-state of `LS(X)` | "Took {cs} from Greece's league"; "Respects Greece's league" | disliked `cs` = the name key of the qualifying city-state with the lowest CivId; liked none |
| Victoria, Workshop of the World (`workshopOfTheWorld`) | `routesBetween(X, Y) = 0` and Y owns at least `WORKSHOP_DISLIKE_ROUTES` routes to cities of majors other than X and Y | `routesBetween(X, Y) >= 1` (either direction) | "Trades with rivals but not England"; "Trades with England" | none |
| Saladin, Ayyubid Dynasty (`ayyubidDynasty`) | X founded religion R and Y's state religion (REL-350) exists and is not R | X founded R and Y's state religion is R | "Follows a rival faith"; "Follows {religion}" | liked `religion` = R's name key (religion.md); disliked none |
| Trajan, Optimus Princeps (`optimusPrinceps`) | `100 x C(Y) < OPTIMUS_DISLIKE_PCT x C(X)` | `C(Y) >= C(X)` | "A petty realm of {n} cities"; "A worthy empire of {n} cities" | both `n = C(Y)` |

While Greece is suzerain of no living city-state, Pericles is neutral toward every major that the disliked test does not catch.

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

Other keys (REG-050 style; in `CIV_<X>_` keys `<X>` is the civilization ID without `civ.` in upper case, `AZTEC` to `ROME`; in `LDR_<X>_` keys it is the leader ID without `ldr.`, as in CIV-980): `CIV_<X>_ADJ` and `CIV_<X>_ABILITY_NAME` (English values: table 3.1's adjective and ability), `CIV_<X>_ABILITY_DESC` (table 3.11b), `LDR_<X>_AGENDA_NAME` (table 3.2's Agenda column), `LDR_<X>_AGENDA_DESC` (table 3.11b), `LDR_<X>_AGENDA_DISLIKED` and `LDR_<X>_AGENDA_LIKED` (table 3.9's reasons, with its parameters). Leader message keys `LEADER_MSG_<L>_<E>`: table 3.15.

### 3.11b Ability and agenda descriptions (`CIV_<X>_ABILITY_DESC`, `LDR_<X>_AGENDA_DESC`)

English values, verbatim (ruling E9). Each is at most 40 words with no placeholder, so its key takes no parameters. An ability text sums up table 3.3's two clauses and an agenda text table 3.9's two tests; the numbers are section 4's values, so a change to one of those constants changes the string in the same commit. The ability text appears on the setup card and in the Civilopedia (section 7); the agenda text on the leader screen, the setup card and in first-contact messages (CIV-990).

| Key | English text |
|---|---|
| `CIV_AZTEC_ABILITY_DESC` | Each luxury resource gives amenities to one more city. Military units gain +1 combat strength when attacking for each distinct luxury improved, or under a City Center, in Aztec territory, up to +4. |
| `CIV_KOREA_ABILITY_DESC` | Each Mine gains +1 science and each Farm +1 food for every adjacent Seowon. |
| `CIV_GREECE_ABILITY_DESC` | Every Greek city gains +5% culture for each city-state of which Greece is suzerain. Greece receives one free policy on entering the Classical era. |
| `CIV_ENGLAND_ABILITY_DESC` | Naval military units and embarked units gain +1 movement. International trade routes from a city with a Harbor or Royal Navy Dockyard yield +2 gold. |
| `CIV_ARABIA_ABILITY_DESC` | When only one Great Prophet remains, Arabia claims it at once if it has none. Arabia gains +1 science and +1 culture for each foreign city following the religion it founded. |
| `CIV_ROME_ABILITY_DESC` | Every city Rome founds gets a free Monument. Every city Rome founds or acquires gets a trading post and a road to the nearest Roman city within 8 tiles over Roman or unowned land. |
| `LDR_MONTEZUMA_AGENDA_DESC` | Likes civilizations that share at least 2 luxuries with the Aztecs. Dislikes civilizations holding at least 2 more luxuries than the Aztecs. |
| `LDR_SEONDEOK_AGENDA_DESC` | Likes civilizations no more than 1 technology behind Korea. Dislikes civilizations 5 or more technologies behind Korea. |
| `LDR_PERICLES_AGENDA_DESC` | Likes civilizations that keep no envoys in the city-states of which Greece is suzerain. Dislikes civilizations that are suzerain of a city-state where Greece has an envoy. |
| `LDR_VICTORIA_AGENDA_DESC` | Likes civilizations with a trade route to or from England. Dislikes civilizations that have none but run 2 or more trade routes to other major civilizations. |
| `LDR_SALADIN_AGENDA_DESC` | Likes civilizations whose state religion is the religion Arabia founded. Dislikes civilizations with any other state religion. |
| `LDR_TRAJAN_AGENDA_DESC` | Likes civilizations with at least as many cities as Rome. Dislikes civilizations with fewer than half as many cities as Rome. |

### 3.12 Effect and condition kinds defined here (ARCH-470)

Dynamic kinds are never returned by static collection (CIV-100); only the provider `civAbilityDynamics` (CIV-110) returns their converted effects, each with the dynamic entry's scope and conditions and the CIV-100 source, and only for the targets this table names. Parameter schema types are architecture.md ARCH-740's: `amount` is written in game units (multiples of 0.1) and loaded as tenths (x10); `int` and `pct` are loaded unchanged.

| Kind | Parameters (schema type) | Converted to (CIV-110) or meaning |
|---|---|---|
| `combat.strengthPerLuxury` (dynamic; unit targets owned by the civilization) | `amountPer`, `max` (`int`, CS) | `combat.strength {amount: min(max, amountPer x L)}` with the effect's conditions; nothing when `L = 0` (CIV-210) |
| `yield.perAdjacentDistrict` (dynamic; tile targets `{kind: 'tile', tile, civ}` whose tile is owned by a city of the civilization) | `district` (`idOf:dist`), `improvement` (`idOf:imp`), `yield`, `amount` (`amount`, tenths after loading) | `yield.flat {yield, amount: amount x k}` on a tile with an unpillaged `improvement` (`tile.improvement`, TILE-230); `k` = adjacent active districts whose current type is `district` (CIV-140) owned by the civilization; nothing when `k = 0` |
| `yield.pctPerSuzerainty` (dynamic; city targets owned by the civilization) | `yield`, `pct` (`pct`) | `yield.pct {yield, pct: pct x n}` (CIV-400); nothing when `n = 0` |
| `yield.perForeignFollowingCity` (dynamic; the civilization's civ target) | `yield`, `amount` (`amount`, tenths after loading) | `yield.flat {yield, amount: amount x f}`, scope `civ` (CIV-610); nothing when `f = 0` |
| `moves.trainedHere` (static; district) | `domain` (`land` or `naval`), `amount` (`int`, whole MP; loaded unchanged, not converted to tenths or Q4, ARCH-740) | Read by the units system at creation and copied into `Unit.movesBonus` (whole MP; UNIT-030 multiplies it by 4, CIV-530) |
| `city.offHomeLandmass` (condition; city) | - | True when the owner's `Civ.originalCapital` is not null, the city's City Center tile lies on a continent (TECH-440: a landmass of at least `EUREKA_CONTINENT_MIN_TILES` land tiles) and that landmass differs from the landmass of the original capital's City Center tile; otherwise false. The original capital cannot be razed (CITY-830), so its tile always exists, whoever owns it. Matches eras-ages.md moment row 7 |

England's class filter (CIV-500) is units-combat.md table 3.14's condition `self.class {in}` (true when the unit's class, units-combat.md table 3.1 `class`, is listed); this document defines no unit-class condition of its own.

### 3.13 Special handlers (`src/rules/abilities/handlers/`)

| Handler | Carried by | Reacts to | Rule | Emits |
|---|---|---|---|---|
| `eagleWarriorCapture` | `unit.eagle_warrior` | `CombatResolved` | CIV-230, CIV-240 | `UnitCreated` (cause `ability`) |
| `freePolicyOnEra` | `civ.greece` | `CivEraEntered` with the handler's `era` | CIV-410 | `EffectGranted` (`freePolicy`) |
| `romeFreeMonument` | `civ.rome` | `CityFounded` | CIV-700 | `EffectGranted` (`building`); the districts system then emits `BuildingCompleted` (DIST-495) |
| `romeCityLinks` | `civ.rome` | `CityFounded`, `CityTransferred` | CIV-710, CIV-720 | `TradingPostEstablished` (via `establishTradingPost`, TRADE-680); `RoadBuilt`, `TileChanged` per new road (via `addRoad`, TILE-820) |

### 3.14 Ruleset fields (`civs.json`)

| Definition | Fields |
|---|---|
| `CivDef` | `id`; `leader`; `palette`; `startBias`; `cityNames` (16 keys); `unique`; `effects` |
| `LeaderDef` | `id`; `civ`; `aiPersonality {expansion, aggression, science, builder, loyalty}` (percent, CIV-900); `warmongerHate`, `greed` (percent, CIV-910); `religionWeight` (tenths), `cityTarget` (cities) (CIV-915); `focusPref {domination, science, culture}` (score, CIV-920); `policyOrder` (4 IDs, CIV-930); `agenda` (table 3.9 key); `effects` (empty). No `preferred` field: it is derived (CIV-920) |
| `palette` | 14 `{primary, secondary}` entries |

### 3.15 Leader messages (`LEADER_MSG_<L>_<E>`; CIV-980, CIV-990)

**Events and speakers.** ui-ux.md UI-680 decides when a leader message opens; this table says which leader's line it carries. Event fields are architecture.md's events table.

| `<E>` | Event | Speaker |
|---|---|---|
| `FIRST_CONTACT` | `CivsMet {a, b}` (DIP-030) with the human as `a` or `b` | the other of `a` and `b` |
| `WAR_DECLARED` | `WarDeclared` (DIP-300) with `target` the human | `aggressor` |
| | `WarDeclared` with `aggressor` the human | each major in `joined` (the DIP-320 automatic joins, each at war with the human), ascending CivId |
| `DENOUNCED` | `Denounced {by, target}` (DIP-490) with `target` the human | `by` |
| `PROMISE_BROKEN` | `PromiseBroken {by, to, promise}` (DIP-830) with `by` the human | `to` (the asker) |
| `TROOPS_MASSING` | `TroopsMassing {by, target}` (DIP-920) with `target` the human | `by` |

A `PromiseBroken` whose `to` is the human has no speaker: an AI keeps every promise it makes (ai.md AI-825), and none of these lines is written for that case. The target of the human's own declaration speaks no line.

**Lines** (English values; at most 25 words, no placeholders, CIV-990):

| Key | English text |
|---|---|
| `LEADER_MSG_MONTEZUMA_FIRST_CONTACT` | I am Montezuma, Tlatoani of the Mexica. Bring jade, cacao and quetzal feathers to Tenochtitlan, and the Aztecs will call you friend. |
| `LEADER_MSG_MONTEZUMA_WAR_DECLARED` | The gods are hungry and my eagle warriors are restless. Your cities will pay tribute to Tenochtitlan, or they will burn. |
| `LEADER_MSG_MONTEZUMA_DENOUNCED` | Hear me, all peoples: this ruler hoards what should be shared and insults the Mexica. Let no one call them friend. |
| `LEADER_MSG_MONTEZUMA_PROMISE_BROKEN` | You swore before the gods and lied. The Mexica do not forget a broken oath, and neither do our gods. |
| `LEADER_MSG_MONTEZUMA_TROOPS_MASSING` | My warriors gather where they please. Count your treasures while they are still yours to count. |
| `LEADER_MSG_SEONDEOK_FIRST_CONTACT` | Welcome. I am Seondeok, Queen of Silla. From Cheomseongdae we read the stars; I hope your people also prize learning. |
| `LEADER_MSG_SEONDEOK_WAR_DECLARED` | I have weighed every course with care, and war is the wisest. Silla's scholars have armed our soldiers well. |
| `LEADER_MSG_SEONDEOK_DENOUNCED` | Your conduct endangers everyone around you. Silla will no longer pretend otherwise, and the other courts will hear why. |
| `LEADER_MSG_SEONDEOK_PROMISE_BROKEN` | A promise is a law one sets for oneself. You have broken yours, and I have recorded it. |
| `LEADER_MSG_SEONDEOK_TROOPS_MASSING` | My generals are studying the ground along your border, as scholars study any problem. It need not concern you yet. |
| `LEADER_MSG_PERICLES_FIRST_CONTACT` | Greetings from Athens. I am Pericles, and our city is a school for all Greece. Come and admire it, or learn from it. |
| `LEADER_MSG_PERICLES_WAR_DECLARED` | The assembly has voted, and Athens goes to war. Our walls are strong, and our citizens are stronger. |
| `LEADER_MSG_PERICLES_DENOUNCED` | Before every nation I name you an enemy of free cities. Athens will not stay silent while you act as you do. |
| `LEADER_MSG_PERICLES_PROMISE_BROKEN` | In Athens an oath is sworn before the gods and the people. You have shamed yourself before both. |
| `LEADER_MSG_PERICLES_TROOPS_MASSING` | Our hoplites drill on the plains near your border. Free citizens must always be ready for whatever comes. |
| `LEADER_MSG_VICTORIA_FIRST_CONTACT` | Good day. I am Victoria, Queen of England. Our ships call at every port, and I trust yours will welcome English trade. |
| `LEADER_MSG_VICTORIA_WAR_DECLARED` | Diplomacy has run its course. The Royal Navy sails today, and England will see this matter through to the end. |
| `LEADER_MSG_VICTORIA_DENOUNCED` | Your conduct is an embarrassment to civilised nations. Let it be known that England stands against you. |
| `LEADER_MSG_VICTORIA_PROMISE_BROKEN` | You gave your word to the Crown and broke it. England will remember this when terms are next discussed. |
| `LEADER_MSG_VICTORIA_TROOPS_MASSING` | Our regiments are merely exercising near your frontier. A prudent nation keeps its army in good order. |
| `LEADER_MSG_SALADIN_FIRST_CONTACT` | Peace be upon you. I am Saladin, Sultan of Egypt and Syria. May our peoples share knowledge, faith and fair dealing. |
| `LEADER_MSG_SALADIN_WAR_DECLARED` | I sought peace with you in good faith. Now I draw my sword, and God will judge between us. |
| `LEADER_MSG_SALADIN_DENOUNCED` | You have shown neither honour nor mercy. Let all the faithful know that I count you no friend. |
| `LEADER_MSG_SALADIN_PROMISE_BROKEN` | The faithful keep their word even to an enemy. You could not keep yours to a friend. |
| `LEADER_MSG_SALADIN_TROOPS_MASSING` | My horsemen ride where they must to guard the faithful. Give them no cause to ride any further. |
| `LEADER_MSG_TRAJAN_FIRST_CONTACT` | Hail, stranger. I am Trajan, Emperor of Rome. All roads lead to Rome, and perhaps one day yours will too. |
| `LEADER_MSG_TRAJAN_WAR_DECLARED` | Rome has tolerated you long enough. The legions march today, and your cities will learn Roman order. |
| `LEADER_MSG_TRAJAN_DENOUNCED` | The Senate and People of Rome declare you unworthy of friendship. Let every province of the world know it. |
| `LEADER_MSG_TRAJAN_PROMISE_BROKEN` | You gave Rome your word and broke it. Romans remember such things, and so do their legions. |
| `LEADER_MSG_TRAJAN_TROOPS_MASSING` | My legions are building roads near your border. Roads carry trade, and they carry armies just as well. |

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
| `ENGLAND_EMBARKED_MOVES` | 1 | movement | 0 to 1 | `policies-civs.md` 3.6 (design) |
| `ENGLAND_ROUTE_GOLD` | 2 | gold per international route | 1 to 3 | `policies-civs.md` 3.6 |
| `DOCKYARD_TRAINED_MOVES` | 1 | MP (`int`, `moves.trainedHere` `amount`) | fixed | Civ VI |
| `DOCKYARD_OFF_HOME_GOLD` | 2 | gold | 1 to 4 | Civ VI |
| `DOCKYARD_EXTRA_CAPACITY` | 1 | trade routes | 0 to 1 | `policies-civs.md` 3.6 |
| `ARABIA_SCIENCE_PER_CITY`, `ARABIA_CULTURE_PER_CITY` | 1, 1 | per foreign following city | 0 to 2 | Civ VI; `policies-civs.md` 3.6 |
| `MADRASA_SCIENCE`, `MADRASA_HOUSING` | 5, 1 | science, housing | 4 to 5; fixed | Civ VI |
| `ROME_ROAD_RANGE` | 8 | steps | 6 to 10 | `policies-civs.md` 3.6 |
| `LEGION_CHARGES` | 1 | charges | 1 to 2 | Civ VI |
| `PERSONALITY_MIN`, `PERSONALITY_MAX` | 70, 130 | percent | fixed | `ai.md` research 3.1 |
| `PERSONALITY_WORD_LOW`, `PERSONALITY_WORD_HIGH` | 90, 110 | percent (CIV-970: below LOW "Low", above HIGH "High") | 85 to 95; 105 to 115 | design: the 0.9 and 1.1 bands of `ai.md` research 3.1's multipliers |
| `AGENDA_LIKED_ATTITUDE`, `AGENDA_DISLIKED_ATTITUDE` | 6, -6 | attitude | 4 to 8 (magnitude) | `diplomacy.md` research 3.3, 3.11 |
| `TLATOANI_SHARED_MIN`, `TLATOANI_ENVY_MARGIN` | 2, 2 | luxury types | 1 to 3 | design |
| `CHEOM_LIKED_WITHIN`, `CHEOM_DISLIKED_BEHIND` | 1, 5 | techs | 0 to 2; 4 to 7 | design (5 is about one era column) |
| `WORKSHOP_DISLIKE_ROUTES` | 2 | routes | 1 to 3 | design |
| `OPTIMUS_DISLIKE_PCT` | 50 | % of Rome's cities | 40 to 60 | design |

## 5. Edge cases

- **Unique district captured:** becomes Campus, Theater Square or Harbor for the captor with generic adjacency, its buildings and locked cost kept; recaptured or liberated back to its civilization, the unique again, because `builtAs` is kept (CIV-140). Through a chain of owners (Korea, then Rome, then Greece) it stays generic until Korea holds it. Ships already built keep `movesBonus`. A captured Madrasa is a University, a Madrasa again if Arabia retakes it.
- **Generic item captured by the civilization whose unique replaces it:** Korea capturing a Campus (flat land or hills), Greece a Theater Square, England a Harbor, Arabia a University: the item stays generic (CIV-140). Korea's Three Kingdoms ignores the captured Campus; Korea cannot place a Seowon in that city (`ERR_DIST_TYPE_LIMIT`); Arabia cannot queue a Madrasa there (`ERR_DIST_ALREADY_BUILT`), and the University there satisfies the Research Lab.
- **Korea:** a Mine next to a captured former Seowon gets nothing; next to Seowons of two Korean cities, +2. A pillaged Seowon (not active) or a pillaged Mine or Farm gives no tile bonus; the Seowon's own adjacency still counts pillaged neighbours (DIST-340).
- **Aztec `L`:** a luxury under a City Center counts; traded-away types count; deal, Zanzibar and other suzerain luxuries never do. City and Encampment strikes are not units and never get clause 2.
- **Eagle Warrior:** a victim killed on water puts the Builder on the Eagle Warrior's tile if free. An Eagle Warrior upgraded to a Swordsman loses the handler. An Aztec starting Warrior upgrades to the Swordsman, never to the Eagle Warrior (CIV-220).
- **Greece:** entering two eras in one round (TECH-360) still grants once; no later era grants. A conquered city-state has no suzerain and stops counting.
- **England:** a Trader on a route is moved by trade.md and ignores CIV-500. A pillaged (or occupied) Dockyard stops CIV-510, CIV-540 and CIV-550 while TRADE-200 still counts its city, and ships trained meanwhile get no `movesBonus`; a pillaged generic Harbor also stops CIV-510. Home is always the original capital's landmass (`city.offHomeLandmass`), also after the original capital is lost or the Palace has moved: a Dockyard on that landmass (a lake Dockyard included) gets no colonial gold, and neither does one in a city on an island below `EUREKA_CONTINENT_MIN_TILES` land tiles. An English unit that is neither naval melee, naval ranged nor embarked gets no CIV-500 movement.
- **Arabia:** no reservation when the prophet offer is empty (world era past `PROPHET_LAST_WORLD_ERA`) or when Arabia already claimed by points. In a two-civilization game (`maxReligions` 2) the rival's first claim leaves one, so Arabia claims at once. Eliminated, its slot stays used (GP-480, REL-290). A foreign city Arabia captures stops counting for `f`.
- **Rome:** the road never enters another civilization's tiles, so a city captured deep in enemy land usually gets only its post. A city 9 or more steps from every other Roman city gets no road; Rome's first city gets a Monument and a post but no road. An existing Roman post in a captured city means no new post and no event.
- **Agendas:** apply both ways between AIs, each by its own leader; no stance toward an unmet major.
- **Leader messages:** none between two AIs (no speaker of table 3.15 is then defined). An AI that joins a war on the human through a defensive pact (DIP-320) speaks its `WAR_DECLARED` line; the major the human declared on speaks none, and so does a city-state that enters the war (DIP-880). Two joins in one declaration give two messages, lower CivId first (CIV-980). The human's own leader never speaks, so a human playing Rome never sees a Trajan line.

## 6. Interactions

- **content-registry.md:** 3.15 rows, unique rows in 3.5, 3.7, 3.8; REG-110; REG section 5 (capture reversion, made exact by CIV-140). No new IDs.
- **units-combat.md:** UNIT-010, UNIT-030 (adds `4 x Unit.movesBonus` to `baseQ4` while not embarked, which is CIV-530's formula in Q4; the part `BD_UNIT_TRAINED_BONUS`, CIV-530), UNIT-340 (England's embarked clause), UNIT-530 (Aztec strength), UNIT-060, UNIT-570 (a melee winner keeps 1 HP), UNIT-880 and UNIT-900 (Aztec Warrior to Swordsman, CIV-220), UNIT-910 (upgrades keep `movesBonus`), table 3.4 (melee line), table 3.14 (`self.embarked` and `self.class`, both used by CIV-500).
- **districts-buildings-wonders.md:** DIST-010, DIST-020, DIST-120 (`UNIQUE_DISTRICT_COST_PCT`; `DistrictDef` has no `costPct`), DIST-160 and DIST-480 (CIV-140's limits), DIST-210, DIST-495 (Rome's Monument grant), DIST-710 (applies CIV-140's `builtAs` conversion), table 3.2 rows S0 to A5 (copied from table 3.5), DIST-370, table 3.9 `plan`, table 3.10 `grant building`.
- **tiles-improvements.md:** TILE-200, TILE-230, TILE-530 and TILE-950 (Fort needs `tech.machinery`), TILE-600, TILE-610, TILE-650, table 3.9 (Legion), TILE-810 and table 3.12 (the "Rome" road source), TILE-820 (`addRoad`).
- **cities.md:** CITY-110 (`originalCapital`), CITY-450, CITY-540, CITY-550, CITY-830 (original capitals cannot be razed), CITY-910. **culture-policies.md:** POL-350, POL-400, POL-570 (grant schema), table 3.5, table 3.6 (`hasDistrict`), section 8 (policy order). **technology.md:** TECH-440 (continent).
- **great-people.md:** GP-130 and GP-150 (Arabia's unspent points convert at the next step 12.2, not in the claim), GP-330 step 7, GP-450, GP-470, GP-480, table 3.5, table 3.6 (`building` grant). **religion.md:** REL-200, REL-210, REL-230, REL-260, REL-270, REL-280 (restates GP-470), REL-290, REL-350, REL-440 (foreign following city).
- **trade.md:** TRADE-040, TRADE-200, TRADE-560, TRADE-680, table 3.5, `routesBetween`.
- **city-states.md:** CS-500 (Greece, Pericles); table 3.1 (type order and `colourIndex` for palette indices 8 to 13) with CS-070 setting `Civ.colour`. **map.md:** table 3.10, MAP-600. **eras-ages.md:** `CivEraEntered`; moment rows 7 (same home-landmass test as `city.offHomeLandmass`) and 15. **loyalty.md:** table 3.4 (Rome's Monuments).
- **diplomacy.md:** table 3.11 reads `aiPersonality.loyalty` (DIP-140), `warmongerHate` (DIP-250) and `greed` (DIP-740) under these names, and the `attitude.agenda` row's value is `AGENDA_LIKED_ATTITUDE` / `AGENDA_DISLIKED_ATTITUDE` (CIV-950); diplomacy.md reads no other personality field. Table 3.15 reads the events `CivsMet` (DIP-030), `WarDeclared` with `joined` (DIP-300, DIP-320), `Denounced` (DIP-490), `PromiseBroken` (DIP-830) and `TroopsMassing` (DIP-920).
- **ai.md:** table 3.2 is a citation of this document's table 3.2 (CIV-900 to CIV-930); AI-100 jitters `aiPersonality` and cites CIV-970 for words; AI-110 and table 3.5 read `focusPref`; `religionWeight` is read as tenths (CIV-915); AI-395 (Legion charges) and table 3.12's Unique-unit window term (`MOT_UNIQUE_WINDOW`, `UNIQUE_WINDOW_UNITS`), the decisions of section 8; AI-825 (an AI keeps its promises, so table 3.15 has no line for an AI breaker); the uniques' `plan`.
- **victory-flow.md:** VIC-020 (duplicates), VIC-030 (random draws), VIC-100 (seat order), VIC-110 and table 3.3 (starting and difficulty Warriors are `unit.warrior` for every civilization, CIV-220). **art-audio.md, ui-ux.md:** emblems, medallions, palette retuning, screens, the notification kinds of section 7; ui-ux.md UI-680 (leader messages) shows table 3.15's lines by CIV-980 and CIV-990, under table 3.18's `LEADER_MSG_` prefix and UI-775's order.
- **architecture.md:** ARCH-780 (i18n strings and derived keys, CIV-990); `abilities` system (order 210); `Civ.colour`, `Civ.leader`, `Civ.originalCapital`, `Ruleset.civs`, `leaders`, `palette`; events `CombatResolved`, `CityFounded`, `CityTransferred`, `CivEraEntered`, `EffectGranted`. **Contract additions:** `Unit.movesBonus: number` (default 0, kept by upgrades); `District.builtAs: DistrictTypeId` and `DistrictBuilding.builtAs: BuildingId` (CIV-140); the `LeaderDef` fields of table 3.14; effect kind `moves.trainedHere`, condition kind `city.offHomeLandmass`, and the four dynamic kinds (table 3.12); the unit-class condition is units-combat.md's `self.class`, not an addition of this document. `addRoad` (TILE-820) already exists in `rules/tiles`.

## 7. Player-facing information

- **Setup card** (victory-flow.md): medallion, leader and civilization names, ability text, unique with stats and "Replaces Swordsman", agenda text, bias in words ("Usually starts near hills"), "Usually pursues: Culture" (the highest `focusPref`, CIV-920).
- **Leader screen** (diplomacy.md): agenda, stance and reason ("Optimus Princeps: A worthy empire of 6 cities +6"); the five personality words of CIV-970 ("Aggression: High").
- **Breakdown lines:** combat preview "Gifts for the Tlatoani (3 luxuries) +3" (Aztec attacks only); tile "Three Kingdoms (2 Seowons) +2 science"; city culture "Surrounded by Glory (2 city-states) +10%"; unit movement "The Sun Never Sets +1" (the `moves.flat` part) and "Royal Navy Dockyard +1" (`BD_UNIT_TRAINED_BONUS`, CIV-530); route "The Sun Never Sets +2 gold" (TRADE-550); city gold "Royal Navy Dockyard (colony) +2"; empire "The Last Prophet (4 foreign cities) +4 science", "+4 culture"; "Madrasa +5 science", "Madrasa (Campus adjacency) +3.5 faith".
- **Previews:** Seowon placement shows its adjacency and the Mines and Farms that gain; the Aztec unit panel shows `L`; a Roman Settler's founding preview shows "Free Monument, trading post, road to Antium (6 tiles)" or "No road: no Roman city within 8 tiles".
- **Notifications** (ui-ux.md table 3.7 kinds defined here; text keys per ui-ux.md's `NOTIF_` convention):

| Kind | Source (event seen by the human, own civilization) | Class | Group | Jump | English text (`_ONE`) |
|---|---|---|---|---|---|
| `civEagleCaptives` | `UnitCreated` with cause `ability` and `unitType` `unit.builder` in the events of a command or round step that also holds a `CombatResolved` whose surviving combatant is an own `unit.eagle_warrior` (`eagleWarriorCapture`, CIV-230) | I | none | the Builder | "Your Eagle Warrior took captives: a Builder joins you" (`NOTIF_CIV_EAGLE_CAPTIVES_ONE`) |
| `civFreePolicy` | `EffectGranted` whose effect is the grant `freePolicy` and whose source is `{kind: 'civAbility', id: 'civ.greece'}` (CIV-410) | I | none | `policies` | "Surrounded by Glory: one free policy" (`NOTIF_CIV_FREE_POLICY_ONE`) |

`civFreePolicy` is shown whether or not POL-350 also emits `PolicyAffordable` (it does not when Greece could already adopt). A captive Builder that finds no tile creates no event and no notice (CIV-240). Arabia's claim uses religion.md's prophet notices, cause "The Last Prophet".
- **Leader messages** (ui-ux.md UI-680): the speaker's medallion and its table 3.15 line (CIV-980); a first-contact message adds the speaker's agenda name and description (CIV-990), for example "Hail, stranger. I am Trajan, Emperor of Rome. ..." then "Optimus Princeps" and "Likes civilizations with at least as many cities as Rome. ..." (table 3.11b).
- **Civilopedia:** per civilization (table 3.11, ability, unique, bias, names) and per leader (agenda, personality words of CIV-970, preferred focus).

## 8. AI hooks

These are the decisions; the logic is ai.md's, through the same selectors as the UI. This document states no AI behaviour of its own.

- **Leader data:** focus from `focusPref` (AI-110, CIV-920); `aiPersonality` wherever ai.md applies it (AI-100); `religionWeight` and `cityTarget` (CIV-915); `policyOrder` (culture-policies.md section 8).
- **Legion charge use:** ai.md AI-395 (tactics, phase 11 step 7; AI-550 item 7): whether a Legion spends its charge on a Fort near the border of a major it is at war with or Unfriendly toward, on a road on the next tile of a builder road job (table 3.11), on clearing a planned district tile it stands on, or keeps it.
- **Early war while a unique unit is current:** ai.md table 3.12, Unique-unit window term (`MOT_UNIQUE_WINDOW`, `UNIQUE_WINDOW_UNITS`; AI-440): extra war motivation while the civilization can train its unique unit (the Eagle Warrior until the Swordsman is buildable, the Legion until the Man-at-Arms is) and owns at least `UNIQUE_WINDOW_UNITS` of it. The other uniques are not units, so the term reaches only the Aztecs and Rome; without it the Eagle Warrior is dead weight for an AI that does not fight early (`policies-civs.md` 4).
- **District and builder plans:** Korea and Greece plan Hills districts with table 3.5's `plan`, and Korea's builder AI values Mines and Farms beside Seowons through the yield preview, which includes the bonus; England plans the Dockyard as a Harbor (`PLAN_NEED_HARBOR`).
- Valuations of envoys, luxury trades and religion count ability effects through the selectors (Greek suzerain culture, Aztec `L`, Arabian foreign followers), never by civilization ID.
- Agendas reach the AI only through diplomacy.md's attitude and never bypass war gates.

## 9. Test scenarios

Default constants; whole units unless stated.

1. **Draw.** Given seed "civtest", Medium and `players` `[civ.rome, 'random', 'random', 'random']`, when the game is created (VIC-030), then the three AI civilizations are distinct and none is Rome, `players[i]` is CivId `i` (VIC-100), and a second `createGame` with the same input gives the same `meta.setup`. Given `[civ.rome, civ.rome]`, `ERR_VICTORY_SETUP_CIV_DUPLICATE`.
2. **Luxury reach.** Given the Aztecs own 6 cities and 1 available luxury type, then exactly 5 cities get +1 amenity from it; Korea with the same empire gives it to 4.
3. **Aztec strength.** Given Aztec Plantations on Wine and Silk, a pillaged Mine on Salt and Cotton under the capital's City Center, when an Aztec Swordsman (CS 35) attacks a Korean Warrior on flat open ground, then `L = 3` and the attacker's strength is 38 with "Gifts for the Tlatoani (3 luxuries) +3". When the Warrior attacks the unfortified Swordsman, its strength is 35. With 6 types the part is +4.
4. **Captives.** Given an Aztec Eagle Warrior kills a Korean Warrior at 10 HP on unowned grassland with no civilian and advances, then an Aztec Builder with 2 charges stands there (`UnitCreated` cause `ability`) and `buildersTrained` is unchanged; with Aztec `won.pyramids`, 3 charges. A barbarian victim gives nothing.
5. **Seowon.** Given Korea in the Classical era, without discount, places a Seowon on hills adjacent to its City Center and Aqueduct, then the locked cost is 60 (`round5T10(pctOf(1200, 50))` = 600 tenths, DIST table 3.7) and the adjacency is +2 science (4 − 1 − 1); with Free Thought, +3.
6. **Three Kingdoms.** Given a Korean hills Mine adjacent to active Seowons of Gyeongju and Busan, and a Korean Farm adjacent to one, then the Mine tile shows "Three Kingdoms (2 Seowons) +2 science" and the Farm "+1 food"; once the Mine is pillaged its part is gone.
7. **Greek culture.** Given Greece is suzerain of Geneva and Kabul and a Greek city has culture 20.0 before percentages and no other percentage, then its culture is 22.0; after Rome conquers Kabul, 21.0.
8. **Greek policy.** Given Greece with `freePolicies` 0 completes `tech.currency`, its first Classical tech, then `CivEraEntered {era.classical}` is followed by `EffectGranted` `freePolicy` 1 and `freePolicies` is 1, and the human Greece sees `civFreePolicy`; if Greece already held culture of at least its policy cost, `PolicyAffordable` is not emitted (POL-350) but `civFreePolicy` still is. Entering the Medieval era grants nothing.
9. **English movement.** Given England knows `tech.shipbuilding`, a Galley trained in a city with an active Dockyard has `movesBonus` 1 and maximum movement 5 (3 + 1 + 1: base, `BD_UNIT_TRAINED_BONUS`, The Sun Never Sets) and one trained elsewhere 4; an embarked English Settler has 3 (2 + 1), and 4 after `tech.navigation`; an English Warrior on land has 2. A Galley trained while the Dockyard is pillaged has `movesBonus` 0.
10. **English route.** Given Classical England sends an international route from a Dockyard city to a Greek city with a Commercial Hub and no Harbor over a path using water, no posts, then gold is 3 + 3 + 2 + 1 = 9 plus "The Sun Never Sets +2" = 11; from a city without Harbor or Dockyard, 9.
11. **Dockyard colony.** Given England's original capital is on landmass 1 and an English city on landmass 2 (40 land tiles) has an active Dockyard and an active Commercial Hub, then the city shows "Royal Navy Dockyard (colony) +2" gold and adds 2 to trade capacity; after Korea captures the original capital and the Palace moves to a city on landmass 2, the colony gold stays. An English Dockyard city on landmass 3 (12 land tiles, below `EUREKA_CONTINENT_MIN_TILES` 30) gets no colony gold; one on landmass 1 gets none.
12. **Last prophet.** Given 4 majors (`maxReligions` 3, `prophetCap` 3), one prophet already claimed by Greece, and Arabia with 8 prophet points (80 tenths), no claim and no prophet-point income, when Korea claims the second prophet by patronage during its turn, then within that claim (GP-330 step 7) Arabia claims the third (method `free`, GP-470), its prophet points stay 8 (80 tenths) and its faith is unchanged; the prophet offer is then empty and no further prophet can be claimed. At the next round step 12.2 (GP-130) Arabia gains 8 faith (80 tenths; GP-150, REL-270, 1 faith per point) and its prophet points become 0.
13. **Foreign followers.** Given Arabia founded Islam, the majority in 3 Arabian cities, 2 Greek cities, 1 city-state and 1 Free City, then Arabia's empire science and culture each include "The Last Prophet (4 foreign cities) +4".
14. **Madrasa.** Given an Arabian Campus with adjacency 3.5 and a Library, when the Madrasa completes, then the city gains 5 science, 1 housing, 3.5 faith (35 tenths), 1 specialist slot and 1 Great Scientist point per turn; no Arabian city can queue `bld.university`.
15. **Roman founding.** Given Rome's capital at axial (0,0) and unowned grassland to the east, when a Roman Settler founds a city at (6,0), then it has a completed Monument, a Roman trading post (`TradingPostEstablished`) and roads on the 5 tiles between the two City Centers (`RoadBuilt` by `city`). A city founded 9 steps from every Roman city gets the Monument and post only.
16. **Roman capture.** Given Rome captures a Greek city 7 steps from Antium through Roman and unowned tiles, then Rome gains a post and the road, and no Monument; if every such path crosses Greek tiles, no road.
17. **Legion.** Given Rome knows `tech.iron_working` and `tech.machinery` with an Iron slot free, a trained Legion has CS 40, cost 90 and 1 charge; after `BuildImprovement {imp.fort}` on an owned flat grassland tile without a resource (TILE-950) it has 0 charges and stays a combat unit, and a second Fort order is refused with `ERR_TILES_NO_CHARGES`; its upgrade to Man-at-Arms costs 90 gold (10 + 2 x (130 − 90)). Korea with the same techs is offered the Swordsman (70), never the Legion. (Machinery does not obsolete the Legion; its successor needs `tech.apprenticeship`.)
18. **Agenda.** Given AI Rome (Trajan) with 6 cities has met the human with 2 cities, then Rome's attitude shows "A petty realm of 2 cities −6"; at 6 human cities "A worthy empire of 6 cities +6"; at 4, no agenda line.
19. **Start bias.** Given England, Korea, Arabia and Rome and exactly one coastal tile among the four chosen starts, when MAP-600 runs, then England takes the coastal tile, Korea the remaining tile with most hills in rings 1 to 3, Arabia the best remaining by its river score (ties lower `TileIndex`) and Rome the last.
20. **Colours and names.** Given Greece as the human, its `Civ.colour` is 2 and its capital is Athens; a cultural city-state's `Civ.colour` is 9.
21. **Delian League.** Given AI Greece (Pericles) is suzerain of no city-state and has met Korea, which holds 2 envoys in Geneva (suzerain Korea, Greece 0 envoys there), then Pericles is neutral toward Korea and has no agenda line. When Greece becomes suzerain of Kabul, where Korea has 0 envoys, Pericles shows "Respects Greece's league +6" toward Korea; when Korea sends 1 envoy to Kabul, neutral again. When Greece sends 1 envoy to Geneva (Korea still suzerain), Pericles shows "Took Geneva from Greece's league −6", whatever Kabul holds.
22. **Built-as on transfer.** Given Korea's city K with a Seowon (`builtAs` `dist.seowon`, locked cost 60, test 5) holding a Library, when Rome captures K, then the district's type is `dist.campus` with cost 60 and the Library; when Greece takes K from Rome, still `dist.campus`; when Korea recaptures K, `dist.seowon` again and Korean Mines beside it gain Three Kingdoms. Given Korea instead captures Greece's city G with a Campus on flat land (`builtAs` `dist.campus`), then G keeps `dist.campus`, Korean Mines beside it gain nothing, and `SetQueue` with a Seowon item on a free hills tile of G is refused with `ERR_DIST_TYPE_LIMIT`. Given Arabia, knowing `tech.education`, captures a city with a Campus and a University, then it stays `bld.university` and a Madrasa item there is refused with `ERR_DIST_ALREADY_BUILT`.
23. **Personality words.** Given Montezuma's `aiPersonality` 115 / 130 / 85 / 95 / 80, his leader screen shows expansion High, aggression High, science Low, builder Moderate, loyalty Low, whatever ai.md's jitter stored; Victoria's science 110 shows Moderate and Seondeok's 130 High.
24. **Aztec upgrades.** Given the Aztecs know `tech.iron_working` with an Iron slot free and own their starting `unit.warrior` and an Eagle Warrior, then the Warrior's upgrade target is `unit.swordsman` for 90 gold and the Eagle Warrior's is `unit.swordsman` for 50; neither the Warrior nor any other unit can upgrade to `unit.eagle_warrior`. An Aztec AI on King starts with two `unit.warrior` and no Eagle Warrior (VIC-110, table 3.3).
25. **Leader message keys.** Given the shipped English strings (`data/i18n/en`, ARCH-780), then each of the 30 keys `LEADER_MSG_<L>_<E>`, with `<L>` in MONTEZUMA, SEONDEOK, PERICLES, VICTORIA, SALADIN, TRAJAN and `<E>` in FIRST_CONTACT, WAR_DECLARED, DENOUNCED, PROMISE_BROKEN, TROOPS_MASSING, exists exactly once, its value equals table 3.15's text, contains no `{` and has at most 25 space-separated words; no other key starts with `LEADER_MSG_`. For example `LEADER_MSG_TRAJAN_DENOUNCED` is "The Senate and People of Rome declare you unworthy of friendship. Let every province of the world know it." (19 words).
26. **Leader message speaker.** Given human Greece (CivId 0), AI Rome (1) and AI Korea (2), all met and at peace, Korea holding a defensive pact with Rome and no treaty with Greece: `CivsMet {a: 0, b: 1}` gives one leader message with `LEADER_MSG_TRAJAN_FIRST_CONTACT`, then `LDR_TRAJAN_AGENDA_NAME` ("Optimus Princeps") and `LDR_TRAJAN_AGENDA_DESC`; `CivsMet {a: 1, b: 2}` gives none. `Denounced {by: 1, target: 0}` gives `LEADER_MSG_TRAJAN_DENOUNCED`, `TroopsMassing {by: 1, target: 0}` gives `LEADER_MSG_TRAJAN_TROOPS_MASSING`, `Denounced {by: 2, target: 1}` gives none. `PromiseBroken {by: 0, to: 2, promise: promise.no_settling}` gives `LEADER_MSG_SEONDEOK_PROMISE_BROKEN`; `PromiseBroken {by: 2, to: 0, promise: promise.no_war}` gives none. When Greece declares war on Rome, `WarDeclared {aggressor: 0, target: 1, joined: [2]}` gives exactly one message, `LEADER_MSG_SEONDEOK_WAR_DECLARED`; when instead Rome declares war on Greece, exactly one, `LEADER_MSG_TRAJAN_WAR_DECLARED`. A city-state's `WarDeclared {aggressor: <city-state>, target: 0}` (DIP-880) gives none.
27. **Ability and agenda text.** Given the shipped English strings (`data/i18n/en`, ARCH-780), then each of the six keys `CIV_<X>_ABILITY_DESC` (`<X>` in AZTEC, KOREA, GREECE, ENGLAND, ARABIA, ROME) and the six keys `LDR_<X>_AGENDA_DESC` (`<X>` in MONTEZUMA, SEONDEOK, PERICLES, VICTORIA, SALADIN, TRAJAN) exists exactly once, its value equals table 3.11b's text, contains no `{` and has at most 40 space-separated words. For example `LDR_TRAJAN_AGENDA_DESC` is "Likes civilizations with at least as many cities as Rome. Dislikes civilizations with fewer than half as many cities as Rome." (21 words), and the first-contact message of test 26 shows it below "Optimus Princeps".

## 10. Out of scope

- Separate leader abilities and Civ VI's other components: Legend of the Five Suns, Hwarang (governors cut), Plato's Republic wildcard slot (no policy cards; one free policy instead), Pax Britannica, Workshop of the World as an ability, Righteousness of the Faith; Trajan's Column is folded into Rome's clause 1.
- Alternate leaders, more than one unique per civilization, unique improvements, civilization music, leader animation and voice-over (leader messages are text only, table 3.15).
- Leader message variants by attitude, agenda stance or repetition; messages for events other than UI-680's five; replies to the human's own declarations, denunciations and promise requests.
- Hidden or random agendas, agenda-driven war declarations, agendas toward city-states.
- Duplicate civilizations in one game, custom civilizations, renaming civilizations or leaders.

## 11. Derivation

- **Structure.** `policies-civs.md` 3.6: one ability of at most two clauses plus one unique, built from Civ VI components, under the tier-list rules (no map-dependent clause, no restriction, no repeating free stream, identity beyond an early unique). Each combined ability takes the name of the Civ VI component carrying its main clause.
- **Costs and strengths.** Ruling A1's exception: unique units at Civ VI x 0.8 (Eagle Warrior 65 → 50, Legion 110 → 90; REG 3.5, `roster_out.md`), Civ VI strengths 28 and 40 as validated by the military check (ruling C); upkeep as the replaced units (0, 2). Unique districts at half cost (Civ VI); the Madrasa at the University's 200.
- **Aztecs.** Montezuma is Civ VI S-tier, so the research halves the luxury reach (our empires have 6 to 10 cities), caps the strength at +4 and gives captive Builders 2 charges. Free Cities are excluded like barbarians since neither is a civilization. Starting Warriors stay generic so the Aztecs do not start with a free 50-production unit.
- **Korea.** Civ VI exact minus Hwarang; a Seowon beside only its City Center gives +3 against a typical Campus's +1.5 to 3, about +20 to 30% science with Mines (research).
- **Greece.** Civ VI's +5% per suzerainty; the wildcard slot becomes one free policy at Classical (about 90 culture: POL-200's cost at k = 3 with 4 cities and `POLICY_COST_MULT` 11, between culture-policies.md table 3.7's 60 at k = 2 and 125 at k = 4). Models at `POLICY_COST_MULT` 11 (culture-policies.md section 11): the cross-document economy check puts Greece's 20th policy at T157.5 against T158.5 for a generic culture civilization; culture-policies.md's re-run at district base 75 gives T156 with Greece's free policy plus Forbidden City's and Alhambra's, against T157.5 with those two only and T161.5 with Forbidden City's alone. Both stay after the T150 flag of section 12. (The research model's T152 against T159 was at the superseded multiplier 10.)
- **England.** Civ VI England is bottom-tier for situational bonuses, so both clauses work on every map; Civ V's +2 naval movement is halved because Civ VI ships move 3 to 6; the embarked clause is `policies-civs.md` 3.6's design, not a Civ V rule. Colonial gold uses the original capital's landmass and TECH-440's continent size, as eras-ages.md's new-continent moment does, so a coastal islet is not a colony and the home does not move with the Palace. The Dockyard's capacity counts only where a Commercial Hub would make it redundant (trade.md table 3.5). Civ VI's +4 colonial loyalty is dropped: loyalty range 6 rarely reaches overseas colonies.
- **Arabia.** The last-prophet rule matters because 4 civilizations share 3 religion slots (REL-200); with no religious victory, religion pays in science and culture. GP-470 is the only implementation because great-people.md owns every prophet claim (GP-460); religion.md REL-280 restates its trigger without implementing it. Unspent points convert at the next step 12.2 like any closed class's (GP-130), so the ability adds no conversion rule of its own.
- **Captured uniques.** Civ VI reverts a captured unique to the generic item and restores it for its own civilization; `builtAs` (CIV-140) is the smallest record that makes the restore deterministic. Converting captured generic items into the captor's unique (a flat-land Campus into a Seowon) would break the unique's own placement rule, so captors keep what they took.
- **Rome.** Civ VI's Trajan's Column and All Roads Lead to Rome. The road links the nearest Roman city within 8 steps rather than the capital (`policies-civs.md` 3.6), so the network grows with the empire; steps with a lowest-index tie-break keep it deterministic. The registry's "captured" is widened to every transfer to Rome. The gain from free Monuments is tempo (50 production a city) and early loyalty.
- **Personality.** Unciv's 1 to 10 leader values mapped by `m = 0.7 + 0.6(v − 1)/9` and spread apart (research 3.6). Changes: Victoria's science and Trajan's aggression 100 → 110 to match their focuses; Saladin's builder 100 → 105. Focuses give two leaders per victory type; Arabia moves from the research's science to culture because its first tree, Piety, is a culture tree (culture-policies.md table 3.2) and culture would otherwise have one leader, so Saladin's `focusPref` is 80 / 100 / 130. `focusPref` uses ai.md's `FOCUS_PREF` scale (70 to 140, with `FOCUS_JITTER` 15 on turn 1) so that one table drives both the AI and the setup card; each leader's preferred type leads its runner-up by at least 20, more than `FOCUS_JITTER` (15), so the turn-1 focus is always the preferred one and only ai.md's 20-turn review moves it. Warmonger hate and greed use `diplomacy.md` research 3.9's ranges. `religionWeight`: two high (Arabia, Greece), two medium (Aztecs, England), two low (Korea, Rome) (`religion.md` research 3.10). `cityTarget` 5 to 8 sits around the economy check's 6-city empire, higher for the expansion leaders (Trajan 8; Montezuma and Victoria 7). Personality words use the stored data, not the jittered values, so the screen and the Civilopedia agree.
- **Agendas.** Civ VI's agendas, except Victoria's continent-based Sun Never Sets, which the player cannot act on, replaced by a trade test. Each test uses a visible, changeable fact (`diplomacy.md` research 3.11, ±6).
- **Biases.** `mapgen.md` 4: at most one tier-1 or tier-2 bias per civilization or assignment may fail; map.md bans desert, tundra and snow. Civ VI gives England coast and Rome nothing.
- **Colours.** Okabe-Ito hues (`engine-art.md` 3.5) with Civ VI associations (Greek blue, English red, Arabian green, Roman purple and gold). Arabia's green is darkened from `#009E73` and Rome uses a non-Okabe-Ito purple to reach 3:1 contrast and stand off the teal grass `#35dda4` (`plan/research/_work/spec/civilizations/check.py`).
- **Names.** Civ VI lists where they exist, capital first, 16 historical cities each; Silla's capital Gyeongju leads Korea's.
- **Ability and agenda texts.** Ruling E9 asks this document for the 12 strings verbatim. Each restates table 3.3's clauses or table 3.9's tests with section 4's numbers, in the third person so one string serves a human's and an AI's civilization alike; the 40-word cap keeps the setup card and the first-contact message within a few lines at 1280x720.
- **Leader messages.** Civ VI gives every leader lines for first meeting, war, denunciation and broken promises, and research (`ai.md` research 2, "all crazy, and in the exact same way") asks that leaders feel distinct. Table 3.15 has one original line per leader for each of UI-680's five events, written in the leader's historical voice (table 3.11 facts: tribute and eagle warriors, Cheomseongdae, the Athenian assembly, the Royal Navy, the faithful, roads and legions), not quoted from Civ VI. Lines are fixed rather than attitude-dependent so the 30 strings are the whole set. The 25-word cap keeps the modal within a few lines at 1280x720 with ui-ux.md's 35% pseudo-locale expansion (UI-050, ruling D8).

## 12. Tuning notes

- **Watch:** win share per civilization in AI-only games (12 to 22%, `policies-civs.md` 3.7); median win turn per civilization and victory type (ruling A17: T160 to T185); Greece's 20th policy (flag before T150); Korea's tree completion (flag before T150); Aztec captures before T100 and captive Builders per game; Rome's cities and ability roads at T100; England's routes at T150 (flag above 7); Arabia's founding turn and foreign following cities at T150; each agenda's non-neutral share (30 to 70% of AI turns; Delian League counts only turns on which Greece is suzerain of at least one city-state, since it is neutral otherwise); the share of AI games whose focus at T100 is still the leader's preferred one.
- **Move first:** `GREECE_CULTURE_PCT_PER_SUZERAIN` (to 3) if Greece wins over 22%; `SEOWON_BASE_ADJ` (to 3) for Korea; `AZTEC_LUX_STRENGTH_MAX`, `EAGLE_BUILDER_CHARGES`; `ARABIA_CULTURE_PER_CITY` (to 0); `DOCKYARD_EXTRA_CAPACITY` (to 0); `ROME_ROAD_RANGE`. Adjust leader data (table 3.2: `aiPersonality`, `focusPref`, `cityTarget`, `religionWeight`) before abilities when a civilization underperforms only as an AI; table 3.2 is the only copy, so ai.md follows automatically.
- **Do not move** unique unit costs or strengths without a planner decision (ruling A1, ruling C).
