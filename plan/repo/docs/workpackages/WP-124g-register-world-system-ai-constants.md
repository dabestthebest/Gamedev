# WP-124g: Register world-system AI constants

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | H |
| Type / size | contract / S |
| Depends on | — |
| Unblocks | [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124h](WP-124h-plan-great-people.md), [WP-124i](WP-124i-plan-ai-deals-and-promises.md), [WP-124k](WP-124k-plan-city-state-and-free-city-decisions.md), [WP-124l](WP-124l-plan-barbarian-raiders.md) |
| Human checkpoint | PT-3 |
| Owned rules | — |

Register the missing values from [AI section 4](../design/ai.md#4-constants), reusing constants already registered.

- **Owns in the game repo:** `data/rules/constants/aiworld.json`, `data/rules/manifest.json`, `src/data/_generated/constants.ts`, `tests/fixtures/ruleset/FROZEN.json`, `tests/fixtures/ruleset/manifest.json`, `tests/fixtures/ruleset/constants/aiworld.json`, `tests/fixtures/states/art-calibration.json`, `docs/architecture.md`, `tests/acceptance/wp-124g-register-world-system-ai-constants.test.ts`, `docs/progress/log/WP-124g.md`.

## Acceptance checks

1. **WP-124g-AC1.** Check production, faith and Great Person constants.
2. **WP-124g-AC2.** Check diplomatic, envoy and raider constants.
3. **WP-124g-AC3.** Verify canonical and frozen ruleset parity.

## Verification

Run the focused acceptance suite and `npm run check:fast`. Keep the implementation at or below 600 non-generated lines.
