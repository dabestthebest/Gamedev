# WP-123c: Plan land operations

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-123b](WP-123b-simulate-sieges.md) |
| Unblocks | [WP-123d](WP-123d-plan-tactics-and-camp-clearing.md), [WP-123e](WP-123e-scout-remembered-siege-targets.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-490..AI-500`, `AI-520..AI-540` |

## Scope and deliverables

Use the assigned rules in the [AI design](../design/ai.md) and the [original scenarios](WP-123-plan-operations-tactics-and-naval-landings.md). Owns `src/ai/{operations,automation,plan,posture}.ts`, `tests/acceptance/wp-123c-plan-land-operations.test.ts`, `docs/progress/log/WP-123c.md`.

## Acceptance checks

1. **WP-123c-AC1** — Choose the target and rally.
2. **WP-123c-AC2** — Gather, forecast and launch.
3. **WP-123c-AC3** — March, abort, retarget and support allies. Exercise joint-war proposals after WP-124.

## Verification

Run `npm run test:acceptance -- -t WP-123c` and the milestone checkpoint checks. Do not exceed 600 changed implementation lines.
