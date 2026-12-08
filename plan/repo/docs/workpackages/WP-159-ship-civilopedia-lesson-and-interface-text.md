# WP-159: Ship Civilopedia, lesson and interface text

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | G |
| Type / size | content / M |
| Depends on | [WP-150](WP-150-ship-the-full-roster-and-victory-data.md), [WP-158](WP-158-present-victory-progress-and-game-end.md) |
| Unblocks | [WP-160](WP-160-connect-civilopedia-and-settings.md) |
| Human checkpoint | PT-4 |
| Owned rules | — |

## Scope and deliverables

Transcribe the canonical lesson and concept coverage and content names, confirm placeholder and link validation and avoid inventing effects.

- **Owns in the game repo:** `data/i18n/en/**`, `data/rules/**/!(manifest).json`, `tests/fixtures/ruleset/**`, `tests/acceptance/wp-159-ship-civilopedia-lesson-and-interface-text.test.ts`, `docs/progress/log/WP-159.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/content-registry.md](../design/content-registry.md), [docs/design/ui-ux.md](../design/ui-ux.md), [docs/design/civilizations.md](../design/civilizations.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-159-AC1 — Package outcome.** Transcribe the canonical lesson and concept coverage and content names, confirm placeholder and link validation and avoid inventing effects.
2. **WP-159-AC2.** Compare shipped IDs, record order and values with the package’s linked data tables.
3. **WP-159-AC3.** Verify each new or changed reference resolves with its schema category; a mistyped ID fails validation.
4. **WP-159-AC4.** Verify the relevant English keys resolve without missing placeholders.
5. **WP-159-AC5.** Refresh the approved frozen ruleset fixture; compare it byte-for-byte with the shipped ruleset.
6. **WP-159-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run data:check` and `npm run content:check`; use `npm run fixtures:ruleset` only for the approved fixture refresh.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-159.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
