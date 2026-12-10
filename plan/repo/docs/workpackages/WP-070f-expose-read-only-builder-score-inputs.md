# WP-070f: Expose read-only Builder score inputs

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | rules / S |
| Depends on | [WP-059](WP-059-promote-upgrade-and-resupply-units.md), [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md) |
| Unblocks | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md) |
| Human checkpoint | PT-2 |
| Owned rules | None; WP-070 keeps AI-380 |

## Scope and deliverables

Expose read-only prospective improvement eurekas and spare strategic unit slots to the Builder planner. Share predicates with the real rules so forecasting never grants a boost, spends a charge, or allocates a slot.

- **Owns in the game repo:** `src/rules/tech/triggers.ts`, `src/rules/tech/improvements/selectors.ts`, `src/rules/units/supply.ts`, `src/rules/units/selectors.ts`, `tests/acceptance/wp-070f-expose-read-only-builder-score-inputs.test.ts`, `docs/progress/log/WP-070f.md`.

## Acceptance checks

1. **WP-070f-AC1 — TECH-410, TECH-430.** Preview an unearned eureka without mutating state; verify the same eureka fires when the improvement is built, and that a hidden resource or existing boost is not credited.
2. **WP-070f-AC2 — UNIT-930, UNIT-950.** Preview spare, full and absent strategic capacity with the same inputs as the supply rules; reject non-strategic resources.
3. **WP-070f-AC3.** Repeating either preview on unchanged state yields the same result and state hash.

## Verification and handoff

Run `npm run test:acceptance -- -t WP-070f` and `npm run check:fast`. WP-070 consumes both selectors without a rules API contract change.
