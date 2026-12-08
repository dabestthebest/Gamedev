# WP-197: Tune upkeep and technology pacing

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | G |
| Type / size | tuning / M |
| Depends on | [WP-162](WP-162-enable-full-game-smoke-nightly-and-weekly-gates.md), [WP-163](WP-163-qualify-complete-game-ai-behaviours.md) |
| Unblocks | [WP-198](WP-198-tune-policy-and-utopia-pacing.md) |
| Human checkpoint | RC |
| Owned rules | `TEST-600..TEST-640`, `TEST-680..TEST-695` |

## Scope and deliverables

Run paired calibration seeds, adjust upkeep then tech costs in order, and retain comparisons and an exit decision in the log.

- **Owns in the game repo:** `data/rules/constants/**`, `tests/acceptance/wp-197-tune-upkeep-and-technology-pacing.test.ts`, `docs/progress/log/WP-197.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Calibration procedure

Canonical input: [testing-balance.md](../design/testing-balance.md#210-calibration-procedure).

- **TEST-600** Calibration runs in work packages of type `tuning`, and after any nightly FAIL of N02 to N14. It changes only the knobs of table 3.8, only in `data/rules/constants/*.json` (`UTOPIA_COST` alone in `data/rules/projects.json`, as `proj.utopia`'s `baseCost`, where culture-policies.md stores it), and only by these steps, with the ruleset snapshot updated (TEST-140).
- **TEST-610** A calibration batch is `npm run sim -- --gate calibration --games 120 --seed <seed> --focus preferred` plus the iteration's overrides (`--max-turns` at its default): a `--set` per changed constant, and for `UTOPIA_COST` a `--patch` file `{ "projects.json": { "proj.utopia": { "baseCost": <value> } } }` (table 3.8). Every iteration's batch uses seed 5000; the convergence check repeats it with seed 5120 (TEST-680). Its statistics use 3- and 4-major games.
- **TEST-620** Order: (1) unit upkeep, (2) tech costs, (3) policy cost, (4) Utopia cost, (5) space component cost. One knob group changes per iteration. Every later step is re-measured after an earlier knob changes.
- **TEST-630** **Upkeep** (ruling A6): if N14 fails with `UNIT_UPKEEP_SCALE` = 100, run TEST-680's two batches (seeds 5000 and 5120) with 50. If N14 passes in both, set 50. Otherwise stop with `NEEDS HUMAN: solvency fails at UNIT_UPKEEP_SCALE 50`. No other value is used.
- **TEST-640** **Tech costs** (ruling A11):
- **TEST-680** A step converges when its condition holds in both batches of one iteration (seed 5000, then seed 5120). Conditions: upkeep, N14 passes; tech costs, every era within `TECH_CALIB_TOLERANCE` of its target; policy cost, N11 inside its target band; Utopia, the median build time inside `UTOPIA_TURNS_BAND`; space, N10 inside its band. Each iteration runs the seed-5000 batch and, when the condition holds there, the seed-5120 batch; when a batch fails the condition, the next change is computed from that batch. If a step has not converged after `CALIB_MAX_ITERATIONS` iterations, or TEST-685's tuning-range clamp changes a value, stop with `NEEDS HUMAN: <knob> <value> clamped/unconverged; <gate> = <value>`. Only the tuning-range clamp counts as a clamp binding; the step limit does not stop calibration. Log each iteration (seed, overrides, gate values, decision) as a row in `docs/progress/log/WP-NNN.md`.
- **TEST-685** **New values.** A step turns its raw value into the new value in this order:
- **TEST-690** Calibration never changes production costs (rulings A1 to A4), unit strengths, content lists or "Do not move" constants. A failing build probe (N13) is reported against ruling A1 or A3 with the probe table.
- **TEST-695** Calibration ends when every step's condition holds, whether it converged or held from the start. If a gate that triggered the calibration still fails then, stop with `NEEDS HUMAN: <gate> = <value>; no calibration knob` and attach the report. Domination timing (N02, N03's domination row, N05, and their 2-major rows) is referred to units-combat.md's original-capital defence: ruling F1's UNIT-630 bonus for an original capital still held by its founder (TEST-530; victory-flow.md section 12); build probes (N13) to ruling A1 or A3 (TEST-690); every other gate to the planner.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-197-AC1 — Package outcome.** Run paired calibration seeds, adjust upkeep then tech costs in order, and retain comparisons and an exit decision in the log.
2. **WP-197-AC2 — `TEST-600`, `TEST-610`, `TEST-620`, `TEST-630`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Upkeep. Given a shortfall share of 3.2% at 100, and 0.6% and 0.9% in the seed-5000 and seed-5120 batches at 50 with no debt disbands, when TEST-630 runs, then N14 is WARN, which passes, in both, and it sets 50. Given 1.4% in either batch at 50, then it stops with `NEEDS HUMAN: solvency fails at UNIT_UPKEEP_SCALE 50`.
3. **WP-197-AC3 — `TEST-640`, `TEST-680`, `TEST-685`, `TEST-690`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Tech calibration. Given science-focused medians `E_0` 44, `E_1` 67, `E_2` 95, when TEST-640 runs, then `E_0` and `E_1` are within ±3 of 42 and 66 and `E_2` misses 89; the measured length is 28, the target 23, and the raw value 190 x 23 / 28 = 156.1 gives `round5` 155, inside the step limit 133 to 247 and the range 150 to 220, so `TECH_COST_MEDIEVAL` becomes 155 (-18.4%).
4. **WP-197-AC4 — `TEST-695`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-197-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-197-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run sim -- --gate calibration --games 120 --seed 5000 --focus preferred` and the same command with `--seed 5120`; follow TEST-610 for the complete invocation and paired evidence.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-197.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
