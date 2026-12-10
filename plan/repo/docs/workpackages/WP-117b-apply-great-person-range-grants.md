# WP-117b: Apply Great Person range grants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-059](WP-059-promote-upgrade-and-resupply-units.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-780` |

Apply `EffectGranted` promotions and healing in units, using the tile target in the [architecture](../architecture.md) event table and the [activation rules](../design/great-people.md#29-activation). The activation command that emits them remains with WP-117.

## Acceptance checks

1. **WP-117b-AC1 — GP-780, UNIT-860, UNIT-865.** Apply Timur's promotion and heal grants to friendly land military units, including an embarked unit. Check domain, range and ownership exclusions, exact XP and HP, order and movement preservation, and emitted events in UnitId order.
2. **WP-117b-AC2 — Determinism.** Re-run the range fixture and compare events and state hash.
3. **WP-117b-AC3 — Caps.** A healthy veteran at maximum XP gets neither a write nor an event for promotion or healing.

Run the WP-117b and WP-059 acceptance files, plan validation, and `npm run check:fast`.
