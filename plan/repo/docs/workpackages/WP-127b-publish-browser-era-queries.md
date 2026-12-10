# WP-127b: Publish browser era queries

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-127](WP-127-publish-era-timeline-and-selectors.md) |
| Unblocks | [WP-121h](WP-121h-expose-era-dashboard-and-timeline.md) |
| Owned rules | None independently; see parent package. |
| Human checkpoint | PT-3 |

## Acceptance criteria

1. **WP-127b-AC1:** Publish the deterministic era status and breakdown selectors.
2. **WP-127b-AC2:** Publish the viewer-scoped timeline and public moment availability without disclosing first-N exhaustion.
3. **WP-127b-AC3:** Repeated dashboard reads leave the state unchanged.
