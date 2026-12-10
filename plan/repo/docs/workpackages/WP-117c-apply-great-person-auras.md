# WP-117c: Apply Great Person auras

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-850`, `GP-860` |

Use the effect-provider contract for the [General and Admiral auras](../design/great-people.md#211-great-generals-and-great-admirals). Retirement remains with WP-117.

1. **WP-117c-AC1 — GP-850.** Verify that the eligible land and naval units receive movement and a named combat bonus from the corresponding aura, with range, unit-era and embarked coverage.
2. **WP-117c-AC2 — GP-860.** Verify that only the lowest eligible UnitId supplies an aura.
3. **WP-117c-AC3 — GP-850.** Verify that removing the source changes the next combat and movement calculations.

Run the WP-117c acceptance tests, the adjacent combat suites, plan validation, and `npm run check:fast`.
