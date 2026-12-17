# WP-154: Resolve elimination and domination victory

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-110](WP-110-apply-demands-and-diplomacy-gates.md), [WP-150](WP-150-ship-the-full-roster-and-victory-data.md) |
| Unblocks | [WP-155](WP-155-complete-science-and-culture-projects.md) |
| Human checkpoint | PT-4 |
| Owned rules | `VIC-350..VIC-460`, `VIC-600..VIC-610`, `VIC-700` |

## Scope and deliverables

Capture original capitals in different orders, verify the exact elimination cascade and retain the original-capital ownership requirement.

- **Owns in the game repo:** `src/rules/victory/**/!(slice|commands|events).ts`, `tests/unit/rules/victory/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-154-resolve-elimination-and-domination-victory.test.ts`, `docs/progress/log/WP-154.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/victory-flow.md](../design/victory-flow.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Elimination

Canonical input: [victory-flow.md](../design/victory-flow.md#25-elimination).

- **VIC-350** A living major M is **eliminated** when (a) `M.originalCapital` is not null and M owns no city, or (b) `M.originalCapital` is null and M owns no `unit.settler`. Founding never triggers (b): reactions run after the founding command, when the city exists.
- **VIC-360** The test runs in the victory system's reactions to `CityTransferred` (for `from`), `CityRemoved` (former owner), `UnitRemoved` and `UnitCaptured` (former owner), and for every living major in CivId order in step 22.
- **VIC-370** **Effects, in order:** `alive = false`; `eliminatedTurn = meta.turn`; every unit of M removed in ascending ID (`UnitRemoved`, cause `eliminated`); `victory.spaceComponents[M]` emptied; every key of M removed from `victory.warnings`; `CivEliminated {civ: M, by}` with global scope, where `by` is the taker of M's last city (`CityTransferred.to`) or of its last Settler (`UnitRemoved.by`, `UnitCaptured.to`), else null; then the domination test (VIC-440) for every living major in CivId order. Other systems react (section 6). M's slices stay for history.
- **VIC-380** Majors are never revived (liberation needs a living founder, CITY-840). An eliminated major's original capital still counts for domination.
- **VIC-390** **City-states:** losing its city sets `alive = false` and `eliminatedTurn = meta.turn` without `CivEliminated` (CS-900); a transfer of its city to it with `how = 'liberated'` sets `alive = true`, `eliminatedTurn = null` (CS-920). The Free Cities and barbarians are never eliminated (LOY-500).
- **VIC-400** The human's elimination ends the game (VIC-700).

### 2.6 Domination

Canonical input: [victory-flow.md](../design/victory-flow.md#26-domination).

- **VIC-420** The victory types are table 3.6: domination, science and culture (decision 3), each of which can be switched off in setup (at least one stays on, table 3.2 check 10, except under the test flag `noVictory`, which records none, VIC-600). There is no other victory type; eliminating every rival is not a victory of its own (VIC-455). At most one victory is recorded per game (VIC-600).
- **VIC-430** **Required capitals** `R(X)`: the `originalCapital` cities of every major that started the game, living or eliminated, whose `originalCapital` is not null, X's own included. City-states never count (ruling A14).
- **VIC-440** **Domination:** X wins when domination is enabled, X is living with `originalCapital` not null, X owns every city of `R(X)`, and either `R(X)` holds at least 2 cities or X is the only living major (every rival was eliminated before founding a city, so none has an original capital to take). Tested for every living major in CivId order in the reaction to every `CityTransferred` (any `how`) after its elimination test, at the end of every elimination (VIC-370), and in step 22; a second test in the same reaction records nothing more (VIC-600). A pending capture choice does not delay it.
- **VIC-450** (withdrawn: there is no conquest victory, decision 3; see VIC-455)
- **VIC-455** **Last major living:** when exactly one major is living, nothing is recorded for that alone. The game continues until VIC-440 or an enabled science or culture victory (VIC-540, VIC-580) qualifies for it; city-states, the Free Cities and barbarians keep their turns, and the major may retake the original capitals they hold (VIC-460). With domination switched off, eliminating every rival therefore wins nothing by itself.
- **VIC-460** City-states, the Free Cities and barbarians never win; one holding an original capital blocks every domination until a major takes it.

### Shared victory recording and game end (bundle slice 6)

Canonical input: [victory-flow.md §2.9](../design/victory-flow.md#29-recording-warnings-and-progress) and [§2.10](../design/victory-flow.md#210-game-end-retiring-and-playing-on).

- **VIC-600** **Recording:** when a victory of type `t` for X qualifies, `victory.winner` is null and `meta.setup.flags.noVictory` is false: `winner = X`, `type = t`, `turn = meta.turn`; `warnings = []` (no key is added afterwards, VIC-620); `resume` per VIC-610; `meta.phase = 'ended'`; `VictoryAchieved {civ: X, type: t, turn}` (global); then VIC-700. Once `winner` is set, nothing more is recorded. When several qualify in one step, the first in processing order wins (production: ascending CivId, then city ID; POL-760); the engine finishes the reaction chain and skips to step 23 (ARCH-560). **Test flag:** while `meta.setup.flags.noVictory` is true (table 3.1, ruling E18) nothing is recorded: VIC-440, VIC-540 and VIC-580 may qualify, but `winner` stays null and no `VictoryAchieved` or victory `GameEnded` follows; VIC-580's `victory.utopia` stat, warnings (VIC-620 to VIC-640) and the end at the human's elimination (VIC-700) work as usual.
- **VIC-610** **Resume point** `victory.resume = {phase, activeCiv, nextStep}`: outside `processRound`, the current `phase` and `activeCiv` with `nextStep = null`; inside it during step `s`, `{phase: 'player', activeCiv, nextStep: s + 1}` with `activeCiv` the lowest living CivId (0 while a human seat exists, as in VIC-270; `phase: 'ai'` in a spectator game). The rest of step `s` is not run.
- **VIC-700** **End procedure:** after the victory system handles an event or step in which the human was eliminated or a victory was recorded, it emits one `GameEnded {winner, type, humanResult}` with global scope: `winner`, `type` from `victory` (null if none); `humanResult` `'none'` in a spectator game (VIC-105), else `'eliminated'` if the human was eliminated in this handling, else `'victory'` if the human won, else `'defeat'`. A human elimination sets `phase = 'ended'` and `resume = null`. History then runs once (ARCH-560).

The end procedure invokes the existing history step; recording the history row itself is VIC-850 and remains with WP-156.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-154-AC1 — Package outcome.** Capture original capitals in different orders, verify the exact elimination cascade and retain the original-capital ownership requirement.
2. **WP-154-AC2 — `VIC-350`, `VIC-360`, `VIC-370`, `VIC-380`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Elimination before founding (VIC-350, VIC-370). Given C never founded a city and owns a Settler, a Warrior and a Scout, when a barbarian kills the Settler, then the Warrior and Scout are removed (cause `eliminated`), `alive = false`, `eliminatedTurn` is the current turn, `CivEliminated {civ: 2, by: <barbarian CivId>}` is emitted and `R(A) = {a, b}`.
3. **WP-154-AC3 — `VIC-390`, `VIC-400`, `VIC-420`, `VIC-430`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-154-AC4 — `VIC-440`, `VIC-450`, `VIC-455`, `VIC-460`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Domination on capture (VIC-440, VIC-600, VIC-700). Given A owns `a` and `b`, C owns `c` and one other city, when A's Swordsman captures `c` on turn 140, then `CityTransferred`, `VictoryAchieved {civ: 0, type: 'domination', turn: 140}` and `GameEnded {winner: 0, type: 'domination', humanResult: 'victory'}` (both with `seenBy [0, 1, 2]`) follow in that order; `phase = 'ended'`; `warnings = []`; `resume = {phase: 'player', activeCiv: 0, nextStep: null}`; C is living. The assertion that `history.turns` ends with one turn-140 record is `deferred-to-WP-156` (VIC-850).
5. **WP-154-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-154-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-154` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-154.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
