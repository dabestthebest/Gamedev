# WP-030a: Resolve captured cities in the browser

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-113a](WP-113a-expose-loyalty-forecasts.md) |
| Unblocks | — |
| Human checkpoint | PT-3 |
| Owned rules | — |

Split the capture choice portion of UI-970 from WP-030. Use the existing capture command and loyalty preview. Keep the other hard-blocker dialogs with their respective owners.

## Acceptance checks

1. **WP-030a-AC1.** On a human turn with a capture choice pending, open the dialog, show the new population and offered choices, and focus Keep.
2. **WP-030a-AC2.** Escape minimizes the dialog without clearing the blocker. Reopen from the blocker card.
3. **WP-030a-AC3.** Choosing Keep resolves the hard blocker and re-enables End Turn.

The map confirmation regression also targets a zero-HP enemy city, cancels and reopens the capture preview, then confirms to reach the capture choice.

Run the browser suite and visually inspect the capture preview, capture choice, and envoy breakdown.
