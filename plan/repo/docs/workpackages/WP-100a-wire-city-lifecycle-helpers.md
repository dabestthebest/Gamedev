# WP-100a: Wire city lifecycle helpers

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-074a](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md) |
| Unblocks | [WP-100](WP-100-resolve-capture-razing-and-liberation.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Implement the ARCH-450 engine helpers using the existing events and district/wonder reactions. Capture policy and territory cleanup before razing remain WP-100 scope.

- **Owns:** `src/rules/engine/cities.ts`, `tests/acceptance/wp-100a-wire-city-lifecycle-helpers.test.ts`, `docs/architecture.md`, `docs/progress/log/WP-100a.md`.

## Acceptance checks

1. **WP-100a-AC1:** Transfer the city and all its territory, leaving other city fields to reactions.
2. **WP-100a-AC2:** Emit the existing transfer event, including original capital status.
3. **WP-100a-AC3:** Remove a city and dispatch the removal event to the district cleanup reaction.

Run focused acceptance, `check:fast` and plan validation.
