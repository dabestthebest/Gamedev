# WP-126c: Record simulation observations

| Field | Value |
|---|---|
| Depends on | [WP-125](WP-125-run-seeded-headless-spectator-games.md), [WP-126a](WP-126a-register-balance-constants.md) |
| Unblocks | [WP-126](WP-126-report-simulation-metrics-and-map-fairness.md) |
| Owned rules | `TEST-470..TEST-480` |

Record metrics and probes from commands, events and round samples without changing the simulation.

1. **WP-126c-AC1.** Record deterministic game observations from the spectator driver.
2. **WP-126c-AC2.** Separate successful siege durations and losses from failed operations (TEST-470 scenario 16).
3. **WP-126c-AC3.** Read build probes at the prescribed round sample points (TEST-480).
4. **WP-126c-AC4.** Exclude a reassigned unit's death from the operation's losses.
