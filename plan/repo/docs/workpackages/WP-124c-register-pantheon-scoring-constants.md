# WP-124c: Register pantheon scoring constants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | [WP-070c](WP-070c-register-automation-scoring-constants.md) |
| Unblocks | [WP-124b](WP-124b-choose-ai-pantheons.md), [WP-124e](WP-124e-register-religion-scoring-constants.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register AI-140 and AI-710's pantheon scoring scalars from [ai.md](../design/ai.md) in the existing AI namespace. Keep the scoring weights and units unchanged.

- **Owns in the game repo:** `data/rules/constants/ai.json`, `src/ai/pantheons.ts`, `src/ai/view.ts`, `tests/acceptance/wp-070c-register-automation-scoring-constants.test.ts`, `tests/acceptance/wp-124c-register-pantheon-scoring-constants.test.ts`, `docs/architecture.md`, `docs/progress/log/WP-124c.md`.

## Acceptance checks

1. **WP-124c-AC1.** Load the three canonical values in their declared units.
2. **WP-124c-AC2.** Confirm the frozen and authored rulesets agree.
3. **WP-124c-AC3.** Confirm the pantheon chooser uses the authored values.

## Verification

Run focused WP-070c, WP-124b and WP-124c acceptance and `npm run check:fast`.
