# WP-070: Automate builder, trader and unit upgrades

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-076](WP-076-run-barbarian-units-and-village-choices.md), [WP-066](WP-066-run-trade-routes-yields-and-posts.md), [WP-069](WP-069-plan-district-placement-and-civic-economics.md), [WP-070a](WP-070a-evaluate-visible-tile-danger.md), [WP-070b](WP-070b-wire-end-turn-automation-and-unit-orders.md), [WP-070c](WP-070c-register-automation-scoring-constants.md), [WP-070e](WP-070e-route-traders-from-viewer-knowledge.md), [WP-070f](WP-070f-expose-read-only-builder-score-inputs.md) |
| Unblocks | [WP-070d](WP-070d-complete-ai-unit-and-policy-management.md), [WP-070g](WP-070g-correct-automation-routing-and-scoring.md), [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Human checkpoint | PT-2 |
| Owned rules | `AI-380`, `AI-400..AI-410` |

## Scope and deliverables

Show player and AI automation respects legal targets, slot limits, resource budgets and the fog view.

- **Owns in the game repo:** `src/ai/**`, `src/host/controller.ts`, `src/host/syncAIHost.ts`, `src/client/main.tsx`, `tests/unit/ai/**`, `tests/unit/host/controller.test.ts`, `tests/unit/client/main.test.tsx`, `tests/acceptance/wp-070-automate-builder-trader-and-unit-upgrades.test.ts`, `tests/e2e/smoke.spec.ts`, `tests/support/villageSmokeSave.ts`, `docs/progress/log/WP-070.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Builder, scout and trader automation (shared with the player)

Canonical input: [ai.md](../design/ai.md#210-builder-scout-and-trader-automation-shared-with-the-player).

- **AI-380** **Builder jobs** on own tiles within `AUTOMATION_SEARCH_RADIUS` (tiles-improvements.md) of an own City Center are scored by table 3.11. Excluded: tiles with `dangerTo > 0`, tiles another Builder targets, planned district and wonder tiles. Each Builder takes the job with the highest `score - BUILDER_DISTANCE_COST x pathTurns`; with a hostile military unit within 2 it goes to the nearest own City Center instead.
- **AI-400** **Human automation.** `planAutomation` applies AI-380 with `balanced` weights to automated Builders (TILE-680 limits; `sleep` with "Builder has nothing to do" when jobless), AI-410 to `explore` orders and AI-740 to automated Traders.
- **AI-410** **Scouting.** An exploring unit moves to the reachable tile maximising `SCOUT_REVEAL_W x newly revealed tiles + (Hills ? 1 : 0) - SCOUT_DANGER_W x (dangerTo > 0 ? 1 : 0)`, entering a village within `SCOUT_VILLAGE_RADIUS` first, else paths to the nearest frontier (explored, next to unexplored). Without a frontier an AI scout goes home and is disbanded above the military target; a human's gets `sleep` and a notice. The AI keeps 1 scout (2 on Large) until `SCOUT_RETIRE_TURN`, and from `tech.navigation` one exploring naval melee unit while reachable coasts remain.

Trader order dispatch uses the read-only planner from [WP-070e](WP-070e-route-traders-from-viewer-knowledge.md).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-070-AC1 — Package outcome.** Show player and AI automation respects legal targets, slot limits, resource budgets and the fog view.
2. **WP-070-AC2 — `AI-380`, `AI-400`.** A human Builder chooses eligible improvements and never harvests or chops.
3. **WP-070-AC3 — `AI-410`.** A Scout prefers a reachable village and sleeps if no frontier remains.
4. **WP-070-AC4 — `AI-400`.** End Turn dispatch invokes the WP-070e Trader planner for standing Automate orders.
5. **WP-070-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-070-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-070` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-070.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
