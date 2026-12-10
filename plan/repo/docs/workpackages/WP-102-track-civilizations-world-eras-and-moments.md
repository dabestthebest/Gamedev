# WP-102: Track civilizations, world eras and moments

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md), [WP-064](WP-064-place-and-spawn-barbarian-camps.md), [WP-066](WP-066-run-trade-routes-yields-and-posts.md), [WP-071](WP-071-transcribe-world-system-ruleset-data.md), [WP-102a](WP-102a-snapshot-district-completion-adjacency.md), [WP-102b](WP-102b-resolve-world-era-transitions.md) |
| Unblocks | [WP-103](WP-103-apply-ages-and-dedications.md), [WP-127a](WP-127a-forecast-dedications.md) |
| Human checkpoint | PT-3 |
| Owned rules | `ERA-200..ERA-290`, `ERA-600` |

## Scope and deliverables

Trigger and record the exact transition and era-score effects from repeatable map, tech and trade scenarios.

- **Owns in the game repo:** `src/rules/eras/**/!(slice|commands|events).ts`, `src/rules/culture/availability.ts`, `src/rules/victory/system.ts`, `tests/unit/rules/eras/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-102-track-civilizations-world-eras-and-moments.test.ts`, `docs/progress/log/WP-102.md`. Wire the world-era helper from WP-102b and pull forward ERA-600's history reaction so ERA-280 can read the records. WP-127 retains timeline presentation.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/eras-ages.md](../design/eras-ages.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Civilization era and world era

Canonical input: [eras-ages.md](../design/eras-ages.md#21-civilization-era-and-world-era).

- **ERA-010** There are exactly six eras (table 3.1), `eraIndex` 0 (Ancient) to 5 (Modern).
- **ERA-020** A living major's **civ era** is the era with the highest `eraIndex` among the techs it knows (TECH-800), Ancient if none. It never decreases. A civilization **enters** an era with its first tech of that era; TECH-350 emits `CivEraEntered {civ, era}`. Eras are entered in order, because every first-column tech has a prerequisite from the previous era (technology.md 3.2). The `tech` system owns the value (architecture.md Table 3.1b) and exposes it as the selector `civEra(state, ctx, civ): EraId` in `src/rules/tech/selectors.ts`; every document reads the civ era through it.
- **ERA-030** The **world era** (`eras.world`) is one game-wide era: Ancient on turn 1, changed only by ERA-130, one era at a time, never decreasing. Modern is last.
- **ERA-040** In every design document, "era" and `eraIndex` without the word "world" mean the civ era (unlocks, district cost, road tiers, missionary price, city-state era envoys, the random-eureka pool). The world era governs the era-score window, ages and dedications (this document), the "World eras" column and the wonder rows of table 3.4, and the rules other documents explicitly tie to it: great-people.md's era-ahead cost (GP-230) and prophet cut-off (GP-210; religion.md REL-230, REL-270); diplomacy.md's grievance decay, Ancient warmonger reduction and war-score floor (DIP-230, DIP-250, DIP-380); and the era of civilizations that have no civ era, namely city-states, Free Cities and barbarians (city-states.md CS-030, CS-130; districts-buildings-wonders.md DIST-020; tiles-improvements.md TILE-330).
- **ERA-050** Only living majors (`kind = 'major'`, `alive`) have an era, era score, age and dedications and earn moments.
- **ERA-060** Definitions: a **specialty district** is any district type of content-registry.md 3.7 except `dist.city_center` and `dist.aqueduct`; a **military unit** is a unit whose class is not `uclass.civilian`, `uclass.religious` or `uclass.great_person`; a **continent** is a landmass as defined in TECH-440.
- **ERA-070** This system uses no randomness.

### 2.2 World-era transitions and timing

Canonical input: [eras-ages.md](../design/eras-ages.md#22-world-era-transitions-and-timing).

- **ERA-100** The `eras` round step (step 21, architecture.md Table 3.11), in the round that closes turn `t`, does exactly one of: (a) the transition (ERA-130) if a countdown runs with `startsTurn = t + 1`; (b) else, if no countdown runs and the world era is not Modern, the countdown check (ERA-110); (c) else nothing. A round stopped by a victory before step 21 runs this step when play continues (victory-flow.md VIC-720 runs the skipped steps of the same round, with the same `t`).
- **ERA-110** Countdown check. `L` = living majors; `Q` = living majors whose civ era index exceeds the world era index; `S = t + 1 + ERA_COUNTDOWN_TURNS`; `len = S - worldSince`. A countdown starts when `(Q >= floor((L x ERA_QUALIFY_PCT + 99) / 100) and len >= minTurns)` or `len >= maxTurns` (current world era's values, table 3.1). It sets `countdown = {era, startsTurn: S}`, where `era` is the EraId whose eraIndex is the world era's eraIndex + 1, and emits `WorldEraCountdown {era, startsTurn}`.
- **ERA-120** A running countdown is never cancelled, shortened or extended (eliminations, further civilizations entering eras).
- **ERA-130** Transition, in step 21 of the round closing turn `startsTurn - 1`:
- **ERA-140** A world era thus lasts from `minTurns` to `maxTurns` turns (turn `worldSince` to `startsTurn - 1`). The Modern era has no countdown and lasts until the game ends, including after "Keep playing".

### 2.3 Era score and historic moments

Canonical input: [eras-ages.md](../design/eras-ages.md#23-era-score-and-historic-moments).

- **ERA-200** Era score is a non-negative integer of points per living major for the current world era (not tenths: it is not an economic quantity, ARCH-210). It is 0 on turn 1 and equals the carry right after each transition.
- **ERA-210** Era score comes only from **historic moments** (table 3.4). A moment is earned when the `eras` reaction (ARCH-440) processes its trigger event and its condition, world-era window, dedication (ERA-250) and limit (ERA-230) hold. Earning adds its score to `score` and emits `MomentEarned {civ, moment, score, tile, subject, era}`:
- **ERA-220** A moment counts toward the world era current when it is earned; moments earned before step 21 of a transition round count toward the ending era, moments earned in steps 22 to 25 toward the new one.
- **ERA-230** Limits. A moment's **key** is its ID, or `<ID>/<subject key>` when table 3.4 names a subject (table 3.7).
- **ERA-240** When one event qualifies several moments, they are earned civilization-major: all moments of the lowest `CivId` in table 3.4 order, then those of the next `CivId`, and so on.
- **ERA-250** Dedication moments (rows 27 to 31, `MomentDef.dedication` not null) are earned only while the matching dedication is active (ERA-520). In a Golden or Heroic age they give `floor(score x DEDICATION_GOLDEN_SCORE_PCT / 100)`, otherwise the full score. A moment whose score computes to 0 is not earned: no event, no record, no limit key or count consumed.
- **ERA-260** A one-shot `grant` effect (ARCH-450) with parameter `eraScore: n` (positive integer) from any content (a policy, a civilization ability) earns `moment.granted` with score `n`, subject the source's content ID.
- **ERA-270** No moment has a negative score; era score falls only at the transition reset.
- **ERA-280** **Lifetime era score** is the sum of a civilization's `MomentRecord` scores; it is shown and available to victory-flow.md's score formula.
- **ERA-290** **Dedication tally.** For every living major, whatever its age, dedications or pending choice, and in every world era (Ancient included, so the first pick has a forecast), the `eras` reactions to the trigger events of rows 27 to 31 add 1 to a field of `tally` when that row's trigger condition holds, ignoring the row's dedication condition and world-era window, under these limits: `districts` (row 27) and `eurekas` (row 28) each time; `routes` (row 29, on `TradeRouteStarted` and `TradeRouteChanged`) once per world era per destination city, keys `tally.routes/<CityId>` in `eraOnce`; `kills` (row 30) while `turnCounts.counts['tally.kills']` (missing = 0, reset as in ERA-230) is below `TO_ARMS_KILLS_PER_TURN`, then that count rises by 1; `captures` (row 31) once per world era per city, keys `tally.captures/<CityId>` in `eraOnce`. The tally earns no score; ERA-130 moves it to `lastTally`, which `dedicationForecast` reads (ERA-730).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-102-AC1 — Package outcome.** Trigger and record the exact transition and era-score effects from repeatable map, tech and trade scenarios.
2. **WP-102-AC2 — `ERA-010`, `ERA-020`, `ERA-030`, `ERA-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-102-AC3 — `ERA-050`, `ERA-060`, `ERA-070`, `ERA-100`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Transition after a victory (ERA-100, VIC-720). Countdown into Modern with `startsTurn = 171`; B completes its third space component in step 6 of round 170: steps 7 to 22, 24 and 25 do not run (only step 23, ARCH-560), the world era stays Industrial, `countdown` is unchanged and `meta.turn = 170`. After the human's `ContinueAfterVictory`, steps 7 to 25 of round 170 run (VIC-720): step 21 performs the transition (`t = 170`), `worldSince = 171`, ages and Modern picks are assigned, and step 25 starts turn 171.
4. **WP-102-AC4 — `ERA-110`, `ERA-120`, `ERA-130`, `ERA-140`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Countdown and minimum (ERA-110). Given 4 majors, Ancient since turn 1, A enters Classical on turn 30 and B on turn 33: round 33 gives `S = 39`, `len = 38`, no countdown; round 34 `len = 39`, none; round 35 `S = 41`, `len = 40`: countdown `{era.classical, 41}`. The transition runs in round 40; Ancient lasted 40 turns.
5. **WP-102-AC5 — `ERA-200`, `ERA-210`, `ERA-220`, `ERA-230`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Attribution in the transition round (ERA-220, ERA-600). Countdown `startsTurn = 41` into Classical; A has score 20 and `goldenAt = 23`. A completes `won.pyramids` (Ancient) in step 6 of round 40: row 13 gives +4 (wonder era index 0 >= world era index 0), so step 21 applies ERA-320 with S = 24: Golden, carry `floor(1 x 50 / 100) = 0`. The record is `{turn: 40, era: era.ancient, moment: moment.wonder_built, score: 4}`. A moment A earns in step 22 of round 40 has `turn: 40` and `era: era.classical` and adds to the Classical score.
6. **WP-102-AC6 — `ERA-240`, `ERA-250`, `ERA-260`, `ERA-270`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: To Arms! (ERA-250). A, Normal with `ded.to_arms`, on turn 90 kills 4 of B's military units and 1 barbarian and captures a city of B: +3 (row 30) +2 (row 31) = +5. The same while Golden, with the initial `DEDICATION_GOLDEN_SCORE_PCT = 0`: nothing is earned: no `MomentEarned`, no record, `once` gains no row 31 key and `turnCounts.counts['moment.ded_kill']` stays 0, while `tally.kills` rises by 3 and `tally.captures` by 1 (ERA-290). With the constant set to 100: +5, as in a Normal age.
7. **WP-102-AC7 — `ERA-280`, `ERA-290`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Route limit (row 29, ERA-230, ERA-290). A, Normal with `ded.reform_the_coinage` in the Medieval world era, owns Rome, Antium, Cumae and Neapolis. Turn 90: route Rome to Antium: +1. Turn 100: Reassign cancels and restarts Rome to Antium: nothing. Turn 101: a second Trader starts Cumae to Antium: nothing (same destination). Turn 102: a third Trader starts Rome to Cumae: +1. Turn 110: `ChangeTradeRoute` moves the turn-100 route to Cumae: nothing (used on turn 102); turn 120: the same route is changed to Neapolis: +1 (`TradeRouteChanged`). `eraOnce` holds the three destinations' row 29 keys and `tally.routes/<CityId>` keys; `tally.routes = 3`. B, with `ded.to_arms`, doing the same earns no row 29 and also ends with `tally.routes = 3`.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-102` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-102.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
