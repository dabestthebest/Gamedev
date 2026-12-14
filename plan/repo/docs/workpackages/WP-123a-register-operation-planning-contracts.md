# WP-123a: Register operation planning contracts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | contract / S |
| Depends on | [WP-060](WP-060-resolve-walls-bombardment-and-siege.md), [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Unblocks | [WP-123b](WP-123b-simulate-sieges.md) |
| Human checkpoint | PT-3 |
| Owned rules | None (prerequisite) |

## Scope and deliverables

Use the assigned rules in the [AI design](../design/ai.md) and the [original scenarios](WP-123-plan-operations-tactics-and-naval-landings.md). Owns `data/rules/manifest.json`, `data/rules/constants/aioperations.json`, `src/data/_generated/constants.ts`, `src/rules/api.ts`, `src/rules/combat/land.ts`, `src/rules/combat/strike.ts`, `src/rules/movement/referenceRoute.ts`, `tests/fixtures/ruleset/**`, `tests/fixtures/states/art-calibration.json`, `docs/architecture.md`, `docs/workpackages/**`, `tests/acceptance/wp-123a-register-operation-planning-contracts.test.ts`, `docs/progress/log/WP-123a.md`.

## Acceptance checks

1. **WP-123a-AC1** — Register canonical AI tuning.
2. **WP-123a-AC2** — Project siege strength without reading fogged foreign cities.
3. **WP-123a-AC3** — Return deterministic multi-turn reference routes without leaking hidden occupants.

## Verification

Run `npm run test:acceptance -- -t WP-123a` and the milestone checkpoint checks. Do not exceed 600 changed implementation lines.
