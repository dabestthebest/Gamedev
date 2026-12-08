# WP-009: Specify round order and simulation interfaces

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-008](WP-008-build-deterministic-test-fixtures-and-helpers.md) |
| Unblocks | [WP-010](WP-010-define-tiles-and-map-generation-inputs.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-500`, `ARCH-570`, `ARCH-690`, `TEST-950..TEST-970` |

## Scope and deliverables

Assert the canonical order, migration baseline, and checkpoint format without enabling gameplay systems ahead of their owning packages.

- **Owns in the game repo:** `src/rules/turn/order.ts`, `src/rules/state/version.ts`, `docs/playtest/README.md`, `docs/architecture.md`, `tests/unit/rules/turn/order.test.ts`, `tests/unit/rules/state/version.test.ts`, `tests/acceptance/wp-009-specify-round-order-and-simulation-interfaces.test.ts`, `docs/progress/log/WP-009.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Turn structure

Canonical input: [architecture.md](../architecture.md#29-turn-structure).

- **ARCH-500** A round is one game turn. Civilisations act one at a time in ascending `CivId` order: the human (player phase), then each living AI major, each living city-state, the Free Cities civilisation and the barbarians (AI phase). `meta.phase` is `'player'` while `meta.activeCiv` is the human, `'ai'` while it is any other civilisation, and `'ended'` once the game is over (ARCH-560). Eliminated civilisations are skipped. A civilisation's turn ends with its `EndTurn` command; `EndTurn` sets `activeCiv` to the next living civilisation, or, for the last one, runs `processRound` (Table 3.11), which ends by starting the next turn with the lowest living CivId active (CivId 0 whenever a human seat exists, because the human's elimination ends the game). In a **spectator game** (VIC-105: no seat has `human: true`, used by simulations, goldens, determinism tests, bench and fixtures) CivId 0 is an AI-controlled major, there is no player phase, `createGame` and step 25 set `phase = 'ai'`, and the AI host keeps planning until `phase = 'ended'` or the calling tool's turn limit.
- **ARCH-570** `processRound` runs the round steps of Table 3.11 in that exact order, each followed by its reactions and the settle pass (ARCH-445); each step processes civilisations in ascending `CivId` order and, within a civilisation, cities and units in ascending ID order, unless the step's row says otherwise. Steps 3 to 12 use the yields computed once in step 2 (`RoundScratch.yields`); nothing completed during the round changes this round's yields, except in a round resumed by `runRoundSteps` (ARCH-560), whose step 2 is rerun on the post-victory state. Design documents fill in each step's rules; they may not reorder steps. A system that needs a new step gets it through a contract change to `src/rules/turn/order.ts` and Table 3.11.

### 2.11 Saves and load

Canonical input: [architecture.md](../architecture.md#211-saves-and-load).

- **ARCH-690** Schema versions are integers starting at 1 (`CURRENT_SCHEMA_VERSION` in `src/rules/state/version.ts`). Every contract change to `GameState` after the M0 contract WP has merged (ARCH-120) increments it and adds `src/rules/state/migrations/NNNN-<slug>.ts` exporting `{ from: n, to: n + 1, migrate(raw: unknown): unknown }`; `gen` composes the ordered list. `migrateSave(raw)` checks `format`, applies migrations from the file's version up to the current one, then runs `checkInvariants`; it rejects files from newer schema versions with `ERR_SAVE_NEWER`. A ruleset hash different from the current one is allowed (tuning changes numbers) and reported in the load dialog; a content ID in the save that the ruleset lacks fails the load with `ERR_SAVE_UNKNOWN_CONTENT` unless a migration renames it. CI loads `tests/fixtures/saves/vN.civsave` for every past version N and runs invariants and 5 rounds.

### 2.16 Human checkpoints

Canonical input: [testing-balance.md](../design/testing-balance.md#216-human-checkpoints).

- **TEST-950** Each checkpoint is reported in `docs/playtest/<ID>.md`: date, build ID, tester, setup, seed, wall time, the table 3.12 items with pass or fail and a note each, bugs, attached saves and `__game.exportCommandLog()` output, and a verdict.
- **TEST-960** Severity levels:
- **TEST-970** A checkpoint passes when every table 3.12 item passes, there are 0 S1, and S2 stays within the checkpoint's limit. A failed checkpoint is repeated after its fixes merge.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-009-AC1 — Package outcome.** Assert the canonical order, migration baseline, and checkpoint format without enabling gameplay systems ahead of their owning packages.
2. **WP-009-AC2 — `ARCH-500`, `ARCH-570`, `ARCH-690`, `TEST-950`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T20 (ARCH-490, ARCH-500, VIC-105) A spectator game is created and played without a player phase. Given a spectator setup (seed `"arch-t20"`, `mapsize.small`, `maptype.continents`, two seats with `human: false`, `cityStateCount` 3), when `createGame` runs, then `meta.phase` is `'ai'`, `meta.activeCiv` is 0, `log.entries` holds exactly one event, `GameCreated { seed: 'arch-t20' }` with `seq` 0, `log.nextSeq` is 1, the three city-states each own one city (CS-080), each major's `explored` includes its start tile while its `seen` is empty (MAP-990), and every unit `createGame` created (each major's starting units, VIC-110, and each city-state's Warrior and Archer, CS-080) has `moves` equal to `maxMoves` and `maxMoves` equal to UNIT-030's value for it (8, that is 2 MP, for a `unit.warrior` with no `moves.flat` effect), because the reactions to the setup `UnitCreated` events ran (ruling E15); a second `createGame` with the same setup gives the same `hashState`. When `SyncAIHost` plays one round, every living civilisation ends its turn in CivId order, `processRound` runs, and `meta` holds `turn` 2, `phase` `'ai'` and `activeCiv` 0, so the host continues with the next round without waiting for input.
3. **WP-009-AC3 — `TEST-960`, `TEST-970`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-009-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-009-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-009-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-009` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-009.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
