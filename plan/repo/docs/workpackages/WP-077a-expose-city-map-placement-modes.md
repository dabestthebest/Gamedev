# WP-077a: Expose city map placement modes

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-077](WP-077-expose-district-management-and-map-placement.md), [WP-070c](WP-070c-register-automation-scoring-constants.md), [WP-077b](WP-077b-expose-read-only-district-selectors.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UI-480..UI-490` |

Expose pins, tile purchase and district placement; defer live wonder placement to WP-118.

- **Owns in the game repo:** `src/client/main.tsx`, `src/client/render/board.tsx`, `src/client/ui/actionButton.tsx`, `src/client/ui/cityMap.ts`, `src/client/ui/cityMapControls.tsx`, `src/client/ui/mapLenses.css`, `src/host/controller.ts`, `src/host/workerAIHost.ts`, `src/host/ai.worker.ts`, `src/host/workerProtocol.ts`, `tests/e2e/smoke.spec.ts`, `tests/support/layoutSmokeSave.ts`, `tests/unit/client/ui/cityMap.test.ts`, `tests/acceptance/wp-077a-expose-city-map-placement-modes.test.ts`, `docs/progress/log/WP-077a.md`.
- See [architecture](../architecture.md) and [city UI and placement](../design/ui-ux.md). WP-077 owns UI-440; this package implements its pin and layout portion. Live wonder placement is deferred-to-WP-118.

## Acceptance checks

1. **WP-077a-AC1.** Add and remove pins; accept and dismiss worker suggestions and show pending state.
2. **WP-077a-AC2.** Show purchasable tiles and their prices, affordability and claim-only ring.
3. **WP-077a-AC3.** Mark district legality, exact refusals, adjacency, removals and the best tile.
4. **WP-077a-AC4.** Confirm permanence; purchase before queueing and preserve the purchase on queue refusal.
5. **WP-077a-AC5.** Verify deterministic previews on the same fixture.
6. **WP-077a-AC6.** Run focused and full browsers and attach screenshots.

## Verification

Run `npm run test:acceptance -- -t WP-077a` and `npm run check:fast`, plus the focused and full browser suites.
