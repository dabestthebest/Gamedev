# WP-121m: Classify visible notification events

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | contract / S |
| Depends on | [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121n](WP-121n-deliver-notifications-and-turn-summary.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Publish the browser's shared notification entry and event projection for trade, own city growth, and declarations against the human. Other event kinds, checks, settings, audio delivery, notification surfaces and the turn summary are deferred-to-WP-121.

1. **WP-121m-AC1 — UI-550, UI-690.** Own route starts, changes and cancellations are log-only by default. Involuntary losses give the documented route and reason. Ignore eliminations.
2. **WP-121m-AC2 — UI-690, UI-700.** Ignore unseen events and unowned notices. Honour off, except declarations against the human retain their toast floor; mask unmet civilizations.
3. **WP-121m-AC3 — UI-690.** Deliver entries in event order without changing state.

Run `npm run test:unit -- notificationEvents` and `npm run check:fast`.
