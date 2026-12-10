# WP-070d: Complete AI unit and policy management

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | D |
| Type / size | ai / M |
| Depends on | [WP-070](WP-070-automate-builder-trader-and-unit-upgrades.md) |
| Unblocks | [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Human checkpoint | PT-2 |
| Owned rules | `AI-390`, `AI-395`, `AI-660..AI-680`, `AI-750` |

## Scope and deliverables

Use read-only selectors for AI-only Builder charges, promotions, upgrades, disbanding, and policy adoption.

- **Owns in the game repo:** `src/ai/plan.ts`, `src/ai/view.ts`, `src/ai/unitManagement.ts`, `src/ai/unitJobs.ts`, `src/ai/civicEconomy.ts`, `src/rules/units/selectors.ts`, `src/rules/units/upgrades.ts`, `tests/acceptance/wp-070d-complete-ai-unit-and-policy-management.test.ts`, `docs/progress/log/WP-070d.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [status](../progress/STATUS.md), [architecture](../architecture.md), and [AI design](../design/ai.md).
- Foreign attitude and tactical commitments use WP-106 and WP-123 when available; don't import implementations or read hidden state.

## Acceptance checks

1. **WP-070d-AC1 — AI-390, AI-395.** Use eligible AI-only chop, harvest and Legion charges without touching protected sites.
2. **WP-070d-AC2 — AI-660, AI-670, AI-680.** Check promotion order, sequential reserve budgeting and slot/deficit disbands.
3. **WP-070d-AC3 — AI-750.** Adopt a free policy before paid ones; keep deterministic tree and slot priority.
4. **WP-070d-AC4.** Repeat a seeded fixture with identical decisions.
5. **WP-070d-AC5.** A refused command leaves the state unchanged.
6. **WP-070d-AC6.** Acceptance discovers and runs the new AI-only criteria.

## Verification and handoff

Run `npm run test:acceptance -- -t WP-070d` and `npm run check:fast`. Record checks and deferrals in the package log. Budget: 600 non-generated implementation lines.
