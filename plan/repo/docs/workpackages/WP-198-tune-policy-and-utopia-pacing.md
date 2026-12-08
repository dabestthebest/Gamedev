# WP-198: Tune policy and Utopia pacing

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | G |
| Type / size | tuning / M |
| Depends on | [WP-197](WP-197-tune-upkeep-and-technology-pacing.md) |
| Unblocks | [WP-199](WP-199-tune-space-projects-and-verify-convergence.md) |
| Human checkpoint | RC |
| Owned rules | `TEST-650..TEST-660` |

## Scope and deliverables

After tech convergence, calibrate policy cost and Utopia build time using both seed batches without changing protected values.

- **Owns in the game repo:** `data/rules/constants/**`, `data/rules/projects.json`, `tests/acceptance/wp-198-tune-policy-and-utopia-pacing.test.ts`, `docs/progress/log/WP-198.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Calibration procedure

Canonical input: [testing-balance.md](../design/testing-balance.md#210-calibration-procedure).

- **TEST-650** **Policy cost** (ruling A12): if N11's value m is outside N11's target band, the raw value is `POLICY_COST_MULT + clamp(round((POLICY_TARGET_TURN - m) / POLICY_TURNS_PER_STEP), -POLICY_MAX_STEPS, POLICY_MAX_STEPS)`; the new value follows TEST-685.
- **TEST-660** **Utopia:** if the median `proj.utopia` build time (from `ProjectStarted` to `ProjectCompleted`) is outside `UTOPIA_TURNS_BAND`, the raw value is `UTOPIA_COST x UTOPIA_TARGET_TURNS / measured`; the new value follows TEST-685.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-198-AC1 — Package outcome.** After tech convergence, calibrate policy cost and Utopia build time using both seed batches without changing protected values.
2. **WP-198-AC2 — `TEST-650`, `TEST-660`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Policy clamp. Given N11 = 146 and `POLICY_COST_MULT` 13, when TEST-650 runs, then steps = round(14 / 5) = 3, the raw value 16 is inside the step limit (9.1 to 16.9), the range 6 to 14 clamps it to 14, and the package stops with `NEEDS HUMAN: POLICY_COST_MULT 14 clamped; N11 = 146`.
3. **WP-198-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-198-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-198-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-198-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run sim -- --gate calibration --games 120 --seed 5000 --focus preferred` and the same command with `--seed 5120`; follow TEST-610 for the complete invocation and paired evidence.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-198.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
