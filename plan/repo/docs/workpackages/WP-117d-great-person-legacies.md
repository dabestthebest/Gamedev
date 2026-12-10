# WP-117d: Apply Great Person legacies

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-800`, `GP-810` |

Use the existing effect-provider contract for the [Great Person legacies](../design/great-people.md#210-legacy-effects). Activation remains deferred-to-WP-117.

1. **WP-117d-AC1 — GP-800.** Named city yield bonuses apply from recruitment and survive removal of the unit.
2. **WP-117d-AC2 — GP-810.** A unique building satisfies the base building condition, but pillaged buildings and districts do not.
3. **WP-117d-AC3 — GP-800.** Capital and unit bonuses respect scope, ownership and elimination.

Run the WP-117d acceptance file, the adjacent recruitment and aura suites, plan validation, and `npm run check:fast`.
