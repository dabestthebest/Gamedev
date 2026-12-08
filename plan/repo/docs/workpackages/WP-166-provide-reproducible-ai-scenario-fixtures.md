# WP-166: Provide reproducible AI scenario fixtures

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md), [WP-156](WP-156-record-victory-warnings-score-and-replay-history.md) |
| Unblocks | [WP-163](WP-163-qualify-complete-game-ai-behaviours.md) |
| Human checkpoint | PT-4 |
| Owned rules | — |

## Scope and deliverables

Transcribe the AI scenario layouts and options from TEST table 3.9, then load each using makeState before handing them to WP-163.

- **Owns in the game repo:** `tests/fixtures/maps/ai-*.txt`, `tests/acceptance/wp-166-provide-reproducible-ai-scenario-fixtures.test.ts`, `docs/progress/log/WP-166.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md), [docs/design/ai.md](../design/ai.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-166-AC1 — Package outcome.** Transcribe the AI scenario layouts and options from TEST table 3.9, then load each using makeState before handing them to WP-163.
2. **WP-166-AC2.** Load each fixture in TEST table 3.9; compare its tiles, actors, active seat and mode to the table recipe.
3. **WP-166-AC3.** Load each fixture again with the same seed; verify canonical state equality and no invariant failure.
4. **WP-166-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-166-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-166-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-166` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-166.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
