# WP-132a: Register Missionary rules

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-115](WP-115-calculate-followers-and-passive-pressure.md) |
| Unblocks | [WP-132](WP-132-execute-missionary-and-inquisition-actions.md) |
| Human checkpoint | PT-3 |
| Owned rules | None independently; see WP-132. |

Register the unit-cap effect and religious action constants before wiring their rule consumers.

1. **WP-132a-AC1 — REL-610.** The parsed ruleset exposes the Faith amounts and discount floor.
2. **WP-132a-AC2 — REL-620, REL-630.** The generated cap effect uses whole units and the ruleset exposes the charge limit.
3. **WP-132a-AC3 — REL-660, REL-670, REL-710.** The parsed ruleset exposes the canonical pressure, strength and turn values.
