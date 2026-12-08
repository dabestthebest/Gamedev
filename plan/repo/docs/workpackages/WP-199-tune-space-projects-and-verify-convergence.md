# WP-199: Tune space projects and verify convergence

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | G |
| Type / size | tuning / M |
| Depends on | [WP-198](WP-198-tune-policy-and-utopia-pacing.md) |
| Unblocks | — |
| Human checkpoint | RC |
| Owned rules | `TEST-670` |

## Scope and deliverables

After N09 passes, calibrate component production using both seed batches and rerun the full pacing gate for every major count.

- **Owns in the game repo:** `data/rules/constants/**`, `tests/acceptance/wp-199-tune-space-projects-and-verify-convergence.test.ts`, `docs/progress/log/WP-199.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Calibration procedure

Canonical input: [testing-balance.md](../design/testing-balance.md#210-calibration-procedure).

- **TEST-670** **Space components** (ruling A13): runs only when N09 passes. If N10's value w is outside N10's band:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-199-AC1 — Package outcome.** After N09 passes, calibrate component production using both seed batches and rerun the full pacing gate for every major count.
2. **WP-199-AC2 — `TEST-670`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Space calibration. Given N09 = 158, N10 = 188, d = 30 and cost 500, when TEST-670 runs, then the raw value 500 x 17 / 30 = 283.3 gives `round25` 275, below the step limit's 350, so the new cost is 350; the range 350 to 700 does not change it, and calibration continues. Given N09 = 173 instead, then 175 - 173 = 2 <= 3 and it stops with `NEEDS HUMAN: SPACE_COMPONENT_COST; N09 = 173, N10 = 188`.
3. **WP-199-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-199-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-199-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-199-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run sim -- --gate calibration --games 120 --seed 5000 --focus preferred` and the same command with `--seed 5120`; follow TEST-610 for the complete invocation and paired evidence.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-199.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
