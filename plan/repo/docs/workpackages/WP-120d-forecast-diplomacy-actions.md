# WP-120d: Forecast diplomacy actions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-120b](WP-120b-publish-diplomacy-screen-selectors.md) |
| Unblocks | [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md), [WP-120e](WP-120e-edit-diplomatic-offers.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Publish the UI-640 inventory and UI-650 declaration forecast contracts. The deal editor is deferred-to-WP-120e and the declaration dialog is deferred-to-WP-120.

1. **WP-120d-AC1 — UI-640.** Return inventories and limits with refusal keys; do not expose unmet rivals or unexplored cities.
2. **WP-120d-AC2 — UI-650.** Return deterministic, read-only declaration consequences.
3. **WP-120d-AC3 — UI-650.** A blocked declaration returns the real command's refusal without a partial write.
