# WP-121a: Expose dedication picker

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-103](WP-103-apply-ages-and-dedications.md), [WP-127a](WP-127a-forecast-dedications.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121h](WP-121h-expose-era-dashboard-and-timeline.md) |
| Owned rules | None independently; see parent package. |
| Human checkpoint | PT-3 |

Deliver the UI-570 picker, landing with ERA-530 blocker activation. WP-121 retains the full rule, including transition presentation.

- **Owns in the game repo:** `src/client/main.tsx`, `src/client/ui/dedicationPicker.tsx`, `data/i18n/en/era-moments.json`, `tests/e2e/smoke.spec.ts`, `tests/support/dedicationSmokeSave.ts`, `docs/progress/log/WP-121a.md`.

## Acceptance checks

1. **WP-121a-AC1.** The picker opens on a pending human turn, including after load.
2. **WP-121a-AC2.** The four choices show scoring, Golden effects, and previous tally.
3. **WP-121a-AC3.** Confirm requires the exact count and clears the blocker.

## Verification

Run the full browser suite and inspect the picker visually.
