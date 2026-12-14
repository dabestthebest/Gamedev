# WP-126b: Check map fairness

| Field | Value |
|---|---|
| Depends on | [WP-126a](WP-126a-register-balance-constants.md) |
| Unblocks | [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md), [WP-126d](WP-126d-tune-map-generation.md) |
| Owned rules | `TEST-750` |

Implement the MAP-900 batch CLI and reproducible failure output.

1. **WP-126b-AC1.** Cover the 16 MAP-900 configurations.
2. **WP-126b-AC2.** Summarize placement, terrain, slot and wonder checks with the MAP-900 thresholds and reproducible seeds.
3. **WP-126b-AC3.** Reject an invalid seed count without printing a configuration.
