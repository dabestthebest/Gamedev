# WP-040: Define commands and events for core systems

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-004](WP-004-define-core-state-and-slice-contracts.md) |
| Unblocks | [WP-041](WP-041-complete-world-and-victory-command-contracts.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-340`, `ARCH-380` |

## Scope and deliverables

Transcribe and test the common envelopes and Tables 3.9 and 3.10 entries for tiles, movement, units, combat, districts, cities, technology, turn and visibility. WP-041 supplies the remaining system entries.

- **Owns in the game repo:** `src/rules/*/commands.ts`, `src/rules/*/events.ts`, `docs/architecture.md`, `tests/unit/rules/*/commands.test.ts`, `tests/unit/rules/*/events.test.ts`, `tests/acceptance/wp-040-define-commands-and-events-for-core-systems.test.ts`, `docs/progress/log/WP-040.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 Commands, events and the engine API

Canonical input: [architecture.md](../architecture.md#27-commands-events-and-the-engine-api).

- **ARCH-340** Every change to the game, by the human, an AI, a city-state, the barbarians or a test, is a `Command`: a plain object `{ type, civ, ...payload }` from the catalogue in Table 3.9, where `civ` is the acting civilisation. The UI and the AI emit the same command objects (D2). The command union is composed from the systems' `commands.ts` files by the generated registry.
- **ARCH-380** Events (Table 3.10) are plain data objects `{ type, seq, turn, seenBy, ...payload }` describing what changed. The UI, animation, audio, notifications, the turn summary, the event log and the replay react to events; none of them infers changes by diffing states. Event payloads carry IDs, content IDs, tiles and numbers, never rendered text.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-040-AC1 — Package outcome.** Transcribe and test the common envelopes and Tables 3.9 and 3.10 entries for tiles, movement, units, combat, districts, cities, technology, turn and visibility. WP-041 supplies the remaining system entries.
2. **WP-040-AC2 — `ARCH-340`, `ARCH-380`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-040-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-040-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-040-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-040-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-040` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-040.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
