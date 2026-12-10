# WP-128a: Register envoy effect contracts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-104](WP-104-create-and-meet-neutral-city-states.md) |
| Unblocks | [WP-128](WP-128-assign-envoys-and-apply-bonus-tiers.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register flat and percentage influence, per-city-state yield, the city production condition, and the positive whole-count envoy grant alternative under ARCH-170. Runtime consumers and CS rule ownership remain with WP-128.

## Acceptance checks

1. **WP-128a-AC1 — Envoy grants.** The generated schema validates positive whole envoy counts and rejects fractional and zero counts.
2. **WP-128a-AC2 — Influence percentage.** The registered applier floors fractional tenths.
3. **WP-128a-AC3 — Per-city-state yield.** The registered applier preserves the amount in tenths and multiplies by the eligible city-state count.
4. **WP-128a-AC4 — Flat influence and queue class.** Convert whole points to tenths and match only the listed production classes.

Run `npm run test:acceptance -- -t WP-128a` and the available milestone checks.
