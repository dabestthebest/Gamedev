# WP-107b: Settle illegal unit positions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-033](WP-033-find-paths-and-apply-movement-control.md), [WP-100](WP-100-resolve-capture-razing-and-liberation.md) |
| Unblocks | [WP-107](WP-107-declare-wars-and-settle-peace.md) |
| Human checkpoint | PT-3 |
| Owned rules | `UNIT-200` |

## Scope and deliverables

Wire [expulsion](../design/units-combat.md#24-movement) into movement's existing settle hook. Keep diplomacy triggers with their canonical packages. The WP-100 fixture establishes war before the city claims the attacker's tile; no assertions change.

## Acceptance checks

1. **WP-107b-AC1 — `UNIT-200`.** Expel a unit on a border claim to the nearest legal tile, breaking ties by tile index.
2. **WP-107b-AC2 — `UNIT-200`, `UNIT-030`.** Update embarked status and the movement cap when expulsion changes domain.
3. **WP-107b-AC3 — `UNIT-200`, `TRADE-350`.** Settling relocation leaves Traders in place.

## Verification and handoff

Run focused acceptance for WP-107b, WP-033, WP-073 and WP-100 and the full milestone checks.
