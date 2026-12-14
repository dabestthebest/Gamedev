# WP-123f: Defend coasts and size fleets

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-123d](WP-123d-plan-tactics-and-camp-clearing.md) |
| Unblocks | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-620..AI-630` |

Implement the [naval defense and sizing rules](../design/ai.md#215-naval-play). Owns `src/ai/**`, the WP-123 naval acceptance suite, and `docs/progress/log/WP-123f.md`.

## Acceptance checks

1. **WP-123f-AC1 — AI-620.** Cover coastal threat recruitment and protection, ship targeting and retreat, blockade and escort positioning, and convoy safety.
2. **WP-123f-AC2 — AI-630.** Size the fleet separately from the land army using the map and overseas shares.
3. **WP-123f-AC3 — AI-630.** Keep a minimum fleet after a hostile ship was seen, even when it is no longer visible.

Run `npm run test:acceptance -- -t WP-123` and the milestone checkpoint checks.
