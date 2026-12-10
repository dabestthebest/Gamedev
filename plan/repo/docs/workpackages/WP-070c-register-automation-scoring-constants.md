# WP-070c: Register automation scoring constants

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-053a](WP-053a-ruleset-manifest-categories.md), [WP-070b](WP-070b-wire-end-turn-automation-and-unit-orders.md) |
| Unblocks | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md), [WP-077](WP-077-expose-district-management-and-map-placement.md), [WP-070e](WP-070e-route-traders-from-viewer-knowledge.md), [WP-077a](WP-077a-expose-city-map-placement-modes.md), [WP-124c](WP-124c-register-pantheon-scoring-constants.md), [WP-122a](WP-122a-register-ai-focus-and-posture-data.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

## Scope and deliverables

Register the canonical automation scoring constants and the queue and placement limits used by WP-077 under ARCH-170 without changing behavior.

- **Owns in the game repo:** `data/rules/manifest.json`, `data/rules/constants/ai.json`, `data/rules/constants/tile.json`, `src/data/_generated/constants.ts`, `src/ai/civicEconomy.ts`, `src/ai/view.ts`, `tests/fixtures/ruleset/FROZEN.json`, `tests/fixtures/ruleset/manifest.json`, `tests/fixtures/ruleset/constants/ai.json`, `tests/fixtures/ruleset/constants/tile.json`, `tests/fixtures/states/art-calibration.json`, `tests/acceptance/wp-053a-ruleset-manifest-categories.test.ts`, `data/rules/constants/arch.json`, `data/rules/constants/city.json`, `data/rules/constants/dist.json`, `tests/fixtures/ruleset/constants/arch.json`, `tests/fixtures/ruleset/constants/city.json`, `tests/fixtures/ruleset/constants/dist.json`, `docs/architecture.md`, `tests/unit/data/_generated/constants.test.ts`, `tests/acceptance/wp-070c-register-automation-scoring-constants.test.ts`, `docs/progress/log/WP-070c.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-070c-AC1 — Package outcome.** Register the canonical automation scoring constants and the queue and placement limits used by WP-077 under ARCH-170 without changing behavior.
2. **WP-070c-AC2.** Run the package checks twice on the same fixture or input; outputs must agree.
3. **WP-070c-AC3.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
4. **WP-070c-AC4.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
5. **WP-070c-AC5.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.
6. **WP-070c-AC6.** Record the changed output, fixture or screenshot and show it matches the package deliverable.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-070c` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-070c.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
