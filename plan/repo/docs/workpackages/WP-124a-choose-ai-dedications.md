# WP-124a: Choose AI dedications

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-103](WP-103-apply-ages-and-dedications.md), [WP-127a](WP-127a-forecast-dedications.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Owned rules | `AI-760` |
| Human checkpoint | PT-3 |

Implement AI-760 and land with ERA-530 blocker activation.

- **Owns in the game repo:** `src/ai/dedications.ts`, `src/ai/plan.ts`, `tests/acceptance/wp-124a-choose-ai-dedications.test.ts`, `docs/progress/log/WP-124a.md`.

## Acceptance checks

1. **WP-124a-AC1.** Normal and Dark use forecast with canonical tie order.
2. **WP-124a-AC2.** Heroic adds the best remaining forecast to its preferred pick.
3. **WP-124a-AC3.** The deterministic batch chooses and ends the turn.

## Verification

Run the focused acceptance tests and the combined WP-103 checks.
