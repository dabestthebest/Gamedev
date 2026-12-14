# WP-124m: Register AI difficulty fields

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-122a](WP-122a-register-ai-focus-and-posture-data.md) |
| Unblocks | [WP-124j](WP-124j-plan-ai-treaties-and-peace.md), [WP-124k](WP-124k-plan-city-state-and-free-city-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register `victoryDenialMax` and `aiEnvoyKeep` in the existing AI difficulty row. Both are required, with no defaults. Use the four rows in [VIC-200, table 3.4](../design/victory-flow.md).

## Acceptance checks

1. **WP-124m-AC1.** Load the exact two values for each difficulty.
2. **WP-124m-AC2.** Reject omissions, out-of-range values and nonintegers.
3. **WP-124m-AC3.** Verify the authored and frozen profiles and hashes agree.

## Verification

Run the focused acceptance tests, `npm run data:check` and `npm run check:fast`.
