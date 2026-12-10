# WP-113a: Expose loyalty forecasts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-130](WP-130-tick-loyalty-and-enforce-occupation.md) |
| Unblocks | [WP-113](WP-113-revolt-and-rejoin-through-free-cities.md), [WP-030a](WP-030a-resolve-captured-cities-in-the-browser.md) |
| Human checkpoint | PT-3 |
| Owned rules | None independently; see WP-113. |

Expose the canonical loyalty selectors, constants and preview inputs. The turn blocker and prompt land with WP-113.

## Acceptance checks

1. **WP-113a-AC1 — LOY-800.** The public API reads a city's value and source breakdown.
2. **WP-113a-AC2 — LOY-810, LOY-830.** The founding forecast and lens omit unexplored source cities.
3. **WP-113a-AC3 — LOY-820.** The public capture forecast does not modify game state.

Run focused acceptance, milestone checks and plan validation.
