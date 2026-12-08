# WP-163: Qualify complete-game AI behaviours

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-153](WP-153-apply-leader-personalities-and-difficulty.md), [WP-162](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md), [WP-166](WP-166-provide-reproducible-ai-scenario-fixtures.md) |
| Unblocks | [WP-197](WP-197-tune-upkeep-and-technology-pacing.md) |
| Human checkpoint | PT-4 |
| Owned rules | `AI-070..AI-090`, `AI-970..AI-990`, `TEST-700..TEST-720` |

## Scope and deliverables

Run the scenario matrix and weekly naval landing fixture; fail on illegal decisions, unresolved hard blockers, divergence or invariant failure.

- **Owns in the game repo:** `src/ai/**`, `tests/unit/ai/**`, `tests/acceptance/wp-163-qualify-complete-game-ai-behaviours.test.ts`, `docs/progress/log/WP-163.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ai.md](../design/ai.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.2 Performance limits

Canonical input: [ai.md](../design/ai.md#22-performance-limits).

- **AI-070** architecture.md Table 3.16 binds: one major p95 150 ms, max 400 ms; one city-state p95 15 ms; barbarians plus Free Cities p95 40 ms; the browser AI phase p95 2,000 ms (ruling B12). Budgets are met by work caps, never clocks (ARCH-540): each loop stops at table 3.1's cap and keeps the best candidate so far.
- **AI-080** **Caches.** Power, influence, threat and danger (AI-170 to AI-190) are built in phase 1 and rebuilt before phase 12; between rebuilds the AI updates only entries of units it moved or killed. `findPath` results are cached per unit (or reference type, AI-490) and target for the turn. At most `AI_PATH_CALLS_CAP` calls and `AI_PATH_NODE_CAP` A* expansions per call per civilization turn; a call at the node cap returns "unreachable".
- **AI-090** **Degradation.** At a cap, candidates are dropped in this order: far civilian moves, peacetime repositioning, builder jobs beyond the third, extra settle candidates, moves of units not in danger; never kills, captures, strikes, garrisons or blockers.

### 2.26 Headless acceptance

Canonical input: [ai.md](../design/ai.md#226-headless-acceptance).

- **AI-970** AI work packages are accepted on table 3.21's rows, run by `tools/sim.ts` (ARCH-970) with `SyncAIHost` and measured as testing-balance.md table 3.13 states (TEST-710): that table's batches (game counts, seeds, map settings), cadence and status apply. Rows with status gate (G1 to G4, G13 to G15, G17, G19, G20) must pass; rows with status WARN (G5 to G12, G16, G18) are reported by the ai.md collector `tools/sim/metrics/ai.ts` (TEST-490) against table 3.21's thresholds and, like every WARN, do not block acceptance (TEST-500).
- **AI-980** An exception in AI code, a divergence (ARCH-530), `aiBlockerUnresolved` or an invariant failure fails every gate.
- **AI-990** Gate G19 (testing-balance.md TEST-720) governs `setup.flags.continentsTwoPlusTwo` (ruling B8): the flag stays false, and may default to true only after two consecutive weekly TEST-720 passes (map.md MAP-120).

### 2.11 AI behaviour acceptance

Canonical input: [testing-balance.md](../design/testing-balance.md#211-ai-behaviour-acceptance).

- **TEST-700** AI work packages implement table 3.9 as acceptance tests on `tests/fixtures/maps/ai-<id>.txt`. Each test calls `planCivTurn`, or plays the stated number of the AI's own turns, and asserts the outcome. Decision logic and tie-breaks belong to ai.md.
- **TEST-710** Batch behaviour is gated by N18 to N21 and N22 (timing). Table 3.13 maps each of ai.md's headless gates (table 3.21, G1 to G20) to the gate, test or WARN row of this document that measures it; ai.md AI-970 accepts AI work packages on those.
- **TEST-720** **Naval landing test** (rulings B8 and B11). It runs weekly once the AI naval tier-2 package has merged: `--gate landing`, 50 games, seed 7000 (7050 the next week), `mapsize.medium`, `maptype.continents`, 4 majors, `--flags continentsTwoPlusTwo=true`. It passes when all of these hold:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-163-AC1 — Package outcome.** Run the scenario matrix and weekly naval landing fixture; fail on illegal decisions, unresolved hard blockers, divergence or invariant failure.
2. **WP-163-AC2 — `AI-070`, `AI-080`, `AI-090`, `AI-970`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-163-AC3 — `AI-980`, `AI-990`, `TEST-700`, `TEST-710`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-163-AC4 — `TEST-720`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-163-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-163-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run sim:smoke` and `npm run sim:nightly`; retain gate output and failed seeds.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-163.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
