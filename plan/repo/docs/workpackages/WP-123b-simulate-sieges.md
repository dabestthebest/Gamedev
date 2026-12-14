# WP-123b: Simulate sieges

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-123a](WP-123a-register-operation-planning-contracts.md) |
| Unblocks | [WP-123c](WP-123c-plan-land-operations.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-510` |

## Scope and deliverables

Use the assigned rules in the [AI design](../design/ai.md) and the [original scenarios](WP-123-plan-operations-tactics-and-naval-landings.md). Owns `src/ai/siege.ts`, `tests/acceptance/wp-123b-simulate-sieges.test.ts`, `docs/progress/log/WP-123b.md`.

## Acceptance checks

1. **WP-123b-AC1** — Reproduce the inland example in AI-510.
2. **WP-123b-AC2** — Simulate hostile attacks and retreat.
3. **WP-123b-AC3** — Return capture, losses and remaining walls without mutating inputs.

## Verification

Run `npm run test:acceptance -- -t WP-123b` and the milestone checkpoint checks. Do not exceed 600 changed implementation lines.
