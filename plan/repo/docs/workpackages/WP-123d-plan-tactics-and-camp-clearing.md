# WP-123d: Plan tactics and camp clearing

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-123c](WP-123c-plan-land-operations.md) |
| Unblocks | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-123f](WP-123f-defend-coasts-and-size-fleets.md) |
| Human checkpoint | PT-3 |
| Owned rules | `AI-550..AI-615` |

## Scope and deliverables

Use the assigned rules in the [AI design](../design/ai.md) and the [original scenarios](WP-123-plan-operations-tactics-and-naval-landings.md). Owns `src/ai/**`, `tests/acceptance/wp-123d-plan-tactics-and-camp-clearing.test.ts`, `docs/progress/log/WP-123d.md`.

## Acceptance checks

1. **WP-123d-AC1** — Order tactical actions and score strikes and attacks.
2. **WP-123d-AC2** — Handle positioning, retreat, garrisons and pillaging.
3. **WP-123d-AC3** — Plan clearing visible or remembered camps.

## Verification

Run `npm run test:acceptance -- -t WP-123d` and the milestone checkpoint checks. Do not exceed 600 changed implementation lines.
