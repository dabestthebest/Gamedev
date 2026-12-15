# WP-126d: Tune deterministic map generation

| Field | Value |
|---|---|
| Depends on | [WP-126b](WP-126b-check-map-fairness.md) |
| Unblocks | [WP-126e](WP-126e-report-map-start-bias.md) |
| Owned rules | — |

Tune the existing generation rules and Continents split data without
changing the MAP-900 thresholds. Regenerate changed fixtures without
replacing existing test inputs or assertions.

1. **WP-126d-AC1.** Small Continents supports three majors at full separation within the attempt budget (MAP-880, MAP-890, MAP-900).
2. **WP-126d-AC2.** Keep post-normalization hills within MAP-900's target band on the three-major fixture (MAP-840, MAP-900).
3. **WP-126d-AC3.** Improve the fairness of two-major wonder layouts without relaxing spacing (MAP-670, MAP-680, MAP-690).

Run the 100-seed check for all sixteen configurations in isolation, including
the Large p99 timing gate, and run the full game and browser suites.
