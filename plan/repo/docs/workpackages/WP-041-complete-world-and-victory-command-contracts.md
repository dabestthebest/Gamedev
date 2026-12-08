# WP-041: Complete world and victory command contracts

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-040](WP-040-define-commands-and-events-for-core-systems.md) |
| Unblocks | [WP-042](WP-042-generate-and-validate-system-registries.md) |
| Human checkpoint | HC-1 |
| Owned rules | — |

## Scope and deliverables

Transcribe all remaining Tables 3.9 and 3.10 payloads using the envelopes supplied by WP-040; define the shared effect payload shapes and permit their type-only engine import without implementing mechanics.

- **Owns in the game repo:** `src/rules/*/commands.ts`, `src/rules/*/events.ts`, `src/rules/effects/types.ts`, `tools/check-imports.ts`, `docs/architecture.md`, `tests/unit/rules/*/commands.test.ts`, `tests/unit/rules/*/events.test.ts`, `tests/unit/rules/effects/types.test.ts`, `tests/acceptance/wp-041-complete-world-and-victory-command-contracts.test.ts`, `docs/progress/log/WP-041.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-041-AC1 — Package outcome.** Transcribe all remaining Tables 3.9 and 3.10 payloads using the envelopes supplied by WP-040; define the shared effect payload shapes and permit their type-only engine import without implementing mechanics.
2. **WP-041-AC2.** For each remaining system command and event, compare its discriminant, payload fields and optionality to Tables 3.9 and 3.10.
3. **WP-041-AC3.** Use type-level negative cases for an unknown discriminant and malformed payload; neither belongs to the public unions.
4. **WP-041-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-041-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-041-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-041` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-041.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
