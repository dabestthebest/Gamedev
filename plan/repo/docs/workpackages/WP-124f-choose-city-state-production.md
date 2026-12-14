# WP-124f: Choose city-state production

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-104](WP-104-create-and-meet-neutral-city-states.md) |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124k](WP-124k-plan-city-state-and-free-city-decisions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Land the AI-860 production choice with the CS-110 soft blocker. Tactical unit decisions remain with WP-124.

- **Owns in the game repo:** `src/ai/cityStates.ts`, `src/ai/plan.ts`, `src/rules/cities/production.ts`, `src/rules/cities/selectors.ts`, `src/rules/movement/selectors.ts`, `src/rules/turn/system.ts`, `tests/acceptance/wp-124f-choose-city-state-production.test.ts`, `docs/progress/log/WP-124f.md`.

Use legal queues in AI-860 priority order. Rank units by the higher of their base melee and ranged strengths, preserving legal roster order on ties. If the city is at the unit cap and no wall, district or building is available, queue its best legal unit as a reinforcement. CS-130 still blocks completion while the city-state is at cap; the queue allows the seat to end its turn unforced.

1. **WP-124f-AC1.** An empty city-state queue blocks End Turn until the AI queues a legal item.
2. **WP-124f-AC2.** Wartime training below the cap takes priority over a legal wall; at cap, the next wall takes priority.
3. **WP-124f-AC3.** Replay deterministic AI batches through a complete round with a major AI and city-state seats, including city-states at cap, without a forced AI End Turn.

Run `npm run test:acceptance -- wp-124f`, `npm run check:fast` and `npm run build`.
