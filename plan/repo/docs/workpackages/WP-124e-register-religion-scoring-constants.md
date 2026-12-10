# WP-124e: Register religion scoring constants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-124c](WP-124c-register-pantheon-scoring-constants.md) |
| Unblocks | [WP-124d](WP-124d-choose-ai-religions.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register the canonical belief horizon and focus multiplier in the existing AI namespace.

- **Owns in the game repo:** `data/rules/constants/ai.json`, `tests/acceptance/wp-070c-register-automation-scoring-constants.test.ts`, `tests/acceptance/wp-124e-register-religion-scoring-constants.test.ts`, `docs/architecture.md`, `docs/progress/log/WP-124e.md`.

## Acceptance checks

1. **WP-124e-AC1.** Register BELIEF_HORIZON in turns.
2. **WP-124e-AC2.** Register BELIEF_FOCUS_MULT in percent.
3. **WP-124e-AC3.** Regenerate the canonical and frozen registries.

## Verification

Run the focused acceptance checks and check:fast.
