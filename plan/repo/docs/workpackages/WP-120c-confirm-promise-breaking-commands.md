# WP-120c: Confirm promise-breaking commands

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-120b](WP-120b-publish-diplomacy-screen-selectors.md) |
| Unblocks | [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Confirm UI-655 promise breaks before founding and submitting or accepting joint-war proposals. Direct war-declaration previews are deferred-to-WP-120; the installed Missionary warning is unchanged.

1. **WP-120c-AC1 — UI-655.** Found City and its keyboard shortcut show the promise and penalties before dispatch.
2. **WP-120c-AC2 — UI-655.** Cancelling dispatches nothing and restores focus; explicitly accepting dispatches the command.
3. **WP-120c-AC3 — UI-655, UI-670.** Accepting a joint-war proposal warns before dispatch, leaving the proposal available if cancelled.
