# WP-112a: Register loyalty effect kinds

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-111](WP-111-complete-city-state-diplomacy-and-conquest.md) |
| Unblocks | [WP-112](WP-112-calculate-sources-of-loyalty-pressure.md) |
| Human checkpoint | PT-3 |
| Owned rules | None; register the contracts for LOY-120, LOY-210, LOY-220, and LOY-250 |

Register the loyalty effect and condition schemas and implementations listed in the [index](index.json), plus the canonical `LOY` constants group and Great Person grant range. Consumers and policy availability land in WP-112.

## Acceptance and verification

1. **WP-112a-AC1.** Registered conditions evaluate city acquisition and garrison.
2. **WP-112a-AC2.** A unit not belonging to the city's owner does not qualify as a garrison.
3. **WP-112a-AC3.** Registered loyalty effects preserve signed pressure and flat amounts and expose occupation immunity.
4. **WP-112a-AC4.** Frozen loyalty constants preserve the distinction between whole pressure and loyalty in tenths.

Run focused acceptance, `npm run check:fast`, property tests, build, and plan validation.
