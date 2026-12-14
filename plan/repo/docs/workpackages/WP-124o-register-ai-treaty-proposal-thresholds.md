# WP-124o: Register AI treaty proposal thresholds

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | — |
| Unblocks | [WP-124i](WP-124i-plan-ai-deals-and-promises.md), [WP-124j](WP-124j-plan-ai-treaties-and-peace.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register `DOF_PROPOSE` (30), `PACT_PROPOSE` (30) and `ALLIANCE_PROPOSE` (50) as integer attitude points in the existing diplomacy namespace. Use the [diplomacy constants table](../design/diplomacy.md); do not change the acceptance thresholds.

## Acceptance checks

1. **WP-124o-AC1.** Verify the authored ruleset loads the three proposal thresholds.
2. **WP-124o-AC2.** Verify the acceptance thresholds are unchanged.
3. **WP-124o-AC3.** Verify the frozen ruleset loads the proposal thresholds and agrees on hash.

## Verification

Run the focused acceptance test, `npm run data:check` and `npm run check:fast`.
