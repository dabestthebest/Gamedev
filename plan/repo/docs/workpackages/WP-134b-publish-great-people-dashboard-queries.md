# WP-134b: Publish Great People dashboard queries

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-121i](WP-121i-expose-great-people-dashboard.md), [WP-133b](WP-133b-publish-religion-dashboard-queries.md) |
| Owned rules | None independently; see parent package. |
| Human checkpoint | PT-3 |

## Acceptance criteria

1. **WP-134b-AC1:** Reuse authoritative point income and price calculations in the public dashboard query.
2. **WP-134b-AC2:** Return met rivals and mask unknown owner and city details in public recruitment history.
3. **WP-134b-AC3:** Repeated reads are deterministic and preserve the state.
