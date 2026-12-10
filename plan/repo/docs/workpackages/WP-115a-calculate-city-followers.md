# WP-115a: Calculate city followers and majority

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-114](WP-114-accumulate-faith-and-found-pantheons.md) |
| Unblocks | [WP-131](WP-131-found-and-enhance-a-religion.md), [WP-115b](WP-115b-share-religion-pressure-forecast.md) |
| Human checkpoint | PT-3 |
| Owned rules | `REL-510`, `REL-515`, `REL-530..REL-550` |

Implement initial city religion records and same-transaction follower and majority recomputation. Passive and trade pressure, the population reaction, and the city-record invariant remain with WP-115.

- **Owns in the game repo:** `src/rules/religion/followers.ts`, `src/rules/religion/system.ts`, `data/rules/constants/rel.json`, `tests/acceptance/wp-115a-calculate-city-followers.test.ts`, `docs/progress/log/WP-115a.md`.
- **Reads:** [religion.md §2.6](../design/religion.md#26-followers-and-pressure) and [architecture.md](../architecture.md).

1. **WP-115a-AC1 — REL-510, REL-515.** Found a city and assert its initial record and absence of a conversion event.
2. **WP-115a-AC2 — REL-530, REL-540, REL-550.** Exercise zero pressure, remainder ties, strict majority, and conversion only when the majority changes.
3. **WP-115a-AC3 — REL-550.** Repeat the recomputation without changing pressure and verify no duplicate event.

Run `npm run test:acceptance -- -t WP-115a` and `npm run check:fast`.
