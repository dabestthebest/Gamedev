# WP-121d: Expose Missionary and Inquisition actions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | F |
| Type / size | ui / S |
| Depends on | [WP-133](WP-133-buy-with-faith-and-apply-belief-effects.md) |
| Unblocks | [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-121j](WP-121j-expose-religion-dashboard.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Deliver the Missionary action from WP-027 (UI-250..UI-350), Faith purchase entry points from WP-028 (UI-450..UI-470), the Missionary promise warning from WP-120 (UI-655), and the city Religion tab's Inquisition control from WP-121. The original packages retain the remaining parts of these rules.

- **Owns in the game repo:** `src/client/main.tsx`, `src/client/ui/{cityPanel,missionaryActions}.tsx`, `tests/e2e/smoke.spec.ts`, `tests/support/missionarySmokeSave.ts`, `docs/progress/log/WP-121d.md`.

## Acceptance checks

1. **WP-121d-AC1.** Select a Missionary, see its charges and strength, choose a visible legal target, and spread.
2. **WP-121d-AC2.** Cancel a spread that would break a promise without spending a charge; confirm it explicitly to spread.
3. **WP-121d-AC3.** Buy a Missionary with Faith and launch an Inquisition from the city Religion tab, showing price, cooldown, and immunity.

## Verification

Run the full browser suite and visually inspect the action, promise warning, Faith purchase, Inquisition, and envoy breakdown.
