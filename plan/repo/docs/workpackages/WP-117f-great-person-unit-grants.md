# WP-117f: Apply Great Person unit grants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-750` |

The units system consumes [unit grants](../design/great-people.md#29-activation). Great Person activation and policy grant wiring remain deferred-to-WP-117.

1. **WP-117f-AC1 — GP-750.** Grant the newest available type in the upgrade line and the requested promotion levels.
2. **WP-117f-AC2 — GP-750.** Grant named units using the grant radius and set a Trader's home city.
3. **WP-117f-AC3 — GP-750.** Pay the base-cost gold fallback when the grant has no city or the line has no available type.

Run the WP-117f acceptance file, plan validation, and `npm run check:fast`.
