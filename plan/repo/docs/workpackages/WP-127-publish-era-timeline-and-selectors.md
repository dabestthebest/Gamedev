# WP-127: Publish era timeline and selectors

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-103](WP-103-apply-ages-and-dedications.md), [WP-127a](WP-127a-forecast-dedications.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-127b](WP-127b-publish-browser-era-queries.md) |
| Human checkpoint | PT-3 |
| Owned rules | `ERA-610..ERA-730` |

## Scope and deliverables

Verify timeline labels and deterministic selector ordering without revealing hidden civilizations.

- **Owns in the game repo:** `src/rules/eras/**/!(slice|commands|events).ts`, `tests/unit/rules/eras/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-127-publish-era-timeline-and-selectors.test.ts`, `docs/progress/log/WP-127.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/eras-ages.md](../design/eras-ages.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 Timeline record and notifications

Canonical input: [eras-ages.md](../design/eras-ages.md#27-timeline-record-and-notifications).

- **ERA-600** Each `MomentEarned` becomes a `MomentRecord {turn, civ, moment, score, tile, subject, era}` in `history.moments` (`turn` = `meta.turn` when earned, the other fields copied from the event), appended by the `victory` system's history reaction and never pruned. Each transition appends one `AgeRecord` per living major to `eras.civs[civ].ages`. Both together form the **timeline**; anything that groups moments by world era (the era-score Breakdown, the timeline bands, section 7) uses the record's `era`, never its `turn`.
- **ERA-610** During play the human sees its own records, the current age and civ era of every met major and the `first N` moments of met majors; after the game ends, everyone's records.
- **ERA-620** Notifications follow table 3.5 and ui-ux.md's classes; one turn's moment notifications are grouped into one entry with the total.
- **ERA-630** While a countdown runs, at the start of each human turn, one advisor warning shows the points and turns left (`eraTurnsLeft`) if `score < darkBelow` (Dark warning, `n = darkBelow - score`) or `0 < goldenAt - score <= ERA_WARN_MARGIN` (Golden or Heroic warning, `n = goldenAt - score`); if both hold, only the Dark warning shows.

### 2.8 State, events and selectors

Canonical input: [eras-ages.md](../design/eras-ages.md#28-state-events-and-selectors).

- **ERA-700** The `eras` slice holds the fields of table 3.6; nothing in it is in tenths.
- **ERA-710** `createGame` sets `world = era.ancient`, `worldSince = 1`, `countdown = null`, `firsts = {}`, and per major `score = 0`, `carry = 0`, `age = 'normal'`, `dedications = []`, `dedicationChoice = 0`, `darkBelow = 11`, `goldenAt = 23` (ERA-310 with `C = ERA_ANCIENT_CITIES`), `once = []`, `eraOnce = []`, `turnCounts = {turn: 1, counts: {}}`, `tally` and `lastTally` each `{districts: 0, eurekas: 0, routes: 0, kills: 0, captures: 0}`, `ages = [{era: era.ancient, age: 'normal', turn: 1, score: null, darkBelow: null, goldenAt: null}]`.
- **ERA-720** `seenBy`: `WorldEraCountdown`, `WorldEraStarted`: every major. `AgeStarted`, `DedicationChosen`: the civilization and every major that has met it. `MomentEarned`: the civilization, plus met majors for `first N` moments. `DedicationChoiceRequired`: the civilization.
- **ERA-730** Selectors (`src/rules/eras/selectors.ts`, each over `(state, ctx, ...)`): `worldEra`, `eraTurnsLeft` (`startsTurn - turn` or null), `projectedAge`, `ageLoyaltyPct`, `eraScoreBreakdown`, `thresholdBreakdown`, `availableMoments` (moments whose limit and window still allow the civilization to earn them), `dedicationForecast(state, ctx, civ)`, `lifetimeEraScore`. `dedicationForecast` returns, per dedication, the previous world era's tally (ERA-290) valued at its moments' full scores: `{ded.monumentality: lastTally.districts x s27, ded.free_inquiry: lastTally.eurekas x s28, ded.reform_the_coinage: lastTally.routes x s29, ded.to_arms: lastTally.kills x s30 + lastTally.captures x s31}`, where `sNN` is the `score` of row NN in `moments.json` (initially 1, 1, 1, 1 and 2). Before the first transition it returns 0 for each.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-127-AC1 — Package outcome.** Verify timeline labels and deterministic selector ordering without revealing hidden civilizations.
2. **WP-127-AC2 — `ERA-600`, `ERA-610`, `ERA-620`, `ERA-630`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Attribution in the transition round (ERA-220, ERA-600). Countdown `startsTurn = 41` into Classical; A has score 20 and `goldenAt = 23`. A completes `won.pyramids` (Ancient) in step 6 of round 40: row 13 gives +4 (wonder era index 0 >= world era index 0), so step 21 applies ERA-320 with S = 24: Golden, carry `floor(1 x 50 / 100) = 0`. The record is `{turn: 40, era: era.ancient, moment: moment.wonder_built, score: 4}`. A moment A earns in step 22 of round 40 has `turn: 40` and `era: era.classical` and adds to the Classical score.
3. **WP-127-AC3 — `ERA-700`, `ERA-710`, `ERA-720`, `ERA-730`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Initial state (ERA-710). Given a new 3-civ game, then each major has Normal age, score 0, `darkBelow = 11`, `goldenAt = 23`, no pending choice, empty `eraOnce`, zero `tally` and `lastTally`, and `world = era.ancient`, `worldSince = 1`.
4. **WP-127-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-127-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-127-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-127` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-127.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
