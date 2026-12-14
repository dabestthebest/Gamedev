# WP-126a: Register balance and mapcheck constants

| Field | Value |
|---|---|
| Depends on | — |
| Unblocks | [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md), [WP-126b](WP-126b-check-map-fairness.md), [WP-126c](WP-126c-record-simulation-observations.md) |
| Owned rules | — |

Register the MAP-900 limits from map.md and the TEST-480 and TEST-490
defaults from testing-balance.md in the authored and frozen rulesets.
Register the existing ARCH-070 `mapcheck` script contract.

## Acceptance checks

1. **WP-126a-AC1.** The authored ruleset has the MAP-900 defaults (ARCH-760, TEST-750).
2. **WP-126a-AC2.** The authored ruleset has the TEST-480 and TEST-490 defaults.
3. **WP-126a-AC3.** The frozen ruleset exposes the same values and hash (ARCH-760).
