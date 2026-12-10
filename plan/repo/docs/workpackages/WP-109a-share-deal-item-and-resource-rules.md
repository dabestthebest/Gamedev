# WP-109a: Share deal item and resource rules

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-057](WP-057-connect-roads-and-read-resource-stocks.md), [WP-107](WP-107-declare-wars-and-settle-peace.md) |
| Unblocks | [WP-107a](WP-107a-settle-peace-and-deliver-deals.md) |
| Human checkpoint | PT-3 |
| Owned rules | `TILE-450`, `DIP-640`, `DIP-720` |

## Scope and deliverables

Share the own-source and passage checks, available resource copies, net income, and resource valuation used by peace and later trade. The handlers retain kind-specific term checks; this package does not activate deals or proposals.

## Acceptance checks

1. **WP-109a-AC1 — `TILE-450`.** Only a delivering source is deducted from the giver and credited to its receiver.
2. **WP-109a-AC2 — `DIP-640`.** A received copy cannot be offered; passage requires Writing for both sides.
3. **WP-109a-AC3 — `DIP-720`.** Net income excludes deal payments and its scale is clamped to the canonical range.

## Verification

Run focused WP-109a and WP-057 acceptance plus the full milestone checks.
