# WP-004b: Define system slice contracts

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-004a](WP-004a-define-shared-state-and-invariants.md) |
| Unblocks | [WP-040](WP-040-define-commands-and-events-for-core-systems.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-270` |

## Scope and deliverables

Transcribe the system slices of Table 3.6 and expose their keys for WP-042. Define shared deal payload types with the diplomacy slice; WP-041 re-exports them from the command contract.

- **Owns in the game repo:** `src/rules/*/slice.ts`, `docs/architecture.md`, `tests/unit/rules/*/slice.test.ts`, `tests/acceptance/wp-004b-define-system-slice-contracts.test.ts`, `docs/progress/log/WP-004b.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.6 The state model

Canonical input: [architecture.md](../architecture.md#26-the-state-model).

- **ARCH-270** The whole game is one plain-data object of type `GameState` (Table 3.6): JSON-compatible values only (objects, arrays, strings, booleans, `null`, safe integers), no classes, no functions, no `Map` or `Set`, no cycles, no `undefined` and no optional properties (absence is `null`). References between entities are IDs. The root core (`meta`, `map`, `civs`, `cities`, `units`, `stats`, `log`) is defined in `src/rules/state/types.ts`; each system's slice is defined in its `slice.ts`; `src/rules/_generated/registry.ts` composes the full `GameState` type.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-004b-AC1 — Package outcome.** Transcribe the system slices of Table 3.6 and expose their keys for WP-042. Define shared deal payload types with the diplomacy slice; WP-041 re-exports them from the command contract.
2. **WP-004b-AC2 — `ARCH-270`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-004b-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-004b-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-004b-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-004b-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-004b` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-004b.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
