# WP-108b: Register alliance contracts

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-108a](WP-108a-apply-denouncements.md) |
| Unblocks | [WP-108c](WP-108c-progress-alliances-and-apply-effects.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

## Scope and deliverables

Register the public `allianceLevel` selector and the `combat.opponentCommonEnemy` condition. WP-108c owns live updates and effect consumers.

## Acceptance checks

1. **WP-108b-AC1 — DIP-555.** The public selector returns progress for an alliance and null at peace without an alliance.
2. **WP-108b-AC2 — DIP-560.** The registered condition matches only when both combatant and an ally are at war with a living major opponent.
3. **WP-108b-AC3 — DIP-560.** The registered condition is false outside combat and against a non-major opponent.

## Verification

Run focused acceptance, available milestone checks and the plan validator. Record checks and deferrals in the package log.
