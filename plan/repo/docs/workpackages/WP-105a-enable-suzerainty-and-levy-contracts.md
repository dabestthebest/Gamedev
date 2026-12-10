# WP-105a: Enable suzerainty and levy contracts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-128](WP-128-assign-envoys-and-apply-bonus-tiers.md) |
| Unblocks | [WP-105](WP-105-resolve-suzerainty-quests-and-levies.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Enable the existing effect and condition schemas and the levy branch of the unit transfer helper. WP-105 retains ownership of the live city-state rules.

## Acceptance checks

1. **WP-105a-AC1 — Transfer contract.** Transferring an existing unit for a levy changes ownership, preserves combat progress, clears orders, and emits `UnitCreated` with the original unit ID.
2. **WP-105a-AC2 — Effect contract.** Registered conditions match the war, era and terrain inputs and the count applier observes its cap.
3. **WP-105a-AC3 — Capture compatibility.** A capture still emits `UnitCaptured`, not the levy creation event.

Run `npm run test:acceptance -- -t WP-105a` and the available milestone checks.
