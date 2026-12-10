# WP-121b: Expose pantheon picker

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-114](WP-114-accumulate-faith-and-found-pantheons.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121j](WP-121j-expose-religion-dashboard.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Deliver the UI-530 pantheon picker with WP-114 blocker activation. WP-121 retains the religion dashboard and empire-wide estimates.

- **Owns in the game repo:** `src/client/main.tsx`, `src/client/ui/pantheonPicker.tsx`, `tests/e2e/pantheon.spec.ts`, `tests/support/pantheonSmokeSave.ts`, `docs/progress/log/WP-121b.md`.

## Acceptance checks

1. **WP-121b-AC1.** Show the affordable untaken choices with current faith, fixed cost and exact effects.
2. **WP-121b-AC2.** Allow returning to the turn without choosing; disable confirmation until a choice is selected.
3. **WP-121b-AC3.** Confirm the selected command and remove the picker entry after founding.

## Verification

Run the browser suite and visually inspect the picker.
