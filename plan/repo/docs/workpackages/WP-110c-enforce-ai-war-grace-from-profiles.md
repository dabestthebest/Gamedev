# WP-110c: Enforce AI war grace from profiles

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / S |
| Depends on | [WP-110](WP-110-apply-demands-and-diplomacy-gates.md), [WP-122a](WP-122a-register-ai-focus-and-posture-data.md) |
| Unblocks | [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Wire the existing DIP-940 command gate to `Ruleset.aiProfiles.difficulties[setup.difficulty].warGraceTurn` (VIC-180). Keep the rest of the gate and setup unchanged. WP-122 owns the planner's separate check; WP-110 retains ownership of DIP-940.

## Acceptance checks

1. **WP-110c-AC1 — DIP-940, VIC-180.** With motivation and massing otherwise sufficient, AI war on a human is refused on the turn before the selected profile's grace threshold.
2. **WP-110c-AC2 — DIP-940, VIC-180.** War is allowed at the threshold even if a display record disagrees.
3. **WP-110c-AC3 — VIC-180.** At the same turn, a different selected difficulty can still refuse war using its own profile.

Run `npm run test:acceptance -- -t 'WP-110c|WP-110|WP-109'` and the plan checks.
