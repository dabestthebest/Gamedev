# WP-110b: Expose diplomacy planner selectors

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-110](WP-110-apply-demands-and-diplomacy-gates.md) |
| Unblocks | [WP-122](WP-122-estimate-strength-and-plan-war-posture.md) |
| Owned rules | None independently; see WP-110. |
| Human checkpoint | PT-3 |

Expose the existing DIP-965 selectors and the shared military-power selector through the public rules API. The planner remains responsible for AI-040 information limits.

## Acceptance checks

1. **WP-110b-AC1 — DIP-965.** The public API reads the stored treaties, war, history, trust, cooldown and massing records.
2. **WP-110b-AC2 — DIP-965.** The public API predicts an answer and reports enabled victory warnings without modifying game state.
3. **WP-110b-AC3 — DIP-850, DIP-960.** The public API uses the units selector for military power, with per-unit HP scaling.

## Verification

Run focused acceptance, full milestone checks, and the plan validator.
