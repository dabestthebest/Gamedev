# WP-119b: Publish browser trade route queries

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md) |
| Unblocks | [WP-119c](WP-119c-publish-trade-route-diagnostics.md), [WP-121g](WP-121g-expose-trade-route-actions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

1. **WP-119b-AC1 — UI-550.** The host exposes the human capacity from the public rules API.
2. **WP-119b-AC2 — UI-550.** Loaded state supplies visibility-aware options, excluding unknown destinations and rejecting other seats' Traders.
3. **WP-119b-AC3 — UI-550.** Repeated queries agree and neither dispatch a command nor mutate the match.
