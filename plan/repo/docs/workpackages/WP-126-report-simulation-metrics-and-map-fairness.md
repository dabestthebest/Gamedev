# WP-126: Report simulation metrics and map fairness

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-101](WP-101-place-city-states-and-natural-wonders.md), [WP-125](WP-125-run-seeded-headless-spectator-games.md), [WP-126a](WP-126a-register-balance-constants.md) |
| Unblocks | [WP-162](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md), [WP-166](WP-166-provide-reproducible-ai-scenario-fixtures.md) |
| Human checkpoint | PT-3 |
| Owned rules | `TEST-450..TEST-490`, `TEST-750..TEST-760` |

## Scope and deliverables

Emit deterministic metric summaries and fixed-seed map fairness results, retaining sample seeds for investigation.

- **Owns in the game repo:** `tools/sim/**`, `tools/mapcheck.ts`, `tests/acceptance/wp-126-report-simulation-metrics-and-map-fairness.test.ts`, `docs/progress/log/WP-126.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Simulation report and metrics

Canonical input: [testing-balance.md](../design/testing-balance.md#28-simulation-report-and-metrics).

- **TEST-450** Outputs:
- **TEST-460** Statistics (computed in `tools/`, doubles allowed):
- **TEST-470** Metrics:
- **TEST-480** Build probes (table 3.7) give nominal turns `roundHalfUp(10 x cost10, production10) / 10`, where `cost10` is the item's base cost in tenths and `production10` is the city's production total (CITY-610's `prod`, the total of its production `Breakdown`), both without the CITY-600 and CITY-610 class modifiers. A probe is read at the **sample point** of its turn: right after `processRound` ends that turn (TEST-425). If the probe's city does not exist, or its production is 0, at the sample point, the probe is read at the first later sample point, at most `PROBE_MAX_DELAY_TURNS` turns later, where it can be read (P1: by turn 5); otherwise it is skipped. P4 takes one sample per civilization and wonder, on the turn the civilization learns the wonder's tech, grouped by the wonder's era (REG-130), whether or not the wonder is already built elsewhere. Probes only read state.
- **TEST-490** Each design document's section 12 watch list is a collector `tools/sim/metrics/<prefix>.ts` exporting `{ id, doc, collect(record, events, snapshots): Row[] }`, loaded in sorted file order. Snapshots of every major are taken at T50, T100, T150 and T200. Collector rows show their document's band and are WARN-only. A victory median that moves more than `DELTA_WARN_TURNS` from `--baseline` is a WARN.

### 2.12 Map fairness batch

Canonical input: [testing-balance.md](../design/testing-balance.md#212-map-fairness-batch).

- **TEST-750** The nightly `mapgen-batch` job runs `npm run mapcheck -- --seeds 100` (`tools/mapcheck.ts`) over MAP-900's 16 configurations and thresholds. It prints one row per configuration (passes without fallback, mean and p99 attempts, Large p99 time, slot-0 site value against the others, terrain shares, unfair natural-wonder sites per 100 maps (item 6, `MAPCHECK_UNFAIR_NW_PER_100`), maps with relaxed natural-wonder spacing (item 7)) and, for each failure, `ERROR mapcheck <size>/<type>/<layout>: <check> seeds <up to 10>`.
- **TEST-760** Fairness in play is gated by N16. Each seat's median site value and its share of first village finds (world.md section 12) are reported without a gate.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-126-AC1 — Package outcome.** Emit deterministic metric summaries and fixed-seed map fairness results, retaining sample seeds for investigation.
2. **WP-126-AC2 — `TEST-450`, `TEST-460`, `TEST-470`, `TEST-480`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Siege metric. Given an AI `siege` operation that enters stage `siege` on T80, loses one member killed and one reassigned, and whose owner captures its `targetCity` on T86, when TEST-470 runs, then its siege length is 6 and its units lost 1. A second operation that enters `siege` on T120 and ends on T131 without the capture is excluded from N20 and makes the siege success share 1 of 2.
3. **WP-126-AC3 — `TEST-490`, `TEST-750`, `TEST-760`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-126-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-126-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-126-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-126` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-126.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
