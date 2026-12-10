# WP-110a: Register promise and demand contracts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-109](WP-109-exchange-price-and-cancel-deals.md) |
| Unblocks | [WP-110](WP-110-apply-demands-and-diplomacy-gates.md) |
| Owned rules | None independently; see WP-110. |
| Human checkpoint | PT-3 |

Register the canonical promise, demand and AI diplomacy constants and export the pure DIP-835 preview. WP-110 retains the rules and live command wiring.

## Acceptance checks

1. **WP-110a-AC1 — DIP-835.** The public preview reports matching active promises in CivId order and does not mutate state.
2. **WP-110a-AC2 — DIP-810, DIP-850, DIP-970.** The loaded ruleset exposes the canonical values in their defined units.
3. **WP-110a-AC3 — DIP-835.** Rejecting a joint-war proposal and declaring war on the holder of a broken promise both produce an empty preview.

## Verification

Run focused acceptance, full milestone checks, and the plan validator.
