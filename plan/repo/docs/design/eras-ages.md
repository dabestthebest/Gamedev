# Eras, era score, golden and dark ages, dedications (ERA)

This document specifies each civilization's era and the world era, world-era transitions and their timing, era score and the historic moments that earn it, the Normal, Golden, Dark and Heroic ages, the four dedications, the timeline record and the notifications of the system. Loyalty numbers are in loyalty.md, which reads the age multipliers of ERA-400.

## 1. Purpose and player experience

Eras give the 200-turn game its chapters. Every 20 to 40 turns the world turns a page, each civilization learns whether its last chapter was strong, weak or ordinary, and it picks a short-term goal (a dedication) for the next one. Historic moments reward what players already enjoy (exploring, wonders, great people, first-in-the-world races) with a small visible score, so something is earned on most turns. It should feel like a scoreboard with stakes, not a tax.

Player feedback answered (`research/civ6-extras.md` "Player feedback"; `research/player-feedback.md` 2.1, 3.1):

| Complaint | Answer |
|---|---|
| Opaque numbers, "1-point misses" | Thresholds fixed at era start and always shown (ERA-310); the countdown alert states score, thresholds and turns left; a warning within `ERA_WARN_MARGIN` points (ERA-630); Breakdowns and a "still available" list (section 7) |
| "Dark Ages beat Normal Ages"; dark-to-heroic slingshots; "Heroic needs to be completely reworked" | No Dark Age policy cards: Dark only weakens loyalty and eases the next thresholds (ERA-430); Heroic gives 2 dedications, not 3; the Golden-to-Dark-to-Heroic cycle is the first thing the simulation watches, with a counter computed in advance: dedications that score in every age (`DEDICATION_GOLDEN_SCORE_PCT`, ERA-250; sections 11 and 12) |
| "A golden age every single era" | Thresholds rise after a Golden age and with city count (ERA-310); targets 15 to 30% Dark, 45 to 60% Normal, 20 to 30% Golden or Heroic (section 12) |
| "I wish Era Score rolled over" | Half the score above the golden threshold carries over, up to `ERA_CARRY_MAX` (ERA-330) |
| "Monumentality extremely OP" | 20% and +1 Builder movement instead of 30% and +2 (ERA-550) |
| Civ VII's ages as a soft reset; "don't remove what the player built" | An era change never removes anything (ERA-430) |
| Micromanagement, stale decisions | Four or five dedication rounds per game (one or two picks each), none when the pick could have no effect (ERA-510); score is automatic |
| Slog, empty turns | 32 moment kinds, some repeatable, and a 5-turn countdown that sets a mini-goal |

## 2. Rules

### 2.1 Civilization era and world era

- **ERA-010** There are exactly six eras (table 3.1), `eraIndex` 0 (Ancient) to 5 (Modern).
- **ERA-020** A living major's **civ era** is the era with the highest `eraIndex` among the techs it knows (TECH-800), Ancient if none. It never decreases. A civilization **enters** an era with its first tech of that era; TECH-350 emits `CivEraEntered {civ, era}`. Eras are entered in order, because every first-column tech has a prerequisite from the previous era (technology.md 3.2). The `tech` system owns the value (architecture.md Table 3.1b) and exposes it as the selector `civEra(state, ctx, civ): EraId` in `src/rules/tech/selectors.ts`; every document reads the civ era through it.
- **ERA-030** The **world era** (`eras.world`) is one game-wide era: Ancient on turn 1, changed only by ERA-130, one era at a time, never decreasing. Modern is last.
- **ERA-040** In every design document, "era" and `eraIndex` without the word "world" mean the civ era (unlocks, district cost, road tiers, missionary price, city-state era envoys, the random-eureka pool). The world era governs the era-score window, ages and dedications (this document), the "World eras" column and the wonder rows of table 3.4, and the rules other documents explicitly tie to it: great-people.md's era-ahead cost (GP-230) and prophet cut-off (GP-210; religion.md REL-230, REL-270); diplomacy.md's grievance decay, Ancient warmonger reduction and war-score floor (DIP-230, DIP-250, DIP-380); and the era of civilizations that have no civ era, namely city-states, Free Cities and barbarians (city-states.md CS-030, CS-130; districts-buildings-wonders.md DIST-020; tiles-improvements.md TILE-330).
- **ERA-050** Only living majors (`kind = 'major'`, `alive`) have an era, era score, age and dedications and earn moments.
- **ERA-060** Definitions: a **specialty district** is any district type of content-registry.md 3.7 except `dist.city_center` and `dist.aqueduct`; a **military unit** is a unit whose class is not `uclass.civilian`, `uclass.religious` or `uclass.great_person`; a **continent** is a landmass as defined in TECH-440.
- **ERA-070** This system uses no randomness.

### 2.2 World-era transitions and timing

- **ERA-100** The `eras` round step (step 21, architecture.md Table 3.11), in the round that closes turn `t`, does exactly one of: (a) the transition (ERA-130) if a countdown runs with `startsTurn = t + 1`; (b) else, if no countdown runs and the world era is not Modern, the countdown check (ERA-110); (c) else nothing. A round stopped by a victory before step 21 runs this step when play continues (victory-flow.md VIC-720 runs the skipped steps of the same round, with the same `t`).
- **ERA-110** Countdown check. `L` = living majors; `Q` = living majors whose civ era index exceeds the world era index; `S = t + 1 + ERA_COUNTDOWN_TURNS`; `len = S - worldSince`. A countdown starts when `(Q >= floor((L x ERA_QUALIFY_PCT + 99) / 100) and len >= minTurns)` or `len >= maxTurns` (current world era's values, table 3.1). It sets `countdown = {era, startsTurn: S}`, where `era` is the EraId whose eraIndex is the world era's eraIndex + 1, and emits `WorldEraCountdown {era, startsTurn}`.
- **ERA-120** A running countdown is never cancelled, shortened or extended (eliminations, further civilizations entering eras).
- **ERA-130** Transition, in step 21 of the round closing turn `startsTurn - 1`:
  1. `world = countdown.era`, `worldSince = startsTurn`, `countdown = null`; emit `WorldEraStarted {era}`.
  2. For each living major in ascending `CivId`: with `S` its score and its current age, determine the new age (ERA-320) and carry (ERA-330); append `AgeRecord {era, age: new age, turn: startsTurn, score: S, darkBelow, goldenAt}` with the ending era's thresholds (table 3.6); set `age` to the new age; clear dedications and set `dedicationChoice` (ERA-510); compute the new thresholds with the new age (ERA-310); set `score` and `carry` to the carry; set `lastTally = tally`, then every field of `tally` to 0, and `eraOnce = []` (ERA-230, ERA-290); emit `AgeStarted {civ, age, era}` and, if `dedicationChoice > 0`, `DedicationChoiceRequired {civ, count}`.
- **ERA-140** A world era thus lasts from `minTurns` to `maxTurns` turns (turn `worldSince` to `startsTurn - 1`). The Modern era has no countdown and lasts until the game ends, including after "Keep playing".

### 2.3 Era score and historic moments

- **ERA-200** Era score is a non-negative integer of points per living major for the current world era (not tenths: it is not an economic quantity, ARCH-210). It is 0 on turn 1 and equals the carry right after each transition.
- **ERA-210** Era score comes only from **historic moments** (table 3.4). A moment is earned when the `eras` reaction (ARCH-440) processes its trigger event and its condition, world-era window, dedication (ERA-250) and limit (ERA-230) hold. Earning adds its score to `score` and emits `MomentEarned {civ, moment, score, tile, subject, era}`:
  - `era` is the value of `eras.world` at that moment, the world era the score counts toward (ERA-220);
  - `tile` is the event's `tile` field; else the City Center tile of the event's city (`city`; for `TradeRouteStarted` the `origin`; for `TradeRouteChanged` the route's origin); else null;
  - `subject` is the moment's subject key (table 3.7); else the single content ID the event names: `wonder`, `district`, `building`, `project`, `person`, `tech`, `reward`, `belief`, `tree`, `unitType` or `era`; for `ItemProduced` and `ItemPurchased` the `QueueItem`'s `id`; for `ReligionFounded` and `ReligionEnhanced` the `religion`; for `EffectGranted` the source's `id` (ERA-260); else null.
- **ERA-220** A moment counts toward the world era current when it is earned; moments earned before step 21 of a transition round count toward the ending era, moments earned in steps 22 to 25 toward the new one.
- **ERA-230** Limits. A moment's **key** is its ID, or `<ID>/<subject key>` when table 3.4 names a subject (table 3.7).
  - `each`: no limit. `once`: at most once per civilization per game (keys in `once`, sorted).
  - `first N`: the civilization qualifies if it has not earned the key and fewer than N civilizations earned it in earlier turns; all same-turn qualifiers earn it, even beyond N (`firsts[key]` keeps `[civ, turn]` pairs). With the city ID as subject key, `first 1` is once per city per game for the whole world (rows 24, 25).
  - `max K per turn`: at most K earnings of the moment per civilization per game turn. Before each check, if `turnCounts.turn` differs from the current turn (`meta.turn`), `turnCounts` becomes `{turn: meta.turn, counts: {}}`; the moment qualifies while `counts[<moment ID>]` (missing = 0) is below K, and earning it adds 1.
  - `once per era`: at most once per civilization per world era per key: the civilization qualifies while its `eraOnce` lacks the key; earning adds the key (sorted). ERA-130 clears `eraOnce`.
- **ERA-240** When one event qualifies several moments, they are earned civilization-major: all moments of the lowest `CivId` in table 3.4 order, then those of the next `CivId`, and so on.
- **ERA-250** Dedication moments (rows 27 to 31, `MomentDef.dedication` not null) are earned only while the matching dedication is active (ERA-520). In a Golden or Heroic age they give `floor(score x DEDICATION_GOLDEN_SCORE_PCT / 100)`, otherwise the full score. A moment whose score computes to 0 is not earned: no event, no record, no limit key or count consumed.
- **ERA-260** A one-shot `grant` effect (ARCH-450) with parameter `eraScore: n` (positive integer) from any content (a policy, a civilization ability) earns `moment.granted` with score `n`, subject the source's content ID.
- **ERA-270** No moment has a negative score; era score falls only at the transition reset.
- **ERA-280** **Lifetime era score** is the sum of a civilization's `MomentRecord` scores; it is shown and available to victory-flow.md's score formula.
- **ERA-290** **Dedication tally.** For every living major, whatever its age, dedications or pending choice, and in every world era (Ancient included, so the first pick has a forecast), the `eras` reactions to the trigger events of rows 27 to 31 add 1 to a field of `tally` when that row's trigger condition holds, ignoring the row's dedication condition and world-era window, under these limits: `districts` (row 27) and `eurekas` (row 28) each time; `routes` (row 29, on `TradeRouteStarted` and `TradeRouteChanged`) once per world era per destination city, keys `tally.routes/<CityId>` in `eraOnce`; `kills` (row 30) while `turnCounts.counts['tally.kills']` (missing = 0, reset as in ERA-230) is below `TO_ARMS_KILLS_PER_TURN`, then that count rises by 1; `captures` (row 31) once per world era per city, keys `tally.captures/<CityId>` in `eraOnce`. The tally earns no score; ERA-130 moves it to `lastTally`, which `dedicationForecast` reads (ERA-730).

### 2.4 Thresholds and ages

- **ERA-300** Ages: Normal, Golden, Dark, Heroic (table 3.2). Every major starts in a Normal age.
- **ERA-310** Thresholds of a scored world era (Ancient to Industrial) are computed per civilization when the era starts (game creation for Ancient, else ERA-130) and stay fixed for the era: `darkBelow = darkBase + ERA_THRESHOLD_PER_CITY x C + shift`, `goldenAt = goldenBase + ERA_THRESHOLD_PER_CITY x C + shift`. Bases from table 3.1; `C` = cities owned at that moment (`ERA_ANCIENT_CITIES` for Ancient); `shift` = `+ERA_SHIFT_AFTER_GOLDEN` if the age during this era is Golden or Heroic, `-ERA_SHIFT_AFTER_DARK` if Dark, else 0. In Modern both are null (recorded, never scored).
- **ERA-320** At a transition, with score `S`: `S < darkBelow` gives Dark; else `S >= goldenAt` gives Heroic if the current age is Dark, Golden otherwise; else Normal.
- **ERA-330** If `S >= goldenAt`, `carry = min(ERA_CARRY_MAX, floor((S - goldenAt) x ERA_CARRY_PCT / 100))`, else 0. The rest is discarded.
- **ERA-340** An age lasts the whole world era it starts with; the Modern age lasts until the game ends.
- **ERA-350** The **projected age** is what ERA-320 would give now with the current score and age; none in Modern.

### 2.5 Age effects

- **ERA-400** `ageLoyaltyPct(state, ctx, civ)` returns `AGE_LOYALTY_PCT_NORMAL` (Normal), `AGE_LOYALTY_PCT_GOLDEN` (Golden, Heroic) or `AGE_LOYALTY_PCT_DARK` (Dark). loyalty.md applies it to the citizen pressure of the civilization's cities through the `loyalty.pressurePct` effect of table 3.8 (LOY-120), never by calling this selector.
- **ERA-410** Golden applies the golden effects of the one active dedication, Heroic those of both (ERA-550 to ERA-580). Normal and Dark apply none; their dedications earn score.
- **ERA-420** Age and dedication effects reach other systems only through the `eras` effect provider (ARCH-460), which builds the effects of table 3.8 from the ERA constants, with source kinds `age` (loyalty) and `dedication` (golden effects), so they appear as labelled Breakdown lines. Golden effects start when `ChooseDedication` resolves and end at the next transition.
- **ERA-430** No age removes, damages or transfers anything, or changes yields, growth, production or combat except through ERA-550 to ERA-580. Dark has exactly two consequences: ERA-400's multiplier and ERA-310's shift.

### 2.6 Dedications

- **ERA-500** There are exactly four dedications (table 3.3), each with score moments and golden effects.
- **ERA-510** At the transitions into Classical, Medieval, Renaissance and Industrial every living major gets `dedicationChoice = HEROIC_DEDICATIONS` if Heroic, else `DEDICATIONS_PER_AGE`. Into Modern: Golden `DEDICATIONS_PER_AGE`, Heroic `HEROIC_DEDICATIONS`, Normal and Dark 0 (their pick could only earn score that Modern never scores). Every transition removes the previous dedications. None exist in the Ancient era.
- **ERA-520** `ChooseDedication {dedications}` is valid only for the active civilization with `dedicationChoice > 0` and exactly that many distinct IDs of table 3.3. It stores them sorted by ID, sets `dedicationChoice = 0` and emits `DedicationChosen {civ, dedications}`. Checks run in this order and the first failing one is returned: `ERR_DEDICATION_NOT_PENDING` (`dedicationChoice = 0`), `ERR_DEDICATION_COUNT` (list length not `dedicationChoice`), `ERR_DEDICATION_UNKNOWN` (an entry not in table 3.3), `ERR_DEDICATION_DUPLICATE` (an entry repeated).
- **ERA-530** A pending choice is the hard blocker `dedication` (architecture.md Table 3.11b). Until it resolves, no dedication moment is earned and no golden effect applies.
- **ERA-540** The same dedication may be chosen in consecutive eras.
- **ERA-550** Monumentality, golden: (1) `purchase.allow` with currency faith for `unit.settler` and `unit.builder` in all its cities, priced by CITY-710 (`FAITH_PER_PRODUCTION`, cities.md) and subject to every other purchase rule of cities.md (the Settler population and Unrest rules included); (2) `cost.pct` of `-MONUMENTALITY_DISCOUNT_PCT` for class `unitCivilian`, items `unit.settler` and `unit.builder`, currencies gold and faith, summed into `p` of CITY-700 and CITY-710 (whole gold or faith, floored there); (3) Builders get `+MONUMENTALITY_BUILDER_MOVES` movement (`moves.flat`).
- **ERA-560** Free Inquiry, golden: (1) an `eureka.pct` effect of `FREE_INQUIRY_EUREKA_BONUS` percentage points, which TECH-410 adds to the eureka percentage; already locked percentages stay; (2) each active (DIST-030) Commercial Hub and Harbor of its cities (a unique counts as the type it replaces, so `dist.royal_navy_dockyard` counts as a Harbor) yields science equal to `FREE_INQUIRY_ADJ_PCT`% of its gold adjacency yield (DIST-370), computed in the yields step, floored to tenths.
- **ERA-570** Reform the Coinage, golden: (1) the civilization has `tradeRoute.plunderImmune {where: 'everywhere'}` (TRADE-730): hostile units entering its Traders' tiles (TRADE-710), and TRADE-450 captures, do not plunder them; (2) each of its international routes (destination owned by another major or a city-state) yields `+COINAGE_GOLD_PER_DISTRICT` gold to the origin city per specialty district of the destination that counts under TRADE-040, recomputed each yields step (`tradeRoute.yield`, TRADE-560).
- **ERA-580** To Arms!, golden: (1) `+TO_ARMS_PRODUCTION_PCT`% production toward military units (item classes `unitLand` and `unitNaval`, cities.md table 3.16; one `production.pct` effect per class) in all its cities; (2) `+TO_ARMS_CITY_ATTACK_CS` combat strength for its units attacking (melee, ranged or bombard) a City Center combatant; not against Encampments, not when defending.

### 2.7 Timeline record and notifications

- **ERA-600** Each `MomentEarned` becomes a `MomentRecord {turn, civ, moment, score, tile, subject, era}` in `history.moments` (`turn` = `meta.turn` when earned, the other fields copied from the event), appended by the `victory` system's history reaction and never pruned. Each transition appends one `AgeRecord` per living major to `eras.civs[civ].ages`. Both together form the **timeline**; anything that groups moments by world era (the era-score Breakdown, the timeline bands, section 7) uses the record's `era`, never its `turn`.
- **ERA-610** During play the human sees its own records, the current age and civ era of every met major and the `first N` moments of met majors; after the game ends, everyone's records.
- **ERA-620** Notifications follow table 3.5 and ui-ux.md's classes; one turn's moment notifications are grouped into one entry with the total.
- **ERA-630** While a countdown runs, at the start of each human turn, one advisor warning shows the points and turns left (`eraTurnsLeft`) if `score < darkBelow` (Dark warning, `n = darkBelow - score`) or `0 < goldenAt - score <= ERA_WARN_MARGIN` (Golden or Heroic warning, `n = goldenAt - score`); if both hold, only the Dark warning shows.

### 2.8 State, events and selectors

- **ERA-700** The `eras` slice holds the fields of table 3.6; nothing in it is in tenths.
- **ERA-710** `createGame` sets `world = era.ancient`, `worldSince = 1`, `countdown = null`, `firsts = {}`, and per major `score = 0`, `carry = 0`, `age = 'normal'`, `dedications = []`, `dedicationChoice = 0`, `darkBelow = 11`, `goldenAt = 23` (ERA-310 with `C = ERA_ANCIENT_CITIES`), `once = []`, `eraOnce = []`, `turnCounts = {turn: 1, counts: {}}`, `tally` and `lastTally` each `{districts: 0, eurekas: 0, routes: 0, kills: 0, captures: 0}`, `ages = [{era: era.ancient, age: 'normal', turn: 1, score: null, darkBelow: null, goldenAt: null}]`.
- **ERA-720** `seenBy`: `WorldEraCountdown`, `WorldEraStarted`: every major. `AgeStarted`, `DedicationChosen`: the civilization and every major that has met it. `MomentEarned`: the civilization, plus met majors for `first N` moments. `DedicationChoiceRequired`: the civilization.
- **ERA-730** Selectors (`src/rules/eras/selectors.ts`, each over `(state, ctx, ...)`): `worldEra`, `eraTurnsLeft` (`startsTurn - turn` or null), `projectedAge`, `ageLoyaltyPct`, `eraScoreBreakdown`, `thresholdBreakdown`, `availableMoments` (moments whose limit and window still allow the civilization to earn them), `dedicationForecast(state, ctx, civ)`, `lifetimeEraScore`. `dedicationForecast` returns, per dedication, the previous world era's tally (ERA-290) valued at its moments' full scores: `{ded.monumentality: lastTally.districts x s27, ded.free_inquiry: lastTally.eurekas x s28, ded.reform_the_coinage: lastTally.routes x s29, ded.to_arms: lastTally.kills x s30 + lastTally.captures x s31}`, where `sNN` is the `score` of row NN in `moments.json` (initially 1, 1, 1, 1 and 2). Before the first transition it returns 0 for each.

## 3. Data tables

### 3.1 Eras (`eras.json`)

The turn and threshold cells name constants (section 4); `eras.json` holds those names, never their numbers (table 3.7).

| ID | Name | eraIndex | Tech columns | Min turns | Max turns | Dark base | Golden base | Scored |
|---|---|---|---|---|---|---|---|---|
| `era.ancient` | Ancient | 0 | 1 to 2 | `ERA_MIN_TURNS_ANCIENT` | `ERA_MAX_TURNS_ANCIENT` | `ERA_DARK_BASE_ANCIENT` | `ERA_GOLDEN_BASE_ANCIENT` | yes |
| `era.classical` | Classical | 1 | 3 to 4 | `ERA_MIN_TURNS` | `ERA_MAX_TURNS` | `ERA_DARK_BASE` | `ERA_GOLDEN_BASE` | yes |
| `era.medieval` | Medieval | 2 | 5 to 6 | `ERA_MIN_TURNS` | `ERA_MAX_TURNS` | `ERA_DARK_BASE` | `ERA_GOLDEN_BASE` | yes |
| `era.renaissance` | Renaissance | 3 | 7 to 8 | `ERA_MIN_TURNS` | `ERA_MAX_TURNS` | `ERA_DARK_BASE` | `ERA_GOLDEN_BASE` | yes |
| `era.industrial` | Industrial | 4 | 9 to 10 | `ERA_MIN_TURNS` | `ERA_MAX_TURNS` | `ERA_DARK_BASE` | `ERA_GOLDEN_BASE` | yes |
| `era.modern` | Modern | 5 | 11 to 13 | null | null | null | null | no |

### 3.2 Ages

| Age | Reached when (ERA-320) | Loyalty (ERA-400) | Dedications (ERA-510) | Dedication effect | Next thresholds (ERA-310) |
|---|---|---|---|---|---|
| Normal | game start; `darkBelow <= S < goldenAt` | `AGE_LOYALTY_PCT_NORMAL` | `DEDICATIONS_PER_AGE` (0 into Modern) | score | +0 |
| Golden | `S >= goldenAt`, current age not Dark | `AGE_LOYALTY_PCT_GOLDEN` | `DEDICATIONS_PER_AGE` | golden effects; score x `DEDICATION_GOLDEN_SCORE_PCT` | `+ERA_SHIFT_AFTER_GOLDEN` |
| Heroic | `S >= goldenAt`, current age Dark | `AGE_LOYALTY_PCT_GOLDEN` | `HEROIC_DEDICATIONS`, distinct | both golden effects; score x `DEDICATION_GOLDEN_SCORE_PCT` | `+ERA_SHIFT_AFTER_GOLDEN` |
| Dark | `S < darkBelow` | `AGE_LOYALTY_PCT_DARK` | `DEDICATIONS_PER_AGE` (0 into Modern) | score | `-ERA_SHIFT_AFTER_DARK` |

### 3.3 Dedications (`dedications.json`)

| ID | Name | Score moments (`DedicationDef.moments`, ERA-250) | Golden effects (rule; effects in table 3.8) |
|---|---|---|---|
| `ded.monumentality` | Monumentality | row 27: per specialty district completed | ERA-550: faith purchase of Settlers and Builders, `-MONUMENTALITY_DISCOUNT_PCT`% on their gold and faith prices, Builders `+MONUMENTALITY_BUILDER_MOVES` movement |
| `ded.free_inquiry` | Free Inquiry | row 28: per eureka | ERA-560: `+FREE_INQUIRY_EUREKA_BONUS` eureka percentage points; Commercial Hubs and Harbors yield science at `FREE_INQUIRY_ADJ_PCT`% of their gold adjacency |
| `ded.reform_the_coinage` | Reform the Coinage | row 29: per trade route started or changed to a destination city not yet used this world era | ERA-570: Traders immune to plunder; international routes `+COINAGE_GOLD_PER_DISTRICT` gold per counted destination specialty district |
| `ded.to_arms` | To Arms! | row 30: per enemy military unit killed, at most `TO_ARMS_KILLS_PER_TURN` per turn; row 31: per city captured | ERA-580: `+TO_ARMS_PRODUCTION_PCT`% production toward military units; `+TO_ARMS_CITY_ATTACK_CS` combat strength attacking a City Center |

### 3.4 Historic moments (`moments.json`)

Moment IDs are created here (REG-070). Events are from architecture.md Table 3.10. "First N" counts civilizations in the world; "World eras" restricts the world era ("all" = Ancient to Modern). Moment scores are content data, tuned in `moments.json`. Columns map to `MomentDef` (table 3.7): Limit to `limit` and `limitN`, the parenthesis to `subject`, World eras to `eraFrom` and `eraTo`, the event names to `triggers`, the rest of the last column to the row's handler, and a named dedication to `dedication`.

| # | ID | Name | Score | Limit (subject) | World eras | Trigger event and condition |
|---|---|---|---|---|---|---|
| 1 | `moment.village_explored` | Tribal village explored | 1 | each | Ancient | `VillageRewardGranted` for the civ |
| 2 | `moment.camp_destroyed` | Barbarian camp destroyed | 2 | each | Ancient to Medieval | `CampDestroyed`, `by` = the civ |
| 3 | `moment.civ_met` | Civilization met | 1 | once (other civ) | all | `CivsMet` between two majors: both earn it |
| 4 | `moment.all_civs_met` | Met every civilization | 3 | once | all | `CivsMet` (after row 3) or `CivEliminated`: the civ has met every other living major |
| 5 | `moment.natural_wonder_discovered` | Natural wonder discovered | 1 | once (natural wonder) | all | `NaturalWonderDiscovered` for the civ |
| 6 | `moment.natural_wonder_first` | World's first to find a natural wonder | 2 | first 1 (natural wonder) | all | same event as row 5 |
| 7 | `moment.city_new_continent` | City on a new continent | 2 | once (landmass) | all | `CityFounded` by the civ on a continent other than its original capital's landmass |
| 8 | `moment.pantheon_founded` | Pantheon founded | 1 | first 2 | all | `PantheonFounded` |
| 9 | `moment.religion_founded` | Religion founded | 2 | first 3 | all | `ReligionFounded` |
| 10 | `moment.religion_enhanced` | Religion enhanced | 2 | first 3 | all | `ReligionEnhanced` |
| 11 | `moment.holy_city_converted` | Rival Holy City converted | 3 | once (city) | all | `CityConverted` to the religion the civ founded, in another major's Holy City, owned by another civ |
| 12 | `moment.great_person` | Great person recruited | 1 | each | all | `GreatPersonRecruited`, any method |
| 13 | `moment.wonder_built` | World wonder built | 4 | each | all | `WonderCompleted` by the civ; wonder era (REG-130) index >= world era index |
| 14 | `moment.wonder_built_old` | Wonder of an earlier era built | 3 | each | all | `WonderCompleted` by the civ; wonder era index < world era index |
| 15 | `moment.unique_item` | Unique item completed | 3 | once | all | first `ItemProduced` or `ItemPurchased` of the civ's unique unit, `BuildingCompleted` of its unique building or `DistrictCompleted` of its unique district (REG-110); never by capture |
| 16 | `moment.district_high_adjacency` | High-adjacency district | 2 | once (district type) | all | `DistrictCompleted` of a type with an adjacency yield (`DistrictDef.adjacencyYield` not null); the district's own adjacency yield at completion (DIST-370), in tenths, is at least `ERA_HIGH_ADJACENCY` (converted to tenths, ARCH-760) |
| 17 | `moment.era_first_tech` | Among the first into a new era | 1 | first 2 (era) | all | `CivEraEntered` |
| 18 | `moment.policy_tree_completed` | Policy tree completed | 2 | first 3 (policy tree) | all | `PolicyTreeCompleted` |
| 19 | `moment.city_size_8` | First city of size 8 | 1 | first 2 | all | `CityGrew` to population >= 8 in a city of the civ |
| 20 | `moment.city_size_12` | First city of size 12 | 1 | first 2 | all | `CityGrew` to population >= 12 in a city of the civ |
| 21 | `moment.trade_route_new_partner` | Trade route to a new partner | 1 | once (partner civ) | all | `TradeRouteStarted` or `TradeRouteChanged` of a route owned by the civ, to a city of another major or a city-state |
| 22 | `moment.first_suzerain` | First suzerainty of a city-state | 2 | once (city-state) | all | `SuzerainChanged`, `to` = the civ |
| 23 | `moment.capital_captured` | Foreign original capital captured | 4 | once (city) | all | `CityTransferred`, `how = 'captured'`, `originalCapital`, `to` = the civ, founded by another major |
| 24 | `moment.free_city_joined` | Free City joined | 2 | first 1 (city) | all | `FreeCityJoined`, `to` = the civ |
| 25 | `moment.city_liberated` | City liberated | 2 | first 1 (city) | all | `CityTransferred`, `how = 'liberated'`: earned by `from` (the liberator) if a major |
| 26 | `moment.space_component` | Space component completed | 2 | each | all | `ProjectCompleted` of `proj.launch_booster`, `proj.launch_guidance` or `proj.launch_capsule` |
| 27 | `moment.ded_district` | Monumentality: district | 1 | each | Classical to Modern | `DistrictCompleted` of a specialty district in a city of the civ; `ded.monumentality` active |
| 28 | `moment.ded_eureka` | Free Inquiry: eureka | 1 | each | Classical to Modern | `EurekaTriggered` for the civ; `ded.free_inquiry` active |
| 29 | `moment.ded_trade_route` | Reform the Coinage: route | 1 | once per era (destination city) | Classical to Modern | `TradeRouteStarted` or `TradeRouteChanged` of a route owned by the civ (any destination, domestic included); `ded.reform_the_coinage` active |
| 30 | `moment.ded_kill` | To Arms!: unit killed | 1 | max `TO_ARMS_KILLS_PER_TURN` per turn | Classical to Modern | `UnitRemoved`, `cause = 'killed'`, `by` = the civ, a military unit not owned by the barbarians; `ded.to_arms` active |
| 31 | `moment.ded_city_captured` | To Arms!: city captured | 2 | once (city) | Classical to Modern | `CityTransferred`, `how = 'captured'`, `to` = the civ; `ded.to_arms` active |
| 32 | `moment.granted` | Era score granted | n | each | all | `EffectGranted` of kind `grant` with `eraScore` for the civ (ERA-260) |

### 3.5 Notifications

Kind names and classes are ui-ux.md table 3.7's (B blocker, A alert, I info, L log; advisor rows: table 3.8); every kind below is listed there.

| Kind | Source | Class | Text key: English text |
|---|---|---|---|
| `eraCountdown` | `WorldEraCountdown` | A | `ERA_NOTIFY_COUNTDOWN`: "The {era} era begins in {n} turns. Era score {score}: {age} (Dark below {dark}, Golden at {golden})." |
| `eraNearThreshold` | ERA-630 | Advisor warning (important) | `ERA_WARN_GOLDEN`: "{n} more era score for a {age} Age; {turns} turns left." `ERA_WARN_DARK`: "{n} more era score avoids a Dark Age; {turns} turns left." |
| `eraLastTurn` | human turn start with `startsTurn = turn + 1` | I | `ERA_NOTIFY_LAST_TURN`: "Last turn of the {era} era." |
| `newEraOrAge` | `WorldEraStarted` with the human's `AgeStarted` | A; opens the transition screen | `ERA_NOTIFY_STARTED`: "The {era} era begins. You enter a {age} Age (score {score}; Dark below {dark}, Golden at {golden})." |
| `dedication` | `DedicationChoiceRequired` | B | `ERA_BLOCKER_DEDICATION`: "Choose {count, plural, one {a dedication} other {# dedications}}." |
| `moment` | the human's `MomentEarned` | I, one card per turn | `ERA_NOTIFY_MOMENT`: "+{score} era score: {moment}." Group: "{n} historic moments: +{total} era score." |
| `civEra` | the human's `CivEraEntered` | I, era jingle | `ERA_NOTIFY_CIV_ERA`: "You entered the {era} era." plus era-based unlocks (technology.md 3.7) |
| `rivalAge`, `rivalEraEntered`, `rivalFirst` | a met major's `AgeStarted`, `CivEraEntered`, `first N` `MomentEarned` | L | `ERA_LOG_RIVAL_AGE`: "{civ} enters a {age} Age." `ERA_LOG_RIVAL_ERA`: "{civ} entered the {era} era." `ERA_LOG_RIVAL_FIRST`: "{civ}: {moment}." |

### 3.6 State fields (`src/rules/eras/slice.ts`)

architecture.md 3.6 `ErasSlice` and `CivEra` hold every field below; the fields marked changed or new were merged there by the contract work package (ARCH-120, ARCH-170). The contract additions outside the slice are listed in section 6 (architecture.md).

| Field | Type | Meaning |
|---|---|---|
| `world`, `worldSince` | `EraId`, `Turn` | World era and its first turn |
| `countdown` | `{era: EraId; startsTurn: Turn} \| null` | Running countdown |
| `firsts` | `Record<MomentKey, [CivId, Turn][]>` (changed) | `first N` earnings |
| `civs[civ].score`, `.carry` | `number` | Era score (carry included); the carried part |
| `civs[civ].age` | `'normal' \| 'golden' \| 'dark' \| 'heroic'` | Current age |
| `civs[civ].dedications`, `.dedicationChoice` | `DedicationId[]`, `number` | Active dedications (sorted); picks pending |
| `civs[civ].once` | `MomentKey[]` (changed) | Earned `once` keys, sorted |
| `civs[civ].eraOnce` | `string[]` (new) | `once per era` moment keys and ERA-290 tally keys (`tally.routes/<CityId>`, `tally.captures/<CityId>`) of the current world era, sorted; emptied by ERA-130 |
| `civs[civ].turnCounts` | `{turn: Turn; counts: Record<string, number>}` (new) | Per-turn counts: `counts[<moment ID>]` for `max K per turn` moments, `counts['tally.kills']` for ERA-290; reset when `turn` is not the current turn (ERA-230) |
| `civs[civ].tally`, `.lastTally` | `{districts: number; eurekas: number; routes: number; kills: number; captures: number}` (new) | Dedication-trigger counts of the current and of the previous world era (ERA-290) |
| `civs[civ].darkBelow`, `.goldenAt` | `number \| null` (new) | Current thresholds; null in Modern |
| `civs[civ].ages` | `AgeRecord[]` (new) | `{era, age, turn, score, darkBelow, goldenAt}`: the world era the age applies to and the previous era's final score and thresholds (null in the first record) |

`MomentKey` is a string: a moment ID or `<moment ID>/<subject key>`.

### 3.7 Data fields (ruleset definitions)

| Definition (file) | Fields |
|---|---|
| `EraDef` (`eras.json`) | `id: EraId`; `index: number` (eraIndex); `columns: [number, number]` (first and last tech column); `minTurns`, `maxTurns`, `darkBase`, `goldenBase`: the name of an ERA constant (string) or null (Modern only); `scored: boolean`. The schema restricts each name field to the constant names of table 3.1's column; rules read the value as `ctx.rules.constants.ERA[name]`, so `eras.json` holds no turn or threshold numbers (ARCH-760). |
| `MomentDef` (`moments.json`) | `id: MomentId`; `score: number \| null` (whole points; null only for `moment.granted`, whose score is the grant's `eraScore`); `limit: 'each' \| 'once' \| 'first' \| 'maxPerTurn' \| 'oncePerEra'`; `limitN: number \| string \| null` (N of `first`; K of `maxPerTurn`, given as an ERA constant name; null for the other limits); `subject: 'otherCiv' \| 'naturalWonder' \| 'landmass' \| 'city' \| 'districtType' \| 'era' \| 'policyTree' \| 'partnerCiv' \| 'cityState' \| 'destinationCity' \| null`; `eraFrom: EraId`; `eraTo: EraId`; `triggers: EventType[]`; `dedication: DedicationId \| null`. |
| `DedicationDef` (`dedications.json`) | `id: DedicationId`; `moments: MomentId[]` (its score moments, table 3.3). No effect numbers: the `eras` effect provider builds the golden effects of table 3.8 from the ERA constants. A moment names dedication `d` exactly when `d` lists the moment (a data test of the content work package). |

Subject keys (text), by `MomentDef.subject`:

| `subject` | Subject key | Rows |
|---|---|---|
| `otherCiv` | the other major's `CivId` | 3 |
| `naturalWonder` | the `nw` ID | 5, 6 |
| `landmass` | the landmass number (TECH-440) | 7 |
| `city` | the `CityId` of the event's city | 11, 23, 24, 25, 31 |
| `districtType` | the district type ID; a unique gives the type it replaces (REG-110) | 16 |
| `era` | the `era` ID | 17 |
| `policyTree` | the `ptree` ID | 18 |
| `partnerCiv` | the `CivId` that owns the route's destination | 21 |
| `cityState` | the city-state's `CivId` | 22 |
| `destinationCity` | the route's destination `CityId` | 29 |

**Handlers.** Each row's condition (the last column of table 3.4 without the event names and the dedication) is one file `src/rules/eras/moments/<name>.ts`, `<name>` being the ID after `moment.` (for example `camp_destroyed.ts`). It exports `check(state, ctx, event): {civ: CivId; subject: string | null}[]`: the civilizations whose condition the event meets, each with its subject key (null when `MomentDef.subject` is null). The `eras` reaction calls the handlers of the moments whose `triggers` include the event's type and then applies, from the `MomentDef` alone: living major (ERA-050), the window `eraFrom` to `eraTo` on `eras.world`, `dedication` (ERA-250, ERA-530), the limit (ERA-230), the score (ERA-250), the event fields (ERA-210) and the order (ERA-240). The same reaction updates `tally` (ERA-290).

### 3.8 Effects built by the `eras` provider

Each effect has source `{kind, id, civ: <the civilization>, city: null}`. Constant names stand for their converted values (ARCH-760), in the units of converted ruleset effects. Parameter schemas are those of the documents named in the Rule column.

| Source kind, id | Kind | Parameters | Scope | When | Rule |
|---|---|---|---|---|---|
| `age`, `golden` or `heroic` | `loyalty.pressurePct` | `pct: AGE_LOYALTY_PCT_GOLDEN - 100` | `civ` | — | ERA-400; loyalty.md LOY-120, table 3.4 |
| `age`, `dark` | `loyalty.pressurePct` | `pct: AGE_LOYALTY_PCT_DARK - 100` | `civ` | — | ERA-400; LOY-120 |
| `dedication`, `ded.monumentality` | `purchase.allow` | `currency: faith`, `items: [unit.settler, unit.builder]` | `allCities` | — | ERA-550 (1); cities.md CITY-710 |
| `dedication`, `ded.monumentality` | `cost.pct` | `class: unitCivilian`, `item: [unit.settler, unit.builder]`, `currency: gold`, `pct: -MONUMENTALITY_DISCOUNT_PCT` | `allCities` | — | ERA-550 (2); CITY-700 |
| `dedication`, `ded.monumentality` | `cost.pct` | `class: unitCivilian`, `item: [unit.settler, unit.builder]`, `currency: faith`, `pct: -MONUMENTALITY_DISCOUNT_PCT` | `allCities` | — | ERA-550 (2); CITY-710 |
| `dedication`, `ded.monumentality` | `moves.flat` | `amount: MONUMENTALITY_BUILDER_MOVES`, unit filter `units: [unit.builder]` | `units` | — | ERA-550 (3); units-combat.md 3.14 |
| `dedication`, `ded.free_inquiry` | `eureka.pct` | `pct: FREE_INQUIRY_EUREKA_BONUS` | `civ` | — | ERA-560 (1); technology.md TECH-410 |
| `dedication`, `ded.free_inquiry` | `yield.fromAdjacency` | `yield: science`, `district: dist.commercial_hub`, `pct: FREE_INQUIRY_ADJ_PCT` | `allCities` | — | ERA-560 (2); districts-buildings-wonders.md 3.10 |
| `dedication`, `ded.free_inquiry` | `yield.fromAdjacency` | `yield: science`, `district: dist.harbor`, `pct: FREE_INQUIRY_ADJ_PCT` | `allCities` | — | ERA-560 (2) |
| `dedication`, `ded.reform_the_coinage` | `tradeRoute.plunderImmune` | `where: everywhere` | `civ` | — | ERA-570 (1); trade.md TRADE-730 |
| `dedication`, `ded.reform_the_coinage` | `tradeRoute.yield` | `routeKind: international`, `yield: gold`, `amount: COINAGE_GOLD_PER_DISTRICT`, `per: destSpecialtyDistrict` | `civ` | — | ERA-570 (2); TRADE-560 |
| `dedication`, `ded.to_arms` | `production.pct` | `class: unitLand`, `pct: TO_ARMS_PRODUCTION_PCT` | `allCities` | — | ERA-580 (1); CITY-610 |
| `dedication`, `ded.to_arms` | `production.pct` | `class: unitNaval`, `pct: TO_ARMS_PRODUCTION_PCT` | `allCities` | — | ERA-580 (1); CITY-610 |
| `dedication`, `ded.to_arms` | `combat.strength` | `amount: TO_ARMS_CITY_ATTACK_CS` | `units` | `combat.role {is: attack}`, `combat.opponentKind {in: [city]}` | ERA-580 (2); units-combat.md 3.14 |

A Normal age supplies no effect. Dedication effects exist only while the age is Golden (the one dedication) or Heroic (both) and `dedicationChoice = 0` (ERA-410, ERA-530).

Kinds: `loyalty.pressurePct` is loyalty.md's kind (table 3.4; not religion.md's `religionPressure.pct`); `production.pct` and `cost.pct` take culture-policies.md table 3.6's parameters (`class`, one per effect; `currency`, one per effect; optional `item` list) with the classes of cities.md table 3.16; `purchase.allow` (architecture.md's initial family) takes `currency` and an `items` list, as religion.md's `bel.meeting_house` uses it; `moves.flat` and `combat.strength` are units-combat.md's (table 3.14), and the Builder movement uses its `units` unit filter (which also matches a unique unit replacing the Builder, REG-110); `eureka.pct` is shared with culture-policies.md (Scientific Revolution, table 3.6); `yield.fromAdjacency` is districts-buildings-wonders.md's kind (table 3.10) with its optional parameter `pct` (default 100; the result is floored to tenths); `tradeRoute.plunderImmune` and `tradeRoute.yield` are trade.md table 3.6's. This document adds no effect or condition kind.

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `ERA_COUNTDOWN_TURNS` | 5 | turns | 3 to 8 | civ6-extras.md 2 (Civ VI 10) |
| `ERA_QUALIFY_PCT` | 50 | % of living majors, rounded up | 50 to 75 | civ6-extras.md 2 (Civ VI half) |
| `ERA_MIN_TURNS_ANCIENT` | 40 | turns | 35 to 45 | design: floor of the derived world-era band (section 11); civ6-extras.md proposed 35 |
| `ERA_MAX_TURNS_ANCIENT` | 60 | turns | 50 to 70 | civ6-extras.md 2 |
| `ERA_MIN_TURNS` | 20 | turns | 15 to 22 | civ6-extras.md 2 |
| `ERA_MAX_TURNS` | 40 | turns | 30 to 45 | civ6-extras.md 2 |
| `ERA_DARK_BASE_ANCIENT` | 10 | points | 8 to 13 | `_check-economy-pacing.md` canonical |
| `ERA_GOLDEN_BASE_ANCIENT` | 22 | points | 19 to 26 | canonical |
| `ERA_DARK_BASE` | 7 | points | 5 to 10 | `_check-economy-pacing.md` canonical, calibrated with `DEDICATION_GOLDEN_SCORE_PCT` 0; moves to 8 only together with that constant's move to 100 (section 12) |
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
| `DEDICATION_GOLDEN_SCORE_PCT` | 0 | % of score kept in Golden or Heroic | 0 to 100 | Civ VI and civ6-extras.md 2 (the Golden version gives a bonus and no score), the rule the canonical thresholds were calibrated with; moves to 100 only together with `ERA_DARK_BASE` 8 (section 12) |
| `MONUMENTALITY_DISCOUNT_PCT` | 20 | % | 10 to 30 | civ6-extras.md 2 |
| `MONUMENTALITY_BUILDER_MOVES` | 1 | movement (kind `moves`) | 1 to 2 | civ6-extras.md 2 |
| `FREE_INQUIRY_EUREKA_BONUS` | 10 | percentage points | 5 to 10 | Civ VI |
| `FREE_INQUIRY_ADJ_PCT` | 100 | % of gold adjacency | 50 to 100 | Civ VI |
| `COINAGE_GOLD_PER_DISTRICT` | 2 | gold (kind `amount`) | 1 to 3 | civ6-extras.md 2 |
| `TO_ARMS_PRODUCTION_PCT` | 15 | % | 10 to 20 | Civ VI |
| `TO_ARMS_CITY_ATTACK_CS` | 5 | combat strength | 3 to 10 | civ6-extras.md 2 |
| `TO_ARMS_KILLS_PER_TURN` | 3 | moments | 2 to 5 | civ6-extras.md 2 |
| `ERA_HIGH_ADJACENCY` | 4 | adjacency yield (kind `amount`: 40 tenths after conversion) | 3 to 5 | design |
| `ERA_WARN_MARGIN` | 3 | points | 1 to 5 | design |

## 5. Edge cases

| Situation | Outcome |
|---|---|
| Score equals `goldenAt` / equals `darkBelow` | Golden (or Heroic) with carry 0 / Normal |
| Previous age Heroic, score >= `goldenAt` | Golden, shift `+ERA_SHIFT_AFTER_GOLDEN` |
| A qualifying civilization is eliminated during a countdown | The countdown continues (ERA-120) |
| A civilization is eliminated | Its entry stays for the timeline; transitions, moments and the tally skip it |
| Two eras entered in one round (TECH-360) | One `CivEraEntered` and one row 17 check per era |
| 2-civilization game | Meeting gives rows 3 and 4 (+4 each); `first 2` and `first 3` moments (rows 8 to 10 and 17 to 20) always go to both; the `first 1` moment of row 6 goes to both only on the same turn |
| A rival dies before you meet it | Row 4 counts living majors only and is rechecked on `CivEliminated` |
| Eureka for a known or boosted tech | No `EurekaTriggered` (TECH-410), no row 28, no tally |
| District, wonder or unique gained by capture | No row 13 to 16 or 27 moment, no tally |
| Flip-and-recapture loops | Rows 23 and 31 are once per city per civilization; rows 24 and 25 once per city for the whole world; the capture tally once per city per world era |
| Recapturing a city the civilization founded (`how = 'returned'`, CITY-820), its own original capital included | No row 23, no row 31, no capture tally |
| Kills that count for row 30 and the kill tally | Military units of majors, city-states and the Free Cities; barbarian units (Unrest rebels included) never count |
| Wonder completed in step 6 of the transition round | Counts toward the ending era (ERA-220); its record has that era |
| Five kills in one turn under To Arms! | +`TO_ARMS_KILLS_PER_TURN` (+3) |
| The AI kills a unit during the human's turn before its pick | No dedication moment (ERA-530); the tally still counts it |
| Reassigning a route (TRADE-430) or changing it (`ChangeTradeRoute`, TRADE-420) to a destination already used in the same world era | No row 29 and no route tally; a destination not yet used this world era counts once, whether reached by `TradeRouteStarted` or `TradeRouteChanged` |
| Dedication moment in a Golden or Heroic age while `DEDICATION_GOLDEN_SCORE_PCT` is 0 (its initial value), or any dedication moment whose computed score is 0 | Not earned: no event, no record, no key or count used (ERA-250); the tally still counts it (ERA-290) |
| Golden age ends | Golden effects stop; locked eureka percentages stay; faith purchase of Settlers is refused from then on |
| Faith-buying a Settler in a population-1 city | Refused (cities.md) |
| Normal or Dark at the Modern transition | No pick; the loyalty multiplier still applies |
| Play after a victory | Moments, the tally, countdowns and transitions continue under ERA-100; a transition whose step 21 was skipped by the victory runs when "Keep playing" resumes that round (VIC-720). Modern is still the last era |
| Same-turn tie on row 6 | Both civilizations earn it |

## 6. Interactions

- **technology.md:** TECH-350 `CivEraEntered` (ERA-020); the `civEra` selector exported from its `selectors.ts` (ERA-020); TECH-410's `bonus` is the sum of the civilization's `eureka.pct` effects collected through ARCH-460 (golden or Heroic Free Inquiry, ERA-560; Scientific Revolution); TECH-440 continents; TECH-460 uses the civ era; no railroad moment (its table 3.6).
- **loyalty.md:** receives the age as `loyalty.pressurePct` (ERA-400, table 3.8, LOY-120, its table 3.4); owns all loyalty numbers; Free Cities (LOY-500) feed row 24.
- **districts-buildings-wonders.md:** district cost uses the civ era (ERA-040); `DistrictCompleted`, `WonderCompleted` and adjacency at completion (DIST-370) feed rows 13 to 16 and 27; active districts (DIST-030) for Free Inquiry; Free Inquiry's science uses `yield.fromAdjacency` with its optional `pct` (its table 3.10).
- **cities.md:** CITY-700 and CITY-710 prices (`GOLD_PER_PRODUCTION`; `FAITH_PER_PRODUCTION`, the rate of every faith item, Monumentality's Settlers and Builders included) and their `cost.pct` sum underlie ERA-550; item classes (table 3.16) for ERA-580; city counts for ERA-310; `CityFounded`, `CityGrew`, `CityTransferred` (`returned`, CITY-820).
- **religion.md:** its table 3.6 and REL-800 list Monumentality's golden faith purchase of Settlers and Builders, the only faith purchase added here (military units stay unbuyable with faith); rows 8 to 11 read its events and Holy City data.
- **great-people.md:** row 12; era-ahead cost and prophet cut-off use `worldEra` (ERA-040).
- **trade.md:** rows 21 and 29 and the route tally on `TradeRouteStarted` and `TradeRouteChanged` (`ChangeTradeRoute`, TRADE-420; Reassign restarts a route, TRADE-430); immunity (TRADE-730) and destination-district gold counted by TRADE-040 (ERA-570).
- **units-combat.md:** row 30 and the kill tally; Builder movement (`moves.flat` with its `units` filter) and the attack bonus (`combat.strength` with its `combat.role` and `combat.opponentKind` conditions) arrive as effects of its table 3.14.
- **culture-policies.md:** row 18; era-score policies use the `eraScore` grant (ERA-260); trees unlock by civ era; `eureka.pct` shared with Scientific Revolution.
- **city-states.md:** row 22; era envoys use the civ era; city-states use the world era (CS-030).
- **world.md:** rows 1, 2, 5, 6; its `first` flag for natural wonders follows ERA-230's same-turn rule (WORLD-670); row 2's window includes the Medieval world era.
- **diplomacy.md:** rows 3 and 4; world-era rules of ERA-040. **civilizations.md:** uniques (row 15); Greece's free policy uses `CivEraEntered`.
- **victory-flow.md:** its history reaction appends `MomentRecord`s and copies `MomentEarned.era` (ERA-600); row 26; may use the lifetime score; end-screen timeline and era-score graph built from `history.moments` grouped by `era`; VIC-720 resumes a stopped round, step 21 included (ERA-100).
- **ui-ux.md, art-audio.md:** screens of section 7; icon `laurels`; era and golden-age jingles (`research/engine-art.md` 3.9). ui-ux.md table 3.7 lists every kind of table 3.5 under its name and class (`eraCountdown` A, `eraLastTurn` I, `rivalAge`, `rivalEraEntered` and `rivalFirst` L), and its table 3.8 the advisor row `eraNearThreshold` (ERA-630).
- **architecture.md:** step 21, blocker `dedication`, `ChooseDedication`, ERA-720 events, effect sources `age` and `dedication`. **Contract additions** (merged into architecture.md, ARCH-120): the `ErasSlice` and `CivEra` fields marked in table 3.6; `EraDef`, `MomentDef` and `DedicationDef` (table 3.7; architecture.md Table 3.7b); `MomentEarned`'s `era: EraId` (Table 3.10); `MomentRecord`'s `era: EraId` (`HistorySlice`). Effect and condition kinds follow ARCH-470 (table 3.8); this document adds none.

## 7. Player-facing information

- **Top bar:** laurel icon with "score / goldenAt", coloured and iconised by projected age; in Modern the score alone; a ring with turns left during a countdown. Tooltip: both Breakdowns, projected age, world era, turns left.
- **Era-score Breakdown:** "Carried over from {era}" (`carry`); one line per moment ID with count and points, from the civilization's `MomentRecord`s whose `era` is the current world era; total.
- **Threshold Breakdown:** "Base ({era})" `darkBase`/`goldenBase`; "Cities at era start ({C})" `+ERA_THRESHOLD_PER_CITY x C`; "After a Golden Age" `+ERA_SHIFT_AFTER_GOLDEN` or "After a Dark Age" `-ERA_SHIFT_AFTER_DARK`; result.
- **Era panel:** world era; countdown, or "next era once half the civilizations enter {era}, between turns {worldSince + minTurns} and {worldSince + maxTurns}"; a Dark/Normal/Golden bar with the score; age effects and active dedications with current numbers; this era's moments; "Still available" (`availableMoments`) with points and limits; each met major's age and civ era; lifetime era score.
- **Transition screen:** the new era; "Your score {S}: Dark below {darkBelow}, Golden at {goldenAt}", the resulting age and effects, carry, new thresholds, met rivals' ages; then the dedication picker.
- **Dedication picker:** the four dedications with score trigger and golden effects, the part that applies this age highlighted, and last era's result from `lastTally` and `dedicationForecast` ("last era: 6 districts, +6").
- **Timeline:** world-era bands (from `MomentRecord.era` and the `AgeRecord`s) with age badges; each moment with turn, icon, name, subject and points; click centres the map on its tile (end screen: jumps the replay).
- **Civilopedia:** "Eras and ages", with tables 3.2 to 3.4 generated from the data files.

## 8. AI hooks

- **Choose dedications** (blocker, before `EndTurn`; ai.md owns the logic). Inputs: age, victory focus, war state and `dedicationForecast` (ERA-730: the previous world era's tally valued at full moment scores, from `lastTally`: specialty districts, eurekas, routes to destinations new that era, kills capped at `TO_ARMS_KILLS_PER_TURN` per turn, captures once per city that era). Reference rule: Golden or Heroic: domination focus or at war To Arms!, science Free Inquiry, culture Monumentality, else Reform the Coinage, Heroic adding the best remaining forecast; Normal or Dark: highest forecast, ties in table 3.3 order.
- **Value era score** in settling, wonder, district, war and exploration choices, using projected age, threshold distance, `availableMoments` and turns left. The weight is never negative: the AI must not avoid moments to seek a Dark age.
- **Loyalty forecasts** for settling, war targets and keep/raze/liberate read `ageLoyaltyPct` of own and rival civilizations.

## 9. Test scenarios

1. **Initial state (ERA-710).** Given a new 3-civ game, then each major has Normal age, score 0, `darkBelow = 11`, `goldenAt = 23`, no pending choice, empty `eraOnce`, zero `tally` and `lastTally`, and `world = era.ancient`, `worldSince = 1`.
2. **Countdown and minimum (ERA-110).** Given 4 majors, Ancient since turn 1, A enters Classical on turn 30 and B on turn 33: round 33 gives `S = 39`, `len = 38`, no countdown; round 34 `len = 39`, none; round 35 `S = 41`, `len = 40`: countdown `{era.classical, 41}`. The transition runs in round 40; Ancient lasted 40 turns.
3. **Qualification (ERA-110).** Given 3 majors (2 needed) and Medieval since turn 75, only A in Renaissance on turn 100: no countdown. B enters on turn 101: countdown with `startsTurn = 107`.
4. **Maximum (ERA-110).** Given Medieval since turn 80 and no Renaissance tech anywhere: round 113 (`len = 39`) nothing; round 114 (`len = 40`) countdown with `startsTurn = 120`.
5. **Ages and carry (ERA-310 to 330).** Given A Normal with 6 cities at Classical start (`darkBelow = 7 + 6 = 13`, `goldenAt = 16 + 6 = 22`): score 12 gives Dark; 13 Normal; 22 Golden, carry 0; 31 Golden, carry `min(5, floor(9 x 50 / 100)) = 4`, so A starts Medieval with score 4; 40 gives carry 5.
6. **Heroic (ERA-310, 320, 510).** Given B Dark in Medieval with 5 cities at its start (`darkBelow = 7 + 5 - 4 = 8`, `goldenAt = 16 + 5 - 4 = 17`), at the Renaissance transition with score 17 and 7 cities: B is Heroic, `dedicationChoice = 2`, `darkBelow = 7 + 7 + 4 = 18`, `goldenAt = 16 + 7 + 4 = 27`; `AgeStarted {B, heroic, era.renaissance}` then `DedicationChoiceRequired {B, 2}`.
7. **First-in-world ties (ERA-230).** A and B enter Classical on turn 31, C on turn 33: A and B get row 17 (+1), C does not. If A enters on turn 31 and B and C on turn 32, all three get it.
8. **World-era window.** A destroys a camp in the Medieval world era: +2; another in the Renaissance world era: nothing.
9. **To Arms! (ERA-250).** A, Normal with `ded.to_arms`, on turn 90 kills 4 of B's military units and 1 barbarian and captures a city of B: +3 (row 30) +2 (row 31) = +5. The same while Golden, with the initial `DEDICATION_GOLDEN_SCORE_PCT = 0`: nothing is earned: no `MomentEarned`, no record, `once` gains no row 31 key and `turnCounts.counts['moment.ded_kill']` stays 0, while `tally.kills` rises by 3 and `tally.captures` by 1 (ERA-290). With the constant set to 100: +5, as in a Normal age.
10. **Free Inquiry (ERA-560).** A, Golden with `ded.free_inquiry`, no Scientific Revolution, an active Commercial Hub with gold adjacency 3: a new eureka locks `min(30 + 10, 50) = 40`%; the Hub yields +3 science (30 tenths) labelled "Free Inquiry (Golden Age)". With the Hub pillaged or a hostile unit on it: no science from it.
11. **Monumentality (ERA-550).** A, Golden with `ded.monumentality`, 2 Settlers built (cost 115), size-3 city, no progress: gold price `floor(4 x 115 x 80 / 100) = 368` (CITY-700), faith price `floor(2 x 115 x 80 / 100) = 184` (CITY-710, `FAITH_PER_PRODUCTION`); Builders have their base movement (tiles-improvements.md) + 1. Once A's age is Normal, buying a Settler with faith is refused.
12. **Reform the Coinage (ERA-570).** A, Golden with `ded.reform_the_coinage`, route to a foreign city with Campus, Commercial Hub, pillaged Harbor and Aqueduct: +4 gold to the origin. B, at war with A, moves a Swordsman onto the tile of A's route Trader: no `TraderPlundered`, no `UnitRemoved`, the route continues.
13. **Command (ERA-520).** B Heroic with 2 pending: `[ded.to_arms]` refused `ERR_DEDICATION_COUNT`; `[ded.to_arms, "x"]` refused `ERR_DEDICATION_UNKNOWN`; `["x", "x"]` refused `ERR_DEDICATION_UNKNOWN` (checked before duplicates); `[ded.to_arms, ded.to_arms]` refused `ERR_DEDICATION_DUPLICATE`; `[ded.to_arms, ded.free_inquiry]` stored as `[ded.free_inquiry, ded.to_arms]`. Then any further `ChooseDedication` by B is refused `ERR_DEDICATION_NOT_PENDING`.
14. **Modern transition (ERA-510).** A Normal, B Golden, C Dark: pending picks 0, 1, 0; all thresholds null.
15. **Continent (row 7).** Landmass 1 (120 tiles, A's original capital), 2 (80), 3 (12), `EUREKA_CONTINENT_MIN_TILES = 30`:

```
. . 1 1 1 . . 2 2 2 .
. 1 1 A 1 . . 2 2 2 .
. . 1 1 . . 3 . 2 . .
```

A city on 3 earns nothing; the first on 2 earns +2; a second on 2 nothing.

16. **Loyalty (ERA-400).** Golden, Heroic, Dark and Normal civilizations get 150, 150, 50 and 100; the first three have one `loyalty.pressurePct` effect of +50, +50 and -50 with source kind `age` and id `golden`, `heroic` and `dark`, the Normal one none.
17. **Grant (ERA-260).** Given A in the Classical world era with score 6, when A adopts `pol.liberty_representation` without completing the tree, then `MomentEarned {civ: A, moment: moment.granted, score: 3, tile: null, subject: 'pol.liberty_representation', era: era.classical}` and A's score is 9.
18. **Warnings (ERA-630).** Countdown `startsTurn = 41`; the human has `darkBelow = 11`, `goldenAt = 23`. At the start of turn 37 with score 20: `ERA_WARN_GOLDEN` with n = 3, turns = 4, age Golden. With score 10: `ERA_WARN_DARK` with n = 1, turns = 4. With score 19 (23 - 19 = 4 > `ERA_WARN_MARGIN`) or 15: no warning.
19. **Attribution in the transition round (ERA-220, ERA-600).** Countdown `startsTurn = 41` into Classical; A has score 20 and `goldenAt = 23`. A completes `won.pyramids` (Ancient) in step 6 of round 40: row 13 gives +4 (wonder era index 0 >= world era index 0), so step 21 applies ERA-320 with S = 24: Golden, carry `floor(1 x 50 / 100) = 0`. The record is `{turn: 40, era: era.ancient, moment: moment.wonder_built, score: 4}`. A moment A earns in step 22 of round 40 has `turn: 40` and `era: era.classical` and adds to the Classical score.
20. **Row 4 recheck (ERA-230, row 4).** Given 3 majors, A has met B but not C and has not earned row 4; when B eliminates C and `CivEliminated {civ: C}` is processed, A earns `moment.all_civs_met` (+3).
21. **Transition after a victory (ERA-100, VIC-720).** Countdown into Modern with `startsTurn = 171`; B completes its third space component in step 6 of round 170: steps 7 to 22, 24 and 25 do not run (only step 23, ARCH-560), the world era stays Industrial, `countdown` is unchanged and `meta.turn = 170`. After the human's `ContinueAfterVictory`, steps 7 to 25 of round 170 run (VIC-720): step 21 performs the transition (`t = 170`), `worldSince = 171`, ages and Modern picks are assigned, and step 25 starts turn 171.
22. **Route limit (row 29, ERA-230, ERA-290).** A, Normal with `ded.reform_the_coinage` in the Medieval world era, owns Rome, Antium, Cumae and Neapolis. Turn 90: route Rome to Antium: +1. Turn 100: Reassign cancels and restarts Rome to Antium: nothing. Turn 101: a second Trader starts Cumae to Antium: nothing (same destination). Turn 102: a third Trader starts Rome to Cumae: +1. Turn 110: `ChangeTradeRoute` moves the turn-100 route to Cumae: nothing (used on turn 102); turn 120: the same route is changed to Neapolis: +1 (`TradeRouteChanged`). `eraOnce` holds the three destinations' row 29 keys and `tally.routes/<CityId>` keys; `tally.routes = 3`. B, with `ded.to_arms`, doing the same earns no row 29 and also ends with `tally.routes = 3`.
23. **Forecast (ERA-290, ERA-730).** A, Golden with `ded.free_inquiry` in the Renaissance world era: completes 3 specialty districts; triggers 5 eurekas (no row 28 moment: in a Golden age with `DEDICATION_GOLDEN_SCORE_PCT = 0` its score computes to 0, ERA-250); kills 4 of B's military units on turn 120, 2 on turn 121 and 1 barbarian; captures B's city X, loses it and captures it again. At the Industrial transition `lastTally = {districts: 3, eurekas: 5, routes: 0, kills: 5, captures: 1}`, `tally` is all zeros, `eraOnce = []`, and `dedicationForecast(A) = {ded.monumentality: 3, ded.free_inquiry: 5, ded.reform_the_coinage: 0, ded.to_arms: 7}`. A earned no row 27, 28, 30 or 31 moment.

## 10. Out of scope

- The other eight Civ VI dedications and era-gated sets (Pen, Brush and Voice; Exodus of the Evangelists; Hic Sunt Dracones; Heartbeat of Steam; content-registry.md 10).
- Dark and Golden Age policy cards (no policy cards, decisions.md defaults); Dramatic Ages (no Normal or Heroic ages; age-caused revolts into Free Cities). Free Cities themselves exist (loyalty.md LOY-500) and row 24 scores them.
- Civ VI's world-era research modifier (technology.md 10); Civ VII ages, civilization switching and legacy paths.
- Most of Civ VI's about 140 moments (railroads, artifacts, spies, governors, national parks, World Congress, armies, Information-era projects); 3-point patronage; Taj Mahal's moment bonus; illustrated timeline art; rivals' era scores (only their ages are shown).
- Loyalty numbers (loyalty.md) and great-person costs (great-people.md).

## 11. Derivation

- **World era.** Civ VI: all civilizations change age together; a 10-turn countdown starts when half the civilizations reach the next era or at the maximum, 40 to 60 turns per era (civ6-extras.md 2, R&F `Expansion1_Eras.xml`). Scaled to about 33-turn eras: countdown 5, later eras 20 to 40. In the economy simulation (`_work/checks/final.json`, `era_enter`; run at the superseded tech costs 75/180/340/600 and district base 60; techs researched in a fixed order, all of an era's techs before the next era's), the second of four civilizations enters each era at T49, 75, 101, 124 and 148, so world eras would start at T55, 81, 107, 130 and 154 (Ancient 54 turns, later 23 to 26); civilizations that research a next-era tech before finishing their era move these earlier.
- **World-era band, derived from ruling A17.** A17's era band (Ancient 40 to 45 turns, later 22 to 30) is read on civ (tech) eras: testing-balance.md N12 measures it on the science-focused majors' era ends `E_k` (known techs reaching 10 + 6k), and no gate reads it on world eras. Section 12's world-era band (Ancient 40 to 56, later 20 to 30) is derived from it and lags it for two reasons. (1) Countdown: once `minTurns` has passed, a world era starts 6 turns after its qualifying civilization (the `ceil(L x ERA_QUALIFY_PCT / 100)`-th living major to enter the next era) enters that era (ERA-110: the round of entry plus `ERA_COUNTDOWN_TURNS`); this is the 6-turn lag of the simulated starts above. (2) Half of the civilizations: the qualifying civilization is usually not the science-focused one that A17 measures (in `final.json` it enters Classical on the same turn and Medieval to Modern 6 to 10 turns later). In addition, with research in era order a civilization enters the next era one tech after its `E_k` (5 to 7 turns in `final.json`; 6 after the Ancient era for four of its five profiles). The world Ancient era therefore lasts the qualifying civilization's `E_0` plus 6 plus 5 turns: 56 when that `E_0` is A17's upper end of 45. Its floor is `ERA_MIN_TURNS_ANCIENT` 40, which binds when a civilization enters Classical before T35, for example by beelining Drama and Poetry (Pottery, Astrology, Writing, Drama and Poetry: 162 science before eurekas) in a 2-civ game, where one civilization qualifies alone. The floor is 40 rather than civ6-extras.md's 35 so that even then the world Ancient era is no shorter than the shortest Ancient era A17 allows a science-focused civilization. In later eras the 6-turn start lag applies at both ends of an era and cancels, so a world era lasts as long as its qualifying civilization's civ era: from 20 (`ERA_MIN_TURNS`, the lower end of N12's WARN band) to 30 (A17's upper end). Against the science-focused civilization's `E_k` (T43, 66, 87, 110 and 133 in `final.json` at the superseded costs; about T45, 67.5, 91, 112.5 and 136 with the recalibrated costs, technology.md section 11) the world eras simulated at the superseded costs start 12 to 21 turns later.
- **Civ era elsewhere.** Unlocks and prices follow each civilization's own progress, as in vanilla Civ VI and as `research/trade-citystates-wonders.md` asked.
- **Thresholds.** `_check-economy-pacing.md` canonical values (civ6-extras.md: Civ VI 12/24 scaled; +1 per city; +/-4 for the previous age only). `ERA_ANCIENT_CITIES = 1` is the economy simulation's value. The simulation (`_work/checks/scripts/pacesim.py`) scores a dedication only outside a Golden age, the rule `DEDICATION_GOLDEN_SCORE_PCT = 0` reproduces. Its Ancient scores are 15 to 17 against 11/23 (civ6-extras.md: 15 to 18 for an average AI, about 26 for a strong human), and its later eras gave 10 Normal, 5 Golden and 5 Dark from 20 profile-eras.
- **Dedications in a Golden age: the Civ VI rule first, with a counter computed in advance.** In Civ VI and civ6-extras.md 2 a Golden-age dedication gives its bonus and no score. `DEDICATION_GOLDEN_SCORE_PCT = 0` is that rule and `ERA_DARK_BASE` 7 is the canonical base calibrated with it (precedence 3 of canonical-rulings.md), so both are the initial values. The risk is that, with the +4 shift, a Golden age becomes a loan: in `final.json` all three Golden or Heroic ages with a scored successor were followed by Dark ones, and all four Dark ages with a successor by Heroic ones. A Markov model of the canonical thresholds (`research/_work/spec/eras-ages/variants2.py`; `agemodel.py` in the same folder) gives 23% Dark, 54% Normal and 23% Golden or Heroic, inside the section 12 shares, but Dark after Golden in 87% and Heroic after Dark in 49%: the cycle players exploit ("a dark age is actually beneficial", CFC 656317). Lowering `ERA_SHIFT_AFTER_GOLDEN` to 2 leaves Dark after Golden at 73% (`agemodel.py`). The counter lets dedications score in every age: `DEDICATION_GOLDEN_SCORE_PCT = 100` with `ERA_DARK_BASE` 8 gives 17% Dark, 59% Normal, 24% Golden or Heroic, Dark after Golden 40% and Golden after Golden 6%. The two values move as a pair: 100 with the base 7 gives 12/65/23 (Dark after Golden 32%), too few Dark ages; 0 with 8 gives 27/49/24 and Dark after Golden 92%. Rejected variants in the same model: 100 with `ERA_DARK_BASE` 9 gives 21/53/26 but Dark after Golden 49%; `DEDICATION_GOLDEN_SCORE_PCT = 50` with 7 gives 17/61/22 and Dark after Golden 63% (`variants3.py` in the same folder). The pair is not the initial value because no canonical ruling authorises leaving the canonical base or civ6-extras.md's rule, and the Markov model is not the calibrated simulation; both values lie inside their tuning ranges, so the nightly simulation decides (section 12).
- **No Modern pick for Normal or Dark:** it would be a dead decision (`player-feedback.md` 3.1).
- **Moments.** civ6-extras.md 2's table, with: no railroad moment (technology.md 3.6); natural-wonder first discovery worth 3 in all (`research/trade-citystates-wonders.md` 3.4); religion enhanced and Holy City converted from `research/religion.md` 3.9; patronage worth 1; space components 2 each (`_check-completeness.md` G3); policy tree completion as civ6-extras.md's "each, first 3" (the first three civilizations to complete each tree); To Arms! captures once per city against flip loops (civ6-extras.md 1). `ERA_HIGH_ADJACENCY` replaces Civ VI's "Splendid" districts with one number.
- **Reform the Coinage once per destination per era.** Routes never expire (TRADE-410) and Reassign restarts a route with a fresh `TradeRouteStarted` once `ROUTE_LOCK_TURNS` pass (TRADE-430), so "each route started" would pay for the cancel-and-restart churn that ruling B12's auto-renew exists to remove, and the AI would not use it.
- **Dedication values.** civ6-extras.md 2: Monumentality 20% (Civ VI 30%, BBG 10%), Builders +1 (Civ VI +2); Free Inquiry as Civ VI; Reform the Coinage +2 (Civ VI +3); To Arms! +15% and +5. Faith prices come from cities.md's `FAITH_PER_PRODUCTION` (2, half of ruling A5's 4 gold; Civ VI 1 faith = 2 gold, `research/religion.md` 3.2).
- **Forecast.** The AI's dedication rule needs last era's trigger counts whatever the dedication was; `history.moments` holds only moments actually earned, so ERA-290 keeps a tally.
- **Loyalty multipliers.** Civ VI 0.5 / 1.0 / 1.5 (civ6-extras.md, verified).

## 12. Tuning notes

- **Watch** (nightly simulation, middle difficulty, per transition): age shares (target 15 to 30% Dark, 45 to 60% Normal, 20 to 30% Golden plus Heroic); Dark after Golden (at most 40%; the model of section 11 gives 87% with the initial values, so watch it first) and Golden after Golden (at most 15%); world-era lengths (Ancient 40 to 56, later 20 to 30), a band derived in section 11 from ruling A17's era band, which testing-balance.md N12 reads on civ (tech) eras, not on world eras: world eras lag civ eras by the countdown (`ERA_COUNTDOWN_TURNS`, a 6-turn start lag counting the round of entry) and by the half-of-civilizations rule (`ERA_QUALIFY_PCT`), and the simulation's fixed research order gave starts near T55, 81, 107, 130 and 154 at the superseded tech costs in 4-civ games (Ancient 54 turns); eras ending at `maxTurns` (over 10% means bounds and tech costs disagree); dedication pick rates (each at least 10%); Ancient median score 15 to 18.
- **Move first:** if Dark after Golden exceeds 40%, set `DEDICATION_GOLDEN_SCORE_PCT` to 100 and `ERA_DARK_BASE` to 8 in the same change, never one alone (100 with 7 gives 12% Dark; 0 with 8 gives Dark after Golden 92%; section 11). Otherwise, and after that move, `ERA_DARK_BASE` and `ERA_GOLDEN_BASE` one point at a time (tune bases, not moments, civ6-extras.md); then `ERA_SHIFT_AFTER_GOLDEN`. Move `ERA_MIN_TURNS_ANCIENT`, `ERA_MIN_TURNS` and `ERA_MAX_TURNS` only if world eras leave the derived band while N12 passes; if N12 fails, the tech costs move (TEST-640), not these bounds.
- **Not in the pacing simulation:** golden effects were off in `_check-economy-pacing.md`. Free Inquiry and To Arms! could shift science and domination victory turns; check ruling A17's gates and move `FREE_INQUIRY_ADJ_PCT` or `TO_ARMS_PRODUCTION_PCT` first.
- **Reform the Coinage pick rate:** with row 29 once per destination per era its score is low; if its pick rate falls below 10%, report before changing row 29's limit.
- **Small games:** in 2-civ games watch Ancient scores; if Dark exceeds 35% there, report before adding per-civ-count thresholds.
