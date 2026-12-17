# WP-156: Record victory warnings, score and replay history

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-155](WP-155-complete-science-and-culture-projects.md) |
| Unblocks | [WP-158](WP-158-present-victory-progress-and-game-end.md), [WP-161](WP-161-run-determinism-and-golden-suites.md), [WP-162](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md), [WP-166](WP-166-provide-reproducible-ai-scenario-fixtures.md) |
| Human checkpoint | PT-4 |
| Owned rules | `VIC-620..VIC-670`, `VIC-710..VIC-880`, `VIC-970..VIC-990` |

## Scope and deliverables

Verify warning audience, historical records and score ties; score is never a victory and turn 200 does not end play.

The approved serial contract slice covers `engine/dispatch.ts`, `turn/{system,order}.ts`, `rules/api.ts`, the host controller, browser dispatch/persistence wiring, and `data/rules/constants/vic.json`. It supplies the turn commands, round resume boundary and authored constants, and updates the shipped ruleset golden through the normal generator. WP-156 retains its rule ownership; no other package changes these paths in parallel. The shipped difficulty rows supplying `hofPct` remain with WP-157; AC5 exercises the canonical percentages directly. WP-155 AC4/AC5 warning and re-arming coverage and WP-154 AC4's turn-140 history assertion land here.

- **Owns in the game repo:** `src/rules/victory/**/!(slice|commands|events).ts`, `tests/unit/rules/victory/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-156-record-victory-warnings-score-and-replay-history.test.ts`, `docs/progress/log/WP-156.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/victory-flow.md](../design/victory-flow.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Recording, warnings and progress

Canonical input: [victory-flow.md](../design/victory-flow.md#29-recording-warnings-and-progress).

WP-154 owns shared victory recording and resume (VIC-600/610).

- **VIC-620** **Warnings** (ruling A16, table 3.8): when a stage's condition holds for a living major X, its kind is enabled, `winner` is null and the key `${X}:${kind}:${stage}` is not in `victory.warnings`, the key is added (kept sorted) and `VictoryWarning {civ: X, kind, stage, detail}` is emitted with global scope, so every major, X included, receives it. `detail` holds the stage's table 3.8 fields as numbers; a field whose value is null (an unknown `turnsLeft`) is omitted.
- **VIC-630** A **warning test** checks every living major in CivId order and, for each, every stage of table 3.8 in table order. It runs in the victory system's reaction to each trigger event of table 3.8 (all stages, not only the triggering one) and in step 22.
- **VIC-640** **Re-arming:** at the end of every warning test, each key is removed whose major is eliminated (whatever its Re-arms value; VIC-370 already removes them at the elimination) or whose condition no longer holds, so a re-arming stage can be issued again (a recaptured capital, a lost component, a lost Utopia city). The conditions of stages marked "Re-arms: no" never become false while the major lives. POL-740 states the same re-arming for the `utopia` stage.
- **VIC-670** **Progress:** `victoryProgress(state, viewer): VictoryProgressView` (table 3.15; ruling A16 "every known civilization") returns rows in CivId order for the viewer and for every major the viewer has met (DIP-030), living or eliminated, with full numbers; an eliminated row gives only "Eliminated on turn n". A living major the viewer has not met adds 1 to `unmetCount`, unless it holds a key in `victory.warnings`: then it gets a row with `met = false` ("Unmet civilization") carrying only the blocks of its warned kinds. Unmet eliminated majors are left out. Cities on tiles the viewer has not explored are given as null. A space component is "in progress" whenever a city of its civilization holds it in a queue or holds progress above 0 on it, queued or not.

### 2.10 Game end, retiring and playing on

Canonical input: [victory-flow.md](../design/victory-flow.md#210-game-end-retiring-and-playing-on).

WP-154 owns the common end procedure (VIC-700); WP-156 supplies the history recorder.

- **VIC-710** **Retire** (owner `turn`): valid for the human (`ERR_TURN_RETIRE_NOT_HUMAN`) while `victory.winner` is null (`ERR_TURN_RETIRE_DECIDED`); sets `retiredTurn = meta.turn`, `phase = 'ended'`, `resume = null` and emits `GameEnded {winner: null, type: null, humanResult: 'retired'}` with global scope; then the history step runs once (VIC-850, ARCH-560). It counts as a defeat (ruling A15).
- **VIC-720** **Keep playing:** `ContinueAfterVictory` is valid when `phase = 'ended'`, `winner` is not null, `continued` is false and a human seat exists and is living (`ERR_TURN_CONTINUE_NOT_ALLOWED`). It sets `continued = true`, takes `resume` and sets `resume = null`, restores `phase` and `activeCiv` from it and emits `GameContinued {civ: 0}`. If `nextStep` is not null it then calls the engine's `runRoundSteps(state, ctx, nextStep)` (section 6), which runs step 2 on the current state into a fresh `RoundScratch` and then steps `nextStep` to 25 in order (step 23 updates the existing record, VIC-850; step 25 starts the next turn). The rebuilt scratch counts items completed earlier in the stopped step, and step 4's science shortfall, which lived only in the discarded scratch, is not taken again. **Host:** after the command succeeds, (1) if `meta.phase = 'ai'` (a victory recorded during an AI turn), the controller calls `AIHost.plan` from `meta.activeCiv`, as after the human's `EndTurn` (ARCH-520); (2) if the command's events include `TurnStarted`, the host handles the new turn as after any round: VIC-910's autosave test for that turn, the VIC-300 summary (UI-710's scope) and blockers.
- **VIC-730** After "Keep playing" all rules continue except that no victory, warning or second Hall of Fame record follows. A later human elimination emits `GameEnded {winner: victory.winner, type: victory.type, humanResult: 'eliminated'}` (global), sets `phase = 'ended'` and `resume = null` and runs history once; no Hall of Fame record is written (VIC-800: `continued` is true).
- **VIC-740** After the human's elimination or retirement only `Debug` is accepted (ARCH-560); end screens, loading and the main menu stay available.

### 2.11 Score and Hall of Fame

Canonical input: [victory-flow.md](../design/victory-flow.md#211-score-and-hall-of-fame).

- **VIC-760** **Score** (ruling A15: display, ranking, Hall of Fame) is `score(state, civ): Breakdown` with the parts of table 3.9 in order, for any major. No rule reads it; the AI may, as a public fact (ARCH-540).
- **VIC-770** **Final score:** the human's score total when `GameEnded` is emitted.
- **VIC-780** **Hall of Fame score:** `hofScore = floor((finalScore + winBonus) x hofPct / 100)`, `hofPct` from table 3.4, `winBonus = HOF_WIN_BONUS + HOF_WIN_BONUS_PER_TURN x max(0, HOF_WIN_BONUS_TURN - victory.turn)` when `humanResult = 'victory'`, else 0.
- **VIC-790** **Rank title:** band `min(7, floor(hofScore / RANK_BAND))` of table 3.10.
- **VIC-800** **Records** (table 3.11) are written by the host to the IndexedDB store `hallOfFame` (ARCH-670) when `GameEnded` is emitted while `continued` is false in a game with a human seat, replacing any record with the same `gameId`. The store keeps the `HALL_OF_FAME_MAX` best by `hofScore` descending, `turn` ascending, `recordedAt` ascending, deleting any other at once. Without IndexedDB records live in memory (ARCH-680).

### 2.12 History, replay and end-game data

Canonical input: [victory-flow.md](../design/victory-flow.md#212-history-replay-and-end-game-data).

- **VIC-840** **Turn 0:** the victory system's `init` (after city-states exist) appends `TurnRecord {turn: 0, ownerDelta, stats}` with `[tile, owner + 1]` for every owned tile in ascending TileIndex and table 3.12 stats, and writes `history.owners`.
- **VIC-850** **History step** (step 23, and once after a victory or game end): `ownerDelta` lists, ascending, every tile whose owner differs from `history.owners` as `[tile, owner + 1]` (0 = unowned); stats per table 3.12. If the last record's `turn` equals `meta.turn`, that record is updated in place (entries for the same tile replaced, new ones inserted in order, stats replaced); otherwise a record is appended. `history.owners` is rewritten. There is one record per turn.
- **VIC-860** The victory system appends a `MomentRecord` per `MomentEarned` (ERA-600) and a `HistoryMarker` per event of table 3.13, for all civilizations regardless of visibility, never pruned.
- **VIC-870** **Replay:** `replayOwnersAt(state, t)` starts from all tiles unowned and applies the `ownerDelta` of every record with `turn <= t` in order. A city is shown on tile `x` at turn `t` when the latest `cityFounded` or `cityRazed` marker on `x` with `turn <= t` is `cityFounded`. The end-screen replay shows the whole map.
- **VIC-880** **End-game data** (`endGameSummary(state, ctx, playSeconds): EndGameSummary`, table 3.15): *Summary*: `humanResult`, victory type, winner's civilization and leader, turn, difficulty, map size and type, seed, play time, final score `Breakdown`, `hofScore`, rank title. *Graphs*: each table 3.12 series per major by turn, plus cumulative era score from `history.moments`. *Replay*: VIC-870 frames and markers. *Timeline*: moments and markers by turn. *Final table* per major: result (winner, living, eliminated on turn n), last recorded score, cities, population, techs, policies, wonders, great people recruited, military power, lifetime science and culture (`CivTech.lifetime`, `CivCulture.lifetime`). *Hall of Fame*: VIC-800 records.

### 2.14 Ownership, state and invariants

Canonical input: [victory-flow.md](../design/victory-flow.md#214-ownership-state-and-invariants).

- **VIC-970** The `victory` system owns `state.victory`, `state.history`, steps 22 and 23, the events `VictoryWarning`, `CivEliminated`, `VictoryAchieved`, `GameEnded` and `SpaceComponentLost`, the stats keys `victory.first_component` and `victory.utopia`, the `VictoryProjectDef` shape (table 3.7), condition kind `owner.controller` (`is`: `human` or `ai`; holds when the owner of the effect's target, that is the civilization for a civilization target and the owner of the city, unit or tile otherwise, is the human, or an AI-controlled major, respectively) and `difficulties.json`. The `turn` system owns `EndTurn`, `Retire`, `ContinueAfterVictory`, the `unitsNeedOrders` blocker, steps 1, 24, 25 and the events `TurnStarted`, `CivTurnStarted`, `CivTurnEnded`, `RoundStarted`, `GameContinued`.
- **VIC-980** **Victory step** (step 22), in order: elimination tests (VIC-360); domination tests (VIC-440); the warning test (VIC-630) with its re-arming (VIC-640); VIC-700 if needed.
- **VIC-990** **Invariants** (ARCH-310): `winner`, `type` and `turn` are all null or all set; `warnings` is empty while `winner` is set; a non-null `resume` implies `phase = 'ended'`, `winner` set and `continued = false`; every `spaceComponents` city exists and belongs to that civilization; no two cities of one civilization hold stored progress on the same victory project, a component or `proj.utopia` (VIC-515); `warnings` is sorted and each key names a living major, an enabled kind and a table 3.8 stage; `history.turns` turns ascend strictly from 0; `alive = false` exactly when `eliminatedTurn` is set; at most one civilization has `isHuman = true`, and only CivId 0.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-156-AC1 — Package outcome.** Verify warning audience, historical records and score ties; score is never a victory and turn 200 does not end play.
2. **WP-156-AC2 — `VIC-600`, `VIC-610`, `VIC-620`, `VIC-630`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Domination on capture (VIC-440, VIC-600, VIC-700). Given A owns `a` and `b`, C owns `c` and one other city, when A's Swordsman captures `c` on turn 140, then `CityTransferred`, `VictoryAchieved {civ: 0, type: 'domination', turn: 140}` and `GameEnded {winner: 0, type: 'domination', humanResult: 'victory'}` (both with `seenBy [0, 1, 2]`) follow in that order; `phase = 'ended'`; `warnings = []`; `resume = {phase: 'player', activeCiv: 0, nextStep: null}`; `history.turns` ends with one turn-140 record; C is living.
3. **WP-156-AC3 — `VIC-640`, `VIC-670`, `VIC-700`, `VIC-710`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Warning and re-arm (VIC-620, VIC-640). Given B owns `b` and `a`, step 22 emits `VictoryWarning {civ: 1, kind: 'domination', stage: 'capitals', detail: {held: 2, required: 3}}` with `seenBy [0, 1, 2]`, and `warnings = ["1:domination:capitals"]`. The next round emits nothing. A recapturing `a` removes the key; B retaking `a` emits the warning again.
4. **WP-156-AC4 — `VIC-720`, `VIC-730`, `VIC-740`, `VIC-760`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Mid-round science victory and Keep playing (VIC-610, VIC-720, VIC-910). Given B holds Booster and Guidance and completes the Capsule in step 6 of turn 175, then `VictoryAchieved {civ: 1, type: 'science', turn: 175}`, `GameEnded {winner: 1, type: 'science', humanResult: 'defeat'}`, steps 7 to 22, 24 and 25 do not run, `meta.turn = 175`, `resume = {phase: 'player', activeCiv: 0, nextStep: 7}`. `ContinueAfterVictory` calls `runRoundSteps(state, ctx, 7)`: step 2 is rebuilt and steps 7 to 25 run; the command's events end with `TurnStarted {turn: 176}` and `CivTurnStarted {civ: 0}`; `meta.turn = 176`, `phase = 'player'`, `resume = null`, `history.turns` holds one turn-175 record; the host (interval 1) writes the turn-176 autosave and shows the turn summary. A later domination by A records nothing. Variant: if instead B's domination is recorded during B's own turn, `resume = {phase: 'ai', activeCiv: 1, nextStep: null}`; after `ContinueAfterVictory` no round step runs, `phase = 'ai'`, `activeCiv = 1`, and the controller calls `AIHost.plan`, which continues civilization 1's turn.
5. **WP-156-AC5 — `VIC-770`, `VIC-780`, `VIC-790`, `VIC-800`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Hall of Fame (VIC-780 to VIC-800). Given King and a human science victory on turn 172 with final score 610: `winBonus = 200 + 2 x 78 = 356`, `hofScore = floor(966 x 125 / 100) = 1207`, band 6 "Sovereign". A Prince defeat with 480 gives 480 (band 2); an Emperor retirement with 300 gives 450. With 50 stored records whose lowest is 500, the 480 record is deleted at once; finishing the same `gameId` again replaces its record.
6. **WP-156-AC6 — `VIC-840`, `VIC-850`, `VIC-860`, `VIC-870`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: History and replay (VIC-840 to VIC-870). Given 3 city-states owning 7 tiles each at creation, `history.turns[0]` has 21 `ownerDelta` entries. When A founds its capital (7 tiles) on turn 1 and nothing else changes, the turn-1 record has 7 entries of value 1; `replayOwnersAt(0)` has 21 owned tiles and `replayOwnersAt(1)` 28. A city razed on turn 50 on tile x and refounded on x on turn 60 is shown at turn 49 and 60, not at 55.
7. **WP-156-AC7 — `VIC-880`, `VIC-970`, `VIC-980`, `VIC-990`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-156` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-156.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
