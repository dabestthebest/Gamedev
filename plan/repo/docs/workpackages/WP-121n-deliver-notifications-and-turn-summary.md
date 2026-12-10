# WP-121n: Deliver notifications and the turn summary

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | UI / S |
| Depends on | [WP-121m](WP-121m-classify-visible-notification-events.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

1. **WP-121n-AC1 — UI-690, UI-700.** Deliver WP-121m entries to the stack and log respecting class, settings, grouping, toast lifetime and jump targets.
2. **WP-121n-AC2 — UI-710.** Summarize those entries from the End Turn dispatch through TurnStarted. Omit events from earlier commands, close with Escape, and reopen from the log.
3. **WP-121n-AC3 — UI-690, UI-700.** A toast expires without deleting its entry from the notification log.

Additional event families, derived alerts, expired proposals, checks, and audio requests are deferred-to-WP-121.

Run `npm run e2e -- --grep WP-121n` and `npm run check:fast`.
