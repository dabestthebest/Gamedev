# Loyalty, free cities and occupation (LOY)

City loyalty: citizen pressure between nearby cities, the other loyalty sources, the per-turn change and its caps, levels and their yield and growth effects, one-time loyalty grants, revolts, the Free Cities civilization and Free Cities joining a civilization, starting loyalty after a change of owner, occupation, and the selectors behind the loyalty lens, the settler forecast and the capture dialog. The keep, raze and liberate choice is in `cities.md` 2.13 (CITY-820 to CITY-890); capture mechanics are in `units-combat.md` 2.11. Content IDs come from `content-registry.md` (REG).

## 1. Purpose and player experience

Loyalty is the soft border of an empire. Cities far from home and close to a large rival slowly lose loyalty and can break away; captured cities need a garrison until peace makes them yours. It should read as a visible tide on the map that the player answers with things they already do (garrison a unit, fix amenities, build a Monument, make peace, take the next city, retire a Great General), never as a hidden roll.

Feedback answered (`research/civ6-extras.md` "Player feedback" unless noted):

| Complaint | Answer |
|---|---|
| "Conquest NEEDS a check" (pokiehl, CFC 676480); forward settling "directly on your border" (`mapgen.md`) | Foreign pressure (LOY-100 to LOY-140) and occupation (LOY-220) |
| "I did all this work to take a city and you punish me?" (CivAddict2013); a conquered city "kept flipping" (Sherlock, CFC 642721) | Captured cities start at 60, not 50; a garrison cancels occupation; pressure capped at ±10 (Civ VI ±20) and the whole change at ±20, so a captured city needs at least 3 turns to revolt; peace ends occupation (LOY-710) |
| Rebels with the "MOST ADVANCED UNITS" | A Free City gets one defender at the world's majority tech level (LOY-520) |
| "Let it flip 3 turns later, capture it back" (UWHabs) | The civilization a city revolted from gets 60, not 100, when it takes the city back within 20 turns (LOY-040); "Free City joined" era score once per city (eras-ages.md row 24) |
| Loyalty "messes up with AI much more than a human" (LastSword) | Capitals and original capitals never revolt (LOY-340), so loyalty never eliminates a civilization or moves a Palace; the AI reads the player's forecasts (section 8) |
| Opaque numbers, "DO explain every number" (`player-feedback.md` 3.1) | Whole-number changes; every term a Breakdown line; each source city listed; "revolts in N turns"; lens and settler forecast |
| "Happiness and military presence should be a lot more important" (kaspergm) | With pressure capped at ±10, amenities (±6) and a garrison (+3, +5 more while occupied) can tip a city |
| Golden ages "turning the Loyalty system off" (PCGamesN) | The age multiplier scales only citizen pressure, which is capped |
| Micromanagement and slog (ruling B12) | No governors, projects or sliders; AI civilizations accept Free Cities automatically; the human answers one dialog |

## 2. Rules

Loyalty values and changes are whole numbers stored as tenths (ARCH-210), so every stored value and change is a multiple of 10. Contributions and the pressure sums `D` and `F` are tenths; net pressure `P` is whole loyalty (LOY-140). "Distance" is hex distance between City Center tiles. A "living major" has `kind = 'major'` and `alive`.

### 2.1 Records and starting values

- **LOY-010** The `loyalty` slice (architecture.md 3.6 `LoyaltySlice`) holds one record `{value, lastDelta}` for every city owned by a living major or by the Free Cities civilization, and none for a city-state's city. `value` is 0 to `LOYALTY_MAX`; `lastDelta` is the change the last loyalty step applied (LOY-410), 0 for a new record.
- **LOY-020** On `CityFounded`, `value = LOYALTY_START_FOUNDED`.
- **LOY-030** On every `CityTransferred` (reaction, including transfers this system causes) the record is set from table 3.1 by `how`, the new owner's kind and, for `ceded`, whether the new owner is the city's `founder`, with `lastDelta = 0`. A transfer to a city-state deletes the record. A transfer out of the Free Cities civilization deletes `joinOffers[city]` and `barred[city]`. `revolted[city]` is kept.
- **LOY-040** If a transfer has `how = 'returned'`, or `how = 'ceded'` to the city's founder, and `revolted[city]` exists with `revolted[city].from` equal to the new owner and `turn - revolted[city].turn < LOYALTY_REVOLT_MEMORY_TURNS`, the value is `LOYALTY_START_CAPTURED` instead. A city that revolted from another civilization is not affected.
- **LOY-050** On `CityRemoved` the city's entries in `cities`, `joinOffers`, `barred` and `revolted` are deleted.

### 2.2 Citizen pressure

- **LOY-100** The **pressure sources** of city C are the cities of living majors within `LOYALTY_PRESSURE_RANGE` of C, C itself included at distance 0. City-state and Free City cities are never sources.
- **LOY-110** **Contribution** of source X to C, in tenths: `contrib(X, C) = floor(X.population x (LOYALTY_PRESSURE_FALLOFF_BASE - d) x pct(X.owner) / 10)`, `d = distance(X, C)`.
- **LOY-120** `pct(civ) = max(0, 100 + sum of the loyalty.pressurePct effects with scope civ for civ)`. The only version-1 source is the `eras` effect provider (ERA-420): one effect per major, scope `civ`, source kind `age`, id = the age, `pct = ageLoyaltyPct(state, civ) - 100` (−50 Dark, +50 Golden and Heroic, no effect in Normal; ERA-400). This system never calls `ageLoyaltyPct` for its formula, so the age counts once. Religion's pressure percentages (Scripture, Theocracy) use religion.md's own kind `religionPressure.pct` (REL-580) and are never read here.
- **LOY-130** For C owned by major O: own pressure `D` = sum of contributions of O's sources; foreign pressure `F` = sum over the sources of every other living major M that has no alliance with O (`state.diplomacy.pairs` for O and M: `alliance` is null).
- **LOY-140** **Net pressure** `P = clamp(truncDiv(LOYALTY_PRESSURE_SCALE x (D - F), min(D, F) + LOYALTY_PRESSURE_OFFSET), -LOYALTY_PRESSURE_CAP, LOYALTY_PRESSURE_CAP)`, `truncDiv` rounding toward zero; this is Civ VI's `10 x (D - F) / (min(D, F) + 0.5)`. **P is in whole loyalty per turn.** D and F are in tenths (so `LOYALTY_PRESSURE_OFFSET` 5 is 0.5); `LOYALTY_PRESSURE_CAP` is whole loyalty. LOY-300, LOY-550 and LOY-810 add `10 x P` tenths.

### 2.3 Other loyalty sources

- **LOY-200** **Amenities:** table 3.3's term for C's amenity level (cities.md CITY-460, table 3.6), computed as LOY-400 states.
- **LOY-210** **Garrison:** `+LOYALTY_GARRISON` while a land unit of C's owner whose class is none of `uclass.civilian`, `uclass.religious`, `uclass.great_person`, `uclass.naval_melee`, `uclass.naval_ranged` stands on C's City Center. Condition kind `city.garrisoned` uses this test.
- **LOY-220** **Occupation:** C is **occupied** while `acquired.how = 'captured'`, `acquired.from` is a living major, and C's owner is at war with it (`state.diplomacy.pairs` status `'war'`). An occupied city that is not garrisoned and has no `loyalty.occupationImmune` effect gets `LOYALTY_OCCUPATION`. A city captured from a city-state is never occupied: the capture of its only city ends the city-state (CS-900).
- **LOY-230** **Religion:** if C's owner founded a religion (religion.md selector `foundedReligion(civ)`, REL-900), C gets `LOYALTY_RELIGION_OWN` when its majority religion (REL-540) is that one and `LOYALTY_RELIGION_OTHER` when its majority is another religion; no majority, or no founded religion, gives 0. This is the only religion term: religion.md provides no loyalty effect, and this term is not a `loyalty.flat` effect.
- **LOY-240** **Starvation:** `LOYALTY_STARVING` when C's food total `S` (CITY-340), computed as LOY-400 states, is negative.
- **LOY-250** **Effects:** each `loyalty.flat` effect applying to C adds its `amount` (sources: table 3.4).
- **LOY-260** **Loyalty grant:** on `EffectGranted` of grant kind `loyalty` (great-people.md GP-790, table 3.6), the loyalty system adds `10 x target` tenths to the `value` of the event's target city (`target.kind = 'city'`; GP-710), and `10 x other` tenths to the `value` of every other city of the same civilization whose City Center is within `GP_LOYALTY_RANGE` (great-people.md) of the target's City Center; `target` and `other` are whole loyalty. Each result is clamped to `LOYALTY_MAX`. `lastDelta` is unchanged, cities with a pending `captureChoice` are included, and cities without a record are skipped.

### 2.4 Change, levels and their effects

- **LOY-300** The **change** of a major's city, in tenths: `delta = clamp(10 x P + amenities + garrison + occupation + religion + starvation + effects, -LOYALTY_CHANGE_CAP, LOYALTY_CHANGE_CAP)`. Its `Breakdown`: `BD_LOY_PRESSURE` (always, value `10 x P`), then `BD_LOY_AMENITIES`, `BD_LOY_GARRISON`, `BD_LOY_OCCUPATION`, `BD_LOY_RELIGION`, `BD_LOY_STARVING` when not 0, then one part per `loyalty.flat` effect in ARCH-470 source order, then `BD_LOY_CAP` when the clamp applies. No percentage step.
- **LOY-310** **Level** from `value` (table 3.2): Loyal 76 to 100, Wavering 51 to 75, Disloyal 26 to 50, Defiant 0 to 25 (`LOYALTY_LEVEL_*_MIN`, compared in tenths). Only majors' cities have levels.
- **LOY-320** **Yield penalty:** the `loyalty` effect provider gives each major's city below Loyal a `yield.pct` effect with the level's percentage for each of production, gold, science, culture and faith (never food), source kind `loyalty`; cities.md sums it in CITY-540's percentage step.
- **LOY-330** **Growth:** the same provider gives each major's city below Loyal a `loyalty.growthPct` effect with the level's growth percentage; cities.md uses it as `L` in CITY-350 (100 when absent) and CITY-260.
- **LOY-340** **Protected cities:** a city that is any major's original capital (`Civ.originalCapital` of a living or eliminated civilization, whoever holds it) or holds `bld.palace` never revolts, and its value never falls below `LOYALTY_PROTECTED_FLOOR`. Protection is read when it is used (LOY-400 to LOY-420), so a city that receives the Palace (CITY-120, CITY-130) is protected from that moment. Level effects apply normally.
- **LOY-350** Free City cities have no level and get no LOY-320 or LOY-330 effect.

### 2.5 The loyalty step

- **LOY-400** Round step 13 `loyalty` (architecture.md Table 3.11) runs in two phases. **Phase 1**, ascending CityId, over every city with a record, changes nothing: it computes `delta` from the state at the start of step 13 (LOY-300 for a major's city, LOY-550 for a Free City). Step 13 lies outside ARCH-570's steps 3 to 12, so phase 1 never reads `RoundScratch`: it recomputes amenities (cities selector `amenities`) and the food total `S` (cities selector `cityYields`) on that state, after the growth and production steps. The `loyaltyOf` selector (LOY-800) does the same on the current state. A Free City with a pending offer and a city with a pending `captureChoice` get `delta = 0`.
- **LOY-410** **Phase 2**, ascending CityId, per city: `new = clamp(value + delta, floor, LOYALTY_MAX)` with `floor = LOYALTY_PROTECTED_FLOOR` for a protected city, else 0; `lastDelta = new - value`; `value = new`. Then a major's unprotected city with `value = 0` and `delta < 0` revolts (LOY-510), and a Free City with `value = 0` and `delta < 0` joins its target (LOY-600). A city that revolted or joined is not processed again in this step.
- **LOY-420** **Turns to revolt** of a major's city: `ceil(value / -delta)` if `delta < 0` and the city is not protected, else null. **Turns to join** of a Free City: the same with its `delta`.
- **LOY-430** After phase 2, each major's city whose turns to revolt (new `value`, `lastDelta`) are at most `LOYALTY_WARN_TURNS` emits `LoyaltyWarning {city, turnsToRevolt}`. Then LOY-530 runs for every Free City, ascending CityId.

### 2.6 Revolt and the Free Cities civilization

- **LOY-500** `createGame` creates exactly one civilization with `kind = 'freeCities'` (content `faction.free_city`) at the CivId after the city-states (ARCH-230). It stays alive all game and is never eliminated; it has no capital, era, era score, gold, faith, research, policies or diplomacy pairs; it never founds cities (CITY-010); it is at war with every other owner (UNIT-460); it acts in the AI phase (ARCH-500).
- **LOY-510** **Revolt**, in order: (1) `revolted[city] = {turn, from}` (`from` = former owner); (2) emit `CityRevolted {city, from}`; (3) engine `transferCity(city, freeCitiesCiv, 'revolted')`: `CityTransferred`, cities.md CITY-890 (no population loss, no capture choice), LOY-030 (`value = LOYALTY_START_FREE_CITY`); (4) `relocateIllegalUnits` (UNIT-200) moves every unit of the former owner that may no longer stand where it is (UNIT-180: the City Center and the city's Encampment); its units on other territory tiles stay; (5) one defender spawns (LOY-520).
- **LOY-520** **Defender:** `createUnit` on the City Center, owner the Free Cities civilization, `cause = 'spawned'`, full HP, no XP or promotions, order `fortify`. Type: the tech system's selector `bestUnitKnownByHalf(state, melee)` (technology.md TECH-910, the same call as world.md WORLD-240's melee choice), never recomputed here: candidates are the `uclass.melee` and `uclass.anti_cavalry` types whose unlocking tech is half-known (TECH-900) plus the `start` types, unique units excluded, strategic resources ignored (UNIT-640's Free City rule, UNIT-960); order: highest base CS, ties `uclass.melee` before `uclass.anti_cavalry`, then registry order. The minimum is `unit.warrior`.
- **LOY-530** **Replacement:** a Free City whose City Center holds no Free Cities military unit, with `d = turn - revolted[city].turn`, `d > 0` and `d mod FREE_CITY_RESPAWN_TURNS = 0`, spawns one defender (LOY-520).
- **LOY-540** **Free City cities** follow cities.md like other cities; there they are always Content, pay and buy nothing (CITY-790) and get no `chooseProduction` blocker, so production goes to overflow (CITY-620 step 2); they grow and claim tiles. They never build wonders (DIST-750), exert no pressure, and have no diplomacy or trade. Capture and liberation follow CITY-820 and CITY-840.
- **LOY-550** **Free City change**, in tenths: `D = contrib(city, city)` with `pct = 100`. The **target** T is the living major not in `barred[city]` with the largest `F_T` (sum of contributions of T's sources, with T's `pct`) and `F_T > 0`; ties: lowest CivId. `F = F_T`, or 0 without a target. `delta = clamp(FREE_CITY_BASE_CHANGE + 10 x P', -LOYALTY_CHANGE_CAP, LOYALTY_CHANGE_CAP)`, `P'` = LOY-140's formula on this D and F. Alliances and LOY-200 to LOY-250 do not apply.

### 2.7 Free Cities joining a civilization

- **LOY-600** A Free City meeting LOY-410's join condition joins its phase-1 target T: at once (LOY-610) if T is AI-controlled, by offer (LOY-620) if T is the human.
- **LOY-610** **Join**, in order: (1) Free Cities units on the City Center are removed (`UnitRemoved`, cause `disbanded`); (2) emit `FreeCityJoined {city, to}`; (3) `transferCity(city, T, 'joined')` with CITY-890 and LOY-030 (`LOYALTY_START_JOINED`).
- **LOY-620** **Offer:** `joinOffers[city] = T`; emit `FreeCityOffer {city, to}`; the value stays 0; the hard blocker `freeCityOffer` (Table 3.11b) holds for T until the offer is answered or deleted.
- **LOY-630** `AnswerFreeCity {city, accept}` is valid only when `joinOffers[city]` is the acting civilization, else `ERR_LOY_NO_OFFER`. Accept: delete the offer and run LOY-610. Reject: delete the offer, add the civilization to `barred[city]` (sorted, no duplicates), set `value = LOYALTY_START_FREE_CITY`, emit `FreeCityRejected {city, by}`. A barred civilization is never this Free City's target while it stays a Free City.
- **LOY-640** An offer is deleted without effect when its city leaves the Free Cities civilization (LOY-030).

### 2.8 Captured cities and occupation

- **LOY-700** A captured city gets table 3.1's value when it is transferred (LOY-030), before the captor's choice; while that choice is pending its loyalty does not change (LOY-400). Kept, it is occupied under LOY-220; razed, its record goes (LOY-050); liberated: table 3.1 (100 for a major; record deleted for a city-state).
- **LOY-710** Occupation is derived, never stored: it ends when LOY-220 stops holding (peace, elimination of `acquired.from`, another transfer) and resumes if war with `acquired.from` resumes while `acquired` is unchanged. A city captured from the Free Cities civilization is never occupied.

### 2.9 Selectors, forecasts and the lens

- **LOY-800** `rules/loyalty/selectors.ts` exports pure reads built from the phase-1 functions, so interface, AI and step agree: `loyaltyOf(city)` (value, level, change `Breakdown`, turns to revolt, `protected`, `occupied`); `pressureDetails(city)` (table 3.6); `freeCityStatus(city)` (value, change `Breakdown`, target, turns to join, barred); `foundingLoyalty(civ, tile)`; `captureLoyaltyPreview(city, captor)`; `loyaltyLens(viewer, withTiles)`. Values, changes and `Breakdown`s they return are in tenths, except the whole-number lens fields of table 3.5.
- **LOY-810** `foundingLoyalty(civ, tile)` treats `tile` as a population-1 city of `civ`, Content, ungarrisoned, without religion or buildings, with sources limited to cities whose tiles are in that civilization's `Civ.explored`. It returns `D`, `F`, `change = 10 x P + the amounts of civ's unconditional loyalty.flat effects with scope allCities` (tenths), and a band: `stable` (`change >= 0`), `declining` (`LOYALTY_BAND_UNSAFE < change < 0`), `unsafe` (`change <= LOYALTY_BAND_UNSAFE`). Because `cities` may not import `loyalty` (ARCH-100), callers of `foundingPreview` (CITY-060) read this selector too.
- **LOY-820** `captureLoyaltyPreview(city, captor)` returns `start` (table 3.1 with LOY-040), `changeGarrisoned`, `changeUngarrisoned` and `turnsToRevoltUngarrisoned` (`ceil(start / -changeUngarrisoned)` when `changeUngarrisoned < 0` and the city is not an original capital, else null; a transferred city never keeps a Palace except under CITY-130, which needs an original capital). **Before a capture** it uses LOY-300 for a hypothetical city with: CITY-820's post-capture population; `captor` as owner for LOY-100 to LOY-130 and LOY-230; occupation only if the transfer would be `captured` (the captor is not the city's founder), the captor is at war with `from` (the current owner), `from` is a major, and `from` keeps at least one other city after the capture; the `loyalty.occupationImmune` and `loyalty.flat` effects that would apply to the city after the transfer: the captor's effects with scope `allCities`, and `thisCity` effects of buildings that stay with the city (DIST-710); `city.acquired` evaluated with the would-be `how`; `city.garrisoned` true for `changeGarrisoned` and false for `changeUngarrisoned`; amenities and starvation 0. **With the captor's choice pending** `start` is the record's value and the changes use LOY-300 on the actual state, evaluating LOY-210 and `city.garrisoned` as true for `changeGarrisoned` and false for `changeUngarrisoned` (the occupation term follows). The capture dialog and ai.md's raze test (AI-690) read it.
- **LOY-830** `loyaltyLens(viewer, withTiles)` returns table 3.5: every city of a major or the Free Cities civilization whose tile is in the viewer's `Civ.explored`; for a major's city, its `LOYALTY_LENS_SOURCES` largest contributions from other explored source cities (ties: lower CityId), sources allied to the city's owner omitted as in `pressureDetails`, each with `foreign` true when the source's owner is not the city's owner; for a Free City, its target's `LOYALTY_LENS_SOURCES` largest contributions from explored source cities (none without a target), each with `foreign = true`; with `withTiles`, every explored land tile that `foundingPreview` reports valid for `viewer` and that lies within `LOYALTY_PRESSURE_RANGE` of an explored major's city, with its `foundingLoyalty` change and band.
- **LOY-840** A city's value, level and change are public (Civ VI): any civilization that has explored its tile may read them. Forecasts use explored cities only.

### 2.10 Effects, events and invariants

- **LOY-900** This document defines the effect and condition kinds of table 3.4, the provider of LOY-320 and LOY-330, and the application of the `loyalty` grant (LOY-260).
- **LOY-910** Event scopes (ARCH-390): `LoyaltyWarning` civs [owner]; `CityRevolted` tiles [city tile], civs [former owner]; `FreeCityOffer` civs [T]; `FreeCityJoined` tiles [city tile], civs [T]; `FreeCityRejected` civs [rejecting civ].
- **LOY-920** Invariants (ARCH-310): exactly one record per city of a living major or the Free Cities civilization, none otherwise; `value` and `lastDelta` multiples of 10; `0 <= value <= 1000` (`LOYALTY_MAX` in tenths); protected cities `value >= 10`; each `joinOffers` key is a Free City whose value is a human major not in its `barred`; `barred` lists sorted and duplicate-free; each `revolted` entry's `from` is a major.

## 3. Data tables

### 3.1 Starting loyalty (LOY-020, LOY-030)

| Event, `how` | New owner | Value | Occupied |
|---|---|---|---|
| `CityFounded` | major | `LOYALTY_START_FOUNDED` 100 | no |
| `captured` | major | `LOYALTY_START_CAPTURED` 60 | while at war with `from` (LOY-220) |
| `returned` (the founder takes it back by force, from a civilization or a Free City) | major | `LOYALTY_START_RETURNED` 100; 60 under LOY-040 | no |
| `liberated` | major | `LOYALTY_START_LIBERATED` 100 | no |
| `joined` | major | `LOYALTY_START_JOINED` 100 | no |
| `ceded` to the city's founder (diplomacy.md DIP-420 return, DIP-430) | major | `LOYALTY_START_RETURNED` 100; 60 under LOY-040 | no |
| `ceded` to any other civilization | major | `LOYALTY_START_CEDED` 60 | no |
| `revolted` | Free Cities | `LOYALTY_START_FREE_CITY` 50 | — |
| any (including `liberated`) | city-state | record deleted | — |

### 3.2 Levels (LOY-310 to LOY-330)

| Level | Value | Production, gold, science, culture, faith | Growth `L` | Banner colour |
|---|---|---|---|---|
| Loyal | 76 to 100 | 0 | 100 | none |
| Wavering | 51 to 75 | `LOYALTY_YIELD_PCT_WAVERING` −25% | `LOYALTY_GROWTH_PCT_WAVERING` 75 | yellow |
| Disloyal | 26 to 50 | `LOYALTY_YIELD_PCT_DISLOYAL` −50% | `LOYALTY_GROWTH_PCT_DISLOYAL` 25 | orange |
| Defiant | 0 to 25 | `LOYALTY_YIELD_PCT_DEFIANT` −100% | `LOYALTY_GROWTH_PCT_DEFIANT` 0 | red |

### 3.3 Amenity term (LOY-200)

| Amenity level | Ecstatic | Happy | Content | Displeased | Unhappy | Unrest |
|---|---|---|---|---|---|---|
| Loyalty per turn | `LOYALTY_AMENITY_ECSTATIC` +6 | `LOYALTY_AMENITY_HAPPY` +3 | 0 | `LOYALTY_AMENITY_DISPLEASED` −3 | `LOYALTY_AMENITY_UNHAPPY` −6 | `LOYALTY_AMENITY_UNREST` −6 |

### 3.4 Effect kinds, condition kinds and content sources

| Kind | Parameters | Meaning |
|---|---|---|
| `loyalty.flat` | `amount` (whole loyalty in JSON, tenths after conversion) | Adds to the change of cities in scope (LOY-250) |
| `loyalty.pressurePct` | `pct` | Adds to `pct(civ)` (LOY-120); scope `civ` |
| `loyalty.occupationImmune` | — | Occupation term 0 in cities in scope (LOY-220) |
| `loyalty.growthPct` | `pct` | Provider only: `L` for cities.md CITY-350; the lowest applies (LOY-330) |
| condition `city.garrisoned` | — | LOY-210's test holds |
| condition `city.acquired` | `in`: list of `CityAcquisition['how']` | `acquired.how` is in the list |
| grant `loyalty` (great-people.md table 3.6) | `target`, `other` (whole loyalty) | Applied by LOY-260 |

These two conditions are the only garrison and acquisition conditions in version 1; other documents (culture-policies.md) use them and define no equivalents. Religion is LOY-230, not an effect. Religion.md's pressure kind `religionPressure.pct` (REL-580) does not affect loyalty.

Sources owned elsewhere (their numbers belong to the owner; listed so owners use these kinds):

| Source | Effect | Owner |
|---|---|---|
| `bld.monument` (also the free Monuments of `civ.rome`) | `loyalty.flat` +1, `thisCity` | districts-buildings-wonders.md (set) |
| Ages (source kind `age`, id the age, from the `eras` provider) | `loyalty.pressurePct` −50 / none / +50 / +50 (Dark, Normal, Golden, Heroic), scope `civ` | eras-ages.md ERA-400, ERA-420 |
| `pol.liberty_representation` | `loyalty.flat` +2, `allCities` | culture-policies.md (`research/policies-civs.md` 3.4) |
| `pol.honor_military_caste` | `loyalty.flat` +2, `allCities`, with `city.garrisoned` | culture-policies.md (same) |
| `ptree.honor` (finisher, source kind `policyTree`) | `loyalty.occupationImmune`, `allCities`; `loyalty.flat` +3, `allCities`, with `city.acquired {in: ["captured"]}` | culture-policies.md (same) |
| `person.aethelflaed`, `person.jose_de_san_martin`, `person.sudirman` | one-time `grant` `loyalty {target: 50, other: 25}` (whole loyalty) | great-people.md GP-790 |

### 3.5 Lens data (LOY-830)

```ts
export interface LoyaltyLens { cities: LensCity[]; arrows: LensArrow[]; tiles: LensTile[] | null }  // cities by CityId
export interface LensCity {
  city: CityId; owner: CivId; freeCity: boolean;
  value: number; change: number;                                   // whole loyalty = tenths / 10; LOY-300 or LOY-550
  level: 'loyal' | 'wavering' | 'disloyal' | 'defiant' | null;     // null for Free Cities
  turnsToRevolt: number | null; turnsToJoin: number | null; target: CivId | null;  // LOY-420, LOY-550
  protected: boolean; occupied: boolean;
}
export interface LensArrow { from: CityId; to: CityId; owner: CivId; amount: T10; foreign: boolean }  // amount: contrib (LOY-110) in tenths; whole = amount / 10
export interface LensTile { tile: TileIndex; change: number; band: 'stable' | 'declining' | 'unsafe' }  // change: whole loyalty = foundingLoyalty change / 10
```

### 3.6 Pressure details, Breakdown labels, owned items

`pressureDetails(city)` returns `own` and `foreign` Breakdowns (D and F, tenths; one `BD_LOY_SOURCE` part per source with params `{city, population, factor: LOYALTY_PRESSURE_FALLOFF_BASE - d, pct}`; allied sources omitted), `rawP` and `p` (whole loyalty, before and after the clamp).

| Key | English text | Key | English text |
|---|---|---|---|
| `BD_LOY_PRESSURE` | Citizen pressure | `BD_LOY_SOURCE` | {city}: {population} × {factor} × {pct}% |
| `BD_LOY_AMENITIES` | Amenities: {level} | `BD_LOY_GARRISON` | Garrison |
| `BD_LOY_OCCUPATION` | Occupied (at war with {civ}) | `BD_LOY_RELIGION` | Follows {religion} |
| `BD_LOY_STARVING` | Starving | `BD_LOY_CAP` | Limit ±{cap} per turn |
| `BD_LOY_FREE_CITY_BASE` | Independence | `BD_LOY_YIELD` | Loyalty: {level} |

Owned: command `AnswerFreeCity`; events `LoyaltyWarning`, `CityRevolted`, `FreeCityOffer`, `FreeCityJoined`, `FreeCityRejected`; round step 13 `loyalty`; hard blocker `freeCityOffer`; state `LoyaltySlice` (with `revolted: Record<CityId, {turn: Turn; from: CivId}>`, LOY-510) and the Free Cities `Civ`; the `loyalty` grant's application (LOY-260); refusal `ERR_LOY_NO_OFFER` ("This Free City has not offered to join you").

## 4. Constants

Kinds follow ARCH-760: `amount` constants are whole loyalty in the JSON and tenths after conversion (x10), so `LOYALTY_BAND_UNSAFE` becomes −50 and is compared with a change in tenths; `int` constants are not converted (`LOYALTY_PRESSURE_OFFSET` is already in tenths; `LOYALTY_PRESSURE_CAP` is whole loyalty because P is whole, LOY-140); `pct` constants are percentages.

| Name | Value | Kind (ARCH-760) | Unit | Tuning range | Source |
|---|---|---|---|---|---|
| `LOYALTY_MAX`; `LOYALTY_START_FOUNDED` | 100; 100 | amount | loyalty | fixed | Civ VI |
| `LOYALTY_START_CAPTURED` | 60 | amount | loyalty | 50 to 75 | civ6-extras.md 1; ruling B2 |
| `LOYALTY_START_RETURNED` | 100 | amount | loyalty | 75 to 100 | civ6-extras.md 1 |
| `LOYALTY_START_LIBERATED`; `LOYALTY_START_JOINED` | 100; 100 | amount | loyalty | fixed | Civ VI R&F |
| `LOYALTY_START_CEDED` | 60 | amount | loyalty | 50 to 100 | design |
| `LOYALTY_START_FREE_CITY` | 50 | amount | loyalty | 30 to 70 | civ6-extras.md 1 |
| `LOYALTY_REVOLT_MEMORY_TURNS` | 20 | int | turns | 10 to 30 | civ6-extras.md 1 |
| `LOYALTY_PRESSURE_RANGE`; `LOYALTY_PRESSURE_FALLOFF_BASE` | 6; 7 | int | tiles; factor | fixed (ruling B2) | ruling B2 |
| `LOYALTY_PRESSURE_SCALE`; `LOYALTY_PRESSURE_OFFSET` | 10; 5 | int | factor; tenths | fixed | Civ VI |
| `LOYALTY_PRESSURE_CAP` | 10 | int | whole loyalty/turn | 8 to 15 | civ6-extras.md 1 |
| `LOYALTY_AMENITY_ECSTATIC`; `_HAPPY` | 6; 3 | amount | loyalty/turn | 4 to 8; 2 to 4 | Civ VI |
| `LOYALTY_AMENITY_DISPLEASED`; `_UNHAPPY`; `_UNREST` | −3; −6; −6 | amount | loyalty/turn | −4 to −2; −8 to −4; −9 to −4 | Civ VI; civ6-extras.md 1 |
| `LOYALTY_GARRISON` | 3 | amount | loyalty/turn | 2 to 5 | civ6-extras.md 1 |
| `LOYALTY_OCCUPATION` | −5 | amount | loyalty/turn | −8 to −3 | Civ VI R&F |
| `LOYALTY_RELIGION_OWN`; `_OTHER` | 3; −3 | amount | loyalty/turn | 2 to 4; −4 to −2 | Civ VI R&F |
| `LOYALTY_STARVING` | −4 | amount | loyalty/turn | −6 to −2 | Civ VI |
| `LOYALTY_CHANGE_CAP` | 20 | amount | loyalty/turn | 15 to 25 | design |
| `LOYALTY_PROTECTED_FLOOR` | 1 | amount | loyalty | fixed | civ6-extras.md 1 |
| `LOYALTY_LEVEL_LOYAL_MIN`; `_WAVERING_MIN`; `_DISLOYAL_MIN` | 76; 51; 26 | amount | loyalty | fixed | Civ VI |
| `LOYALTY_YIELD_PCT_WAVERING`; `_DISLOYAL`; `_DEFIANT` | −25; −50; −100 | pct | % | fixed | Civ VI |
| `LOYALTY_GROWTH_PCT_WAVERING`; `_DISLOYAL`; `_DEFIANT` | 75; 25; 0 | pct | % | fixed | Civ VI |
| `LOYALTY_WARN_TURNS` | 3 | int | turns | 2 to 5 | `_check-completeness.md` G8 |
| `LOYALTY_BANNER_TURNS` | (withdrawn: see ui-ux.md `BANNER_REVOLT_SHOW_TURNS`) | — | — | — | — |
| `FREE_CITY_BASE_CHANGE` | 5 | amount | loyalty/turn | 3 to 8 | civ6-extras.md 1 |
| `FREE_CITY_RESPAWN_TURNS` | 10 | int | turns | 8 to 20 | design |
| `LOYALTY_BAND_UNSAFE` | −5 | amount | loyalty/turn | −8 to −3 | civ6-extras.md 1 (AI threshold) |
| `LOYALTY_LENS_SOURCES` | 3 | int | arrows | 2 to 5 | design |

Read from other documents: `GP_LOYALTY_RANGE` (great-people.md, LOY-260), amenity levels (cities.md table 3.6), `BANNER_REVOLT_SHOW_TURNS` (ui-ux.md, the banner's "Revolts in N" threshold, section 7). The age percentages `AGE_LOYALTY_PCT_*` stay in eras-ages.md and reach this system only as `loyalty.pressurePct` effects (LOY-120).

## 5. Edge cases

| Situation | Outcome |
|---|---|
| Value 3, change −7 | Value 0 and revolt in the same step (LOY-410) |
| Protected city pushed down | Stays at 1, Defiant, never revolts; turns to revolt null ("Cannot revolt") |
| The Palace moves away from a city (CITY-120, CITY-130) | It loses protection at once unless it is an original capital; value unchanged |
| The Palace moves to a city at low loyalty (CITY-120) | Protected from that moment; the next step floors it at 1 (scenario 18) |
| A civilization's last city | Holds the Palace (CITY-100), so it is protected: loyalty never eliminates a civilization |
| Defiant city with other percentage bonuses | Percentages sum (CITY-540): Defiant and Ecstatic give −80%, not 0; each yield is clamped at 0 |
| A ship in the City Center | Not a garrison |
| Garrison leaves after the owner's turn | Step 13 reads unit positions as they are then |
| A city grows or starves in step 5 | Step 13 reads the new population, amenities and food total (LOY-400) |
| City captured from a city-state | The city-state is no longer alive (CS-900): never occupied (LOY-220) |
| Capture of a major's last city | The major is eliminated: never occupied; the capture preview shows no occupation (LOY-820) |
| Captured city, peace, then war again with the same civilization | Occupation resumes (LOY-710) |
| Free City retaken by its founder 12 turns after revolting from that founder | `returned`, value 60, not occupied (LOY-040) |
| City that revolted from B (which had captured it from founder A), retaken by A within 20 turns | `returned`, value 100: it did not revolt from A (LOY-040) |
| City ceded back to its founder in a peace deal | 100, like a return by force; 60 if it revolted from that founder within 20 turns (LOY-040) |
| Great General loyalty grant in a city at 90 | Value 100 (clamped); cities with a pending capture choice in range also gain (LOY-260) |
| Two Free Cities offer to join the human on one turn | Two offers and two blocker entries |
| The human captures a Free City with a pending offer | Offer deleted (LOY-640); capture follows CITY-820 |
| Every civilization in range barred | No target, change +15; the Free City stays at 100 |
| City razed with offer, barred list or revolt record | All deleted (LOY-050) |
| A save with a value that is not a multiple of 10 | Invariant error; migrations round down |

## 6. Interactions

- **cities.md (CITY):** CITY-540 and CITY-350/CITY-260 read LOY-320 and LOY-330; transfers follow CITY-810 to CITY-890 and table 3.14; supplies amenity levels (selector `amenities`, CITY-460), food total `S` (selector `cityYields`, CITY-340), captured-first war weariness (CITY-500), `foundingPreview` (CITY-060, combined with LOY-810 by its callers) and the capture dialog (reads LOY-820). CITY-120's "capture or revolt" never occurs by revolt (LOY-340).
- **units-combat.md (UNIT):** UNIT-180, UNIT-200 (expulsion), UNIT-460, UNIT-640 (Free City unit pool), UNIT-740, UNIT-750, UNIT-960.
- **eras-ages.md (ERA):** the ERA-420 `eras` provider supplies the age as `loyalty.pressurePct` (pct = ERA-400's `ageLoyaltyPct - 100`); this system never calls `ageLoyaltyPct` itself; moments row 24 (`moment.free_city_joined`) and row 25.
- **religion.md (REL):** reads the founded religion and the city majority (REL-540) through religion's selectors `foundedReligion(civ)` and `majority(city)` (REL-900; religion, order 140, is earlier than loyalty) for LOY-230; religion.md provides no loyalty effect. Religion's `religionPressure.pct` (REL-580) is not read here.
- **great-people.md (GP):** GP-790's `loyalty` grant (table 3.6) is applied by LOY-260 with `GP_LOYALTY_RANGE`.
- **technology.md (TECH):** the Free City defender type is the tech system's `bestUnitKnownByHalf(state, melee)` (TECH-910, built on `isHalfKnown`, TECH-900), the selector world.md WORLD-240 and units-combat.md UNIT-640 also read (LOY-520).
- **diplomacy.md (DIP):** pair `status` (LOY-220), `alliance` (LOY-130), cessions as `ceded` (DIP-420, DIP-430; table 3.1 by whether the receiver is the founder).
- **culture-policies.md, civilizations.md, districts-buildings-wonders.md:** content of table 3.4; culture-policies.md uses `city.garrisoned` and `city.acquired` from table 3.4.
- **city-states.md (CS):** city-state cities have no loyalty and exert none; capturing a city-state's city ends it (CS-900), so it is never occupied.
- **victory-flow.md (VIC):** the Free Cities civilization is never eliminated; original capitals never revolt, so domination (ruling A14) is untouched.
- **world.md (WORLD):** amenity Unrest rebels (CITY-480) are separate from revolts. **trade.md:** routes of a revolting or joining city. **districts-buildings-wonders.md:** DIST-650 pillage loot from a Free City is unchanged (Derivation, anti-exploit).
- **ai.md (AI):** reads the selectors of LOY-800 and `LOYALTY_PRESSURE_RANGE` (AI-210), `captureLoyaltyPreview` (AI-690), `LoyaltyWarning` (AI-700), the `loyalty` grant (AI-790).
- **architecture.md (ARCH):** system order 170, step 13, `AnswerFreeCity`, the five events, blocker `freeCityOffer`, `LoyaltySlice` (`revolted` holds `{turn, from}`); adds `loyalty.pressurePct`, `loyalty.occupationImmune`, `loyalty.growthPct`, `city.garrisoned`, `city.acquired` (add-only, ARCH-470; in 3.8's initial families list `loyalty.pressurePct` takes the place of `pressure.pct`, which no design document uses: religion.md adds `religionPressure.pct` for religious pressure); uses `loyalty.flat`, `yield.pct` and the `grant` kind `loyalty`.

## 7. Player-facing information

- **City banner:** the loyalty icon `stat/loyalty` (`crowned-heart`, art-audio.md 3.6.11) and level-coloured bar when value is below 100 or change negative: "64 (−7)"; "Revolts in 6" when turns to revolt are at most ui-ux.md's `BANNER_REVOLT_SHOW_TURNS`, pulsing at `LOYALTY_WARN_TURNS` or fewer (ui-ux.md UI-360 reads both); "Cannot revolt" badge `ui/cannot_revolt` (`locked-heart`) on protected cities; occupied badge `ui/occupied` (`manacles`) while occupied (art-audio.md 3.6.12 and ART-445). Free Cities: emblem `faction.free_city` (art-audio.md 3.6.10) and "Independence 32 (−5): joins {civ} in 7".
- **City screen loyalty panel:** value, level and its effects in words; the change `Breakdown`; `pressureDetails` as own and foreign lists with "10 × (own − foreign) ÷ (smaller + 0.5), limited to ±{LOYALTY_PRESSURE_CAP}"; turns to revolt; hints from missing terms ("Garrison a land unit: +3, +5 more while occupied", "Reach Happy: +3", "Build a Monument: +1", "Make peace with {civ}: occupation ends", and, while the owner holds an unactivated great person with a `loyalty` grant, "Retire a Great General here: +50").
- **Yield and growth tooltips:** `BD_LOY_YIELD`; `BD_GROWTH_LOYALTY` (cities.md section 7).
- **Loyalty lens** (hotkey in ui-ux.md): cities tinted by level with the change number; owner-coloured arrows from `LensArrow`, width by amount (ui-ux.md buckets); with a Settler selected, tiles tinted green, yellow or red by band with the change.
- **Settler tooltip:** "Loyalty here: −9 per turn (own 7, foreign 14)" (D 70 and F 140 tenths: `truncDiv(10 × −70, 75)` = −9).
- **Capture dialog:** Keep: "Loyalty starts at 60; −7 per turn with a garrison, −15 without (revolts in 4 turns)" (LOY-820, scenario 21); Liberate: "Loyalty 100 for {civ}".
- **Free City offer dialog** (blocker): population, districts, buildings and wonders, the change the city would have under the human (LOY-300), Accept and Reject ("this city will never join you").
- **Notifications** (ui-ux.md classes): `LoyaltyWarning` alert; `CityRevolted` alert to the former owner, log for others who saw it; `FreeCityOffer` blocker; `FreeCityJoined` info to the new owner; `FreeCityRejected` log. Advisor warning "loyalty Wavering" when a human city's level is lower than the level of `value - lastDelta`.
- **Civilopedia:** "Loyalty" article generated from tables 3.2 and 3.3 and the formula.

## 8. AI hooks

Decision logic is ai.md's; these are its inputs. Selector values are in tenths (LOY-800).

- **Settling:** `foundingLoyalty`; avoid `unsafe` sites unless a planned war targets a city within `LOYALTY_PRESSURE_RANGE` of the site within 10 turns (ai.md AI-210).
- **War targets:** prefer cities with `captureLoyaltyPreview(...).changeGarrisoned >= 0`; value the neighbouring cities that supply a target's foreign pressure.
- **Capture choice:** ai.md AI-690 (cities.md's G2 order; raze when `changeGarrisoned` is at most `RAZE_LOYALTY_CHANGE`, −5 loyalty, which is −50 in the tenths this selector returns).
- **Garrisons:** a land military unit in every occupied city and every city with a negative change. `LoyaltyWarning` cities trigger ai.md AI-700's responses (Monument purchase, amenity fixes, garrison, Great General loyalty grant); order is ai.md's.
- **Great Generals:** a `loyalty` grant's effect is LOY-260 (+50 here, +25 within `GP_LOYALTY_RANGE`); ai.md AI-790 decides when to retire.
- **Peace:** peace valuation counts the −5 it removes from each occupied city.
- **Free City offers:** AI targets join automatically (LOY-600).
- **Free Cities civilization:** units never move and never melee; the city strikes (UNIT-670) the visible enemy unit in range with the lowest HP (ties: lowest UnitId); then `EndTurn`.

## 9. Test scenarios

Unless stated: Normal ages, Content cities, no Monuments, garrisons, founded religions, policies, great people or alliances. Maps are one row, so distance is the column difference. Contributions, D and F are in tenths; P, values and changes are whole loyalty (stored x10).

1. **Forward settle (LOY-110 to LOY-140, LOY-300).**
   ```
   col:  2    6    11
         B1   X    B2      B1 pop 6; X = A's new city, pop 1; B2 pop 8; no other A city within 6
   ```
   Then D = 70, F = 180 + 160 = 340, raw P = trunc(10 × −270 / 75) = −36, P = −10, change −10 (stored −100), turns to revolt 10; after 3 steps value 70 (Wavering). With an A Warrior in X: change −7, turns to revolt 15.
2. **Ages (LOY-120).**
   ```
   col:  2       6    10
         A-cap   Y    B1      A capital pop 8; Y (A) pop 4; B1 pop 10
   ```
   F = 300. Normal (no `loyalty.pressurePct` effect): D = 520, P = +7. Dark (pct −50): D = 260, P = trunc(10 × −40 / 265) = −1. Golden (pct +50): D = 780, raw P = +15, P = +10.
3. **Captured city (LOY-220, LOY-700).** A kept Z, captured from B (at war; B keeps other cities), pop 6 after capture; B cities at distances 4 (pop 12), 4 (pop 9), 5 (pop 13); no A city within 6. D = 420, F = 890, raw P = trunc(10 × −470 / 425) = −11, P = −10. Ungarrisoned: change −15; values 45, 30, 15, 0: revolt at the 4th step. Garrisoned: −7, turns to revolt 9. A Golden: D = 630, P = −4, garrisoned change −1.
4. **Change cap (LOY-300).** A founded religion R. An A city at 60 with P −10, Unhappy, occupied without garrison, majority S, and food total −1.0: raw sum −10 − 6 − 5 − 3 − 4 = −28, change −20 (`BD_LOY_CAP` +8), values 40, 20, 0: revolt at the 3rd step.
5. **Revolt (LOY-510 to LOY-530).** A's city W (no Palace, not an original capital) at 5 with change −7, an A Warrior on it; living majors A, B, C; `tech.bronze_working` known by A and B, `tech.iron_working` by B only. Step on turn 80: the events include, in this order, `CityRevolted {W, from: A}`, `CityTransferred {how: 'revolted'}`, `UnitMoved` (Warrior, `expelled`), `UnitCreated` (`unit.spearman`, `spawned`); value 50, `revolted[W] = {turn: 80, from: A}`, population unchanged. With the Spearman dead, a new one spawns on turn 90, none on turn 85. If no tech is known by at least two of the three, the defender is `unit.warrior`. With 4 living majors, exactly 2 knowing `tech.castles` and the other 2 `tech.apprenticeship` (none knowing a Renaissance tech), the defender is `unit.man_at_arms`: it ties `unit.pikeman` at CS 45 and `uclass.melee` wins the tie although the registry lists the Pikeman first (the same result as world.md scenario 6 and technology.md scenario 23).
6. **Offer to the human (LOY-550, LOY-620, LOY-630).** Free City V pop 4 at 3, with a Free Cities `unit.spearman` on its City Center; human A cities at distances 4 (pop 12) and 5 (pop 10); AI B (Golden) city at 5 (pop 6). F_A = 560, F_B = 180, target A, P' = trunc(10 × −280 / 285) = −9, change 5 − 9 = −4. After the step: value 0, `joinOffers[V] = A`, `FreeCityOffer`, A's `EndTurn` refused. Accept: V is A's (`joined`), value 100, the Spearman removed, A earns `moment.free_city_joined`. Reject instead: `barred[V] = [A]`, value 50; next step target B, P' = trunc(10 × 100 / 185) = +5, change +10, value 60.
7. **AI join (LOY-600).** Scenario 6 with A AI-controlled: V transfers to A in the step; no offer, no blocker.
8. **Protected city (LOY-340).** A holds B's original capital, occupied, ungarrisoned, value 10, change −15: after the step value 1, no revolt, Defiant, turns to revolt null; its Library adds 0 science.
9. **Occupation ends (LOY-710).** A's captured city occupied by war with B: after `PeaceMade {A, B}` the next step has no `BD_LOY_OCCUPATION`; a city A captured from the Free Cities civilization never has it.
10. **Recapture (LOY-040).** A's city revolted from A on turn 50 (`revolted = {turn: 50, from: A}`); retaken by A on turn 62 (`returned`): value 60; on turn 70 instead: 100. If B had captured it from founder A and it revolted from B on turn 50 (`from: B`), A retaking it on turn 62 gets 100. A city ceded back to A by B's peace deal on turn 62 after revolting from A on turn 50: 60; with no revolt record: 100.
11. **Alliance (LOY-130).** Scenario 1 with A and B allied: F = 0, P = +10, change +10.
12. **Penalties (LOY-320, LOY-330).** An A city at 70, Content, production 20.0 before percentages, food surplus 4.0 below housing: production 15.0 (`BD_LOY_YIELD` −5.0), growth gain 3.0. At 40: 10.0 and 1.0.
13. **Religion and forecast (LOY-230, LOY-810).** A founded R: majority R +3, majority S −3, no majority 0; a B city (no founded religion) with majority R: 0. Before X exists in scenario 1, `foundingLoyalty(A, col 6)` returns change −10 (−100 tenths), `unsafe`; with B2's tile unexplored, F = 180, change still −10.
14. **No offer (LOY-630).** `AnswerFreeCity {V, accept: true}` by A without an offer is refused with `ERR_LOY_NO_OFFER`; state unchanged.
15. **Warning (LOY-430).** An A city at 30 with change −10: after the step value 20 and `LoyaltyWarning {city, turnsToRevolt: 2}`. At 50 instead: value 40, no warning (4 turns).
16. **Settler bands (LOY-810).** No A city within 6; a B city of pop 5 at distance 5 from the tile: `foundingLoyalty` gives D 70, F 100, P = trunc(10 × −30 / 75) = −4, change −4, `declining`. With A holding `pol.liberty_representation`: change −2, `declining`. With the B city at pop 6: F 120, P = trunc(10 × −50 / 75) = −6, change −6, `unsafe`.
17. **Honor finisher (LOY-250, LOY-220).** Scenario 3, ungarrisoned, with A holding the `ptree.honor` finisher: no occupation term (`loyalty.occupationImmune`), +3 for `city.acquired` captured: change −10 + 3 = −7, turns to revolt 9; garrisoned: −4.
18. **Palace moves (LOY-340).** A's capital is captured; the Palace moves to Q (CITY-120), at 10 with change −15: after the step Q is at 1, no revolt. A's city R (no Palace, not an original capital) at 10 with change −15 revolts in the same step.
19. **Offer deleted by capture (LOY-640).** `joinOffers[V] = A` (scenario 6; A did not found V); A captures V before ending its turn: `joinOffers[V]` and `barred[V]` are gone, the `freeCityOffer` blocker no longer holds, V starts at 60 (`captured`) and is never occupied.
20. **Loyalty grant (LOY-260).** `person.aethelflaed` retires in A's city P1 at 30 (change −10): P1 goes to 80 (turns to revolt 8, `lastDelta` unchanged); A's city P2, 4 tiles away at 50, goes to 75; A's city P3, 7 tiles away, is unchanged; A's city P4, 3 tiles away at 90, goes to 100.
21. **Capture preview (LOY-820).** Scenario 3's city Z before capture, still B's with population 8 (6 after capture), A at war with B: `captureLoyaltyPreview(Z, A)` gives start 60, `changeGarrisoned` −7, `changeUngarrisoned` −15, `turnsToRevoltUngarrisoned` 4. With A holding the `ptree.honor` finisher: −4, −7 and 9. With A holding `pol.liberty_representation` instead: −5, −13 and 5.

## 10. Out of scope

Governors (Victor, Amani), Government Plaza, Limitanei, Martial Law and other policy cards (decisions.md cuts); Colosseum and Statue of Liberty loyalty; Persia and Zulu abilities; Gathering Storm's grievance-scaled occupation; Dramatic Ages and age-caused revolts; Civ VI's extra pressure from capital citizens; per-turn loyalty from great people (Civ VI Aethelflaed, San Martin and Sudirman give one-time grants instead; Togo has no loyalty effect; great-people.md); city-state loyalty; pressure from Free Cities; Free Cities training units continuously, trading or negotiating; spy "foment unrest"; citizen nationality after capture; a plunder ban on recently revolted cities (Derivation). The keep, raze and liberate choice (cities.md 2.13) and capture (units-combat.md 2.11) are specified elsewhere.

## 11. Derivation

- **Scale, levels, revolt, start values:** Civ VI R&F (0 to 100; bands 76/51/26 with −25/−50/−100% yields and growth 75/25/0; revolt at 0 with a negative change; joined and liberated 100), verified in `research/civ6-extras.md` 1. Captured 60 rather than 50 answers the top complaint (civ6-extras.md; ruling B2). Food is exempt because growth has its own `L`, the structure cities.md uses for amenities. Whole-number changes let the banner say "−7" exactly.
- **Pressure:** Civ VI's ratio formula with range 6 and falloff `7 − d` (ruling B2). The ratio ignores the falloff's absolute size (and the tenths scale of D and F), so P comes out in whole loyalty and the range decides which cities interact: starts are 11 to 12 apart (map.md), so capitals never press each other, while cities 4 to 6 apart do. Cap ±10, half of Civ VI's, so amenities and garrisons matter. Ages 50/100/150% are ERA-400, delivered by the eras provider as −50/+50 `loyalty.pressurePct` so they are counted once and labelled. The kind is not religion's `religionPressure.pct` (REL-580), whose Scripture and Theocracy sources must not touch loyalty. The alliance exemption is `research/diplomacy.md` 3.6's level-1 alliance effect.
- **Modifiers:** amenities, occupation −5 negated by a garrison, religion ±3, starvation −4 and Monument +1 are Civ VI values (civ6-extras.md 1; `research/religion.md` 3.9). The religion penalty needs a foreign majority (Civ VI wiki: "follows a religion other than"), so new and unconverted cities are not punished; it is defined once, here (LOY-230), not as a religion effect. The +3 garrison replaces governors (+8) and garrison policies (+2 to +4).
- **Great Generals:** civ6-extras.md 4's per-turn loyalty generals (Aethelflaed +2, San Martin +4, Sudirman +6) become great-people.md's one-time 50/25 grant (GP-790, great-people.md Derivation), and the admiral Togo (+6) promotes ships instead, with no loyalty effect; LOY-260 applies it without touching `lastDelta`, so the next step's forecast stays honest.
- **Occupation lifetime:** Civ VI treats a captured city as occupied until peace settles it; reading the war state makes peace the way out. City-states never capture (CS-150) and lose their only city when captured (CS-900), so occupation needs a living major as `from`.
- **Capture preview:** it applies the same terms the city will have after the transfer (effects, elimination, the founder's return), so the dialog, the AI's raze test and war-target scores match the first loyalty step.
- **Change cap ±20:** ours; a city captured at 60 needs at least 3 turns to revolt whatever stacks against it (scenario 4).
- **Protection:** original capitals cannot revolt (civ6-extras.md 1; `_check-completeness.md` G1), so every capital has a holder for domination. Adding the Palace city is our choice: loyalty can then never eliminate a civilization or bounce a Palace, the AI cascade civ6-extras.md warns about.
- **Free Cities:** start 50, +5 base (Civ VI +10, halved with the cap), strongest-civilization target, accept or reject with a permanent bar: civ6-extras.md 1. The defender uses the world-majority tech level like barbarians (ruling B6) and UNIT-640, through the same selector (TECH-910), so a Free City and a barbarian camp never disagree on the unit; replacing it every 10 turns keeps a Free City from being free loot. A Free City's arrows on the lens are its target's, because only `F_T` moves it (LOY-550). Automatic AI acceptance keeps the AI phase short (ruling B12).
- **Anti-exploit:** civ6-extras.md 1 recommends "no capture gold or plunder for 20 turns" against "let it flip, capture it back". The capture-gold half becomes the 20-turn recapture rule (LOY-040), since capture gives no gold here (CITY-820); it applies only to the civilization the city revolted from (`revolted.from`), which is the one that can let it flip on purpose. The plunder half is dropped: Free Cities never repair (they queue nothing, LOY-540), so each district and building can be pillaged once per revolt; retaking the city costs 25% of its population (CITY-820) and the repair of everything pillaged (DIST-670), and letting it flip again costs the turns spent below Loyal; so pillaging one's own former city is not a repeatable profit, and a ban would make DIST-650 read loyalty's slice for no gain.
- **Ceded:** no franchise number found. A treaty city starts at 60 like a captured one but is never occupied. A city handed back to its founder starts at 100, the same as a return by force (`returned`), so the peaceful route is never worse; LOY-040 still applies to it.
- **"Defiant":** Civ VI's lowest band is "Unrest", already cities.md's lowest amenity level.

## 12. Tuning notes

The nightly simulation (testing-balance.md) reports per game and civilization: revolts (target 0 to 2 per civilization per game, nearly all forward settlements or captured cities); kept captured cities still held 20 turns later (target at least 80% when garrisoned); median turns from capture to revolt (target at least 8); Free City count and lifetime; joins to AI versus human; cascades (alarm when a civilization loses 3 or more cities to revolt within 20 turns, meaning the AI garrison or settling hooks fail); revolts in which the religion term decided the outcome (above 10%: move `LOYALTY_RELIGION_OTHER` to −2).

Move first: `LOYALTY_PRESSURE_CAP`, then `LOYALTY_START_CAPTURED` and `LOYALTY_OCCUPATION`, then `LOYALTY_GARRISON`, then `FREE_CITY_BASE_CHANGE`. `LOYALTY_PRESSURE_RANGE` and `LOYALTY_PRESSURE_FALLOFF_BASE` are fixed by ruling B2. Loyalty touches no A17 gate directly; if the domination median leaves T160 to T185 because conquered cities revolt, tune conquest friction here before combat.
