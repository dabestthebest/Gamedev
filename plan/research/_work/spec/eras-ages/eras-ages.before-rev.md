# Eras, era score, golden and dark ages, dedications (ERA)

This document specifies each civilization's era and the world era, world-era transitions and their timing, era score and the historic moments that earn it, the Normal, Golden, Dark and Heroic ages, the four dedications, the timeline record and the notifications of the system. Loyalty numbers are in loyalty.md, which reads the age multipliers of ERA-400.

## 1. Purpose and player experience

Eras give the 200-turn game its chapters. Every 20 to 40 turns the world turns a page, each civilization learns whether its last chapter was strong, weak or ordinary, and it picks a short-term goal (a dedication) for the next one. Historic moments reward what players already enjoy (exploring, wonders, great people, first-in-the-world races) with a small visible score, so something is earned on most turns. It should feel like a scoreboard with stakes, not a tax.

Player feedback answered (`research/civ6-extras.md` "Player feedback"; `research/player-feedback.md` 2.1, 3.1):

| Complaint | Answer |
|---|---|
| Opaque numbers, "1-point misses" | Thresholds fixed at era start and always shown (ERA-310); the countdown alert states score, thresholds and turns left; a warning within `ERA_WARN_MARGIN` points (ERA-630); Breakdowns and a "still available" list (section 7) |
| "Dark Ages beat Normal Ages"; dark-to-heroic slingshots; "Heroic needs to be completely reworked" | No Dark Age policy cards: Dark only weakens loyalty and eases the next thresholds (ERA-430); Heroic gives 2 dedications, not 3; dedications score in every age, so a Golden age no longer drops a civilization into a Dark one by default (ERA-250, Derivation) |
| "A golden age every single era" | Thresholds rise after a Golden age and with city count (ERA-310); target about 25% Dark, 50% Normal, 25% Golden (section 12) |
| "I wish Era Score rolled over" | Half the score above the golden threshold carries over, up to `ERA_CARRY_MAX` (ERA-330) |
| "Monumentality extremely OP" | 20% and +1 Builder movement instead of 30% and +2 (ERA-550) |
| Civ VII's ages as a soft reset; "don't remove what the player built" | An era change never removes anything (ERA-430) |
| Micromanagement, stale decisions | Five dedication picks per game, none when the pick could have no effect (ERA-510); score is automatic |
| Slog, empty turns | 32 moment kinds, some repeatable, and a 5-turn countdown that sets a mini-goal |

## 2. Rules

### 2.1 Civilization era and world era

- **ERA-010** There are exactly six eras (table 3.1), `eraIndex` 0 (Ancient) to 5 (Modern).
- **ERA-020** A living major's **civ era** is the era with the highest `eraIndex` among the techs it knows (TECH-800), Ancient if none. It never decreases. A civilization **enters** an era with its first tech of that era; TECH-350 emits `CivEraEntered {civ, era}`. Eras are entered in order, because every first-column tech has a prerequisite from the previous era (technology.md 3.2). The `tech` system computes it (architecture.md Table 3.1b).
- **ERA-030** The **world era** (`eras.world`) is one game-wide era: Ancient on turn 1, changed only by ERA-130, one era at a time, never decreasing. Modern is last.
- **ERA-040** In every design document, "era" and `eraIndex` without the word "world" mean the civ era (unlocks, district cost, road tiers, missionary price, city-state era envoys, the random-eureka pool). The world era governs only the era-score window, ages and dedications (this document), the "World eras" column and the wonder rows of table 3.4, and rules another document explicitly ties to it (great-people.md: era-ahead cost).
- **ERA-050** Only living majors (`kind = 'major'`, `alive`) have an era, era score, age and dedications and earn moments.
- **ERA-060** Definitions: a **specialty district** is any district type of content-registry.md 3.7 except `dist.city_center` and `dist.aqueduct`; a **military unit** is a unit whose class is not `uclass.civilian`, `uclass.religious` or `uclass.great_person`; a **continent** is a landmass as defined in TECH-440.
- **ERA-070** This system uses no randomness.

### 2.2 World-era transitions and timing

- **ERA-100** The `eras` round step (step 21, architecture.md Table 3.11), in the round that closes turn `t`, does exactly one of: (a) the transition (ERA-130) if a countdown runs with `startsTurn = t + 1`; (b) else, if no countdown runs and the world era is not Modern, the countdown check (ERA-110); (c) else nothing.
- **ERA-110** Countdown check. `L` = living majors; `Q` = living majors whose civ era index exceeds the world era index; `S = t + 1 + ERA_COUNTDOWN_TURNS`; `len = S - worldSince`. A countdown starts when `(Q >= floor((L x ERA_QUALIFY_PCT + 99) / 100) and len >= minTurns)` or `len >= maxTurns` (current world era's values, table 3.1). It sets `countdown = {era: world era index + 1, startsTurn: S}` and emits `WorldEraCountdown {era, startsTurn}`.
- **ERA-120** A running countdown is never cancelled, shortened or extended (eliminations, further civilizations entering eras).
- **ERA-130** Transition, in step 21 of the round closing turn `startsTurn - 1`:
  1. `world = countdown.era`, `worldSince = startsTurn`, `countdown = null`; emit `WorldEraStarted {era}`.
  2. For each living major in ascending `CivId`: with `S` its score and its current age, determine the new age (ERA-320) and carry (ERA-330); append `AgeRecord {era, age: new age, turn: startsTurn, score: S, darkBelow, goldenAt}` with the ending era's thresholds (table 3.6); set `age` to the new age; clear dedications and set `dedicationChoice` (ERA-510); compute the new thresholds with the new age (ERA-310); set `score` and `carry` to the carry; emit `AgeStarted {civ, age, era}` and, if `dedicationChoice > 0`, `DedicationChoiceRequired {civ, count}`.
- **ERA-140** A world era thus lasts from `minTurns` to `maxTurns` turns (turn `worldSince` to `startsTurn - 1`). The Modern era has no countdown and lasts until the game ends, including after "Keep playing".

### 2.3 Era score and historic moments

- **ERA-200** Era score is a non-negative integer of points per living major for the current world era (not tenths: it is not an economic quantity, ARCH-210). It is 0 on turn 1 and equals the carry right after each transition.
- **ERA-210** Era score comes only from **historic moments** (table 3.4). A moment is earned when the `eras` reaction (ARCH-440) processes its trigger event and its condition, world-era window and limit hold. Earning adds its score and emits `MomentEarned {civ, moment, score, tile, subject}`: `tile` is the event's tile (null for civilization-level events), `subject` is the limit's subject key, or else the content ID the event names (null if none).
- **ERA-220** A moment counts toward the world era current when it is earned; moments earned before step 21 of a transition round count toward the ending era.
- **ERA-230** Limits. A moment's **key** is its ID, or `<ID>/<subject key>` when table 3.4 names a subject key.
  - `each`: no limit. `once`: at most once per civilization per game (keys in `once`).
  - `first N`: the civilization qualifies if it has not earned the key and fewer than N civilizations earned it in earlier turns; all same-turn qualifiers earn it, even beyond N (`firsts[key]` keeps `[civ, turn]` pairs). `first 1 per city` uses the city ID as subject key, so it is once per city per game for the whole world.
  - `max K per turn`: at most K earnings of the moment per civilization per game turn. `first K of the civ`: the civilization's first K distinct keys.
- **ERA-240** One event triggering several moments for one civilization earns them in table 3.4 order; for several civilizations, in ascending `CivId`.
- **ERA-250** Dedication moments (rows 27 to 31) are earned only while the matching dedication is active (ERA-520). In a Golden or Heroic age they give `floor(score x DEDICATION_GOLDEN_SCORE_PCT / 100)`, otherwise the full score.
- **ERA-260** A one-shot `grant` effect (ARCH-450) with parameter `eraScore: n` (positive integer) from any content (a policy, a civilization ability) earns `moment.granted` with score `n`, subject the source's content ID.
- **ERA-270** No moment has a negative score; era score falls only at the transition reset.
- **ERA-280** **Lifetime era score** is the sum of a civilization's `MomentRecord` scores; it is shown and available to victory-flow.md's score formula.

### 2.4 Thresholds and ages

- **ERA-300** Ages: Normal, Golden, Dark, Heroic (table 3.2). Every major starts in a Normal age.
- **ERA-310** Thresholds of a scored world era (Ancient to Industrial) are computed per civilization when the era starts (game creation for Ancient, else ERA-130) and stay fixed for the era: `darkBelow = darkBase + ERA_THRESHOLD_PER_CITY x C + shift`, `goldenAt = goldenBase + ERA_THRESHOLD_PER_CITY x C + shift`. Bases from table 3.1; `C` = cities owned at that moment (`ERA_ANCIENT_CITIES` for Ancient); `shift` = `+ERA_SHIFT_AFTER_GOLDEN` if the age during this era is Golden or Heroic, `-ERA_SHIFT_AFTER_DARK` if Dark, else 0. In Modern both are null (recorded, never scored).
- **ERA-320** At a transition, with score `S`: `S < darkBelow` gives Dark; else `S >= goldenAt` gives Heroic if the current age is Dark, Golden otherwise; else Normal.
- **ERA-330** If `S >= goldenAt`, `carry = min(ERA_CARRY_MAX, floor((S - goldenAt) x ERA_CARRY_PCT / 100))`, else 0. The rest is discarded.
- **ERA-340** An age lasts the whole world era it starts with; the Modern age lasts until the game ends.
- **ERA-350** The **projected age** is what ERA-320 would give now with the current score and age; none in Modern.

### 2.5 Age effects

- **ERA-400** `ageLoyaltyPct(state, civ)` returns `AGE_LOYALTY_PCT_NORMAL` (Normal), `AGE_LOYALTY_PCT_GOLDEN` (Golden, Heroic) or `AGE_LOYALTY_PCT_DARK` (Dark). loyalty.md applies it to the citizen pressure of the civilization's cities.
- **ERA-410** Golden applies the golden effects of the one active dedication, Heroic those of both (ERA-550 to ERA-580). Normal and Dark apply none; their dedications earn score.
- **ERA-420** Age and dedication effects reach other systems only through the `eras` effect providers (ARCH-460), source kinds `age` (loyalty) and `dedication` (golden effects), so they appear as labelled Breakdown lines. Golden effects start when `ChooseDedication` resolves and end at the next transition.
- **ERA-430** No age removes, damages or transfers anything, or changes yields, growth, production or combat except through ERA-550 to ERA-580. Dark has exactly two consequences: ERA-400's multiplier and ERA-310's shift.

### 2.6 Dedications

- **ERA-500** There are exactly four dedications (table 3.3), each with a score trigger and golden effects.
- **ERA-510** At the transitions into Classical, Medieval, Renaissance and Industrial every living major gets `dedicationChoice = HEROIC_DEDICATIONS` if Heroic, else `DEDICATIONS_PER_AGE`. Into Modern: Golden `DEDICATIONS_PER_AGE`, Heroic `HEROIC_DEDICATIONS`, Normal and Dark 0 (their pick could only earn score that Modern never scores). Every transition removes the previous dedications. None exist in the Ancient era.
- **ERA-520** `ChooseDedication {dedications}` is valid only for the active civilization with `dedicationChoice > 0` and exactly that many distinct IDs of table 3.3. It stores them sorted by ID, sets `dedicationChoice = 0` and emits `DedicationChosen {civ, dedications}`. Refusals: `ERR_DEDICATION_NOT_PENDING`, `ERR_DEDICATION_COUNT`, `ERR_DEDICATION_DUPLICATE`, `ERR_DEDICATION_UNKNOWN`.
- **ERA-530** A pending choice is the hard blocker `dedication` (architecture.md Table 3.11b). Until it resolves, no dedication moment is earned and no golden effect applies.
- **ERA-540** The same dedication may be chosen in consecutive eras.
- **ERA-550** Monumentality, golden: (1) `unit.settler` and `unit.builder` may be bought with faith wherever cities.md allows buying them with gold (Settler population rule included), base price `MONUMENTALITY_FAITH_PER_PRODUCTION` faith per remaining production point; (2) their gold and faith prices get `-MONUMENTALITY_DISCOUNT_PCT`%, a `cost.pct` summed with other `cost.pct` in ARCH-470's percentage step, floored to tenths; (3) Builders get `+MONUMENTALITY_BUILDER_MOVES` movement.
- **ERA-560** Free Inquiry, golden: (1) TECH-410's eureka bonus gets `+FREE_INQUIRY_EUREKA_BONUS` points (effect `eureka.pct`); already locked percentages stay; (2) each completed, non-pillaged Commercial Hub and Harbor (including `dist.royal_navy_dockyard`) yields science equal to `FREE_INQUIRY_ADJ_PCT`% of its gold adjacency yield, computed in the yields step, floored to tenths.
- **ERA-570** Reform the Coinage, golden: (1) the civilization's Traders cannot be plundered (trade.md does not offer the action and refuses it); (2) each of its international routes (destination owned by another major or a city-state) yields `+COINAGE_GOLD_PER_DISTRICT` gold to the origin city per completed, non-pillaged specialty district in the destination city, recomputed each yields step.
- **ERA-580** To Arms!, golden: (1) `+TO_ARMS_PRODUCTION_PCT`% production toward military units in all its cities; (2) `+TO_ARMS_CITY_ATTACK_CS` combat strength for its units attacking (melee, ranged or bombard) a City Center combatant; not against Encampments, not when defending.

### 2.7 Timeline record and notifications

- **ERA-600** Each `MomentEarned` becomes a `MomentRecord {turn, civ, moment, score, tile, subject}` in `history.moments`, appended by the `victory` system's history reaction and never pruned. Each transition appends one `AgeRecord` per living major to `eras.civs[civ].ages`. Both together form the **timeline**.
- **ERA-610** During play the human sees its own records, the current age and civ era of every met major and the `first N` moments of met majors; after the game ends, everyone's records.
- **ERA-620** Notifications follow table 3.5 and ui-ux.md's classes; one turn's moment notifications are grouped into one entry with the total.
- **ERA-630** While a countdown runs, at the start of each human turn, one advisor warning shows the points and turns left if `score < darkBelow` (Dark warning, shown first) or `0 < goldenAt - score <= ERA_WARN_MARGIN` (Golden or Heroic warning).

### 2.8 State, events and selectors

- **ERA-700** The `eras` slice holds the fields of table 3.6; nothing in it is in tenths.
- **ERA-710** `createGame` sets `world = era.ancient`, `worldSince = 1`, `countdown = null`, `firsts = {}`, and per major `score = 0`, `carry = 0`, `age = 'normal'`, `dedications = []`, `dedicationChoice = 0`, `darkBelow = 11`, `goldenAt = 23` (ERA-310 with `C = ERA_ANCIENT_CITIES`), `once = []`, `ages = [{era: era.ancient, age: 'normal', turn: 1, score: null, darkBelow: null, goldenAt: null}]`.
- **ERA-720** `seenBy`: `WorldEraCountdown`, `WorldEraStarted`: every major. `AgeStarted`, `DedicationChosen`: the civilization and every major that has met it. `MomentEarned`: the civilization, plus met majors for `first N` moments. `DedicationChoiceRequired`: the civilization.
- **ERA-730** Selectors (`rules/eras/selectors.ts`): `worldEra`, `eraTurnsLeft` (`startsTurn - turn` or null), `projectedAge`, `ageLoyaltyPct`, `eraScoreBreakdown`, `thresholdBreakdown`, `availableMoments` (moments whose limit and window still allow the civilization to earn them), `dedicationForecast` (section 8), `lifetimeEraScore`.

## 3. Data tables

### 3.1 Eras (`eras.json`)

| ID | Name | eraIndex | Tech columns | Min turns | Max turns | Dark base | Golden base | Scored |
|---|---|---|---|---|---|---|---|---|
| `era.ancient` | Ancient | 0 | 1 to 2 | `ERA_MIN_TURNS_ANCIENT` 40 | `ERA_MAX_TURNS_ANCIENT` 60 | `ERA_DARK_BASE_ANCIENT` 10 | `ERA_GOLDEN_BASE_ANCIENT` 22 | yes |
| `era.classical` | Classical | 1 | 3 to 4 | `ERA_MIN_TURNS` 20 | `ERA_MAX_TURNS` 40 | `ERA_DARK_BASE` 7 | `ERA_GOLDEN_BASE` 16 | yes |
| `era.medieval` | Medieval | 2 | 5 to 6 | 20 | 40 | 7 | 16 | yes |
| `era.renaissance` | Renaissance | 3 | 7 to 8 | 20 | 40 | 7 | 16 | yes |
| `era.industrial` | Industrial | 4 | 9 to 10 | 20 | 40 | 7 | 16 | yes |
| `era.modern` | Modern | 5 | 11 to 13 | none | none | none | none | no |

### 3.2 Ages

| Age | Reached when (ERA-320) | Loyalty (ERA-400) | Dedications | Dedication effect | Next thresholds |
|---|---|---|---|---|---|
| Normal | game start; `darkBelow <= S < goldenAt` | 100% | 1 (0 into Modern) | score | +0 |
| Golden | `S >= goldenAt`, current age not Dark | 150% | 1 | golden effects; score x `DEDICATION_GOLDEN_SCORE_PCT` | +4 |
| Heroic | `S >= goldenAt`, current age Dark | 150% | 2, distinct | both golden effects; score x `DEDICATION_GOLDEN_SCORE_PCT` | +4 |
| Dark | `S < darkBelow` | 50% | 1 (0 into Modern) | score | -4 |

### 3.3 Dedications (`dedications.json`)

| ID | Name | Score trigger (ERA-250) | Golden effects (rule) | Effect kinds (scope) |
|---|---|---|---|---|
| `ded.monumentality` | Monumentality | row 27: +1 per specialty district completed | ERA-550 | `purchase.allow` Settler and Builder for faith (civ); `cost.pct` -20 Settler and Builder, gold and faith (civ); `moves.flat` +1 `unit.builder` (units) |
| `ded.free_inquiry` | Free Inquiry | row 28: +1 per eureka | ERA-560 | `eureka.pct` +10 (civ); `yield.fromAdjacency` gold to science 100% for Commercial Hub, Harbor, Royal Navy Dockyard (allCities) |
| `ded.reform_the_coinage` | Reform the Coinage | row 29: +1 per trade route started | ERA-570 | `tradeRoute.plunderImmune` (civ); `tradeRoute.yield` international, +2 gold per destination specialty district (civ) |
| `ded.to_arms` | To Arms! | row 30: +1 per enemy military unit killed, max 3 per turn; row 31: +2 per city captured | ERA-580 | `production.pct` +15 military units (allCities); `combat.strength` +5 when attacking a City Center (units) |

`eureka.pct`, `yield.fromAdjacency` and `tradeRoute.plunderImmune` are new effect kinds; the work package adding each kind fixes its parameter schema (ARCH-470).

### 3.4 Historic moments (`moments.json`)

Moment IDs are created here (REG-070). Events are from architecture.md Table 3.10. "First N" counts civilizations in the world; "World eras" restricts the world era. Moment scores are content data, tuned in `moments.json`.

| # | ID | Name | Score | Limit (subject key) | World eras | Trigger event and condition |
|---|---|---|---|---|---|---|
| 1 | `moment.village_explored` | Tribal village explored | 1 | each | Ancient | `VillageRewardGranted` for the civ |
| 2 | `moment.camp_destroyed` | Barbarian camp destroyed | 2 | each | Ancient to Medieval | `CampDestroyed`, `by` = the civ |
| 3 | `moment.civ_met` | Civilization met | 1 | once (other `CivId`) | all | `CivsMet` between two majors: both earn it |
| 4 | `moment.all_civs_met` | Met every civilization | 3 | once | all | `CivsMet` (after row 3) or `CivEliminated`: the civ has met every other living major |
| 5 | `moment.natural_wonder_discovered` | Natural wonder discovered | 1 | once (`nw` ID) | all | `NaturalWonderDiscovered` for the civ |
| 6 | `moment.natural_wonder_first` | World's first to find a natural wonder | 2 | first 1 (`nw` ID) | all | same event as row 5 |
| 7 | `moment.city_new_continent` | City on a new continent | 2 | once (landmass number) | all | `CityFounded` by the civ on a continent other than its original capital's landmass |
| 8 | `moment.pantheon_founded` | Pantheon founded | 1 | first 2 | all | `PantheonFounded` |
| 9 | `moment.religion_founded` | Religion founded | 2 | first 3 | all | `ReligionFounded` |
| 10 | `moment.religion_enhanced` | Religion enhanced | 2 | first 3 | all | `ReligionEnhanced` |
| 11 | `moment.holy_city_converted` | Rival Holy City converted | 3 | once (city ID) | all | `CityConverted` to the religion the civ founded, in another major's Holy City, owned by another civ |
| 12 | `moment.great_person` | Great person recruited | 1 | each | all | `GreatPersonRecruited`, any method |
| 13 | `moment.wonder_built` | World wonder built | 4 | each | all | `WonderCompleted` by the civ; wonder era (REG-130) index >= world era index |
| 14 | `moment.wonder_built_old` | Wonder of an earlier era built | 3 | each | all | `WonderCompleted` by the civ; wonder era index < world era index |
| 15 | `moment.unique_item` | Unique item completed | 3 | once | all | first `ItemProduced` or `ItemPurchased` of the civ's unique unit, `BuildingCompleted` of its unique building or `DistrictCompleted` of its unique district (REG-110); never by capture |
| 16 | `moment.district_high_adjacency` | High-adjacency district | 2 | once (district type; a unique counts as the type it replaces) | all | `DistrictCompleted` of a type with an adjacency yield, that yield at completion >= `ERA_HIGH_ADJACENCY` |
| 17 | `moment.era_first_tech` | Among the first into a new era | 1 | first 2 (`era` ID) | all | `CivEraEntered` |
| 18 | `moment.policy_tree_completed` | Policy tree completed | 2 | first 3 of the civ (`ptree` ID) | all | `PolicyTreeCompleted` |
| 19 | `moment.city_size_8` | First city of size 8 | 1 | first 2 | all | `CityGrew` to population >= 8 in a city of the civ |
| 20 | `moment.city_size_12` | First city of size 12 | 1 | first 2 | all | `CityGrew` to population >= 12 in a city of the civ |
| 21 | `moment.trade_route_new_partner` | Trade route to a new partner | 1 | once (partner `CivId`) | all | `TradeRouteStarted` owned by the civ to a city of another major or a city-state |
| 22 | `moment.first_suzerain` | First suzerainty of a city-state | 2 | once (city-state `CivId`) | all | `SuzerainChanged`, `to` = the civ |
| 23 | `moment.capital_captured` | Foreign original capital captured | 4 | once (city ID) | all | `CityTransferred`, `how = 'captured'`, `originalCapital`, `to` = the civ, founded by another major |
| 24 | `moment.free_city_joined` | Free City joined | 2 | first 1 per city | all | `FreeCityJoined`, `to` = the civ |
| 25 | `moment.city_liberated` | City liberated | 2 | first 1 per city | all | `CityTransferred`, `how = 'liberated'`: earned by `from` (the liberator) if a major |
| 26 | `moment.space_component` | Space component completed | 2 | each | all | `ProjectCompleted` of `proj.launch_booster`, `proj.launch_guidance` or `proj.launch_capsule` |
| 27 | `moment.ded_district` | Monumentality: district | 1 | each | Classical to Modern | `DistrictCompleted` of a specialty district; `ded.monumentality` active |
| 28 | `moment.ded_eureka` | Free Inquiry: eureka | 1 | each | Classical to Modern | `EurekaTriggered` for the civ; `ded.free_inquiry` active |
| 29 | `moment.ded_trade_route` | Reform the Coinage: route | 1 | each | Classical to Modern | `TradeRouteStarted` owned by the civ; `ded.reform_the_coinage` active |
| 30 | `moment.ded_kill` | To Arms!: unit killed | 1 | max `TO_ARMS_KILLS_PER_TURN` per turn | Classical to Modern | `UnitRemoved`, `cause = 'killed'`, `by` = the civ, a military unit not owned by the barbarians; `ded.to_arms` active |
| 31 | `moment.ded_city_captured` | To Arms!: city captured | 2 | once (city ID) | Classical to Modern | `CityTransferred`, `how = 'captured'`, `to` = the civ; `ded.to_arms` active |
| 32 | `moment.granted` | Era score granted | n | each | all | `EffectGranted` of kind `grant` with `eraScore` for the civ (ERA-260) |

### 3.5 Notifications

| Kind | Source | Class | Text key: English text |
|---|---|---|---|
| `eraCountdown` | `WorldEraCountdown` | Alert | `ERA_NOTIFY_COUNTDOWN`: "The {era} era begins in {n} turns. Era score {score}: {age} (Dark below {dark}, Golden at {golden})." |
| `eraNearThreshold` | ERA-630 | Advisor warning | `ERA_WARN_GOLDEN`: "{n} more era score for a {age} Age; {turns} turns left." `ERA_WARN_DARK`: "{n} more era score avoids a Dark Age; {turns} turns left." |
| `eraLastTurn` | human turn start with `startsTurn = turn + 1` | Info | `ERA_NOTIFY_LAST_TURN`: "Last turn of the {era} era." |
| `eraStarted` | `WorldEraStarted` with the human's `AgeStarted` | Alert; opens the transition screen | `ERA_NOTIFY_STARTED`: "The {era} era begins. You enter a {age} Age (score {score}; Dark below {dark}, Golden at {golden})." |
| `dedication` | `DedicationChoiceRequired` | Blocker | `ERA_BLOCKER_DEDICATION`: "Choose {count, plural, one {a dedication} other {# dedications}}." |
| `momentEarned` | the human's `MomentEarned` | Info, grouped per turn | `ERA_NOTIFY_MOMENT`: "+{score} era score: {moment}." Group: "{n} historic moments: +{total} era score." |
| `civEraEntered` | the human's `CivEraEntered` | Info, era jingle | `ERA_NOTIFY_CIV_ERA`: "You entered the {era} era." plus era-based unlocks (technology.md 3.7) |
| `rivalAge`, `rivalEraEntered`, `rivalFirst` | a met major's `AgeStarted`, `CivEraEntered`, `first N` `MomentEarned` | Log | `ERA_LOG_RIVAL_AGE`: "{civ} enters a {age} Age." `ERA_LOG_RIVAL_ERA`: "{civ} entered the {era} era." `ERA_LOG_RIVAL_FIRST`: "{civ}: {moment}." |

### 3.6 State fields (`rules/eras/slice.ts`)

architecture.md 3.6 `ErasSlice` and `CivEra`; a contract work package (ARCH-170) makes the changes marked.

| Field | Type | Meaning |
|---|---|---|
| `world`, `worldSince` | `EraId`, `Turn` | World era and its first turn |
| `countdown` | `{era, startsTurn} \| null` | Running countdown |
| `firsts` | `Record<MomentKey, [CivId, Turn][]>` (changed) | `first N` earnings |
| `civs[civ].score`, `.carry` | `number` | Era score (carry included); the carried part |
| `civs[civ].age` | `'normal' \| 'golden' \| 'dark' \| 'heroic'` | Current age |
| `civs[civ].dedications`, `.dedicationChoice` | `DedicationId[]`, `number` | Active dedications (sorted); picks pending |
| `civs[civ].once` | `MomentKey[]` (changed) | Earned `once` keys, sorted |
| `civs[civ].darkBelow`, `.goldenAt` | `number \| null` (new) | Current thresholds; null in Modern |
| `civs[civ].ages` | `AgeRecord[]` (new) | `{era, age, turn, score, darkBelow, goldenAt}`: the world era the age applies to and the previous era's final score and thresholds (null in the first record) |

`MomentKey` is a string: a moment ID or `<moment ID>/<subject key>`.

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `ERA_COUNTDOWN_TURNS` | 5 | turns | 3 to 8 | civ6-extras.md 2 (Civ VI 10) |
| `ERA_QUALIFY_PCT` | 50 | % of living majors, rounded up | 50 to 75 | civ6-extras.md 2 (Civ VI half) |
| `ERA_MIN_TURNS_ANCIENT` | 40 | turns | 35 to 45 | ruling A17; civ6-extras.md proposed 35 |
| `ERA_MAX_TURNS_ANCIENT` | 60 | turns | 50 to 70 | civ6-extras.md 2 |
| `ERA_MIN_TURNS` | 20 | turns | 15 to 22 | civ6-extras.md 2 |
| `ERA_MAX_TURNS` | 40 | turns | 30 to 45 | civ6-extras.md 2 |
| `ERA_DARK_BASE_ANCIENT` | 10 | points | 8 to 13 | `_check-economy-pacing.md` canonical |
| `ERA_GOLDEN_BASE_ANCIENT` | 22 | points | 19 to 26 | canonical |
| `ERA_DARK_BASE` | 7 | points | 5 to 10 | canonical |
| `ERA_GOLDEN_BASE` | 16 | points | 13 to 20 | canonical |
| `ERA_THRESHOLD_PER_CITY` | 1 | points per city | 0 to 2 | canonical (Civ VI 1) |
| `ERA_ANCIENT_CITIES` | 1 | cities | fixed | economy simulation |
| `ERA_SHIFT_AFTER_GOLDEN` | 4 | points | 2 to 5 | canonical (Civ VI 5) |
| `ERA_SHIFT_AFTER_DARK` | 4 | points | 2 to 5 | canonical (Civ VI 5) |
| `ERA_CARRY_PCT` | 50 | % above `goldenAt` | 0 to 100 | civ6-extras.md 2 |
| `ERA_CARRY_MAX` | 5 | points | 0 to 8 | civ6-extras.md 2 |
| `AGE_LOYALTY_PCT_NORMAL` | 100 | % | fixed | Civ VI |
| `AGE_LOYALTY_PCT_GOLDEN` | 150 | % (Golden, Heroic) | 125 to 150 | Civ VI |
| `AGE_LOYALTY_PCT_DARK` | 50 | % | 50 to 75 | Civ VI |
| `DEDICATIONS_PER_AGE` | 1 | dedications | fixed | Civ VI |
| `HEROIC_DEDICATIONS` | 2 | dedications | 2 to 3 | civ6-extras.md 2 (Civ VI 3) |
| `DEDICATION_GOLDEN_SCORE_PCT` | 100 | % of score kept in Golden or Heroic | 0 to 100 | design; 0 = Civ VI rule |
| `MONUMENTALITY_FAITH_PER_PRODUCTION` | 2 | faith per production point | 2 to 3 | religion.md research 3.2 (half of ruling A5's 4 gold) |
| `MONUMENTALITY_DISCOUNT_PCT` | 20 | % | 10 to 30 | civ6-extras.md 2 |
| `MONUMENTALITY_BUILDER_MOVES` | 1 | movement | 1 to 2 | civ6-extras.md 2 |
| `FREE_INQUIRY_EUREKA_BONUS` | 10 | percentage points | 5 to 10 | Civ VI |
| `FREE_INQUIRY_ADJ_PCT` | 100 | % of gold adjacency | 50 to 100 | Civ VI |
| `COINAGE_GOLD_PER_DISTRICT` | 2 | gold | 1 to 3 | civ6-extras.md 2 |
| `TO_ARMS_PRODUCTION_PCT` | 15 | % | 10 to 20 | Civ VI |
| `TO_ARMS_CITY_ATTACK_CS` | 5 | combat strength | 3 to 10 | civ6-extras.md 2 |
| `TO_ARMS_KILLS_PER_TURN` | 3 | moments | 2 to 5 | civ6-extras.md 2 |
| `ERA_HIGH_ADJACENCY` | 4 | adjacency yield | 3 to 5 | design |
| `ERA_WARN_MARGIN` | 3 | points | 1 to 5 | design |

## 5. Edge cases

| Situation | Outcome |
|---|---|
| Score equals `goldenAt` / equals `darkBelow` | Golden (or Heroic) with carry 0 / Normal |
| Previous age Heroic, score >= `goldenAt` | Golden, shift +4 |
| A qualifying civilization is eliminated during a countdown | The countdown continues (ERA-120) |
| A civilization is eliminated | Its entry stays for the timeline; transitions and moments skip it |
| Two eras entered in one round (TECH-360) | One `CivEraEntered` and one row 17 check per era |
| 2-civilization game | Meeting gives rows 3 and 4 (+4); `first 2` moments go to both unless one is a turn ahead |
| A rival dies before you meet it | Row 4 counts living majors only and is rechecked on `CivEliminated` |
| Eureka for a known or boosted tech | No `EurekaTriggered` (TECH-410), no row 28 |
| District, wonder or unique gained by capture | No row 13 to 16 or 27 moment |
| Flip-and-recapture loops | Rows 23 and 31 are once per city per civilization; rows 24 and 25 once per city for the whole world |
| Recapturing your own original capital | No row 23 |
| Wonder completed in step 6 of the transition round | Counts toward the ending era (ERA-220) |
| Five kills in one turn under To Arms! | +3 |
| The AI kills a unit during the human's turn before its pick | No dedication moment (ERA-530) |
| Golden age ends | Golden effects stop; locked eureka percentages stay; faith purchase of Settlers is refused from then on |
| Faith-buying a Settler in a population-1 city | Refused (cities.md) |
| Normal or Dark at the Modern transition | No pick; the loyalty multiplier still applies |
| Play after a victory | Ages and moments continue; no further transition exists |
| Same-turn tie on row 6 | Both civilizations earn it |

## 6. Interactions

- **technology.md:** TECH-350 `CivEraEntered` (ERA-020); TECH-410 reads `eureka.pct` (ERA-560); TECH-440 continents; TECH-460 uses the civ era; no railroad moment (its table 3.6).
- **loyalty.md:** applies `ageLoyaltyPct` (ERA-400); owns all loyalty numbers.
- **districts-buildings-wonders.md:** district cost uses the civ era (ERA-040); `DistrictCompleted`, `WonderCompleted` and adjacency at completion feed rows 13 to 16 and 27; Free Inquiry reads gold adjacency.
- **cities.md:** purchase rules and the 4-gold price (ruling A5) underlie ERA-550; city counts for ERA-310; `CityFounded`, `CityGrew`, `CityTransferred`.
- **religion.md:** must list Monumentality's golden faith purchase of Settlers and Builders, the only faith purchase added here; rows 8 to 11 read its events and Holy City data.
- **great-people.md:** row 12; its era-ahead cost uses `worldEra`.
- **trade.md:** rows 21 and 29; plunder immunity and destination-district gold (ERA-570).
- **units-combat.md:** row 30; Builder movement and the attack bonus arrive as effects.
- **culture-policies.md:** row 18; era-score policies use the `eraScore` grant (ERA-260); trees unlock by civ era.
- **city-states.md:** row 22; era envoys use the civ era.
- **world.md:** rows 1, 2, 5, 6; its `first` flag for natural wonders should follow ERA-230's same-turn rule.
- **diplomacy.md:** rows 3 and 4. **civilizations.md:** uniques (row 15); Greece's free policy uses `CivEraEntered`.
- **victory-flow.md:** appends `MomentRecord`s (ERA-600); row 26; may use the lifetime score; end-screen timeline and era-score graph built from `history.moments`.
- **ui-ux.md, art-audio.md:** screens of section 7; icon `laurels`; era and golden-age jingles (`research/engine-art.md` 3.9).
- **architecture.md:** step 21, blocker `dedication`, `ChooseDedication`, ERA-720 events, effect sources `age` and `dedication`; contract changes in table 3.6 and the three new effect kinds.

## 7. Player-facing information

- **Top bar:** laurel icon with "score / goldenAt", coloured and iconised by projected age; in Modern the score alone; a ring with turns left during a countdown. Tooltip: both Breakdowns, projected age, world era, turns left.
- **Era-score Breakdown:** "Carried over from {era}" (`carry`), one line per moment ID this era with count and points, total.
- **Threshold Breakdown:** "Base ({era})" `darkBase`/`goldenBase`; "Cities at era start ({C})" +C; "After a Golden Age" +4 or "After a Dark Age" -4; result.
- **Era panel:** world era; countdown, or "next era once half the civilizations enter {era}, between turns {worldSince + minTurns} and {worldSince + maxTurns}"; a Dark/Normal/Golden bar with the score; age effects and active dedications with current numbers; this era's moments; "Still available" (`availableMoments`) with points and limits; each met major's age and civ era; lifetime era score.
- **Transition screen:** the new era; "Your score {S}: Dark below {darkBelow}, Golden at {goldenAt}", the resulting age and effects, carry, new thresholds, met rivals' ages; then the dedication picker.
- **Dedication picker:** the four dedications with score trigger and golden effects, the part that applies this age highlighted, and last era's count from `dedicationForecast` ("last era: 6 districts").
- **Timeline:** world-era bands with age badges; each moment with turn, icon, name, subject and points; click centres the map (end screen: jumps the replay).
- **Civilopedia:** "Eras and ages", with tables 3.2 to 3.4 generated from the data files.

## 8. AI hooks

- **Choose dedications** (blocker, before `EndTurn`; ai.md owns the logic). Inputs: age, victory focus, war state and `dedicationForecast`, which returns per dedication the points its trigger would have given in the civilization's previous world era (specialty districts, eurekas, routes started, kills capped at 3 per turn plus 2 per city captured). Reference rule: Golden or Heroic: domination focus or at war To Arms!, science Free Inquiry, culture Monumentality, else Reform the Coinage, Heroic adding the best remaining forecast; Normal or Dark: highest forecast, ties in table 3.3 order.
- **Value era score** in settling, wonder, district, war and exploration choices, using projected age, threshold distance, `availableMoments` and turns left. The weight is never negative: the AI must not avoid moments to seek a Dark age.
- **Loyalty forecasts** for settling, war targets and keep/raze/liberate read `ageLoyaltyPct` of own and rival civilizations.

## 9. Test scenarios

1. **Initial state (ERA-710).** Given a new 3-civ game, then each major has Normal age, score 0, `darkBelow = 11`, `goldenAt = 23`, no pending choice, and `world = era.ancient`, `worldSince = 1`.
2. **Countdown and minimum (ERA-110).** Given 4 majors, Ancient since turn 1, A enters Classical on turn 30 and B on turn 33: round 33 gives `S = 39`, `len = 38`, no countdown; round 34 `len = 39`, none; round 35 `S = 41`, `len = 40`: countdown `{era.classical, 41}`. The transition runs in round 40; Ancient lasted 40 turns.
3. **Qualification (ERA-110).** Given 3 majors (2 needed) and Medieval since turn 75, only A in Renaissance on turn 100: no countdown. B enters on turn 101: countdown with `startsTurn = 107`.
4. **Maximum (ERA-110).** Given Medieval since turn 80 and no Renaissance tech anywhere: round 113 (`len = 39`) nothing; round 114 (`len = 40`) countdown with `startsTurn = 120`.
5. **Ages and carry (ERA-310 to 330).** Given A Normal with 6 cities at Classical start (`darkBelow = 13`, `goldenAt = 22`): score 12 gives Dark; 13 Normal; 22 Golden, carry 0; 31 Golden, carry `min(5, floor(9 x 50 / 100)) = 4`, so A starts Medieval with score 4; 40 gives carry 5.
6. **Heroic (ERA-310, 320, 510).** Given B Dark in Medieval with 5 cities at its start (`darkBelow = 8`, `goldenAt = 17`), at the Renaissance transition with score 17 and 7 cities: B is Heroic, `dedicationChoice = 2`, `darkBelow = 7 + 7 + 4 = 18`, `goldenAt = 27`; `AgeStarted {B, heroic, era.renaissance}` then `DedicationChoiceRequired {B, 2}`.
7. **First-in-world ties (ERA-230).** A and B enter Classical on turn 31, C on turn 33: A and B get row 17 (+1), C does not. If A enters on turn 31 and B and C on turn 32, all three get it.
8. **World-era window.** A destroys a camp in the Medieval world era: +2; another in the Renaissance world era: nothing.
9. **To Arms! (ERA-250).** A, Normal with `ded.to_arms`, on turn 90 kills 4 of B's military units and 1 barbarian and captures a city of B: +3 (row 30) +2 (row 31) = +5. Golden with `DEDICATION_GOLDEN_SCORE_PCT = 100`: also +5; at 0: +0.
10. **Free Inquiry (ERA-560).** A, Golden with `ded.free_inquiry`, no Scientific Revolution, Commercial Hub with gold adjacency 3: a new eureka locks `min(30 + 10, 50) = 40`%; the Hub yields +3 science (30 tenths) labelled "Free Inquiry (Golden Age)".
11. **Monumentality (ERA-550).** A, Golden with `ded.monumentality`, 2 Settlers built (cost 115), size-3 city, no progress: gold price `floor(460 x 80 / 100) = 368`, faith price `floor(230 x 80 / 100) = 184`; Builders have their base movement (tiles-improvements.md) + 1. Once A's age is Normal, buying a Settler with faith is refused.
12. **Reform the Coinage (ERA-570).** A, Golden with `ded.reform_the_coinage`, route to a foreign city with Campus, Commercial Hub, pillaged Harbor and Aqueduct: +4 gold to the origin; B's plunder of A's Trader is refused.
13. **Command (ERA-520).** B Heroic with 2 pending: `[ded.to_arms]` refused `ERR_DEDICATION_COUNT`; `[ded.to_arms, ded.to_arms]` refused `ERR_DEDICATION_DUPLICATE`; `[ded.to_arms, ded.free_inquiry]` stored as `[ded.free_inquiry, ded.to_arms]`.
14. **Modern transition (ERA-510).** A Normal, B Golden, C Dark: pending picks 0, 1, 0; all thresholds null.
15. **Continent (row 7).** Landmass 1 (120 tiles, A's original capital), 2 (80), 3 (12), `EUREKA_CONTINENT_MIN_TILES = 30`:

```
. . 1 1 1 . . 2 2 2 .
. 1 1 A 1 . . 2 2 2 .
. . 1 1 . . 3 . 2 . .
```

A city on 3 earns nothing; the first on 2 earns +2; a second on 2 nothing.

16. **Loyalty (ERA-400).** Golden, Heroic, Dark and Normal civilizations get 150, 150, 50 and 100.

## 10. Out of scope

- The other eight Civ VI dedications and era-gated sets (Pen, Brush and Voice; Exodus of the Evangelists; Hic Sunt Dracones; Heartbeat of Steam; content-registry.md 10).
- Dark and Golden Age policy cards (no policy cards, decisions.md defaults), Dramatic Ages, age-caused revolts and Free Cities.
- Civ VI's world-era research modifier (technology.md 10); Civ VII ages, civilization switching and legacy paths.
- Most of Civ VI's about 140 moments (railroads, artifacts, spies, governors, national parks, World Congress, armies, Information-era projects); 3-point patronage; Taj Mahal's moment bonus; illustrated timeline art; rivals' era scores (only their ages are shown).
- Loyalty numbers (loyalty.md) and great-person costs (great-people.md).

## 11. Derivation

- **World era.** Civ VI: all civilizations change age together; a 10-turn countdown starts when half the civilizations reach the next era or at the maximum, 40 to 60 turns per era (civ6-extras.md 2, R&F `Expansion1_Eras.xml`). Scaled to about 33-turn eras: countdown 5, later eras 20 to 40. The Ancient minimum is 40, not civ6-extras.md's 35, to keep ruling A17's 40-to-45-turn Ancient window when one civilization beelines Drama and Poetry (147 science) in a 2-civ game, where one civilization qualifies alone. In the economy simulation (`_work/checks/final.json`, `era_enter`; techs researched in a fixed order), the second of four civilizations enters each era at T49, 75, 101, 124 and 148, so world eras would start at T55, 81, 107, 130 and 154 (Ancient 54 turns, later 23 to 26); civilizations that research a next-era tech before finishing their era move these earlier. World eras lag the tech eras of ruling A17 by about 6 turns by design (countdown and the half-of-civilizations rule).
- **Civ era elsewhere.** Unlocks and prices follow each civilization's own progress, as in vanilla Civ VI and as `research/trade-citystates-wonders.md` asked.
- **Thresholds.** `_check-economy-pacing.md` canonical values (civ6-extras.md: Civ VI 12/24 scaled; +1 per city; +/-4 for the previous age only). `ERA_ANCIENT_CITIES = 1` is the economy simulation's value. The simulation's Ancient scores are 15 to 17 against 11/23 (civ6-extras.md: 15 to 18 for an average AI, about 26 for a strong human), and its later eras gave 10 Normal, 5 Golden and 5 Dark from 20 profile-eras.
- **Dedications score in every age (deviation from Civ VI).** In Civ VI and civ6-extras.md a Golden-age dedication gives no score. With the +4 shift a Golden age becomes a loan: in the simulation's `final.json` all four Golden ages were followed by Dark ones, and a Markov model of the canonical thresholds (`research/_work/spec/eras-ages/variants2.py`) gives Dark after Golden in 87% and Heroic after Dark in 50%: the cycle players exploit ("a dark age is actually beneficial", CFC 656317). Scoring in every age gives Dark after Golden 32%, Golden after Golden 6%, overall 12% Dark, 65% Normal, 23% Golden or Heroic. `DEDICATION_GOLDEN_SCORE_PCT = 0` restores Civ VI.
- **No Modern pick for Normal or Dark:** it would be a dead decision (`player-feedback.md` 3.1).
- **Moments.** civ6-extras.md 2's table, with: no railroad moment (technology.md 3.6); natural-wonder first discovery worth 3 in all (`research/trade-citystates-wonders.md` 3.4); religion enhanced and Holy City converted from `research/religion.md` 3.9; patronage worth 1; space components 2 each (`_check-completeness.md` G3); To Arms! captures once per city against flip loops (civ6-extras.md 1). `ERA_HIGH_ADJACENCY` replaces Civ VI's "Splendid" districts with one number.
- **Dedication values.** civ6-extras.md 2: Monumentality 20% (Civ VI 30%, BBG 10%), Builders +1 (Civ VI +2); Free Inquiry as Civ VI; Reform the Coinage +2 (Civ VI +3); To Arms! +15% and +5. Faith price at half the gold price (Civ VI 1 faith = 2 gold, `research/religion.md` 3.2).
- **Loyalty multipliers.** Civ VI 0.5 / 1.0 / 1.5 (civ6-extras.md, verified).

## 12. Tuning notes

- **Watch** (nightly simulation, middle difficulty, per transition): age shares (target 20 to 30% Dark, 45 to 60% Normal, 20 to 30% Golden plus Heroic); Dark after Golden (at most 40%) and Golden after Golden (at most 15%); world-era lengths (Ancient 40 to 56, later 20 to 30; the simulation's fixed research order gives starts near T55, 81, 107, 130, 154 in 4-civ games); eras ending at `maxTurns` (over 10% means bounds and tech costs disagree); dedication pick rates (each at least 10%); Ancient median score 15 to 18.
- **Move first:** `ERA_DARK_BASE` and `ERA_GOLDEN_BASE` one point at a time (tune bases, not moments, civ6-extras.md); then `ERA_SHIFT_AFTER_GOLDEN`; then `DEDICATION_GOLDEN_SCORE_PCT`. Move `ERA_MIN_TURNS`/`ERA_MAX_TURNS` only if world eras drift from ruling A17's tech eras.
- **Not in the pacing simulation:** golden effects were off in `_check-economy-pacing.md`. Free Inquiry and To Arms! could shift science and domination victory turns; check ruling A17's gates and move `FREE_INQUIRY_ADJ_PCT` or `TO_ARMS_PRODUCTION_PCT` first.
- **Small games:** in 2-civ games watch Ancient scores; if Dark exceeds 35% there, report before adding per-civ-count thresholds.
