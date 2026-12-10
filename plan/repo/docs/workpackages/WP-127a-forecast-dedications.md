# WP-127a: Forecast dedications

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-102](WP-102-track-civilizations-world-eras-and-moments.md) |
| Unblocks | [WP-127](WP-127-publish-era-timeline-and-selectors.md), [WP-124a](WP-124a-choose-ai-dedications.md), [WP-121a](WP-121a-expose-dedication-picker.md) |
| Owned rules | None independently; see parent package. |
| Human checkpoint | PT-3 |

Deliver the forecast portion of ERA-730. WP-127 retains the full rule and its other selectors.

- **Owns in the game repo:** `src/rules/eras/forecast.ts`, `src/rules/eras/selectors.ts`, `tests/acceptance/wp-124a-choose-ai-dedications.test.ts`, `docs/progress/log/WP-127a.md`.

## Acceptance checks

1. **WP-127a-AC1.** Returns zero before the first transition.
2. **WP-127a-AC2.** Values previous tallies at the full moment scores.
3. **WP-127a-AC3.** Ignores current tallies.

## Verification

Run the focused acceptance tests and the combined WP-103 checks.
