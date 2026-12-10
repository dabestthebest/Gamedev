# WP-107a: Settle peace and deliver deals

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-109a](WP-109a-share-deal-item-and-resource-rules.md) |
| Unblocks | [WP-108](WP-108-enforce-treaties-and-handle-joint-wars.md) |
| Human checkpoint | PT-3 |
| Owned rules | `DIP-410..DIP-460`, `DIP-680..DIP-700` |

## Scope and deliverables

Implement [peace terms and valuation](../design/diplomacy.md#27-peace), including suggestions, plus [delivery and end of continuing deals](../design/diplomacy.md#211-deals). Keep non-peace proposal kinds with their canonical treaty, trade, demand and promise packages. Consume the war lifecycle and expulsion implemented in WP-107.

Uses WP-109a's shared resource-copy, eligibility and income selectors.

City-state acceptance and direct-war cleanup are `deferred-to-WP-111` (CS-830).

## Acceptance checks

1. **WP-107a-AC1 — `DIP-410`, `DIP-430`.** Validate the minimum war length and settle peace in event order with a new war lock.
2. **WP-107a-AC2 — `DIP-420`.** Check limits on lump gold, gold per turn, and city cession.
3. **WP-107a-AC3 — `DIP-440`, `DIP-450`.** Check caps, advancing, and forced white peace.
4. **WP-107a-AC4 — `DIP-460`.** Check ordered suggestions that preserve offered items.
5. **WP-107a-AC5 — `DIP-680`.** Deliver recurring items by deal ID; track and reset missed deliveries.
6. **WP-107a-AC6 — `DIP-690`, `DIP-700`.** Test war-break refund, expulsion on lost passage, and expiry.

## Verification and handoff

Run `npm run test:acceptance -- -t WP-107a` and the full available milestone checks. Record outcomes in `docs/progress/log/WP-107a.md`.
