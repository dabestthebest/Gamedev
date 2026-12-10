# WP-120b: Publish diplomacy screen selectors

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-120a](WP-120a-prompt-for-pending-proposals.md) |
| Unblocks | [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md), [WP-120c](WP-120c-confirm-promise-breaking-commands.md), [WP-120d](WP-120d-forecast-diplomacy-actions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Publish existing readers through the rules API. Their consumers are deferred-to-WP-120.

1. **WP-120b-AC1 — UI-620, UI-630.** Attitude and relationship report no relationship before contact and return the existing views after contact.
2. **WP-120b-AC2 — UI-640.** The client can read trade valuation and deterministic suggestions.
3. **WP-120b-AC3 — UI-650.** The client can read war score and suggested peace terms without modifying the game.
