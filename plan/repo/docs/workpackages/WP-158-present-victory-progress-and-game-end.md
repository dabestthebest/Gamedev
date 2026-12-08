# WP-158: Present victory progress and game end

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-156](WP-156-record-victory-warnings-score-and-replay-history.md), [WP-157](WP-157-apply-difficulty-to-simulation-and-setup.md) |
| Unblocks | [WP-159](WP-159-ship-civilopedia-lesson-and-interface-text.md), [WP-160](WP-160-connect-civilopedia-and-settings.md) |
| Human checkpoint | PT-4 |
| Owned rules | `UI-580`, `UI-950` |

## Scope and deliverables

Render unmet-major masking, warnings and score rows; exercise end screen, replay, retire or continue, subject to the rulebook.

- **Owns in the game repo:** `src/client/ui/**`, `tests/unit/client/ui/**`, `tests/acceptance/wp-158-present-victory-progress-and-game-end.test.ts`, `docs/progress/log/WP-158.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Empire screens

Canonical input: [ui-ux.md](../design/ui-ux.md#29-empire-screens).

- **UI-580** **Victory progress** (`victory`, full; F8 or the top-bar icon, available at all times including the AI phase and after the end) renders `victoryProgress(state, 0)` (VIC-670) exactly as returned: one row per returned `VictoryProgress` (the human, every major the human has met, living or eliminated, and an unmet living major only while it holds a warning), ordered by `score` descending with null scores last, ties (null scores included) by CivId. A row with `met = false` is labelled "Unmet civilization" (no name, medallion or colours), shows "?" for its score and shows only its non-null victory blocks, which are its warned kinds; its other victory cells are empty. A row of an eliminated major is greyed with "Eliminated on turn n" and no other cell. When `unmetCount > 0`, a line below the last row reads "n civilizations not yet met" ("1 civilization not yet met"); it is absent when `unmetCount = 0`. Columns (victory-flow.md section 7):

### 2.18 End of game, saving and menus

Canonical input: [ui-ux.md](../design/ui-ux.md#218-end-of-game-saving-and-menus).

- **UI-950** On `VictoryAchieved` or `GameEnded` everything closes and the **victory banner** (`victoryBanner`, modal) shows for `VICTORY_BANNER_MS` or until clicked: "Victory" or "Defeat", victory type, the winner's medallion, turn, a quote line per victory type. Then the **end screen** (`endGame`, full) shows `endGameSummary(state)` (VIC-880) in tabs per `_check-completeness.md` G4: **Summary** (result, victory type, winner's civilization and leader, turn, difficulty, map size and type, seed, play time, final score `Breakdown`, `hofScore`, rank title; then the **Final table**, one row per major: result (winner, living, "Eliminated on turn n"), last recorded score, cities, population, techs, policies, wonders, great people recruited, military power, lifetime science and culture), **Graphs** (a line per civilization by turn; the series picker offers each `HISTORY_STATS` series plus cumulative era score from `history.moments`), **Replay** (ownership by turn from `history` in the strategic view, play and pause at `REPLAY_SPEEDS`, scrubber, markers for cities founded, captured or razed, wonders, wars, peace, religions, great people, eras), **Timeline** (as UI-570; click moves the replay), **Hall of Fame**. Buttons: "Keep playing" (shown while `ContinueAfterVictory` is valid; sends it), "Load a save" (opens `saveLoad` on its Load tab, autosaves first), "Main menu", "New game". After "Keep playing" the end screen stays reachable from the game menu.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-158-AC1 — Package outcome.** Render unmet-major masking, warnings and score rows; exercise end screen, replay, retire or continue, subject to the rulebook.
2. **WP-158-AC2 — `UI-580`, `UI-950`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Victory screen (UI-580). Given a 4-major state built with `makeState` in which civilization 1 (Greece, met) has 18 policies, its civ era is Industrial, Athens has Utopia in production at 1200 of 4500 tenths with 9 turns left and its culture warning is issued, civilization 2 is unmet and holds no warning key, and civilization 3 (met) was eliminated on turn 80: the screen has three rows, civilizations 0 and 1 ordered by score (ties by CivId) and then civilization 3's row (null score), greyed with "Eliminated on turn 80"; civilization 2 has no row, and the line below the rows reads "1 civilization not yet met"; Greece's culture cell reads "Policies 18 / 20", "Industrial era: yes", "Utopia: Athens 120 / 450, 9 turns" with the warning badge; the top-bar victory icon has the warning dot. Variant: when civilization 2 also holds 2 space components (key `2:science:components`), the screen has four rows, civilizations 0 and 1 by score, then civilization 2, then civilization 3 (null scores by CivId); civilization 2's row reads "Unmet civilization" with score "?", a science cell only (techs, its components with "?" for cities the human has not explored) carrying the warning badge, and empty domination and culture cells; the "not yet met" line is absent (`unmetCount = 0`). With `victory.continued` true after a human science victory on turn 172, the banner reads "Decided: Korea, Science victory, turn 172".
3. **WP-158-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-158-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-158-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-158-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-158` and, when its browser fixture is available, `npm run e2e -- --grep WP-158`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-158.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
