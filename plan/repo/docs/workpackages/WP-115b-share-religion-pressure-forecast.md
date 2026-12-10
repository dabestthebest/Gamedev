# WP-115b: Share religion pressure forecast

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-115a](WP-115a-calculate-city-followers.md), [WP-131](WP-131-found-and-enhance-a-religion.md) |
| Unblocks | [WP-115](WP-115-calculate-followers-and-passive-pressure.md), [WP-124d](WP-124d-choose-ai-religions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Extract REL-560 to REL-590's pure pressure math over a caller-provided snapshot, and reuse the REL-530 and REL-540 follower and majority math. WP-115 retains live state writes, event handling and the breakdown selector.

- **Owns in the game repo:** `src/rules/religion/selectors.ts`, `src/rules/religion/followers.ts` (shared majority calculation), `data/rules/constants/rel.json` (pressure step constants), `tests/acceptance/wp-115b-share-religion-pressure-forecast.test.ts`, `docs/progress/log/WP-115b.md`.

## Acceptance checks

1. **WP-115b-AC1.** Verify sequential forecast totals with simultaneous city pressure and a route outside passive range, without mutating the input.
2. **WP-115b-AC2.** Verify that a city converted during a step does not emit pressure until the following step.
3. **WP-115b-AC3.** Verify repeated forecasts from the same input agree.

## Verification

Run focused acceptance and `npm run check:fast`.
