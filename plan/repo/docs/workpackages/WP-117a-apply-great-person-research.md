# WP-117a: Apply Great Person research grants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-730`, `GP-770` |

Apply Great Person research through the tech system's `EffectGranted` reaction. The activation command and its other grants remain with WP-117. See [Activation](../design/great-people.md#29-activation), [Eurekas](../design/technology.md#25-eurekas), and the `EffectGranted` payload in [architecture](../architecture.md).

## Acceptance checks

1. **WP-117a-AC1 — GP-730.** Grant science from a Campus with two adjacent Mountains; use the cheapest unknown tech in the current era or later, not an earlier tech.
2. **WP-117a-AC2 — GP-770.** Resolve a named eureka followed by a random eureka in the listed era; the random pool reflects the first grant. An empty pool or already-boosted named tech uses the fallback without consuming RNG.
3. **WP-117a-AC3 — Determinism.** Re-run the eureka fixture and compare events and state hash.

Run the WP-117a and WP-061 acceptance files, plan validation, and `npm run check:fast`.
