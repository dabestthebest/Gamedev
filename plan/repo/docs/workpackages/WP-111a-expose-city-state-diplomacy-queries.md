# WP-111a: Expose city-state diplomacy queries

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-111](WP-111-complete-city-state-diplomacy-and-conquest.md) |
| Unblocks | [WP-111b](WP-111b-publish-city-state-bonus-projections.md), [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121f](WP-121f-expose-city-state-actions.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124k](WP-124k-plan-city-state-and-free-city-decisions.md) |
| Owned rules | None independently; see WP-111. |
| Human checkpoint | PT-3 |

Export the CS-800, CS-830 and CS-900 queries through the public rules API for the dashboard and AI consumers.

## Acceptance checks

1. **WP-111a-AC1 — CS-800.** The public query returns the union of direct wars and wars inherited from the suzerain, in CivId order.
2. **WP-111a-AC2 — CS-830.** The public query reads the quiet-turn counter without changing game state.
3. **WP-111a-AC3 — CS-900.** The public query returns saved conquest envoys rather than current envoy counts.

## Verification

Run focused acceptance, full milestone checks, and the plan validator.
