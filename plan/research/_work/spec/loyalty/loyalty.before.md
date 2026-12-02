# Loyalty, free cities and occupation (LOY)

City loyalty: citizen pressure between nearby cities, the other loyalty sources, the per-turn change and its caps, levels and their yield and growth effects, revolts, the Free Cities civilization and Free Cities joining a civilization, starting loyalty after a change of owner, occupation, and the selectors behind the loyalty lens, the settler forecast and the capture dialog. The keep, raze and liberate choice is in `cities.md` 2.13 (CITY-820 to CITY-890); capture mechanics are in `units-combat.md` 2.11. Content IDs come from `content-registry.md` (REG).

## 1. Purpose and player experience

Loyalty is the soft border of an empire. Cities far from home and close to a large rival slowly lose loyalty and can break away; captured cities need a garrison until peace makes them yours. It should read as a visible tide on the map that the player answers with things they already do (garrison a unit, fix amenities, build a Monument, make peace, take the next city), never as a hidden roll.

Feedback answered (`research/civ6-extras.md` "Player feedback" unless noted):

| Complaint | Answer |
|---|---|
| "Conquest NEEDS a check" (pokiehl, CFC 676480); forward settling "directly on your border" (`mapgen.md`) | Foreign pressure (LOY-100 to LOY-140) and occupation (LOY-220) |
| "I did all this work to take a city and you punish me?" (CivAddict2013); a conquered city "kept flipping" (Sherlock, CFC 642721) | Captured cities start at 60, not 50; a garrison cancels occupation; pressure capped at ±10 (Civ VI ±20) and the whole change at ±20, so a captured city needs at least 3 turns to revolt; peace ends occupation (LOY-710) |
| Rebels with the "MOST ADVANCED UNITS" | A Free City gets one defender at the world's majority tech level (LOY-520) |
| "Let it flip 3 turns later, capture it back" (UWHabs) | Retaking a city within 20 turns of its revolt gives 60, not 100 (LOY-040); "Free City joined" era score once per city (eras-ages.md row 24) |
| Loyalty "messes up with AI much more than a human" (LastSword) | Capitals and original capitals never revolt (LOY-340), so loyalty never eliminates a civilization or moves a Palace; the AI reads the player's forecasts (section 8) |
| Opaque numbers, "DO explain every number" (`player-feedback.md` 3.1) | Whole-number changes; every term a Breakdown line; each source city listed; "revolts in N turns"; lens and settler forecast |
| "Happiness and military presence should be a lot more important" (kaspergm) | With pressure capped at ±10, amenities (±6) and a garrison (+3, +5 more while occupied) can tip a city |
| Golden ages "turning the Loyalty system off" (PCGamesN) | The age multiplier scales only citizen pressure, which is capped |
| Micromanagement and slog (ruling B12) | No governors, projects or sliders; AI civilizations accept Free Cities automatically; the human answers one dialog |

## 2. Rules

Loyalty values and changes are whole numbers stored as tenths (ARCH-210), so every stored value and change is a multiple of 10. "Distance" is hex distance between City Center tiles. A "living major" has `kind = 'major'` and `alive`.

### 2.1 Records and starting values

- **LOY-010** The `loyalty` slice (architecture.md 3.6 `LoyaltySlice`) holds one record `{value, lastDelta}` for every city owned by a living major or by the Free Cities civilization, and none for a city-state's city. `value` is 0 to `LOYALTY_MAX`; `lastDelta` is the change the last loyalty step applied (LOY-410), 0 for a new record.
- **LOY-020** On `CityFounded`, `value = LOYALTY_START_FOUNDED`.
- **LOY-030** On every `CityTransferred` (reaction, including transfers this system causes) the record is set from table 3.1 by `how` and the new owner's kind, with `lastDelta = 0`. A transfer to a city-state deletes the record. A transfer out of the Free Cities civilization deletes `joinOffers[city]` and `barred[city]`. `revolted[city]` is kept.
- **LOY-040** If a transfer has `how = 'returned'`, `revolted[city]` exists and `turn - revolted[city] < LOYALTY_REVOLT_MEMORY_TURNS`, the value is `LOYALTY_START_CAPTURED` instead.
- **LOY-050** On `CityRemoved` the city's entries in `cities`, `joinOffers`, `barred` and `revolted` are deleted.

### 2.2 Citizen pressure

- **LOY-100** The **pressure sources** of city C are the cities of living majors within `PRESSURE_RANGE` of C, C itself included at distance 0. City-state and Free City cities are never sources.
- **LOY-110** **Contribution** of source X to C, in tenths: `contrib(X, C) = floor(X.population x (PRESSURE_FALLOFF_BASE - d) x pct(X.owner) / 10)`, `d = distance(X, C)`.
- **LOY-120** `pct(civ) = max(0, 100 + sum of the pressure.pct effects with scope civ for civ)`. The `eras` effect provider supplies the age effect (ERA-400, ERA-420; source kind `age`): `AGE_LOYALTY_PCT_DARK - 100` (−50) Dark, 0 Normal, `AGE_LOYALTY_PCT_GOLDEN - 100` (+50) Golden or Heroic. No other version-1 content uses `pressure.pct`.
- **LOY-130** For C owned by major O: own pressure `D` = sum of contributions of O's sources; foreign pressure `F` = sum over the sources of every other living major M that has no alliance with O (`state.diplomacy.pairs` for O and M: `alliance` is null).
- **LOY-140** **Net pressure** `P = clamp(truncDiv(PRESSURE_SCALE x (D - F), min(D, F) + PRESSURE_OFFSET), -PRESSURE_CAP, PRESSURE_CAP)`, D and F in tenths, `truncDiv` rounding toward zero; this is Civ VI's `10 x (D - F) / (min(D, F) + 0.5)` in whole units.

### 2.3 Other loyalty sources

- **LOY-200** **Amenities:** table 3.3's term for C's amenity level (cities.md CITY-460, table 3.6).
- **LOY-210** **Garrison:** `+LOYALTY_GARRISON` while a land unit of C's owner whose class is none of `uclass.civilian`, `uclass.religious`, `uclass.great_person`, `uclass.naval_melee`, `uclass.naval_ranged` stands on C's City Center. Condition kind `city.garrisoned` uses this test.
- **LOY-220** **Occupation:** C is **occupied** while `acquired.how = 'captured'`, `acquired.from` is a living major or living city-state, and C's owner is at war with it (`state.diplomacy.pairs` status `'war'`). An occupied city that is not garrisoned and has no `loyalty.occupationImmune` effect gets `LOYALTY_OCCUPATION`.
- **LOY-230** **Religion:** if C's owner founded a religion (religion.md), C gets `LOYALTY_RELIGION_OWN` when its majority religion is that one and `LOYALTY_RELIGION_OTHER` when its majority is another religion; no majority, or no founded religion, gives 0.
- **LOY-240** **Starvation:** `LOYALTY_STARVING` when C's food total `S` (CITY-340) is negative.
- **LOY-250** **Effects:** each `loyalty.flat` effect applying to C adds its `amount` (sources: table 3.4).

### 2.4 Change, levels and their effects

- **LOY-300** The **change** of a major's city: `delta = clamp(P + amenities + garrison + occupation + religion + starvation + effects, -LOYALTY_CHANGE_CAP, LOYALTY_CHANGE_CAP)`. Its `Breakdown`: `BD_LOY_PRESSURE` (always), then `BD_LOY_AMENITIES`, `BD_LOY_GARRISON`, `BD_LOY_OCCUPATION`, `BD_LOY_RELIGION`, `BD_LOY_STARVING` when not 0, then one part per `loyalty.flat` effect in ARCH-470 source order, then `BD_LOY_CAP` when the clamp applies. No percentage step.
- **LOY-310** **Level** from `value` (table 3.2): Loyal 76 to 100, Wavering 51 to 75, Disloyal 26 to 50, Defiant 0 to 25. Only majors' cities have levels.
- **LOY-320** **Yield penalty:** the `loyalty` effect provider gives each major's city below Loyal a `yield.pct` effect with the level's percentage for each of production, gold, science, culture and faith (never food), source kind `loyalty`; cities.md sums it in CITY-540's percentage step.
- **LOY-330** **Growth:** the same provider gives each major's city below Loyal a `loyalty.growthPct` effect with the level's growth percentage; cities.md uses it as `L` in CITY-350 (100 when absent) and CITY-260.
- **LOY-340** **Protected cities:** a city that is any major's original capital (`Civ.originalCapital` of a living or eliminated civilization, whoever holds it) or holds `bld.palace` never revolts, and its value never falls below `LOYALTY_PROTECTED_FLOOR`. Level effects apply normally.
- **LOY-350** Free City cities have no level and get no LOY-320 or LOY-330 effect.

### 2.5 The loyalty step

- **LOY-400** Round step 13 `loyalty` (architecture.md Table 3.11) runs in two phases. **Phase 1**, ascending CityId, over every city with a record, changes nothing: it computes `delta` from the state at the start of the step (LOY-300 for a major's city, LOY-550 for a Free City). A Free City with a pending offer and a city with a pending `captureChoice` get `delta = 0`.
- **LOY-410** **Phase 2**, ascending CityId, per city: `new = clamp(value + delta, floor, LOYALTY_MAX)` with `floor = LOYALTY_PROTECTED_FLOOR` for a protected city, else 0; `lastDelta = new - value`; `value = new`. Then a major's unprotected city with `value = 0` and `delta < 0` revolts (LOY-510), and a Free City with `value = 0` and `delta < 0` joins its target (LOY-600). A city that revolted or joined is not processed again in this step.
- **LOY-420** **Turns to revolt** of a major's city: `ceil(value / -delta)` if `delta < 0` and the city is not protected, else null. **Turns to join** of a Free City: the same with its `delta`.
- **LOY-430** After phase 2, each major's city whose turns to revolt (new `value`, `lastDelta`) are at most `LOYALTY_WARN_TURNS` emits `LoyaltyWarning {city, turnsToRevolt}`. Then LOY-530 runs for every Free City, ascending CityId.

### 2.6 Revolt and the Free Cities civilization

- **LOY-500** `createGame` creates exactly one civilization with `kind = 'freeCities'` (content `faction.free_city`) at the CivId after the city-states (ARCH-230). It stays alive all game and is never eliminated; it has no capital, era, era score, gold, faith, research, policies or diplomacy pairs; it never founds cities (CITY-010); it is at war with every other owner (UNIT-460); it acts in the AI phase (ARCH-500).
- **LOY-510** **Revolt**, in order: (1) `revolted[city] = turn`; (2) emit `CityRevolted {city, from}` (`from` = former owner); (3) engine `transferCity(city, freeCitiesCiv, 'revolted')`: `CityTransferred`, cities.md CITY-890 (no population loss, no capture choice), LOY-030 (`value = LOYALTY_START_FREE_CITY`); (4) `relocateIllegalUnits` (UNIT-200) expels the former owner's units from the City Center; its units elsewhere in the territory stay; (5) one defender spawns (LOY-520).
- **LOY-520** **Defender:** `createUnit` on the City Center, owner the Free Cities civilization, `cause = 'spawned'`, full HP, no XP or promotions, order `fortify`. Type: the highest base CS among `uclass.melee` and `uclass.anti_cavalry` types unlocked by techs that at least half of the living majors know, unique units excluded (UNIT-640's Free City rule); ties: earlier in ruleset order.
- **LOY-530** **Replacement:** a Free City whose City Center holds no Free Cities military unit, with `d = turn - revolted[city]`, `d > 0` and `d mod FREE_CITY_RESPAWN_TURNS = 0`, spawns one defender (LOY-520).
- **LOY-540** **Free City cities** follow cities.md like other cities; there they are always Content, pay and buy nothing (CITY-790) and get no `chooseProduction` blocker, so production goes to overflow (CITY-620 step 2); they grow and claim tiles. They never build wonders (DIST-750), exert no pressure, and have no diplomacy or trade. Capture and liberation follow CITY-820 and CITY-840.
- **LOY-550** **Free City change:** `D = contrib(city, city)` with `pct = 100`. The **target** T is the living major not in `barred[city]` with the largest `F_T` (sum of contributions of T's sources, with T's `pct`) and `F_T > 0`; ties: lowest CivId. `F = F_T`, or 0 without a target. `delta = clamp(FREE_CITY_BASE_CHANGE + P', -LOYALTY_CHANGE_CAP, LOYALTY_CHANGE_CAP)`, `P'` = LOY-140's formula on this D and F. Alliances and LOY-200 to LOY-250 do not apply.

### 2.7 Free Cities joining a civilization

- **LOY-600** A Free City meeting LOY-410's join condition joins its phase-1 target T: at once (LOY-610) if T is AI-controlled, by offer (LOY-620) if T is the human.
- **LOY-610** **Join**, in order: (1) Free Cities units on the City Center are removed (`UnitRemoved`, cause `disbanded`); (2) emit `FreeCityJoined {city, to}`; (3) `transferCity(city, T, 'joined')` with CITY-890 and LOY-030 (`LOYALTY_START_JOINED`).
- **LOY-620** **Offer:** `joinOffers[city] = T`; emit `FreeCityOffer {city, to}`; the value stays 0; the hard blocker `freeCityOffer` (Table 3.11b) holds for T until the offer is answered or deleted.
- **LOY-630** `AnswerFreeCity {city, accept}` is valid only when `joinOffers[city]` is the acting civilization, else `ERR_LOY_NO_OFFER`. Accept: delete the offer and run LOY-610. Reject: delete the offer, add the civilization to `barred[city]` (sorted, no duplicates), set `value = LOYALTY_START_FREE_CITY`, emit `FreeCityRejected {city, by}`. A barred civilization is never this Free City's target while it stays a Free City.
- **LOY-640** An offer is deleted without effect when its city leaves the Free Cities civilization (LOY-030).

### 2.8 Captured cities and occupation

- **LOY-700** A captured city gets table 3.1's value when it is transferred (LOY-030), before the captor's choice; while that choice is pending its loyalty does not change (LOY-400). Kept, it is occupied under LOY-220; razed, its record goes (LOY-050); liberated, the liberation transfer sets 100.
- **LOY-710** Occupation is derived, never stored: it ends when LOY-220 stops holding (peace, elimination of `acquired.from`, another transfer) and resumes if war with `acquired.from` resumes while `acquired` is unchanged. A city captured from the Free Cities civilization is never occupied.

### 2.9 Selectors, forecasts and the lens

- **LOY-800** `rules/loyalty/selectors.ts` exports pure reads built from the phase-1 functions, so interface, AI and step agree: `loyaltyOf(city)` (value, level, change `Breakdown`, turns to revolt, `protected`, `occupied`); `pressureDetails(city)` (table 3.6); `freeCityStatus(city)` (value, change `Breakdown`, target, turns to join, barred); `foundingLoyalty(civ, tile)`; `captureLoyaltyPreview(city, captor)`; `loyaltyLens(viewer, withTiles)`.
- **LOY-810** `foundingLoyalty(civ, tile)` treats `tile` as a population-1 city of `civ`, Content, ungarrisoned, without religion or buildings, with sources limited to cities whose tiles are in that civilization's `Civ.explored`. It returns `D`, `F`, `change = P + the amounts of civ's unconditional loyalty.flat effects with scope allCities`, and a band: `stable` (`change >= 0`), `declining` (`LOYALTY_BAND_UNSAFE < change < 0`), `unsafe` (`change <= LOYALTY_BAND_UNSAFE`). Because `cities` may not import `loyalty` (ARCH-100), callers of `foundingPreview` (CITY-060) read this selector too.
- **LOY-820** `captureLoyaltyPreview(city, captor)` returns `start` (table 3.1 with LOY-040), `changeGarrisoned`, `changeUngarrisoned` and `turnsToRevoltUngarrisoned`. Before capture it assumes CITY-820's post-capture population, `captor` as owner for LOY-130 and LOY-230, occupation if the transfer would be `captured` from a major or city-state, amenities and starvation 0, no effects. With the captor's choice pending it uses LOY-300 on the actual state, toggling only the garrison and occupation terms. The capture dialog and ai.md's raze test read it.
- **LOY-830** `loyaltyLens(viewer, withTiles)` returns table 3.5: every city of a major or the Free Cities civilization whose tile is in the viewer's `Civ.explored`; for each, its `LOYALTY_LENS_SOURCES` largest contributions from other explored source cities (ties: lower CityId); with `withTiles`, every explored land tile that `foundingPreview` reports valid for `viewer` and that lies within `PRESSURE_RANGE` of an explored major's city, with its `foundingLoyalty` change and band.
- **LOY-840** A city's value, level and change are public (Civ VI): any civilization that has explored its tile may read them. Forecasts use explored cities only.

### 2.10 Effects, events and invariants

- **LOY-900** This document defines the effect and condition kinds of table 3.4 and the provider of LOY-320 and LOY-330.
- **LOY-910** Event scopes (ARCH-390): `LoyaltyWarning` civs [owner]; `CityRevolted` tiles [city tile], civs [former owner]; `FreeCityOffer` civs [T]; `FreeCityJoined` tiles [city tile], civs [T]; `FreeCityRejected` civs [rejecting civ].
- **LOY-920** Invariants (ARCH-310): exactly one record per city of a living major or the Free Cities civilization, none otherwise; `value` and `lastDelta` multiples of 10; `0 <= value <= 1000`; protected cities `value >= 10`; each `joinOffers` key is a Free City whose value is a human major not in its `barred`; `barred` lists sorted and duplicate-free.

## 3. Data tables

### 3.1 Starting loyalty (LOY-020, LOY-030)

| Event, `how` | New owner | Value | Occupied |
|---|---|---|---|
| `CityFounded` | major | `LOYALTY_START_FOUNDED` 100 | no |
| `captured` | major | `LOYALTY_START_CAPTURED` 60 | while at war with `from` (LOY-220) |
| `returned` (founder retakes it, from a civilization or a Free City) | major | `LOYALTY_START_RETURNED` 100; 60 under LOY-040 | no |
| `liberated` | major | `LOYALTY_START_LIBERATED` 100 | no |
| `joined` | major | `LOYALTY_START_JOINED` 100 | no |
| `ceded` (diplomacy.md) | major | `LOYALTY_START_CEDED` 60 | no |
| `revolted` | Free Cities | `LOYALTY_START_FREE_CITY` 50 | — |
| any | city-state | record deleted | — |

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
| `pressure.pct` | `pct` | Adds to `pct(civ)` (LOY-120) |
| `loyalty.occupationImmune` | — | Occupation term 0 in cities in scope (LOY-220) |
| `loyalty.growthPct` | `pct` | Provider only: `L` for cities.md CITY-350; the lowest applies (LOY-330) |
| condition `city.garrisoned` | — | LOY-210's test holds |
| condition `city.acquired` | `in`: list of `CityAcquisition['how']` | `acquired.how` is in the list |

Sources owned elsewhere (their numbers belong to the owner; listed so owners use these kinds):

| Source | Effect | Owner |
|---|---|---|
| `bld.monument` (also Rome's free Monuments, `civ.rome`) | `loyalty.flat` +1, `thisCity` | districts-buildings-wonders.md (set) |
| Ages | `pressure.pct` −50 / 0 / +50 / +50 (Dark, Normal, Golden, Heroic), `civ`, source `age` | eras-ages.md ERA-400 (set) |
| Liberty: Representation | `loyalty.flat` +2, `allCities` | culture-policies.md (`research/policies-civs.md` 3.4) |
| Honor: Military Caste | `loyalty.flat` +2, `allCities`, `city.garrisoned` | culture-policies.md (same) |
| Honor: finisher | `loyalty.occupationImmune`, `allCities`; `loyalty.flat` +3, `allCities`, `city.acquired` in [`captured`] | culture-policies.md (same) |
| Great people with loyalty effects (Aethelflaed +2, San Martin +4, Sudirman +6, Togo +6) | permanent `loyalty.flat`, `thisCity` | great-people.md (`research/civ6-extras.md` 4) |

### 3.5 Lens data (LOY-830)

```ts
export interface LoyaltyLens { cities: LensCity[]; arrows: LensArrow[]; tiles: LensTile[] | null }  // cities by CityId
export interface LensCity {
  city: CityId; owner: CivId; freeCity: boolean;
  value: number; change: number;                                   // whole loyalty; LOY-300 or LOY-550
  level: 'loyal' | 'wavering' | 'disloyal' | 'defiant' | null;     // null for Free Cities
  turnsToRevolt: number | null; turnsToJoin: number | null; target: CivId | null;  // LOY-420, LOY-550
  protected: boolean; occupied: boolean;
}
export interface LensArrow { from: CityId; to: CityId; owner: CivId; amount: T10; foreign: boolean }
export interface LensTile { tile: TileIndex; change: number; band: 'stable' | 'declining' | 'unsafe' }
```

### 3.6 Pressure details, Breakdown labels, owned items

`pressureDetails(city)` returns `own` and `foreign` Breakdowns (D and F; one `BD_LOY_SOURCE` part per source with params `{city, population, factor: 7 - d, pct}`; allied sources omitted), `rawP` and `p` (before and after the clamp).

| Key | English text | Key | English text |
|---|---|---|---|
| `BD_LOY_PRESSURE` | Citizen pressure | `BD_LOY_SOURCE` | {city}: {population} × {factor} × {pct}% |
| `BD_LOY_AMENITIES` | Amenities: {level} | `BD_LOY_GARRISON` | Garrison |
| `BD_LOY_OCCUPATION` | Occupied (at war with {civ}) | `BD_LOY_RELIGION` | Follows {religion} |
| `BD_LOY_STARVING` | Starving | `BD_LOY_CAP` | Limit ±{cap} per turn |
| `BD_LOY_FREE_CITY_BASE` | Independence | `BD_LOY_YIELD` | Loyalty: {level} |

Owned: command `AnswerFreeCity`; events `LoyaltyWarning`, `CityRevolted`, `FreeCityOffer`, `FreeCityJoined`, `FreeCityRejected`; round step 13 `loyalty`; hard blocker `freeCityOffer`; state `LoyaltySlice` and the Free Cities `Civ`; refusal `ERR_LOY_NO_OFFER` ("This Free City has not offered to join you").

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `LOYALTY_MAX`; `LOYALTY_START_FOUNDED` | 100; 100 | loyalty | fixed | Civ VI |
| `LOYALTY_START_CAPTURED` | 60 | loyalty | 50 to 75 | civ6-extras.md 1; ruling B2 |
| `LOYALTY_START_RETURNED` | 100 | loyalty | 75 to 100 | civ6-extras.md 1 |
| `LOYALTY_START_LIBERATED`; `LOYALTY_START_JOINED` | 100; 100 | loyalty | fixed | Civ VI R&F |
| `LOYALTY_START_CEDED` | 60 | loyalty | 50 to 100 | design |
| `LOYALTY_START_FREE_CITY` | 50 | loyalty | 30 to 70 | civ6-extras.md 1 |
| `LOYALTY_REVOLT_MEMORY_TURNS` | 20 | turns | 10 to 30 | civ6-extras.md 1 |
| `PRESSURE_RANGE`; `PRESSURE_FALLOFF_BASE` | 6; 7 | tiles; factor | fixed (ruling B2) | ruling B2 |
| `PRESSURE_SCALE`; `PRESSURE_OFFSET` | 10; 5 | factor; tenths | fixed | Civ VI |
| `PRESSURE_CAP` | 10 | loyalty/turn | 8 to 15 | civ6-extras.md 1 |
| `LOYALTY_AMENITY_ECSTATIC`; `_HAPPY` | 6; 3 | loyalty/turn | 4 to 8; 2 to 4 | Civ VI |
| `LOYALTY_AMENITY_DISPLEASED`; `_UNHAPPY`; `_UNREST` | −3; −6; −6 | loyalty/turn | −4 to −2; −8 to −4; −9 to −4 | Civ VI; civ6-extras.md 1 |
| `LOYALTY_GARRISON` | 3 | loyalty/turn | 2 to 5 | civ6-extras.md 1 |
| `LOYALTY_OCCUPATION` | −5 | loyalty/turn | −8 to −3 | Civ VI R&F |
| `LOYALTY_RELIGION_OWN`; `_OTHER` | 3; −3 | loyalty/turn | 2 to 4; −4 to −2 | Civ VI R&F |
| `LOYALTY_STARVING` | −4 | loyalty/turn | −6 to −2 | Civ VI |
| `LOYALTY_CHANGE_CAP` | 20 | loyalty/turn | 15 to 25 | design |
| `LOYALTY_PROTECTED_FLOOR` | 1 | loyalty | fixed | civ6-extras.md 1 |
| `LOYALTY_LEVEL_LOYAL_MIN`; `_WAVERING_MIN`; `_DISLOYAL_MIN` | 76; 51; 26 | loyalty | fixed | Civ VI |
| `LOYALTY_YIELD_PCT_WAVERING`; `_DISLOYAL`; `_DEFIANT` | −25; −50; −100 | % | fixed | Civ VI |
| `LOYALTY_GROWTH_PCT_WAVERING`; `_DISLOYAL`; `_DEFIANT` | 75; 25; 0 | % | fixed | Civ VI |
| `LOYALTY_WARN_TURNS` | 3 | turns | 2 to 5 | `_check-completeness.md` G8 |
| `FREE_CITY_BASE_CHANGE` | 5 | loyalty/turn | 3 to 8 | civ6-extras.md 1 |
| `FREE_CITY_RESPAWN_TURNS` | 10 | turns | 8 to 20 | design |
| `LOYALTY_BAND_UNSAFE` | −5 | loyalty/turn | −8 to −3 | civ6-extras.md 1 (AI threshold) |
| `LOYALTY_LENS_SOURCES` | 3 | arrows | 2 to 5 | design |

Read from other documents: `AGE_LOYALTY_PCT_*` (eras-ages.md), amenity levels (cities.md table 3.6).

## 5. Edge cases

| Situation | Outcome |
|---|---|
| Value 3, change −7 | Value 0 and revolt in the same step (LOY-410) |
| Protected city pushed down | Stays at 1, Defiant, never revolts; turns to revolt null ("Cannot revolt") |
| The Palace moves away from a city (CITY-120, CITY-130) | It loses protection at once unless it is an original capital; value unchanged |
| A civilization's last city | Holds the Palace (CITY-100), so it is protected: loyalty never eliminates a civilization |
| Defiant city with other percentage bonuses | Percentages sum (CITY-540): Defiant and Ecstatic give −80%, not 0; each yield is clamped at 0 |
| A ship in the City Center | Not a garrison |
| Garrison leaves after the owner's turn | Step 13 reads unit positions as they are then |
| City captured from a city-state that has no city left | The city-state is not alive: not occupied |
| Captured city, peace, then war again with the same civilization | Occupation resumes (LOY-710) |
| Free City retaken by its founder 12 turns after the revolt | `returned`, value 60, not occupied |
| Two Free Cities offer to join the human on one turn | Two offers and two blocker entries |
| The human captures a Free City with a pending offer | Offer deleted (LOY-640); capture follows CITY-820 |
| Every civilization in range barred | No target, change +15; the Free City stays at 100 |
| City razed with offer, barred list or revolt record | All deleted (LOY-050) |
| A save with a value that is not a multiple of 10 | Invariant error; migrations round down |

## 6. Interactions

- **cities.md (CITY):** CITY-540 and CITY-350/CITY-260 read LOY-320 and LOY-330; transfers follow CITY-810 to CITY-890 and table 3.14; supplies amenity levels (CITY-460), food total `S` (CITY-340), captured-first war weariness (CITY-500), `foundingPreview` (CITY-060, combined with LOY-810) and the capture dialog (reads LOY-820). CITY-120's "capture or revolt" never occurs by revolt (LOY-340).
- **units-combat.md (UNIT):** UNIT-180, UNIT-200 (expulsion), UNIT-460, UNIT-640 (Free City unit pool), UNIT-740, UNIT-750, UNIT-960.
- **eras-ages.md (ERA):** ERA-400 and ERA-420 supply `pressure.pct`; moments row 24 (`moment.free_city_joined`) and row 25.
- **religion.md (REL):** founded religion and city majority (LOY-230).
- **diplomacy.md (DIP):** pair `status` (LOY-220), `alliance` (LOY-130), cessions as `ceded`.
- **culture-policies.md, great-people.md, civilizations.md, districts-buildings-wonders.md:** content of table 3.4.
- **city-states.md (CS):** city-state cities have no loyalty and exert none.
- **victory-flow.md (VIC):** the Free Cities civilization is never eliminated; original capitals never revolt, so domination (ruling A14) is untouched.
- **world.md (WORLD):** amenity Unrest rebels (CITY-480) are separate from revolts. **trade.md:** routes of a revolting or joining city.
- **architecture.md (ARCH):** system order 170, step 13, `AnswerFreeCity`, the five events, blocker `freeCityOffer`, `LoyaltySlice`; adds `loyalty.occupationImmune`, `loyalty.growthPct`, `city.garrisoned`, `city.acquired` (add-only, ARCH-470); uses `loyalty.flat`, `pressure.pct`, `yield.pct`.

## 7. Player-facing information

- **City banner:** crown glyph (`research/engine-art.md` 3.4) and level-coloured bar when value is below 100 or change negative: "64 (−7)"; "Revolts in 6" when 10 or fewer turns, pulsing at `LOYALTY_WARN_TURNS` or fewer; padlock "Cannot revolt" on protected cities; broken-banner badge when occupied. Free Cities: emblem and "Independence 32 (−5): joins {civ} in 7".
- **City screen loyalty panel:** value, level and its effects in words; the change `Breakdown`; `pressureDetails` as own and foreign lists with "10 × (own − foreign) ÷ (smaller + 0.5), limited to ±10"; turns to revolt; hints from missing terms ("Garrison a land unit: +3, +5 more while occupied", "Reach Happy: +3", "Build a Monument: +1", "Make peace with {civ}: occupation ends").
- **Yield and growth tooltips:** `BD_LOY_YIELD`; `BD_GROWTH_LOYALTY` (cities.md section 7).
- **Loyalty lens** (hotkey in ui-ux.md): cities tinted by level with the change number; owner-coloured arrows from `LensArrow`, width by amount (ui-ux.md buckets); with a Settler selected, tiles tinted green, yellow or red by band with the change.
- **Settler tooltip:** "Loyalty here: −3 per turn (own 7, foreign 14)".
- **Capture dialog:** Keep: "Loyalty starts at 60; −7 per turn with a garrison, −15 without (revolts in 4 turns)"; Liberate: "Loyalty 100 for {civ}".
- **Free City offer dialog** (blocker): population, districts, buildings and wonders, the change the city would have under the human (LOY-300), Accept and Reject ("this city will never join you").
- **Notifications** (ui-ux.md classes): `LoyaltyWarning` alert; `CityRevolted` alert to the former owner, log for others who saw it; `FreeCityOffer` blocker; `FreeCityJoined` info to the new owner; `FreeCityRejected` log. Advisor warning "loyalty Wavering" when a human city's level is lower than the level of `value - lastDelta`.
- **Civilopedia:** "Loyalty" article generated from tables 3.2 and 3.3 and the formula.

## 8. AI hooks

Decision logic is ai.md's; these are its inputs.

- **Settling:** `foundingLoyalty`; avoid `unsafe` sites unless a planned war targets a city within `PRESSURE_RANGE` of the site within 10 turns.
- **War targets:** prefer cities with `captureLoyaltyPreview(...).changeGarrisoned >= 0`; value the neighbouring cities that supply a target's foreign pressure.
- **Capture choice:** cities.md's G2 order with `changeGarrisoned <= -5` for raze.
- **Garrisons:** a land military unit in every occupied city and every city with a negative change; `LoyaltyWarning` cities get amenity fixes, a Monument purchase or a garrison first.
- **Peace:** peace valuation counts the −5 it removes from each occupied city.
- **Free City offers:** AI targets join automatically (LOY-600).
- **Free Cities civilization:** units never move and never melee; the city strikes (UNIT-670) the visible enemy unit in range with the lowest HP (ties: lowest UnitId); then `EndTurn`.

## 9. Test scenarios

Unless stated: Normal ages, Content cities, no Monuments, garrisons, founded religions or alliances. Maps are one row, so distance is the column difference.

1. **Forward settle (LOY-110 to LOY-140, LOY-300).**
   ```
   col:  2    6    11
         B1   X    B2      B1 pop 6; X = A's new city, pop 1; B2 pop 8; no other A city within 6
   ```
   Then D = 70, F = 180 + 160 = 340, raw P = trunc(10 × −270 / 75) = −36, P = −10, change −10, turns to revolt 10; after 3 steps value 70 (Wavering). With an A Warrior in X: change −7, turns to revolt 15.
2. **Ages (LOY-120).**
   ```
   col:  2       6    10
         A-cap   Y    B1      A capital pop 8; Y (A) pop 4; B1 pop 10
   ```
   F = 300. Normal: D = 520, P = +7. Dark: D = 260, P = trunc(10 × −40 / 265) = −1. Golden: D = 780, raw P = +15, P = +10.
3. **Captured city (LOY-220, LOY-700).** A kept Z, captured from B (at war), pop 6 after capture; B cities at distances 4 (pop 12), 4 (pop 9), 5 (pop 13); no A city within 6. D = 420, F = 890, P = −10. Ungarrisoned: change −15; values 45, 30, 15, 0: revolt at the 4th step. Garrisoned: −7, turns to revolt 9. A Golden: D = 630, P = −4, garrisoned change −1.
4. **Change cap (LOY-300).** A city at 60 with P −10, Unhappy, occupied without garrison, a foreign majority religion and food total −1.0: raw sum −28, change −20 (`BD_LOY_CAP` +8), values 40, 20, 0: revolt at the 3rd step.
5. **Revolt (LOY-510 to LOY-530).** A's city W (no Palace) at 5 with change −7, an A Warrior on it; living majors A, B, C; `tech.bronze_working` known by A and B, `tech.iron_working` by B only. Step on turn 80: events `CityRevolted {W, from: A}`, `CityTransferred {how: 'revolted'}`, `UnitMoved` (Warrior, `expelled`), `UnitCreated` (`unit.spearman`, `spawned`); value 50, `revolted[W] = 80`, population unchanged. With the Spearman dead, a new one spawns on turn 90, none on turn 85.
6. **Offer to the human (LOY-550, LOY-620, LOY-630).** Free City V pop 4 at 3; human A cities at distances 4 (pop 12) and 5 (pop 10); AI B (Golden) city at 5 (pop 6). F_A = 560, F_B = 180, target A, P' = trunc(10 × −280 / 285) = −9, change −4. After the step: value 0, `joinOffers[V] = A`, `FreeCityOffer`, A's `EndTurn` refused. Accept: V is A's (`joined`), value 100, the Free City Spearman removed, A earns `moment.free_city_joined`. Reject instead: `barred[V] = [A]`, value 50; next step target B, P' = +5, change +10, value 60.
7. **AI join (LOY-600).** Scenario 6 with A AI-controlled: V transfers to A in the step; no offer, no blocker.
8. **Protected city (LOY-340).** A holds B's original capital, occupied, ungarrisoned, value 10, change −15: after the step value 1, no revolt, Defiant, turns to revolt null; its Library adds 0 science.
9. **Occupation ends (LOY-710).** A's captured city occupied by war with B: after `PeaceMade {A, B}` the next step has no `BD_LOY_OCCUPATION`; a city A captured from the Free Cities civilization never has it.
10. **Recapture (LOY-040).** A's city revolted on turn 50; retaken by A on turn 62 (`returned`): value 60; on turn 70 instead: 100.
11. **Alliance (LOY-130).** Scenario 1 with A and B allied: F = 0, P = +10, change +10.
12. **Penalties (LOY-320, LOY-330).** An A city at 70, Content, production 20.0 before percentages, food surplus 4.0 below housing: production 15.0 (`BD_LOY_YIELD` −5.0), growth gain 3.0. At 40: 10.0 and 1.0.
13. **Religion and forecast (LOY-230, LOY-810).** A founded R: majority R +3, majority S −3, no majority 0; a B city (no founded religion) with majority R: 0. Before X exists in scenario 1, `foundingLoyalty(A, col 6)` returns −10, `unsafe`; with B2's tile unexplored, F = 180, change still −10.
14. **No offer (LOY-630).** `AnswerFreeCity {V, accept: true}` by A without an offer is refused with `ERR_LOY_NO_OFFER`; state unchanged.

## 10. Out of scope

Governors (Victor, Amani), Government Plaza, Limitanei, Martial Law and other policy cards (decisions.md cuts); Colosseum and Statue of Liberty loyalty; Persia and Zulu abilities; Gathering Storm's grievance-scaled occupation; Dramatic Ages and age-caused revolts; Civ VI's extra pressure from capital citizens; city-state loyalty; pressure from Free Cities; Free Cities training units continuously, trading or negotiating; spy "foment unrest"; citizen nationality after capture. The keep, raze and liberate choice (cities.md 2.13) and capture (units-combat.md 2.11) are specified elsewhere.

## 11. Derivation

- **Scale, levels, revolt, start values:** Civ VI R&F (0 to 100; bands 76/51/26 with −25/−50/−100% yields and growth 75/25/0; revolt at 0 with a negative change; joined and liberated 100), verified in `research/civ6-extras.md` 1. Captured 60 rather than 50 answers the top complaint (civ6-extras.md; ruling B2). Food is exempt because growth has its own `L`, the structure cities.md uses for amenities. Whole-number changes let the banner say "−7" exactly.
- **Pressure:** Civ VI's ratio formula with range 6 and falloff `7 − d` (ruling B2). The ratio ignores the falloff's absolute size, so the range decides which cities interact: starts are 11 to 12 apart (map.md), so capitals never press each other, while cities 4 to 6 apart do. Cap ±10, half of Civ VI's, so amenities and garrisons matter. Ages 50/100/150% are ERA-400. The alliance exemption is `research/diplomacy.md` 3.6's level-1 alliance effect.
- **Modifiers:** amenities, occupation −5 negated by a garrison, religion ±3, starvation −4 and Monument +1 are Civ VI values (civ6-extras.md 1; `research/religion.md` 3.9). The religion penalty needs a foreign majority (Civ VI wiki: "follows a religion other than"), so new and unconverted cities are not punished. The +3 garrison replaces governors (+8) and garrison policies (+2 to +4).
- **Occupation lifetime:** Civ VI treats a captured city as occupied until peace settles it; reading the war state makes peace the way out.
- **Change cap ±20:** ours; a city captured at 60 needs at least 3 turns to revolt whatever stacks against it (scenario 4).
- **Protection:** original capitals cannot revolt (civ6-extras.md 1; `_check-completeness.md` G1), so every capital has a holder for domination. Adding the Palace city is our choice: loyalty can then never eliminate a civilization or bounce a Palace, the AI cascade civ6-extras.md warns about.
- **Free Cities:** start 50, +5 base (Civ VI +10, halved with the cap), strongest-civilization target, accept or reject with a permanent bar: civ6-extras.md 1. The defender uses the world-majority tech level like barbarians (ruling B6) and UNIT-640; replacing it every 10 turns keeps a Free City from being free loot. Automatic AI acceptance keeps the AI phase short (ruling B12).
- **Anti-exploit:** the 20-turn recapture rule replaces civ6-extras.md's "no capture gold for 20 turns", since capture gives no gold here (CITY-820).
- **Ceded 60:** no franchise number found; a treaty city starts like a captured one but is never occupied.
- **"Defiant":** Civ VI's lowest band is "Unrest", already cities.md's lowest amenity level.

## 12. Tuning notes

The nightly simulation (testing-balance.md) reports per game and civilization: revolts (target 0 to 2 per civilization per game, nearly all forward settlements or captured cities); kept captured cities still held 20 turns later (target at least 80% when garrisoned); median turns from capture to revolt (target at least 8); Free City count and lifetime; joins to AI versus human; cascades (alarm when a civilization loses 3 or more cities to revolt within 20 turns, meaning the AI garrison or settling hooks fail).

Move first: `PRESSURE_CAP`, then `LOYALTY_START_CAPTURED` and `LOYALTY_OCCUPATION`, then `LOYALTY_GARRISON`, then `FREE_CITY_BASE_CHANGE`. `PRESSURE_RANGE` and `PRESSURE_FALLOFF_BASE` are fixed by ruling B2. Loyalty touches no A17 gate directly; if the domination median leaves T160 to T185 because conquered cities revolt, tune conquest friction here before combat.
