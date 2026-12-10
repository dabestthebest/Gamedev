# WP-121c: Expose religion picker

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-131](WP-131-found-and-enhance-a-religion.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-124d](WP-124d-choose-ai-religions.md), [WP-121j](WP-121j-expose-religion-dashboard.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Land the UI-530 founding and enhancement picker with blocker activation.

- **Owns in the game repo:** `src/client/main.tsx`, `src/client/ui/religionPicker.tsx`, `tests/e2e/smoke.spec.ts`, `tests/support/religionSmokeSave.ts`, `docs/progress/log/WP-121c.md`.

## Acceptance checks

1. **WP-121c-AC1.** Show valid religion, Holy City and belief options.
2. **WP-121c-AC2.** Allow postponement and disable confirmation until selections are complete.
3. **WP-121c-AC3.** Found and enhance through the browser using legal commands.

## Verification

Run the full browser suite and visually inspect the picker.
