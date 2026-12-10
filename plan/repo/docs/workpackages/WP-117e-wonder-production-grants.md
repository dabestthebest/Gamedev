# WP-117e: Apply Great Person wonder production grants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md), [WP-118](WP-118-race-for-world-wonders.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-760` |

Apply [wonder production](../design/great-people.md#29-activation) using the existing site-progress and completion exports. Activation remains deferred-to-WP-117. Regular wonder queuing and production remain deferred-to-WP-118.

1. **WP-117e-AC1 — GP-760.** Apply the era percentage to the queue-head wonder, or the highest-progress site with wonder order resolving ties.
2. **WP-117e-AC2 — GP-760.** Preserve progress at a blocked site. On immediate completion, apply overflow, queue removal, and the rival refund deterministically.
3. **WP-117e-AC3 — GP-760.** The same grant sequence on the same input yields the same state hash.

Run the WP-117e acceptance file, plan validation, and `npm run check:fast`.
