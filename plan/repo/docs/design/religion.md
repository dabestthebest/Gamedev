# Faith and religion (REL)

Faith, pantheons, Great Prophets and the religion limit, founding and enhancing a religion, the 25 beliefs, passive and trade-route pressure, followers and majorities, the Missionary, the Inquisition city action, the complete list of faith purchases, and religion's effects on loyalty, amenities, diplomacy and conquest. Content IDs come from `content-registry.md` (REG). Holy Site placement and adjacency, the Shrine and the Temple are in `districts-buildings-wonders.md` (DIST); great-person points, rosters and patronage prices are in `great-people.md` (GP). There is no theological combat and no religious victory (decisions.md; see `victory-flow.md` section 10 and `units-combat.md` section 10); this document does not restate them.

## 1. Purpose and player experience

Religion gives every civilization an early identity choice (a pantheon near turn 19), a race for two or three religions between turns 35 and 80, and a slow, visible tide of belief that pays out in yields, loyalty and diplomacy. It never wins the game and never asks the player to herd units: a decision every era or two, readable numbers, and a map that settles by mid-game.

| Complaint (source) | Answer |
|---|---|
| Religious-unit spam: "the map fills up with religious units" (gunnergoz, CFC 604793); "absurd tedium" (CFC 681765); religious units are "pointless micro" (`player-feedback.md` 2) | At most 2 Missionaries per civilization, 3 with Holy Order (REL-620), each with 2 strong spreads (REL-660); no Apostle, Guru, Inquisitor or Great Prophet unit; the Inquisition is a city button (REL-700); founding is a dialog (REL-310). |
| The AI spams religious units even with religious victory off, and gets them "obscenely cheap" (Steam) | The cap is a rule, not an AI habit; everyone pays the same prices (REL-810), and stacked discounts stop at -50% (REL-610); AI restraint (section 8). |
| "No transparent number on how strong the pressure is"; "you have no idea how much is needed to convert it" (CFC 604793) | Integer pressure per religion per city, shown by source with followers and "turns to majority" (section 7); two short formulas (REL-530, REL-540). |
| Theological combat is "completely defective" (CFC 666703); religious victory is "the least fun way to play" | Both cut; beliefs feed the three victory types instead (table 3.3). |
| Purely passive religion is "shallow and empty" (Humankind forum); "you can't protect yourself in any way from conversion" (Civ VII) | Missionaries tip contested cities (REL-660); the Inquisition purges and shields (REL-710, REL-720); Missionaries wither in closed territory (REL-670) and die to enemy soldiers (REL-640); a passive network protects its cities (test 9). |
| "The Faith resource has really gotten out of hand"; Monumentality "broken" (CFC 673349) | A short purchase list (table 3.6): no military units; Settlers and Builders only in a Monumentality golden age, at ERA-550's reduced 20% discount (Civ VI 30%). eras-ages.md keeps Monumentality from civ6-extras.md 2 (eras-ages.md section 11) against `research/religion.md` 3.8's "no faith-bought Settlers"; the golden-age limit and the lower discount are its answer to "broken". |
| Pantheons and custom beliefs are liked: "getting your choice can certainly impact how you expand" (CFC 666703) | A permanent pantheon for everyone from 9; 16 religion beliefs, each unique per game. |
| The religion limit splits players (CFC 643066) | `1 + floor(N / 2)` religions, or one per civilization as a setup option (REL-200). |
| Late-game churn and slog (canonical ruling B12) | Pressure never decays (REL-500), so majorities settle; the religion lens never opens by itself. |

## 2. Rules

### 2.1 Faith

- **REL-010** Faith is a stockpile of each major civilization, `Civ.faith` (tenths). Other civilizations have none; their cities' faith yields are discarded.
- **REL-020** In round step 10 `faith`, each living major adds its faith total from step 2 (`CivYieldSnapshot.faith`, CITY-550) to `Civ.faith`. Faith has no cap, no decay and no upkeep.
- **REL-030** Faith comes from the sources of table 3.1, whose amounts belong to the documents named there.
- **REL-040** Faith is spent only on table 3.6's items, only when `Civ.faith` covers the price, which is deducted at once; `Civ.faith` is never negative.

### 2.2 Pantheons

- **REL-100** `FoundPantheon {belief}` is valid when: the civilization is a living major with no pantheon (`ERR_REL_PANTHEON_OWNED`); `belief` has class `pantheon` (`ERR_REL_BELIEF_CLASS`) and no civilization has chosen it (`ERR_REL_BELIEF_TAKEN`); and `Civ.faith >= PANTHEON_COST` (`ERR_REL_NOT_ENOUGH_FAITH`).
- **REL-110** Effect, in order: `PANTHEON_COST` faith is deducted; `ReligionSlice.pantheons[civ] = belief`; the belief's one-shot grants are applied (`bel.fertility_rites`: one `unit.builder` for the capital, placed by units-combat.md UNIT-080's granted-unit rule (the City Center, then distance 1 to 3, then out to distance 6; with no free tile it is lost), `UnitCreated` cause `ability`; it does not count toward TILE-600's Builder cost step, which counts only trained and bought Builders, canonical ruling A4); `PantheonFounded {civ, belief}` is emitted.
- **REL-120** `PantheonAvailable {civ}` is emitted in step 10 the first time in the game that, after faith is added, the civilization has no pantheon, at least one pantheon is untaken and `Civ.faith >= PANTHEON_COST`. The soft blocker `pantheon` (architecture.md Table 3.11b) applies while those three conditions hold.
- **REL-130** A pantheon's effects (table 3.2) apply to every city its civilization owns, whatever the city's religion, from the next `yields` step. A transferred city drops the old owner's pantheon and takes the new owner's.
- **REL-140** A pantheon is permanent, survives founding a religion, and is not required to found one. An eliminated civilization's pantheon belief stays taken (REL-100, `ERR_REL_BELIEF_TAKEN`).

### 2.3 Great Prophets and the religion limit

- **REL-200** `maxReligions` is `RELIGIONS_BASE + floor(N / 2)` with setup `religionLimit = 'standard'` and `N` with `'onePerCiv'`, where `N` is the number of majors at game start (table 3.8). It never changes.
- **REL-210** `openSlots = maxReligions - greatPeople.prophetsClaimed`. Every claim holds its slot for the rest of the game, whether or not it has been used to found a religion and whether or not its civilization is still alive (REL-290, GP-480). Because `maxReligions` is at most 4, it equals great-people.md's `prophetCap` (GP-210), so `openSlots = 0` exactly when no slot is left for the prophet offer.
- **REL-220** The k-th Great Prophet claimed in the world costs great-people.md GP-240: `PROPHET_COST_FIRST` (20) while `greatPeople.prophetsClaimed` is 0, then `PROPHET_COST_BASE + PROPHET_COST_STEP x prophetsClaimed` (45, 60, 75; canonical ruling B3). The constants belong to great-people.md (ARCH-760: `GP.PROPHET_COST_FIRST` and so on). The cost has no era-ahead factor and no per-civilization step (GP-250).
- **REL-230** A civilization **can claim** a Great Prophet when all of these hold: (a) it is a living major; (b) it has founded no religion and is not in `foundable`; (c) `openSlots >= 1`; (d) the world era index (eras-ages.md ERA-030) is at most great-people.md's `PROPHET_LAST_WORLD_ERA` (`GP.PROPHET_LAST_WORLD_ERA`). This is great-people.md's **prophet-eligible** (GP-450 with GP-210's offer); the selector `canClaimProphet` returns it.
- **REL-240** **Claim by points** is great-people.md GP-460 (round step 12.3, after GP-130 has added the round's points): while some civilization that can claim holds Great Prophet points of at least the current cost, the one with the most points (ties: GP-370's draw from the `greatPeople` stream) claims and pays the cost; the cost is re-read after each claim. REL-260 follows each claim. The prophet offer is GP-210's; prophets have no recruit or pass step (GP-460).
- **REL-250** **Claim by patronage** is great-people.md GP-400 to GP-420: `missing` per GP-410; base price faith `60 + 10 x missing`, gold `80 + 15 x missing`, with `cost.pct` effects of item class `patronage` applied (GP-420; canonical ruling B4); refusals are great-people.md's `ERR_GP_*` reasons. REL-260 follows. The 0 to 9 tenths of points left in the pool stay there and convert under REL-270.
- **REL-260** **Effects of a claim.** great-people.md GP-330 records every prophet claim, whatever its method (`points`, `gold`, `faith` or `free`): `greatPeople.prophetsClaimed += 1`, the person is marked claimed by the civilization, and `GreatPersonRecruited {civ, person, method, unit: null}` is emitted. The religion system reacts to each `GreatPersonRecruited` whose person is a Great Prophet by adding `civ` to `ReligionSlice.foundable` (kept in ascending CivId order) and emitting `ReligionFoundable {civ}`. Founding eligibility never comes from `GreatPersonAvailable`, which is a notice for non-prophet classes only (GP-360; GP-330 step 7). GP-470 (REL-280) is checked after the claim.
- **REL-270** **Unusable prophet points.** The Great Prophet class is closed for a civilization (GP-150) once it has claimed a Great Prophet (it is in `foundable` or has founded a religion), and while the prophet offer is empty (`openSlots = 0`, or the world era index is above `GP.PROPHET_LAST_WORLD_ERA`; GP-210). great-people.md converts the pool of a closed class plus that round's points to faith at `GP_FAITH_PER_POINT_PCT` (100: 1 faith per point) in round step 12.2 (GP-130), and converts lump points for a closed class at once when they are granted (GP-140). No other conversion happens: a claim, a founding or a `WorldEraStarted` converts nothing by itself, so points left after a claim stay in the pool until the next step 12.2.
- **REL-280** **Last prophet.** Arabia's free claim is great-people.md GP-470 (effect `greatPerson.reserveLastProphet`, civilizations.md CIV-600): when a claim leaves exactly one open slot with the prophet offer not empty, a living major holding the effect that has claimed no prophet claims the last one at once (method `free`, no points spent). This system only applies REL-260 to the resulting `GreatPersonRecruited`. The civilization's own prophet points then convert under REL-270.
- **REL-290** A claim never lapses or expires. An eliminated civilization leaves `foundable`, but its slot stays used: `prophetsClaimed` is never reduced and the slot never reopens (GP-480).

### 2.4 Founding a religion

- **REL-300** A civilization's **Holy City candidates** are its cities that have a complete `dist.holy_site` (active or not) or hold `won.stonehenge`, and are not already the Holy City of a founded religion (so a captured Holy City is never a candidate).
- **REL-310** `FoundReligion {religion, name, holyCity, beliefs}` is valid when: the civilization is in `foundable` (`ERR_REL_NOT_FOUNDABLE`); `religion` is a row of table 3.7 that no founded religion uses (`ERR_REL_RELIGION_TAKEN`); `name` is null, or, after `String.prototype.trim()`, is 1 to `RELIGION_NAME_MAX` UTF-16 code units long and different, compared with `String.prototype.toLowerCase()` on both sides, from every display name in table 3.7 (the chosen row's included) and every founded religion's custom name (`ERR_REL_NAME_INVALID`); `holyCity` is one of its Holy City candidates (`ERR_REL_HOLY_CITY_INVALID`); `beliefs` holds exactly one `founder` and one `follower` belief (`ERR_REL_BELIEF_CLASS`), neither in any religion (`ERR_REL_BELIEF_TAKEN`).
- **REL-320** Effect, in order: the civilization leaves `foundable`; the religion record is created (`id`, `customName` = the trimmed `name` or null, `founder`, `holyCity`, `beliefs = [founder, follower]`, `enhanced = false`, `founded = turn`); REL-330 is applied to the Holy City; followers and majority are recomputed (REL-550, cause `founding`); `ReligionFounded {civ, religion, holyCity, beliefs}` is emitted.
- **REL-330** In the Holy City, `pressure[R] = FOUNDING_PRESSURE_MULT x S`, where `S` is the sum of all the city's pressure values just before founding. With the default multiplier the new religion holds 75% of the pressure and takes the majority.
- **REL-340** A religion is permanent; its Holy City never changes, whoever owns it.
- **REL-350** A civilization's **state religion** is the religion it founded; if none, its capital's majority religion; if none, it has no state religion. City-states, Free Cities and barbarians have none.
- **REL-360** The soft blocker `foundReligion` applies while the civilization is in `foundable` and has at least one Holy City candidate. A claim never expires (REL-290), and founding is not limited by era.

### 2.5 Beliefs and enhancing

- **REL-400** There are five belief classes: `pantheon` (9 beliefs, table 3.2) and `founder`, `follower`, `worship`, `enhancer` (4 each, table 3.3). A religion holds one founder and one follower belief from its founding, and one worship and one enhancer belief once enhanced; never two of one class.
- **REL-410** Each belief belongs to at most one pantheon or religion per game; a religion never loses or swaps a belief.
- **REL-420** Founder and enhancer belief effects apply to the religion's founder while it is alive. Exception: Scripture applies to every source city carrying R, of any owner (REL-580), while R's founder is alive; its Printing Press step reads the founder's techs (REL-460); after the founder's elimination it gives 0 (REL-960). Follower belief effects apply to every city whose majority is the religion, whatever its owner (city-states and Free Cities included). Worship beliefs grant the REL-450 permission in the same cities.
- **REL-430** `EnhanceReligion {beliefs}` is valid when: the civilization founded religion R (`ERR_REL_NOT_FOUNDER`); R is not enhanced (`ERR_REL_ALREADY_ENHANCED`); the civilization owns a city with an active `bld.temple` (`ERR_REL_NO_TEMPLE`); `Civ.faith >= ENHANCE_COST` (`ERR_REL_NOT_ENOUGH_FAITH`); `beliefs` holds exactly one `worship` and one `enhancer` belief in no religion (`ERR_REL_BELIEF_CLASS`, `ERR_REL_BELIEF_TAKEN`). Effect: `ENHANCE_COST` faith is deducted, the two beliefs are appended, `enhanced = true`, and `ReligionEnhanced {civ, religion, beliefs}` is emitted.
- **REL-440** **Counts used by founder beliefs**, read from the state at the start of the `yields` step: a **following city** of R is any city, of any owner, whose majority is R; a **foreign following city** of R is a following city not owned by R's founder (civilizations.md CIV-610 counts these for Arabia); **foreign followers** of R is the sum of `followers[R]` over every city not owned by R's founder, whether or not R is that city's majority.
- **REL-450** **Worship buildings** (table 3.4) may be queued or bought with faith in a city only while its majority religion has the matching worship belief. A Holy Site holds at most one worship building (DIST-530). A completed one keeps its effects whatever the city's majority or owner becomes. Under CITY-670 a queued worship building is **blocked** (kept with its progress) while the majority lacks its belief, and **removed** if the Holy Site already holds one.
- **REL-460** Beliefs whose value depends on a tech (Tithe, Pilgrimage, Scripture; table 3.3) read whether the founder knows that tech each time the value is used.

### 2.6 Followers and pressure

- **REL-500** Every city has a `CityReligion` record whose `pressure` maps each religion ID and `none` to a non-negative integer (not tenths; ARCH-210). Pressure changes only through REL-330, REL-510, REL-520, REL-560 to REL-590, REL-660 and REL-710; it never decays.
- **REL-510** A new city's `CityReligion` record starts with `pressure = {none: NEW_CITY_PRESSURE_PER_POP x population}`, `followers = {none: population}`, `majority` null, and `inquisitionReadyTurn` and `immuneUntil` null. REL-515 creates it, for a founded city and for a city-state city created at game start alike.
- **REL-515** Religion exports `createCityReligion(state, ctx, city)` (architecture.md Table 3.1b), which creates `ReligionSlice.cities[city]` with REL-510's values for the city's current population and emits no event. Religion's reaction to `CityFounded` calls it for every founded city; city-states.md CS-080 item 4 calls it for each city-state city created at game start, which has no `CityFounded`. It runs once per city: the record then stays through every transfer (REL-950) until the city is razed (REL-970).
- **REL-520** Religion reacts to every `PopulationChanged {city, from, to}` (cities.md; architecture.md Table 3.10), which cities emits for every population change whatever its cause. When `to > from`, for each citizen of the rise in turn (growth, grants or any other cause), `GROWTH_PRESSURE` is added to the key of the city's majority religion as it was before that citizen, or to `none` if it had no majority, and REL-550 then recomputes for the population including that citizen. When `to < from`, no pressure changes and REL-550 recomputes once. Religion takes no pressure from `CityGrew`, so each rise is counted once.
- **REL-530** **Followers.** With `pop` the population and `total` the sum of all pressure values, each key `k` first gets `floor(pop x p_k / total)` citizens. The citizens left over go one each to keys in this order: larger remainder `(pop x p_k) mod total`, then larger pressure, then canonical order (`none` first, then religion IDs in ascending code-unit order). If `total` is 0, every citizen follows `none`. Followers always sum to `pop`.
- **REL-540** **Majority.** The majority is the religion R with `2 x followers[R] > pop`, or null if there is none. `none` is never a majority.
- **REL-550** Followers and majority are recomputed immediately after any change to a city's pressure, in the same rule, and in religion's reaction to `PopulationChanged` (cities.md; REL-520). When the majority changes, `CityConverted {city, from, to, cause, by}` is emitted, with `cause` `pressure`, `missionary`, `inquisition`, `founding` or `population`, and `by` the missionary's or the inquisition's civilization (otherwise null). The cause is `population` when the recompute follows a population change: a rise under REL-520, or any fall (starvation, a Settler's population cost, capture losses, or any other).
- **REL-560** **Pressure step** (round step 11 `religionSpread`). Using the majorities at the start of the step, the step computes an addition `add[C][R]` for every city C and religion R from (1) Holy City self-pressure: if C is the Holy City of R, `HOLY_CITY_SELF_PRESSURE` for R whatever C's majority; (2) passive pressure (REL-570); and (3) trade routes (REL-590). It then adds every addition at once, recomputes every city in ascending CityId (REL-550, cause `pressure`), applies missionary attrition (REL-670), and finally resets to null every `inquisitionReadyTurn` and `immuneUntil` that is at most `turn + 1`.
- **REL-570** **Passive pressure.** For every source city O other than C, with hex distance between the two City Center tiles at most `PRESSURE_RANGE` and a majority R, C gets `floor(BASE_PRESSURE x mHS x mHC x (100 + s) / 100)` for R, where `mHS = HOLY_SITE_PRESSURE_MULT` if O has an active Holy Site (DIST-030), else 1; `mHC = HOLY_CITY_PRESSURE_MULT` if O is R's Holy City, else 1; and `s` comes from REL-580. Within range, distance, water, borders and war do not reduce it.
- **REL-580** **Pressure percentages.** For a source city O carrying religion R (its majority), `s` is the sum of (a) the `religionPressure.pct` effects with `from: 'religionCities'` among R's beliefs (Scripture), while R's founder is alive, with their conditions read for the founder (REL-420, REL-460); plus (b) the `religionPressure.pct` effects with `from: 'ownStateReligionCities'` and scope `civ` collected for O's owner, when R is that owner's state religion (culture-policies.md: `pol.piety_theocracy`, +25). The same `s` applies to passive (REL-570) and route (REL-590) pressure. `religionPressure.pct` is this system's kind; loyalty.md's `loyalty.pressurePct` (LOY-120) is a different kind and never counts here.
- **REL-590** **Trade routes.** For each active route in `trade.routes` (domestic or international, any owner) between origin X and destination Y: if Y's majority is R, X gets `floor(TRADE_ROUTE_PRESSURE x (100 + s) / 100)` for R, with `s` from REL-580 for Y and R; if X's majority is R', Y gets the same amount for R' with `s` for X and R'. Route pressure ignores distance and `PRESSURE_RANGE` and is added on top of passive pressure.
- **REL-595** **Pressure breakdown.** The selector `pressureBreakdown(city)` returns a `Record<ReligionId, Breakdown>` with one entry, inserted in ascending code-unit order of the ID, for every religion R that has pressure above 0 in the city or receives a part below. It reads the current state exactly as REL-560 would if the pressure step ran now (current majorities, active routes, active Holy Sites, techs and `religionPressure.pct` effects), so each entry's `total` equals the `add[C][R]` that step would compute from the same state. Each `Breakdown` has unit `int` (whole pressure per turn, REL-500; not tenths); every part has `op: 'add'`, `pct: null`, `source: null` and a whole-pressure `value`. Parts, in this order: (1) `BD_REL_HOLY_CITY` with params `{religion: R}` and value `HOLY_CITY_SELF_PRESSURE`, when the city is R's Holy City; it carries no `city` param; (2) one `BD_REL_CITY` per source city O counted for R under REL-570, in ascending CityId, with params `{city: O, religion: R, holySite, holyCity, pct}`, where `holySite` is 1 when `mHS` applies and 0 otherwise, `holyCity` is 1 when `mHC` applies and 0 otherwise, and `pct` is O's `s` (REL-580), and with value REL-570's floored amount from O (`s` included); (3) one `BD_REL_ROUTE` per active route counted for R under REL-590, in ascending RouteId, with params `{city: P, religion: R, pct}`, where P is the route's other end (the partner city whose majority is R) and `pct` is P's `s`, and with value REL-590's floored amount. A source that is both in range and a route partner gives one part of each kind. A religion with no part has total 0 and no parts. The tooltip's hint lines (UI-830) name, once per belief or policy, every `religionPressure.pct` source counted in a part of that entry, with the sum of its counted percentages, as `BD_REL_PCT` ("Scripture +50%"); hint lines add nothing to the total. `turnsToMajority` (section 7) uses these totals as the per-turn amounts.

### 2.7 Missionaries

- **REL-600** `unit.missionary` is obtained only by `PurchaseItem {city, item: {kind: 'unit', id: 'unit.missionary'}, currency: 'faith'}`. It is never queued or bought with gold. The purchase is valid when the city has an active `bld.shrine` (`ERR_REL_NO_SHRINE`), a majority religion (`ERR_REL_NO_MAJORITY`) and a free spawn tile (CITY-650), the owner is below its cap (REL-620; `ERR_REL_MISSIONARY_CAP`), and `Civ.faith` covers the price (`ERR_CITY_NOT_ENOUGH_FAITH`).
- **REL-610** **Price** in whole faith: `max(1, floor((MISSIONARY_BASE_FAITH + MISSIONARY_FAITH_PER_ERA x max(0, eraIndex - 1)) x (100 + p) / 100))`, where `eraIndex` is the buyer's civilization era (ERA-040) and `p = max(RELIGIOUS_DISCOUNT_FLOOR, d)`, with `d` the sum of `cost.pct` effects of class `unitReligious` and currency `faith` (Holy Order -25, `pol.piety_theocracy` -25, the Piety finisher -20). Table 3.5 lists the values.
- **REL-620** **Cap.** A civilization may have at most `MISSIONARY_CAP` plus the sum of its `unitCap.flat` effects for `unit.missionary` (Holy Order +1) living Missionaries, counting every religion.
- **REL-630** On creation the religion system records `missionaries[unit] = {religion: the purchase city's majority, strength: 100}`; the unit has `MISSIONARY_CHARGES` charges. The carried religion never changes; the record goes with the unit.
- **REL-635** `missionaries[unit]` is deleted on any `UnitRemoved` of that unit, whatever its cause (`consumed`, `expired`, `killed`, `disbanded`, `eliminated` or another).
- **REL-640** **Movement and safety.** A Missionary uses the civilian slot (UNIT-120), ignores borders (UNIT-190), embarks with `abl.embark_land` and has table 3.5's statistics; it never attacks, is never attacked, has no upkeep, healing or promotions. A military unit of a civilization at war with its owner, or a barbarian, that enters its tile removes it (UNIT-760, `UnitRemoved` cause `killed`).
- **REL-650** `SpreadReligion {unit, city}` is valid when: `unit` is an own Missionary (`ERR_REL_NOT_MISSIONARY`) with `moves > 0` (`ERR_REL_NO_MOVES`); the city's City Center tile is the unit's tile or adjacent to it (`ERR_REL_SPREAD_RANGE`); and the city is not immune to the carried religion (REL-720; `ERR_REL_CITY_IMMUNE`). The target may be any city: own, another major's, a city-state's or a Free City's.
- **REL-660** **Spread effect**, in order: (1) every pressure key other than the carried religion R, `none` included, loses `floor(p_k x MISSIONARY_REDUCE_PCT / 100)`; (2) R gains `floor(MISSIONARY_SPREAD x strength / 100)`; (3) REL-550 with cause `missionary` and `by` the owner; (4) `ReligionSpread {unit, civ, city, religion, amount}` is emitted; (5) charges fall by 1 and `moves` becomes 0; (6) at 0 charges the unit is removed (`UnitRemoved` cause `consumed`). REL-940 checks for a broken promise.
- **REL-670** **Attrition**, in step 11: each Missionary on a tile owned by a major civilization other than its owner, which neither grants open borders to its owner nor is allied with it, loses `MISSIONARY_ATTRITION_PCT` strength. At strength 0 or less it is removed (`UnitRemoved` cause `expired`). There is no attrition on own, unowned, city-state or Free City tiles.

### 2.8 The Inquisition

- **REL-700** `LaunchInquisition {city}` is valid when: the city is the civilization's own; `inquisitionReadyTurn` is null or at most the current turn (`ERR_REL_INQUISITION_COOLDOWN`); some religion other than the owner's state religion has pressure above 0 in the city (`ERR_REL_NOTHING_TO_PURGE`); and `Civ.faith` covers the price (`ERR_REL_NOT_ENOUGH_FAITH`). The price is REL-610's formula with `p = max(RELIGIOUS_DISCOUNT_FLOOR, d)`, `d` the sum of `cost.pct` effects of class `inquisition` and currency `faith`. It needs no building and no religion: a civilization with no state religion purges every religion.
- **REL-710** **Effect**, in order: the price is deducted; every religion key `k` except the owner's state religion becomes `floor(p_k x INQUISITION_KEEP_PCT / 100)` (`none` and the state religion are unchanged); `inquisitionReadyTurn = turn + INQUISITION_COOLDOWN_TURNS`; `immuneUntil = turn + INQUISITION_IMMUNITY_TURNS`; REL-550 with cause `inquisition` and `by` the civilization; `InquisitionLaunched {city, civ}` is emitted.
- **REL-720** **Immunity.** While `turn < immuneUntil`, `SpreadReligion` into the city is refused for every religion other than the city owner's state religion at the time of the spread. Passive and route pressure are unaffected. Cooldown and immunity stay with the city through a change of owner.

### 2.9 Faith purchases

- **REL-800** Table 3.6 is the complete list of what faith buys. Nothing else may be bought with faith: no district, wonder, project, repair, tile, military unit, Trader, Settler or Builder (except the Monumentality golden bonus, ERA-550).
- **REL-810** Faith prices are the same for every civilization and difficulty level. Difficulty changes only AI faith income (canonical ruling B5, victory-flow.md).
- **REL-820** `bld.shrine` and `bld.temple` may be bought with faith in any city where they could be bought with gold (DIST-500), at CITY-710's price. This system provides the permission as a `purchase.allow` effect with source kind `system`.
- **REL-830** Worship buildings (REL-450) and, under `bel.jesuit_education`, the buildings of `dist.campus`, `dist.seowon`, `dist.theater_square` and `dist.acropolis` may be bought with faith at CITY-710's price, in cities whose majority religion has the belief, when DIST-500's other conditions hold.
- **REL-840** Faith prices that come from a formula (CITY-710, REL-610, patronage) take the `cost.pct` effects for currency `faith`. The pantheon and Enhance Religion prices are fixed and take none.

### 2.10 Effects on other systems

- **REL-900** **Loyalty.** loyalty.md LOY-230 computes religion's loyalty term (`LOYALTY_RELIGION_OWN`, `LOYALTY_RELIGION_OTHER`, shown as `BD_LOY_RELIGION`) from this system's selectors `foundedReligion(civ)` (the religion the civilization founded, or null) and `majority(city)` (REL-540). This system provides no `loyalty.flat` effect.
- **REL-910** **Amenities and housing.** Religion's only amenity and housing effects are `bel.river_goddess` (+2 amenities, +2 housing), `bld.stupa` (+1 amenity) and `bel.feed_the_world` (+1 housing per Shrine and per Temple). Religion does not affect war weariness.
- **REL-920** **Shared faith.** Two major civilizations with the same non-null state religion each hold the live attitude modifier `attitude.shared_faith` toward the other (table 3.11).
- **REL-930** **Conversion grievances.** When `CityConverted` has cause `missionary`, its city is owned by a major V, `by` is another major A, and `to` is not null and is not V's state religion (REL-350, as it was just before the conversion), V records `attitude.converted_our_cities` toward A. If the city is the Holy City of the religion V founded, V instead records `attitude.converted_our_holy_city`. Passive, route, founding, population and inquisition conversions never count, nor does a spread that leaves the city with no majority or converts it to V's own state religion. Values and durations are in table 3.11. diplomacy.md's `promise.stop_converting` trigger counts only these qualifying conversions.
- **REL-940** **Promise.** After such a conversion, V may ask A for `promise.stop_converting` (ai.md decides when). While the promise runs, any `SpreadReligion` by A into a city owned by V is valid but breaks the promise (diplomacy.md applies the consequences). The UI warns before the command is sent.
- **REL-950** **Transfer of a city** (capture, liberation, revolt, joining, cession): pressure, followers, majority, worship buildings and Missionary records are unchanged; a Holy City stays its religion's Holy City and cannot be razed (CITY-830); founder beliefs stay with the founder; the pantheon changes under REL-130.
- **REL-960** **Elimination.** The civilization's religion persists; its founder and enhancer effects end (Scripture included, REL-420); its pantheon belief stays taken (REL-140); if it is in `foundable` it leaves it, and its slot stays used (REL-290).
- **REL-970** A razed city's `CityReligion` record is deleted; the religion limit is unaffected.
- **REL-980** **City-states and Free Cities** take part in pressure as both source and target and count toward founder beliefs. They never found pantheons or religions, buy Missionaries or launch Inquisitions. Religious city-state bonuses are city-states.md's.
- **REL-990** **Era score.** eras-ages.md rows 8 to 11 read `PantheonFounded`, `ReligionFounded`, `ReligionEnhanced` and `CityConverted`. **Tech.** The Theology eureka reads `ReligionFounded` (technology.md 3.4).

## 3. Data tables

### 3.1 Faith sources (REL-030)

| Source | Amount | Owner |
|---|---|---|
| `bld.palace` | +1 in the capital | CITY-100 |
| Holy Site adjacency | rows H1 to H4: natural wonder +2, Mountain +1, Woods +0.5, district +0.5 | DIST table 3.2 |
| Holy Site specialists | +2 each | DIST table 3.1 |
| `bld.shrine`; `bld.temple` | +2; +4 | DIST table 3.4 |
| Worship buildings | +3 each | table 3.4 |
| `won.stonehenge`; `won.oracle`; `won.angkor_wat` | +2; +1; +2 | DIST table 3.5 |
| `nw.crater_lake`; `nw.uluru` | 5 on its tile; +2 on adjacent tiles | world.md |
| `res.incense`, `res.dyes`, `res.pearls` | +1 on the tile | tiles-improvements.md |
| Pantheons `bel.stone_circles`, `bel.earth_spirits`, `bel.sacred_path` | table 3.2 | this document |
| Founder belief `bel.pilgrimage` | table 3.3 | this document |
| International trade routes | +1 per Holy Site at the destination | trade.md |
| Religious city-states | per envoy level | city-states.md |
| `proj.holy_site_prayers` | 25% of production as faith | DIST table 3.6 |
| Points of a closed great-person class, every class (Great Prophet: REL-270) | 1 faith per point (`GP_FAITH_PER_POINT_PCT` 100) | GP-150 (step 12.2, GP-130; lump points GP-140) |
| Free great person with every non-prophet offer empty | `GP_BASE_COST_MODERN` (265) faith | GP-500 |
| `won.stonehenge` when no prophet is possible | `STONEHENGE_FALLBACK_FAITH` (60), once | DIST-880 |
| Tribal village `reward.faith` | `VILLAGE_FAITH` (15), era-scaled | world.md WORLD-550 |
| Pillage of a Holy Site or its buildings | faith loot | DIST-650 |
| Piety policies; `bld.madrasa` | as listed there | culture-policies.md; civilizations.md |

### 3.2 Pantheons (class `pantheon`; REL-100 to REL-140)

Every effect applies in every city the pantheon's civilization owns (REL-130), and the tile effects on every tile those cities own (table 3.9, tile targets). "Active" means DIST-030. Every encoding names its ARCH EffectScope; the source is `{kind: 'pantheon', id, civ}`.

| ID | Name | Exact effect | Encoding (kind {params}, scope; conditions) |
|---|---|---|---|
| `bel.earth_spirits` | Earth Spirits | +1 faith in the city for each tile adjacent to its active Holy Site whose base terrain is Desert, Tundra or Snow and whose relief is not Mountain | `yield.perDistrictNeighbour {district: dist.holy_site, terrains: [ter.desert, ter.tundra, ter.snow], excludeMountain: true, yield: faith, amount: 1}`, scope `allCities` |
| `bel.sacred_path` | Sacred Path | +1 faith for each tile adjacent to the city's active Holy Site with `feat.rainforest` or `feat.marsh` | `yield.perDistrictNeighbour {district: dist.holy_site, features: [feat.rainforest, feat.marsh], yield: faith, amount: 1}`, scope `allCities` |
| `bel.stone_circles` | Stone Circles | +2 faith on each tile with an unpillaged `imp.quarry` | `yield.flat {yield: faith, amount: 2}`, scope `allCities` (tile targets); `tile.improvement {improvement: imp.quarry}` (TILE-230) |
| `bel.fertility_rites` | Fertility Rites | +10% growth (food toward growth) in every city; one free `unit.builder` in the capital when chosen | `growth.pct {pct: 10}`, scope `allCities`; `grant {unit: unit.builder}`, scope `capital` (one-shot, REL-110) |
| `bel.river_goddess` | River Goddess | +2 amenities and +2 housing in each city whose active Holy Site has a river on any edge of its tile | `amenity.flat {amount: 2}` and `housing.flat {amount: 2}`, scope `allCities`; `city.holySiteOnRiver` |
| `bel.city_patron_goddess` | City Patron Goddess | +25% production toward district items (specialty districts and the Aqueduct) in cities with no complete specialty district | `production.pct {class: district, pct: 25}`, scope `allCities`; `city.noSpecialtyDistrict` |
| `bel.divine_spark` | Divine Spark | +1 great-person point per turn of its class from each active Holy Site, Campus (or Seowon) and Theater Square (or Acropolis) | `gpp.perDistrict {amount: 1, districts: [dist.holy_site, dist.campus, dist.theater_square]}`, scope `allCities` (uniques count as the type they replace) |
| `bel.god_of_the_forge` | God of the Forge | +25% production toward Ancient- and Classical-era military units (REG-130 era; ERA-060 definition) | two effects, `production.pct {class: unitLand, pct: 25}` and `production.pct {class: unitNaval, pct: 25}`, each scope `allCities` with `item.era {in: [era.ancient, era.classical]}` |
| `bel.god_of_the_sea` | God of the Sea | +1 production on each tile with an unpillaged `imp.fishing_boats` | `yield.flat {yield: production, amount: 1}`, scope `allCities` (tile targets); `tile.improvement {improvement: imp.fishing_boats}` |

### 3.3 Religion beliefs (REL-400 to REL-460)

Founder and enhancer effects have the source `{kind: 'belief', id, civ: founder}`; follower and worship effects are supplied by the religion system's effect provider for each following city, with the source `{kind: 'belief', id, civ: null, city}` (REL-420).

| ID | Class | Exact effect | Applies to | Encoding (kind {params}, scope; conditions) |
|---|---|---|---|---|
| `bel.tithe` | founder | +2 gold per following city of the religion; +3 per following city once the founder knows `tech.theology` | founder (empire gold) | `yield.perFollowingCity {yield: gold, amount: 2}`, scope `civ`; `yield.perFollowingCity {yield: gold, amount: 1}`, scope `civ`, with `owner.knowsTech {tech: tech.theology}` |
| `bel.pilgrimage` | founder | +2 faith per following city; +3 once the founder knows `tech.theology` | founder (empire faith) | as Tithe, `yield: faith` |
| `bel.world_church` | founder | +1 culture per `FOUNDER_FOREIGN_FOLLOWERS_PER_POINT` foreign followers, floored | founder (empire culture) | `yield.perForeignFollowers {yield: culture, per: FOUNDER_FOREIGN_FOLLOWERS_PER_POINT}`, scope `civ` |
| `bel.cross_cultural_dialogue` | founder | +1 science per `FOUNDER_FOREIGN_FOLLOWERS_PER_POINT` foreign followers, floored | founder (empire science) | `yield.perForeignFollowers {yield: science, per: FOUNDER_FOREIGN_FOLLOWERS_PER_POINT}`, scope `civ` |
| `bel.work_ethic` | follower | +2 production for an active Shrine and +4 production for an active Temple (+6 with both) | each following city | `yield.flat {yield: production, amount: 2}`, scope `thisCity`, with `city.hasActiveBuilding {building: bld.shrine}`; `yield.flat {yield: production, amount: 4}`, scope `thisCity`, with `city.hasActiveBuilding {building: bld.temple}` |
| `bel.choral_music` | follower | +2 culture for an active Shrine and +4 culture for an active Temple | each following city | as Work Ethic, `yield: culture` |
| `bel.feed_the_world` | follower | Active Shrine: +2 food, +1 housing. Active Temple: +4 food, +1 housing | each following city | as Work Ethic with `yield: food` (amounts 2 and 4), plus `housing.flat {amount: 1}`, scope `thisCity`, once with each of the two building conditions |
| `bel.jesuit_education` | follower | Campus, Seowon, Theater Square and Acropolis buildings may be bought with faith (REL-830) | each following city | `purchase.allow {districts: [dist.campus, dist.theater_square], currency: faith}`, scope `thisCity` (uniques included) |
| `bel.meeting_house` | worship | `bld.meeting_house` may be built or faith-bought | each following city | `purchase.allow {items: [bld.meeting_house], currency: faith}`, scope `thisCity`, and the build permission of REL-450 |
| `bel.wat` | worship | `bld.wat` | each following city | as above, `items: [bld.wat]` |
| `bel.dar_e_mehr` | worship | `bld.dar_e_mehr` | each following city | as above, `items: [bld.dar_e_mehr]` |
| `bel.stupa` | worship | `bld.stupa` | each following city | as above, `items: [bld.stupa]` |
| `bel.scripture` | enhancer | Passive and route pressure carried for the religion +25%; +50% once the founder knows `tech.printing_press` | every source city of the religion, of any owner, while the founder lives (REL-420, REL-580) | `religionPressure.pct {pct: 25, from: religionCities}`, scope `civ`; `religionPressure.pct {pct: 25, from: religionCities}`, scope `civ`, with `owner.knowsTech {tech: tech.printing_press}` (REL-580 reads both from the belief, not from the founder's own cities) |
| `bel.holy_order` | enhancer | Missionary and Inquisition faith prices -25%; Missionary cap +1 | founder | `cost.pct {class: unitReligious, currency: faith, pct: -25}` and `cost.pct {class: inquisition, currency: faith, pct: -25}`, scope `allCities`; `unitCap.flat {unit: unit.missionary, amount: 1}`, scope `civ` |
| `bel.defender_of_the_faith` | enhancer | +3 combat strength for the founder's military units when defending on a tile owned by a city whose majority is the religion and whose owner is the founder or allied with it | founder's units | `combat.strength {amount: 3}`, scope `units`; `combat.role {is: defend}`, `tile.followsOwnReligion {owner: friendly}` |
| `bel.crusade` | enhancer | +5 combat strength for the founder's military units when attacking a unit, city or Encampment on a tile owned by a city whose majority is the religion and whose owner is not the founder | founder's units | `combat.strength {amount: 5}`, scope `units`; `combat.role {is: attack}`, `combat.targetFollowsOwnReligion {owner: foreign}` |

### 3.4 Worship buildings (REL-450)

Holy Site tier 3. Each needs an active `bld.temple` in the same Holy Site. Like every Holy Site building it gives 1 specialist slot and +1 Great Prophet point (DIST-400, DIST-410). Faith price with no progress: `2 x 150 = 300` (CITY-710 with `FAITH_PER_PRODUCTION` 2).

| ID | Belief | Cost (production) | Maint. (gold) | Effects (`thisCity`) |
|---|---|---|---|---|
| `bld.meeting_house` | `bel.meeting_house` | 150 | 2 | +3 faith, +3 production |
| `bld.wat` | `bel.wat` | 150 | 2 | +3 faith, +3 science |
| `bld.dar_e_mehr` | `bel.dar_e_mehr` | 150 | 2 | +3 faith, +3 culture |
| `bld.stupa` | `bel.stupa` | 150 | 2 | +3 faith, +1 amenity |

### 3.5 Missionary and Inquisition

| Field | `unit.missionary` |
|---|---|
| Class; layer | `uclass.religious`; civilian slot |
| Obtained | faith purchase only (REL-600); `goldPurchase: false`, not queueable |
| Charges | `MISSIONARY_CHARGES` (2) |
| Movement; sight; upkeep | 4; 2; 0 (units-combat.md table 3.2) |
| Embarks with | `abl.embark_land` |
| Spread | +400 x strength / 100 for its religion; every other key -25% (REL-660) |
| Strength | starts 100; -25 per turn under REL-670 |
| Captured | removed (REL-640) |

Missionary and Inquisition faith prices by the buyer's era (REL-610):

| eraIndex | 0 Ancient | 1 Classical | 2 Medieval | 3 Renaissance | 4 Industrial | 5 Modern |
|---|---|---|---|---|---|---|
| Base | 120 | 120 | 150 | 180 | 210 | 240 |
| With Holy Order (-25%) | 90 | 90 | 112 | 135 | 157 | 180 |
| Floor (`RELIGIOUS_DISCOUNT_FLOOR`, -50%) | 60 | 60 | 75 | 90 | 105 | 120 |

### 3.6 Faith purchases (complete list; REL-800)

| Item | Price (whole faith) | Where and who | Rule |
|---|---|---|---|
| Pantheon | `PANTHEON_COST` (20), fixed | any major without one | REL-100 |
| Enhance Religion | `ENHANCE_COST` (240), fixed | founder with an active Temple | REL-430 |
| Great-person patronage, every class, Great Prophet included | `60 + 10 x missing points`, `cost.pct` faith applies | great-people.md (Prophet: REL-250) | great-people.md |
| `unit.missionary` | table 3.5 | city with an active Shrine and a majority religion; cap | REL-600 to REL-620 |
| Inquisition | table 3.5 | own city | REL-700 |
| `bld.shrine`, `bld.temple` | CITY-710 (2 per remaining production) | any city where gold purchase is allowed | REL-820 |
| Worship buildings | CITY-710 | city whose majority has the worship belief | REL-450, REL-830 |
| Campus, Seowon, Theater Square, Acropolis buildings | CITY-710 | city whose majority has `bel.jesuit_education` | REL-830 |
| Walls, City Center and Encampment buildings | CITY-710 | suzerain of `cs.jerusalem` | city-states.md |
| `unit.settler`, `unit.builder` | ERA-550 | Golden age with `ded.monumentality` | eras-ages.md |

### 3.7 Religion pool (`religions.json`; REG-070 kind `religion`)

The pool keeps Civ VI's real-world religion names, and every row has a custom-name option (canonical ruling F6). The founder picks one unused row and may give a custom name in `FoundReligion.name` (REL-310); it is stored as `Religion.customName` (REL-320) and, when not null, is shown instead of the row's display name wherever the founded religion is named (screens, tooltips and notifications), while the row's ID, symbol and lens colour stay. The symbol art is keyed by ID (REG-060). The lens tint is shown together with the symbol, so colour is never the only cue.

| ID | Display name | Lens colour |
|---|---|---|
| `religion.buddhism` | Buddhism | `#F2C14E` |
| `religion.christianity` | Christianity | `#8E6BBF` |
| `religion.confucianism` | Confucianism | `#D1495B` |
| `religion.hinduism` | Hinduism | `#F28C28` |
| `religion.islam` | Islam | `#2E9E5B` |
| `religion.judaism` | Judaism | `#3A7BD5` |
| `religion.taoism` | Taoism | `#20B2AA` |
| `religion.zoroastrianism` | Zoroastrianism | `#8C5A3C` |

### 3.8 Religion slots and prophet costs (REL-200, REL-220; costs from great-people.md GP-240)

Claims never lapse (REL-290), so a game uses exactly one cost per slot.

| Majors at start | `standard` slots | `onePerCiv` slots | Prophet costs used (standard; GP-240) |
|---|---|---|---|
| 2 | 2 | 2 | 20, 45 |
| 3 | 2 | 3 | 20, 45 (60 with `onePerCiv`) |
| 4 | 3 | 4 | 20, 45, 60 (75 with `onePerCiv`) |

### 3.9 Effect and condition kinds introduced here (ARCH-470)

| Kind | Parameters | True when / applies |
|---|---|---|
| `yield.perDistrictNeighbour` (effect) | district, `terrains` or `features`, `excludeMountain`, yield, amount | city gets amount per neighbour of its active district that matches |
| `yield.perFollowingCity` (effect, scope `civ`) | yield, amount | founder gets amount x following cities (REL-440) |
| `yield.perForeignFollowers` (effect, scope `civ`) | yield, `per` | founder gets `floor(foreign followers / per)` |
| `religionPressure.pct` (effect, scope `civ`) | `pct`, `from`: `religionCities` or `ownStateReligionCities` | religious pressure only (REL-580); distinct from loyalty.md's `loyalty.pressurePct` (LOY-120) |
| `gpp.perDistrict` (DIST kind, DIST table 3.10) | amount, optional `districts` list | only listed district types count (Divine Spark) |
| `city.hasActiveBuilding` (condition) | building | the city has that building, active (DIST-470) |
| `city.holySiteOnRiver` (condition) | — | the city's active Holy Site tile has a river on any edge |
| `city.noSpecialtyDistrict` (condition) | — | the city has no complete specialty district (ERA-060) |
| `owner.knowsTech` (condition) | tech | the source civilization knows the tech |
| `item.era` (condition) | `in`: era list | the produced item's REG era is listed |
| `tile.followsOwnReligion` (condition) | `owner: friendly` | combatant's tile is owned by a city with majority = the source civilization's founded religion, owned by that civilization or its ally |
| `combat.targetFollowsOwnReligion` (condition) | `owner: foreign` | opponent's tile is owned by such a city not owned by the source civilization |

Item class `inquisition` is added to cities.md table 3.16 for `cost.pct` (currency `faith` only).

**Tile targets.** An effect with a city scope (`allCities`, `thisCity`, `capital`) applies to a tile target `{kind: 'tile', tile, civ}` (TILE-200) exactly when the tile is owned by a city in that scope. Stone Circles and God of the Sea use it with `allCities`, so they reach every tile their civilization's cities own (architecture.md 3.8, tile targets).

### 3.10 Ruleset fields

| Definition (file) | Fields |
|---|---|
| `BeliefDef` (`beliefs.json`) | `id`; `class` (`pantheon`, `founder`, `follower`, `worship`, `enhancer`); `effects`; `worshipBuilding` (worship class only); `aiTags` (list, read by ai.md) |
| `ReligionDef` (`religions.json`) | `id`; `colour` (hex) |
| `unit.missionary` in `units.json` | `charges: 2`; `goldPurchase: false`; `buildable: false`; `faithPrice: 'religion'` (price from REL-610) |

### 3.11 Diplomacy modifiers and promise (REG-070 kinds that diplomacy.md creates with these values)

| ID | Shown text | Value | Duration / decay | Rule |
|---|---|---|---|---|
| `attitude.shared_faith` | "Shares our faith" | +3 | live while the state religions match | REL-920 |
| `attitude.converted_our_cities` | "Converted our cities" | -2 per qualifying conversion, total capped at -6 | each instance expires 30 turns after the conversion | REL-930 |
| `attitude.converted_our_holy_city` | "Converted our Holy City" | -8 | expires 50 turns after the conversion; a repeat restarts the 50 turns | REL-930 |
| `promise.stop_converting` | "Stop converting our cities" | accept: 20 turns, kept +5; refuse: grievance 10, -6; break: grievance 40, -10 | per diplomacy.md promise rules | REL-940 |

### 3.12 Refusal reasons and events

| Kind | Items |
|---|---|
| Refusals | `ERR_REL_PANTHEON_OWNED`, `ERR_REL_BELIEF_CLASS`, `ERR_REL_BELIEF_TAKEN`, `ERR_REL_NOT_ENOUGH_FAITH`, `ERR_REL_NOT_FOUNDABLE`, `ERR_REL_RELIGION_TAKEN`, `ERR_REL_NAME_INVALID`, `ERR_REL_HOLY_CITY_INVALID`, `ERR_REL_NOT_FOUNDER`, `ERR_REL_ALREADY_ENHANCED`, `ERR_REL_NO_TEMPLE`, `ERR_REL_NO_SHRINE`, `ERR_REL_NO_MAJORITY`, `ERR_REL_MISSIONARY_CAP`, `ERR_REL_NOT_MISSIONARY`, `ERR_REL_NO_MOVES`, `ERR_REL_SPREAD_RANGE`, `ERR_REL_CITY_IMMUNE`, `ERR_REL_INQUISITION_COOLDOWN`, `ERR_REL_NOTHING_TO_PURGE` |
| Events | `PantheonAvailable`, `PantheonFounded`, `ReligionFoundable`, `ReligionFounded`, `ReligionEnhanced`, `CityConverted`, `ReligionSpread`, `InquisitionLaunched` |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `PANTHEON_COST` | 20 | faith | 15 to 30 | Civ VI 25 x 0.8 (religion.md 3.2) |
| `RELIGIONS_BASE` | 1 | religions | fixed | Civ VI, Unciv `1 + floor(N/2)` |
| `ENHANCE_COST` | 240 | faith | 180 to 300 | Civ V second prophet 300 x 0.8 |
| `RELIGION_NAME_MAX` | 24 | UTF-16 code units | fixed | design (`CITY_NAME_MAX` style) |
| `BASE_PRESSURE` | 8 | pressure per turn | 6 to 10 | Civ V 6 / 0.8 |
| `HOLY_SITE_PRESSURE_MULT` | 2 | multiplier | 1 to 3 | Civ VI |
| `HOLY_CITY_PRESSURE_MULT` | 2 | multiplier | 1 to 3 | Civ V/VI Holy City |
| `HOLY_CITY_SELF_PRESSURE` | 40 | pressure per turn | 24 to 48 | Civ V 5 x base |
| `PRESSURE_RANGE` | 10 | tiles | 8 to 12 | Civ V/VI; BBG 12 |
| `TRADE_ROUTE_PRESSURE` | 8 | pressure per turn, each way | 4 to 16 | Civ V BNW (route counts as a city in range) |
| `GROWTH_PRESSURE` | 100 | pressure per citizen | 50 to 150 | Unciv; Civ V atheism |
| `NEW_CITY_PRESSURE_PER_POP` | 100 | pressure per citizen | 50 to 150 | Unciv |
| `FOUNDING_PRESSURE_MULT` | 3 | multiplier | 2 to 4 | Civ V "most citizens convert" |
| `MISSIONARY_BASE_FAITH` | 120 | faith | 90 to 150 | Civ VI 150 x 0.8 |
| `MISSIONARY_FAITH_PER_ERA` | 30 | faith per era after Classical | 20 to 40 | Civ V era steps, flattened |
| `MISSIONARY_CHARGES` | 2 | spreads | 2 to 3 | Civ V |
| `MISSIONARY_SPREAD` | 400 | pressure | 300 to 500 | design: two spreads flip an uncontested size-8 city |
| `MISSIONARY_REDUCE_PCT` | 25 | % of each other key | 10 to 35 | Civ VI Apostle |
| `MISSIONARY_CAP` | 2 | living units | 1 to 3 | player proposals; Vox Populi 3 |
| `RELIGIOUS_DISCOUNT_FLOOR` | -50 | % (lowest `p` in REL-610 and REL-700) | -60 to -40 | design; `research/religion.md` 3.10 ("obscenely cheap") |
| `MISSIONARY_ATTRITION_PCT` | 25 | strength per turn | 15 to 35 | Civ V -250 of 1000 |
| `INQUISITION_KEEP_PCT` | 25 | % kept | 10 to 50 | Civ VI GS removes 75% |
| `INQUISITION_COOLDOWN_TURNS` | 10 | turns | 6 to 15 | religion.md 3.2 |
| `INQUISITION_IMMUNITY_TURNS` | 10 | turns | 5 to 15 | religion.md 3.2 |
| `FOUNDER_FOREIGN_FOLLOWERS_PER_POINT` | 4 | foreign followers per yield | 3 to 6 | Civ VI GS 4; base game 5; BBG 3 |

Prophet costs and the prophet cut-off era are great-people.md's constants (`PROPHET_COST_FIRST`, `PROPHET_COST_BASE`, `PROPHET_COST_STEP`, `PROPHET_LAST_WORLD_ERA`); religion's loyalty values are loyalty.md's (`LOYALTY_RELIGION_OWN`, `LOYALTY_RELIGION_OTHER`). Rules here read them from those namespaces (ARCH-760).

## 5. Edge cases

- **Same-step race for the last slot.** The civilization with more points claims (REL-240, GP-460); the other keeps its points in the pool until the next step 12.2, where they and that round's points become faith (REL-270, GP-130). It founds nothing, since a claim never lapses (REL-290).
- **Claim with no Holy City candidate** (the only Holy Site city was captured; Arabia's free claim). The civilization keeps the slot; the blocker shows once it has a candidate (REL-360). AI planners build a Holy Site at once.
- **Stonehenge.** DIST-880 grants exactly the missing points; great-people.md claims the prophet at once when the grant is applied in the production step (GP-140), and REL-260 follows in the same reaction. A civilization that can no longer claim gets `STONEHENGE_FALLBACK_FAITH` instead (DIST-880). The Stonehenge city is a Holy City candidate even without a Holy Site.
- **Eliminated civilization with an unused claim.** It leaves `foundable`; its slot stays used and the cost ladder does not step back (REL-290, GP-480).
- **Holy City captured.** It stays the Holy City and keeps its +40 self-pressure; it cannot become the captor's Holy City (REL-300). A captor that founded another religion takes loyalty.md's -3 there until it converts (LOY-230); Inquisitions there are pulled back by the self-pressure.
- **Population fall.** A fall can remove a majority (test 18): `CityConverted` has cause `population`, which never creates a grievance (REL-930).
- **Missionary carrying the victim's religion.** A buys a Missionary where V's state religion is the majority and converts a V city to it: no grievance, and the conversion does not let V ask for `promise.stop_converting` (REL-930). While such a promise already runs, the spread still breaks it (REL-940).
- **City with no majority.** No follower effects, no outgoing pressure, no Missionary purchase; worship buildings already built keep working.
- **Open borders end, or war starts, with a Missionary inside.** Attrition starts at the next step 11; in war, enemy military units may remove it.
- **Inquisition without a state religion** cuts every religion to 25% and then blocks every religion's Missionaries for 10 turns. With a state religion, that religion is kept even where the city follows another.
- **A Jesuit Education city converts.** Its faith purchases of Campus and Theater Square buildings are refused from then on (`ERR_CITY_NOT_PURCHASABLE`).
- **Follower ties.** Population 2 with `none`, Buddhism and Islam at 100 each gives `none` 1, Buddhism 1 (REL-530's canonical order).
- **A Missionary bought where a rival's religion is the majority** carries that religion and counts against the buyer's cap.

## 6. Interactions

- **cities.md (CITY):** faith yields and `Breakdown`s (CITY-530 to CITY-550); purchases and faith price (CITY-700 to CITY-720, `FAITH_PER_PRODUCTION`); CITY-670's blocked and removed worship cases (REL-450); religion's reactions to `CityFounded` (REL-515) and to `PopulationChanged` (REL-520, REL-550), which cities emits for every population change (growth, grants, starvation, a Settler's cost, capture and `setPopulation`), never to `CityGrew`; Holy Cities cannot be razed (CITY-830); transfer keeps religion (CITY-810); River Goddess, Stupa and Feed the World rows (tables 3.7, 3.8); table 3.16's class `inquisition`.
- **districts-buildings-wonders.md (DIST):** Holy Site adjacency and activity (DIST-030, table 3.2); Shrine and Temple; worship buildings (DIST-530); Holy Site great-person points (DIST-400); Stonehenge (DIST-880); Holy Site Prayers; `gpp.perDistrict` with its optional `districts` list (DIST table 3.10).
- **great-people.md (GP):** owns every prophet claim; this document defers to it: points and roster; the prophet offer (GP-210) and costs with their constants (GP-240); prophet-eligible (GP-450 = REL-230); claims by points (GP-460), patronage (GP-400 to GP-420, `ERR_GP_*` refusals) and Arabia's last prophet (GP-470); recording (GP-330); slots that never reopen (GP-480); point conversion (GP-130, GP-140, GP-150); the same-turn tie rule (GP-370); Oracle's patronage discount. Religion reacts to a prophet's `GreatPersonRecruited` (REL-260), as GP-330 step (7) states; `GreatPersonAvailable` (GP-360) has no prophet case.
- **units-combat.md (UNIT):** Missionary row of table 3.2; UNIT-120, UNIT-190, UNIT-760; Defender of the Faith and Crusade as `combat.strength` (UNIT-530) with table 3.9's conditions.
- **loyalty.md (LOY):** LOY-230 reads `foundedReligion` and `majority` (REL-900); this system provides no `loyalty.flat`. loyalty.md's own pressure kind is `loyalty.pressurePct` (LOY-120), unrelated to `religionPressure.pct`. **diplomacy.md (DIP):** table 3.11; reads `CityConverted.by`; `promise.stop_converting`'s trigger counts only REL-930's qualifying conversions; open borders and alliances for REL-670. **trade.md (TRADE):** active routes (REL-590); route faith from Holy Sites.
- **eras-ages.md (ERA):** civilization era for prices (ERA-040); world era (ERA-030) for the prophet cut-off (`GP.PROPHET_LAST_WORLD_ERA`); moments rows 8 to 11; ERA-550.
- **culture-policies.md (POL):** `pol.piety_theocracy` uses `religionPressure.pct {pct: 25, from: ownStateReligionCities}` (scope `civ`; passive and route pressure for the owner's state religion, REL-580) and `cost.pct` -25 for `unitReligious` and `inquisition`; the Piety finisher's `cost.pct` -20 covers faith purchases, the Inquisition and patronage. REL-610's floor applies to the Missionary and Inquisition prices. **civilizations.md (CIV):** `greatPerson.reserveLastProphet` (GP-470, CIV-600); Arabia's per-foreign-following-city bonus (CIV-610, counted from REL-440's foreign following cities); Arabia's own prophet points convert at the next step 12.2 (REL-270, GP-470; CIV-600 and its test 12 agree). **city-states.md (CS):** CS-080 item 4 calls `createCityReligion` (REL-515) for each city-state city; REL-980; Jerusalem; religious city-state faith.
- **technology.md (TECH):** Theology eureka; the Theology and Printing Press steps of table 3.3. **tiles-improvements.md (TILE):** `tile.improvement` (TILE-230); the Fertility Rites Builder. **victory-flow.md (VIC):** setup option `religionLimit`; AI faith multiplier (ruling B5). **ai.md:** section 8. **ui-ux.md (UI):** section 7's screens; UI-810 draws the religion lens's arrows from the `params.city` of REL-595's `BD_REL_CITY` and `BD_REL_ROUTE` parts, and UI-830 expands those parts into the named city's entry for the same religion.
- **architecture.md (ARCH):** `ReligionSlice` and `CityReligion`, `Civ.faith`; commands `FoundPantheon`, `FoundReligion`, `EnhanceReligion`, `SpreadReligion`, `LaunchInquisition`, `PurchaseItem`; table 3.12's events, with `CityConverted.by` and its `'population'` cause (REL-550), `ReligionSpread.civ` and `ItemPurchased.unit` (REL-630) in Table 3.10; Table 3.1b's religion export `createCityReligion(state, ctx, city)` (REL-515; city-states.md CS-080 item 4); religion's reactions to `CityFounded` (REL-515) and to cities' `PopulationChanged` (REL-520, REL-550; Table 3.10); round steps 10 and 11, and in Table 3.11 step 12 the reaction to a Great Prophet's `GreatPersonRecruited` (REL-260), never to `GreatPersonAvailable`; blockers `pantheon` and `foundReligion` (with REL-360's candidate condition); in 3.8, the family `religionPressure.pct` (REL-580; loyalty.md's `loyalty.pressurePct` is a separate kind), the `cost.pct` class `inquisition` and the tile reach of city scopes (table 3.9, tile targets). Table 3.9's other kinds are this document's add-only files (ARCH-470). architecture.md already carries all of these; this document requests no further contract change.

## 7. Player-facing information

- **Faith counter** (top bar): stockpile and income; the tooltip is the empire faith `Breakdown`, one part per city plus civ parts such as `BD_REL_PILGRIMAGE` ("Pilgrimage: 7 cities x 3 +21") and `BD_REL_PROPHET_POINTS` ("Prophet points converted +4").
- **Religion screen:** each religion's symbol, name, founder, Holy City, beliefs with effects and following cities; open slots ("1 of 3 religions left"); the next prophet cost and every known civilization's prophet points; known pantheons; the faith purchase list with prices.
- **City panel, Religion tab:** followers per key (bar), majority, and per religion the stock and the per-turn `Breakdown` of REL-595 (whole pressure per turn): `BD_REL_HOLY_CITY` ("Holy City +40", params `{religion}`), `BD_REL_CITY` ("Kyoto (Holy City, Holy Site) +32", params `{city: <Kyoto's CityId>, religion, holySite: 1, holyCity: 1, pct: 0}`; with Scripture and Printing Press "Kyoto (Holy City, Holy Site, +50%) +48" with `pct: 50`), `BD_REL_ROUTE` ("Trade route with Nara +8", params `{city: <Nara's CityId>, religion, pct: 0}`), and the hint line `BD_REL_PCT` ("Scripture +50%"). A `BD_REL_CITY` or `BD_REL_ROUTE` part expands (UI-830) into `pressureBreakdown(params.city)`'s entry for the same religion. **Turns to majority** for the strongest non-majority religion: the smallest n from 1 to 99 at which REL-530 and REL-540 would give it the majority if REL-595's per-turn totals and the population stayed unchanged, else "never". The Inquisition button shows price, cooldown, immunity turns left and the followers after the purge.
- **Founding, enhance and pantheon dialogs:** untaken beliefs with exact effects and a 30-turn yield estimate for the player's empire; for founding, the Holy City candidates with the cities each reaches within 10 tiles, the pool names and an optional custom name.
- **Missionary panel:** carried religion, strength, charges, turns before attrition removes it; the spread button previews the result ("+300 Buddhism, others -25%; majority: Buddhism"). Purchase buttons show the cap ("2 / 2 alive") or the refusal reason.
- **City banners** show the majority's symbol. The **religion lens** is a toggle that never opens by itself: majority tint plus symbol, follower pie on hover, the selected city's range-10 outline and pressure arrows into the hovered city (render layer 4): one arrow per `BD_REL_CITY` and `BD_REL_ROUTE` part of the hovered city's `pressureBreakdown` (REL-595), from the city in the part's `params.city`, sized by the part's value (UI-810).
- **Notifications:** pantheon founded by a known civilization (info); religion founded anywhere (alert; when no slot remains, its text names the last religion slot, ui-ux.md table 3.7 `religionFounded`); own city converted, own Holy City losing its majority (alert); a foreign Missionary entering own territory (info, once per entry); Inquisition ready again (info).

## 8. AI hooks

Decision logic is in ai.md (`src/ai/religion`); this document supplies the rules and the selectors `foundedReligion`, `majority`, `canClaimProphet` (REL-230), `pressureBreakdown` (REL-595), `turnsToMajority`, `missionaryPrice`, `spreadPreview` and `inquisitionPreview`; the prophet cost is great-people.md's selector `prophetCost` (GP-510).

- **Pantheon:** score untaken pantheons by expected yield over 30 turns from own and planned tiles and districts.
- **Holy Site priority:** a per-leader `religionWeight` (two leaders high, two medium, two low) feeds DIST's planner; Shrine next; Temple when Enhance is in reach.
- **Prophet patronage** when at most 10 points are missing and a slot remains.
- **Founding:** the candidate covering most own cities within `PRESSURE_RANGE`, preferring an active Holy Site; beliefs scored by 30-turn yield, x1.5 for the victory focus. **Enhance** when affordable; Crusade only for aggressive leaders whose neighbours follow its religion.
- **Faith order** (10% reserve): pantheon; prophet patronage; Inquisition when the Holy City or capital has over 35% foreign followers or a foreign Missionary is adjacent; Enhance; one internal Missionary per 4 own cities not following its religion; worship buildings; external Missionaries up to the cap, only to cities `spreadPreview` shows flipping inside its own pressure network; Shrine, Temple, Jesuit buildings; patronage.
- **Restraint:** no Missionaries toward civilizations it is Friendly or Allied with or has promised; city-states are fair targets. **Promises:** when to ask for and whether to accept `promise.stop_converting`.

## 9. Test scenarios

Pressure is a plain integer; faith is shown in whole units (stored as tenths).

1. **Pantheon (REL-100, REL-110).** Given A has 19.5 faith and B chose `bel.divine_spark`: `FoundPantheon {bel.divine_spark}` is refused `ERR_REL_BELIEF_TAKEN` and `{bel.fertility_rites}` `ERR_REL_NOT_ENOUGH_FAITH`. After step 10 adds 1 faith, `{bel.fertility_rites}` succeeds: A has 0.5 faith, `PantheonFounded` is emitted and a Builder appears at A's capital (`UnitCreated` cause `ability`).
2. **Claim by points (REL-220 to REL-270).** Given 4 majors, `standard` (3 slots), `prophetsClaimed` 0, and A with 18 prophet points earning 3 per turn, when step 12 runs, then A has 1 point, `prophetsClaimed` is 1, `foundable` is [A], `GreatPersonRecruited` (`points`) and `ReligionFoundable` are emitted, and `prophetCost` is 45; at the next step 12, A's 1 point and that round's 3 become 4 faith (GP-130).
3. **Race for the last slot (REL-240, REL-270).** Given 3 majors (2 slots), C has founded (`prophetsClaimed` 1), A and B have 44 points and earn 3 and 2, when step 12 runs, then A (47) claims and holds 2 points, `openSlots` is 0 and B still holds 46 points; at the next step 12, A's 2 + 3 = 5 points become 5 faith and B's 46 + 2 = 48 points become 48 faith.
4. **Founding (REL-310 to REL-330).** Given A in `foundable` and a population-4 capital with a complete Holy Site and `{none: 400}`, when A sends `FoundReligion {religion.buddhism, null, capital, [bel.tithe, bel.work_ethic]}`, then the capital has `{none: 400, buddhism: 1200}`, followers `none` 1, Buddhism 3, majority Buddhism (`CityConverted` cause `founding`), `ReligionFounded`, and `foundable` is empty. `[bel.tithe, bel.wat]` is refused `ERR_REL_BELIEF_CLASS`; a city with neither Holy Site nor Stonehenge `ERR_REL_HOLY_CITY_INVALID`. Variant: population 5 with `{none: 300, islam: 500}` gives Buddhism 2400 and followers Buddhism 4, Islam 1, `none` 0.
5. **Passive conversion (REL-560, REL-570).** Map (one row, distance 6): `H . . . . . A`. H is Buddhism's Holy City with an active Holy Site; A has population 3 and `{none: 300}`, and its population stays 3 throughout; no other source is within 10 tiles of A. A gains 32 per step: after 9 steps (288) followers are Buddhism 1, `none` 2, no majority; after 10 (320) Buddhism 2, `none` 1 and `CityConverted` (cause `pressure`, `by` null). With Scripture and Printing Press A gains 48 and converts after 7 steps; with Scripture alone, 40 and after 8.
6. **Range and routes (REL-570, REL-590).** A Buddhism city without a Holy Site gives 8 to a city at distance 10 and 0 at distance 11. A route between X (Buddhism, no Scripture) and Y (Islam) gives Y +8 Buddhism and X +8 Islam per step; if Y has no majority, X gains nothing from the route.
7. **Growth (REL-520).** A population-4 city with `{none: 150, buddhism: 450}` (followers 1 and 3) grows to 5 (`PopulationChanged {from: 4, to: 5, cause: growth}`): Buddhism has 550 and the followers are `none` 1, Buddhism 4. Variant: a grant of 2 citizens to the same population-4 city (`PopulationChanged {from: 4, to: 6, cause: grant}`, or one event per citizen) adds 100 to Buddhism for each citizen: Buddhism has 650 and the followers are `none` 1, Buddhism 5. Religion adds nothing for the `CityGrew` events of the same rises.
8. **Missionary flips a city (REL-650, REL-660).** Given a population-8 city owned by the Missionary's owner (so no attrition, REL-670) with `{none: 800}`, no other pressure, a population that stays 8, and an adjacent full-strength Buddhism Missionary, when it spreads, then pressure is `{none: 600, buddhism: 400}`, followers `none` 5, Buddhism 3, no majority, and the unit has 1 charge and 0 moves; after a second spread next turn, `{none: 450, buddhism: 800}`, followers `none` 3, Buddhism 5, majority Buddhism (`CityConverted` cause `missionary`, `by` the owner), and the unit is removed (`consumed`).
9. **Missionary inside a rival network (REL-660).** An own population-8 city with `{none: 200, buddhism: 2400}` receives two full-strength Islam spreads in the same turn (two Missionaries, so no pressure step between them): pressure `{none: 113, buddhism: 1350, islam: 800}`, followers Buddhism 5, Islam 3; the majority stays Buddhism.
10. **Attrition (REL-670).** A strength-100 Missionary on a tile of B, which grants no open borders and is not allied, has strength 75 after step 11, so a spread adds 300; after four steps it is removed (`expired`). If B grants open borders after the first step, the strength stays 75.
11. **Cap and price (REL-600 to REL-620).** A Medieval-era civilization with 2 living Missionaries and 500 faith is refused a third (`ERR_REL_MISSIONARY_CAP`); with Holy Order the third costs 112 faith (150 x 75%, floored), leaving 388.
12. **Inquisition (REL-700 to REL-720).** Given A (Medieval, state religion RA) owns a population-6 city with `{none: 200, RA: 600, RB: 1000}` (followers RB 3, RA 2, `none` 1, no majority) and 200 faith, when A launches an Inquisition on turn 60, then A has 50 faith, pressure is `{none: 200, RA: 600, RB: 250}` and followers are RA 4, RB 1, `none` 1 (the RA/RB remainder tie goes to RA's larger pressure), majority RA. On turn 69 a second launch is refused `ERR_REL_INQUISITION_COOLDOWN` and an RB spread `ERR_REL_CITY_IMMUNE`, while an RA spread is allowed; on turn 70 both are allowed.
13. **Founder beliefs (REL-440).** Buddhism (founder A, Tithe, A knows Theology) is the majority in 3 of A's cities, 1 city-state and 1 city of B: Tithe gives +15 gold. With 5 Buddhist followers in B's population-7 city, 1 in C's population-4 city (no majority) and 3 in a population-3 city-state, foreign followers are 9 and Cross-Cultural Dialogue gives +2 science.
14. **Follower belief abroad and loyalty (REL-420, REL-900; loyalty.md LOY-230).** B's city follows Buddhism (Work Ethic) with an active Shrine and Temple: its production `Breakdown` shows "Work Ethic +2" and "Work Ethic +4"; after it converts to Islam both parts are gone from the next `yields` step. A (founder of Buddhism) gets +3 per turn in a Buddhist city, -3 in an Islamic city and 0 in a city with no majority, each as `BD_LOY_RELIGION`; B, with no founded religion, gets 0. No loyalty `Breakdown` holds a `loyalty.flat` part from religion.
15. **Prophet cut-off (REL-230, REL-270).** With one slot open and D holding 30 prophet points and earning 2 per turn, when `WorldEraStarted {era: industrial}` is emitted, then the prophet offer is empty and D keeps its 30 points until the next step 12, where 30 + 2 = 32 points become 32 faith (GP-130); `PatronizeGreatPerson` for a prophet is refused `ERR_GP_NOT_OFFERED` (GP-400).
16. **Last prophet (REL-280, great-people.md GP-470).** Given 4 majors (3 slots), one religion founded, and Arabia with no religion or claim, when B claims the second prophet, then Arabia claims at once (GP-470, `method: 'free'`), `prophetsClaimed` is 3, `foundable` holds Arabia and B (ascending CivId), and `openSlots` is 0. Arabia has no Holy Site, so no blocker shows until one completes.
17. **Enhance (REL-430).** A founder with an active Temple and 250 faith sends `EnhanceReligion {[bel.stupa, bel.holy_order]}`: it has 10 faith, its religion has 4 beliefs and its Missionary cap is 3; a second Enhance is refused `ERR_REL_ALREADY_ENHANCED`. Without an active Temple the first is refused `ERR_REL_NO_TEMPLE`.
18. **Population fall (REL-550).** A population-3 city with `{none: 50, R: 150, S: 100}` has followers R 2, S 1, `none` 0 and majority R. When starvation lowers it to population 2 (`PopulationChanged {from: 3, to: 2, cause: starvation}`), then no pressure changes, the followers are R 1, S 1, `none` 0, the majority is null and `CityConverted {from: R, to: null, cause: population, by: null}` is emitted; no attitude modifier is recorded (REL-930).
19. **Discount floor (REL-610, REL-700).** A Classical-era founder with Holy Order, `pol.piety_theocracy` and the Piety finisher has `d = -70` for both the Missionary and the Inquisition: each costs 60 faith (`p = -50`), not 36. With Holy Order and the finisher only (`d = -45`), each costs 66.
20. **Qualifying conversions (REL-930).** V (state religion Islam) and A are majors; no city below is a Holy City. A's Missionary converts a V city from Islam to Buddhism: V records `attitude.converted_our_cities` toward A. A's Missionary carrying Islam converts another V city from Buddhism to Islam: no modifier. A Buddhist spread that leaves a third V city with no majority (`to` null): no modifier.
21. **Pressure breakdown (REL-595; ui-ux.md UI-810, UI-830).** Map (one row): H at column 0, A at column 6, Y at column 21; no other city. H is Buddhism's Holy City with an active Holy Site; Buddhism has Scripture and its living founder knows Printing Press. A has population 3, `{none: 300}` and no majority, and its population stays 3. Y's majority is Islam (no Scripture, no Theocracy anywhere); Y is no Holy City and has no Holy Site; an active route runs between A and Y. Then `pressureBreakdown(A)` has two entries, in this order: `religion.buddhism`, total 48, one part `BD_REL_CITY` with params `{city: H, religion: religion.buddhism, holySite: 1, holyCity: 1, pct: 50}` and value 48 (`floor(8 x 2 x 2 x 150 / 100)`), with the hint line "Scripture +50%"; and `religion.islam`, total 8, one part `BD_REL_ROUTE` with params `{city: Y, religion: religion.islam, pct: 0}` and value 8. `pressureBreakdown(H)` has `religion.buddhism` with the single part `BD_REL_HOLY_CITY` `{religion: religion.buddhism}` 40 and no `city` param; `pressureBreakdown(Y)` has `religion.islam` with total 0 and no parts. Hovering A in the religion lens draws an arrow from H of width 6 px (48) and one from Y of width 2 px (8). With no command in between, step 11 leaves A at `{none: 300, buddhism: 48, islam: 8}`, exactly the two totals (followers `none` 3, no majority).
22. **New city records (REL-510, REL-515).** When a Settler founds a population-1 city, religion's `CityFounded` reaction calls `createCityReligion` and the city's record is `{pressure: {none: 100}, followers: {none: 1}, majority: null, inquisitionReadyTurn: null, immuneUntil: null}`; no religion event is emitted. A city-state city created by CS-080 (no `CityFounded`) gets the same record from CS-080 item 4's call (city-states.md test 2). After `createGame`, `ReligionSlice.cities` has exactly one key per city.

## 10. Out of scope

- **Theological combat and religious victory** (decisions.md): `units-combat.md` section 10, `victory-flow.md` section 10.
- **Units:** Apostle, Guru, Inquisitor, Warrior Monk and a Great Prophet unit (content-registry.md section 10).
- **Civ VI:** Evangelize Belief, relics, religious tourism, Civ VI's Theocracy government (faith-bought military units; unrelated to the Piety policy `pol.piety_theocracy`, which stays), religious-unit price growth, India's and Kongo's belief rules, Papal Primacy, Religious Colonization, Itinerant Preachers, Lay Ministry, Cathedral, Gurdwara, Hagia Sophia, Mahabodhi Temple, Mont St. Michel.
- **Beliefs the research left out:** Religious Settlements, Zen Meditation, Religious Unity (the counts of REG-300 are fixed).
- **Civ V:** Reformation beliefs, faith-bought Great People (patronage replaces them), city-state influence from shared religion.
- **Pressure decay, distance fall-off, and atheism as a majority.**

## 11. Derivation

- **Scale.** Faith prices are Civ VI standard x 0.8 rounded to 5 (ruling A1; `research/religion.md` 3.2): pantheon 20, Missionary 120 + 30 per era after Classical, Enhance 240. Pressure stays in Civ V units (100 is about one citizen) with the per-turn base scaled up (6 / 0.8 = 8).
- **Timing.** Palace +1 faith gives the pantheon at T19 in every simulated profile (`_check-economy-pacing.md`). Holy Site T22 and Shrine T28 (Astrology first, a first-column tech) give the 20-point prophet (ruling B3) at T35 (measured at the former district base 60; at base 75 the first district takes about 1.5 turns longer, districts-buildings-wonders.md section 11, giving about T36 to T37), inside the ruling's T35 to T40 (great-people.md section 11); the economy simulation's later Holy Site T28 and Shrine T34 give T41 (T37 with Divine Spark) at base 60, so a religion-first AI builds the Holy Site first. The 45- and 60-point prophets land near T60 and T75, so every slot is taken by about T80.
- **Limit.** Civ VI and Unciv `1 + floor(N / 2)`; `onePerCiv` answers CFC 643066; GP-240's ladder continues the +15 step to a fourth prophet (75), used only with `onePerCiv` and 4 majors. Claims never lapse (GP-480), so no slot reopens and no cost is used twice.
- **Spread.** `research/religion.md` 3.6 with integer pressure and largest-remainder followers (Unciv). Its simulation had own cities 5 and 8 tiles away converting 16 to 22 turns after founding (growing cities with banked `none` pressure); test 5 shows the same mechanism on a small neighbour in 10 turns. Missionaries also reduce `none`, so one Missionary flips an uncontested size-8 city ("I should not need 5 missionaries", CrazyVulcan), while test 9 shows it cannot hold a city inside a rival network (research 3.12). The test numbers were checked with `research/_work/spec/religion/check.py` and `check2.py`, and test 21's with `check3.py`. REL-595 folds each source's percentage into its own part because REL-570 and REL-590 floor per source, so one percentage part per religion could not sum to the step's addition; it also lets the lens arrows (UI-810) show the pressure each source actually sends.
- **Units.** The cap of 2 (3 with Holy Order) is the players' most proposed fix, between Vox Populi's 3 and the Civ V AI's 4. Attrition replaces an open-borders requirement, which Browd warns the human can exploit. The 75% purge is Civ VI GS; immunity is Civ V's Inquisitor block. Stacked discounts stop at -50% (`RELIGIOUS_DISCOUNT_FLOOR`, design): Holy Order, Theocracy and the Piety finisher would otherwise reach -70%, a 36-faith Missionary or Inquisition in the Ancient and Classical eras, which revives the "obscenely cheap" complaint that `research/religion.md` 3.10 answers by giving the AI no price discounts. The floor applies to everyone (REL-810) and equals Holy Order plus Theocracy.
- **Beliefs.** Follower values are BBG 7.5's per-building values ("Shrines provide +2 Production. Temples provide +4", `_work/religion/dl/bbg/religion_7.5.txt`), which cities.md already uses for Feed the World housing. Tithe and Pilgrimage follow BBG (+2, +1 with Theology); Scripture follows Civ VI and BBG (+25%, +50% after Printing). World Church and Cross-Cultural Dialogue count foreign followers only (Civ VI base game, BBG) at GS's 1 per 4, because counting every follower could give +40 per turn (research 4). Earth Spirits and Sacred Path add city faith rather than adjacency rows, since DIST-330's first-match rule would stop them stacking with Mountain and natural-wonder rows. No pantheon is required to found a religion: everyone has one by T19, so the rule would only trap a civilization that spent its faith on patronage. Worship maintenance 2 matches the Temple tier (Civ VI value unverified).
- **Interactions.** Religion's loyalty +3/-3 is loyalty.md's (LOY-230; Civ VI R&F, civ6-extras.md 1), computed there so it is counted once. Attitude values are research 3.9 on diplomacy research 3.3's scale; promise terms are diplomacy research 3.5's general values (20 turns), used instead of religion's 30 for consistency. Patronage uses civ6-extras prices (ruling B4).

## 12. Tuning notes

The nightly simulation (testing-balance.md) should report:

- **Founding:** first religion T35 to T40 for a religion-focused AI (ruling B3); all slots claimed by T85 in at least 80% of 4-civ games. Move great-people.md's `GP.PROPHET_COST_FIRST`, then `GP.PROPHET_COST_BASE` and `GP.PROPHET_COST_STEP` (great-people.md owns them).
- **Faith income:** a religious civ about 5 at T25, 12 to 15 at T60, 30 to 45 at T120; a civ without a Holy Site 1 to 4 (economy check: 1 with only the Palace; research 3.3: 2 to 4).
- **Settling:** share of cities with a majority at T100 and T150; conversions per game after T120 below 3. Too much churn: lower `BASE_PRESSURE` or `HOLY_CITY_PRESSURE_MULT`; majorities not forming beyond Holy City networks: raise `PRESSURE_RANGE` to 12.
- **Founder beliefs:** World Church and Cross-Cultural Dialogue as a share of the founder's culture and science at T150; above 15%, raise `FOUNDER_FOREIGN_FOLLOWERS_PER_POINT` to 5. These beliefs were not in the economy check's model and are a risk to ruling A17's targets.
- **Missionaries:** purchases per AI per game and the share that flip a city; below half, raise `MISSIONARY_SPREAD`. Share of Missionaries and Inquisitions bought at `RELIGIOUS_DISCOUNT_FLOOR`; above 30%, raise it toward -40.
- **Loyalty:** revolts in which religion's -3 (loyalty.md LOY-230) decided the outcome; above 10%, lower loyalty.md's `LOYALTY_RELIGION_OTHER` to -2.
- **Pick rates:** any pantheon or belief chosen in under 2% or over 40% of games is reported to this document before values change (content-registry.md 12).
