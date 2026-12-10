# WP-121f: Expose city-state actions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-111a](WP-111a-expose-city-state-diplomacy-queries.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121l](WP-121l-expose-city-state-bonus-projections.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Expose the UI-560 city-state commands. Detailed tier and unique-bonus projections are deferred-to-WP-121l. Notification delivery is deferred-to-WP-121.

1. **WP-121f-AC1 — UI-560.** Open a dashboard showing the unspent pool, influence and met city-states only.
2. **WP-121f-AC2 — UI-560.** Spend a single envoy or a validated batch from the dashboard and show the new pool and suzerainty.
3. **WP-121f-AC3 — UI-560, CS-700.** Show levy cost, enforce the suzerain gate and display the active lease after the command succeeds.
