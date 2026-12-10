# WP-124d: Choose AI religions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-131](WP-131-found-and-enhance-a-religion.md), [WP-124e](WP-124e-register-religion-scoring-constants.md), [WP-115b](WP-115b-share-religion-pressure-forecast.md), [WP-121c](WP-121c-expose-religion-picker.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Land the AI-720 choice with blocker activation, after the browser picker.

For table 3.18, expected foreign followers means the mean number of foreign followers at the end of each of the next `BELIEF_HORIZON` pressure steps. Seed the chosen Holy City with REL-330, hold population and infrastructure constant, and run REL-560's simultaneous additions and largest-remainder follower rounding. Use own and visible cities, own routes with known endpoints, and no hidden foreign techs, policies or districts. Own queued Settlers with planned sites count toward the founder-city estimates but do not emit pressure from cities that do not exist yet. Until WP-132 enables religious spending, Holy Order has zero spending to value.

For worship beliefs with equal faith and a second yield, use the distinct second yield as the main yield; for Stupa, use faith. Jesuit Education has no named yield in the table. Count a planned Campus or Theater Square for its owner, but do not infer buildings from a district plan.

- **Owns in the game repo:** `src/ai/religions.ts`, `src/ai/view.ts`, `src/ai/plan.ts`, `src/rules/turn/system.ts` (founding blocker activation), `tests/acceptance/wp-124d-choose-ai-religions.test.ts`, `docs/progress/log/WP-124d.md`.

## Acceptance checks

1. **WP-124d-AC1.** Select a legal Holy City and belief pair.
2. **WP-124d-AC2.** Use stable choice ordering.
3. **WP-124d-AC3.** Resolve the blocker and end the turn unforced.

## Verification

Run the focused acceptance checks and check:fast.
