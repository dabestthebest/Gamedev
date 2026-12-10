# WP-077b: Expose read-only district selectors

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-074a](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md) |
| Unblocks | [WP-077](WP-077-expose-district-management-and-map-placement.md), [WP-077a](WP-077a-expose-city-map-placement-modes.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

Re-export the existing district and repair selectors through the public rules facade.

- **Owns in the game repo:** `src/rules/api.ts`, `tests/acceptance/wp-077b-expose-read-only-district-selectors.test.ts`, `docs/architecture.md`, `docs/adr/0012-expose-read-only-district-selectors.md`, `docs/progress/log/WP-077b.md`.
- See [architecture](../architecture.md) and [city UI and placement](../design/ui-ux.md). No rules or state behavior changes.

## Acceptance checks

1. **WP-077b-AC1.** Expose the five existing selectors to outside consumers.
2. **WP-077b-AC2.** Check repeated calls produce equal results.
3. **WP-077b-AC3.** Check no repairs for an intact city.
4. **WP-077b-AC4.** Verify public signatures without changing rules behavior.
5. **WP-077b-AC5.** Discover the contract test in acceptance.
6. **WP-077b-AC6.** Record the public handoff and verification.

## Verification

Run `npm run test:acceptance -- -t WP-077b` and `npm run check:fast`.
