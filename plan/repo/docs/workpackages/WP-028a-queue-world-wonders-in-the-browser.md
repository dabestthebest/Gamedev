# WP-028a: Queue world wonders in the browser

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-028](WP-028-expose-cities-production-and-basic-research.md), [WP-118](WP-118-race-for-world-wonders.md) |
| Unblocks | — |
| Human checkpoint | PT-3 |
| Owned rules | — |

Expose the wonder `SetQueue` path in the existing city production controls (UI-470), including a warning before losing progress by moving a site (DIST-770). The full production chooser is deferred-to-WP-028, the full placement lens is deferred-to-WP-077, and notices are deferred-to-WP-121.

1. **WP-028a-AC1 — UI-470, DIST-770.** A player can queue an available wonder on a valid tile using the city production controls.
2. **WP-028a-AC2 — DIST-770.** Before moving a site, the controls state the amount of production that will be lost.
3. **WP-028a-AC3 — DIST-775.** Resuming the site is a production action without a loss warning.

Run the production browser test and inspect both states at desktop size.
