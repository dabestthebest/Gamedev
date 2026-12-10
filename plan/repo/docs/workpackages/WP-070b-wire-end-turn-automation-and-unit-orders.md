# WP-070b: Wire end-turn automation and unit orders

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-021](WP-021-own-the-main-thread-game-controller.md), [WP-033](WP-033-find-paths-and-apply-movement-control.md), [WP-056](WP-056-spend-builder-charges-and-place-improvements.md), [WP-059](WP-059-promote-upgrade-and-resupply-units.md), [WP-066](WP-066-run-trade-routes-yields-and-posts.md) |
| Unblocks | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md), [WP-070c](WP-070c-register-automation-scoring-constants.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UNIT-110` |

## Scope and deliverables

Dispatch and log human automation before ending the turn, maintain standing automation orders, and enable legal unit disbanding.

- **Owns in the game repo:** `src/host/controller.ts`, `src/rules/units/orders.ts`, `src/rules/units/disband.ts`, `src/rules/units/system.ts`, `src/rules/movement/move.ts`, `src/rules/_generated/registry.ts`, `tests/unit/host/controller.test.ts`, `tests/unit/rules/units/orders.test.ts`, `tests/unit/rules/units/disband.test.ts`, `tests/unit/rules/units/system.test.ts`, `tests/unit/rules/movement/move.test.ts`, `tests/unit/rules/_generated/registry.test.ts`, `tests/acceptance/wp-070b-wire-end-turn-automation-and-unit-orders.test.ts`, `docs/progress/log/WP-070b.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.2 Availability, placement, upkeep, disbanding

Canonical input: [units-combat.md](../design/units-combat.md#22-availability-placement-upkeep-disbanding).

- **UNIT-110** **Disband** (`DisbandUnit`): removes an own unit not under an active levy (`ERR_CS_LEVIED_UNIT`, city-states.md CS-730) on its owner's turn, whatever its movement, with no refund; frees its slot; `UnitRemoved` (cause `disbanded`).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-070b-AC1 — Package outcome.** Dispatch and log human automation before ending the turn, maintain standing automation orders, and enable legal unit disbanding.
2. **WP-070b-AC2 — `UNIT-110`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-070b-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-070b-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-070b-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-070b-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-070b` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-070b.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
