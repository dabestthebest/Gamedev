# WP-053: Transcribe empire ruleset data

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | G |
| Type / size | content / M |
| Depends on | [WP-007](WP-007-transcribe-the-vertical-slice-ruleset-and-strings.md), [WP-019](WP-019-choose-and-advance-research.md), [WP-053a](WP-053a-ruleset-manifest-categories.md), [WP-053b](WP-053b-register-projects-and-improvements.md) |
| Unblocks | [WP-053c](WP-053c-register-resources.md), [WP-053g](WP-053g-register-village-rewards.md), [WP-054](WP-054-place-districts-and-lock-construction-costs.md), [WP-056](WP-056-spend-builder-charges-and-place-improvements.md), [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md), [WP-062](WP-062-buy-and-grant-social-policies.md), [WP-071](WP-071-transcribe-world-system-ruleset-data.md), [WP-071a](WP-071a-register-world-system-data-contract.md), [WP-078](WP-078-clear-tile-features-before-placing-sites.md) |
| Human checkpoint | PT-2 |
| Owned rules | `TECH-010..TECH-050` |

## Scope and deliverables

Transcribe all 40 technologies, district/building/unit/road and policy entries, verifying registry order and all prerequisite cross-links.

WP-053a lands `data/rules/constants/tile.json` with its manifest registration before this package. Keep that file and its frozen copy unchanged when refreshing the fixture for the expanded roster. [WP-053b](WP-053b-register-projects-and-improvements.md) registers the projects and improvements files for this package to populate.

- **Owns in the game repo:** `data/rules/**/!(manifest).json`, `data/i18n/en/**`, `tests/fixtures/ruleset/**`, `tests/fixtures/states/art-calibration.json` (regenerated ruleset hash), `tests/acceptance/wp-007-transcribe-the-vertical-slice-ruleset-and-strings.test.ts`, `tests/acceptance/wp-053-transcribe-empire-ruleset-data.test.ts`, `docs/progress/log/WP-053.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/technology.md](../design/technology.md), [docs/design/content-registry.md](../design/content-registry.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md), [docs/design/units-combat.md](../design/units-combat.md), [docs/design/tiles-improvements.md](../design/tiles-improvements.md), [docs/design/culture-policies.md](../design/culture-policies.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 The tree

Canonical input: [technology.md](../design/technology.md#21-the-tree).

- **TECH-010** The game has exactly the 40 technologies of the data table (section 3.2). Each has an ID, an era, a drawing column and row, at most two prerequisites, a base cost and an unlock list. `tech.future_tech` (TECH-700) is a repeatable extra and is not one of the 40.
- **TECH-020** A tech's era and base cost follow from its column (table 3.1): column 1 costs `TECH_COST_COL1`, column 2 `TECH_COST_COL2`, columns 3 and 4 `TECH_COST_CLASSICAL`, 5 and 6 `TECH_COST_MEDIEVAL`, 7 and 8 `TECH_COST_RENAISSANCE`, 9 and 10 `TECH_COST_INDUSTRIAL`, 11 to 13 `TECH_COST_MODERN`. Columns 1 and 2 are Ancient, 3 and 4 Classical, 5 and 6 Medieval, 7 and 8 Renaissance, 9 and 10 Industrial, 11 to 13 Modern.
- **TECH-030** Prerequisites are AND: a tech can be researched only when all its prerequisites are known. Every prerequisite lies in an earlier column. Column-1 techs have none.
- **TECH-040** A civilization knows a tech from the moment the tech completes (TECH-350) until the end of the game. Techs are never lost, traded, stolen or gifted; the only ways to gain research other than science are the eurekas, free techs and fallbacks of this document.
- **TECH-050** `tech.rocketry` depends, directly or through prerequisites, on all 39 other techs. A civilization that knows Rocketry therefore knows the whole tree ("tree complete").

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-053-AC1 — Package outcome.** Transcribe all 40 technologies, district/building/unit/road and policy entries, verifying registry order and all prerequisite cross-links.
2. **WP-053-AC2 — `TECH-010`, `TECH-020`, `TECH-030`, `TECH-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-053-AC3 — `TECH-050`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-053-AC4.** Compare shipped IDs, record order and values with the package’s linked data tables.
5. **WP-053-AC5.** Verify each new or changed reference resolves with its schema category; a mistyped ID fails validation.
6. **WP-053-AC6.** Verify the relevant English keys resolve without missing placeholders.

## Verification and handoff

- Run `npm run data:check` and `npm run content:check`; use `npm run fixtures:ruleset` only for the approved fixture refresh.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-053.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
