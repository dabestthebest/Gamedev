# WP-123e: Scout remembered siege targets

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | D |
| Type / size | ai / S |
| Depends on | [WP-123c](WP-123c-plan-land-operations.md) |
| Unblocks | [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md) |
| Human checkpoint | PT-3 |
| Owned rules | None (AI-490/510 follow-up) |

## Scope and deliverables

Owns `src/ai/**`, `tests/acceptance/wp-123e-scout-remembered-siege-targets.test.ts` and `docs/progress/log/WP-123e.md`. Give a free unit an observation assignment when a remembered siege target is out of sight. Keep siege inputs viewer-scoped and the operation's army at the rally until the normal launch gate passes.

## Acceptance checks

1. **WP-123e-AC1 — AI-040.** A remembered city outside rally sight cannot be forecast with hidden data.
2. **WP-123e-AC2 — AI-490.** Assign and move a free observer without advancing the gathered army.
3. **WP-123e-AC3 — AI-510.** Once the city is visible, the usual forecast can launch the gathered army.

## Verification

Run `npm run test:acceptance -- -t WP-123e` and the milestone checkpoint checks. Do not exceed 600 changed implementation lines.
